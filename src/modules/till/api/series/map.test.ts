import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import {
	archiveTillSeries,
	bootstrapTillSeries,
	createTillSeries,
	deleteTillSeries,
	getTillSeries,
	getTillSeriesDetail,
	getTillSeriesGaps,
	getTillSeriesNewNames,
	getTillSeriesOfOffices,
	getTillSeriesTaxes,
	getTillTaxCatalogue,
	putTillSeriesTax,
	restoreTillSeries,
	startTillSeries,
	updateTillSeries
} from './endpoints';
import {
	mapTillSeries,
	mapTillSeriesBootstrapped,
	mapTillSeriesDetail,
	mapTillSeriesList,
	mapTillSeriesNewNames,
	mapTillSeriesTaxes,
	mapTillTaxCatalogue,
	toTillSeriesBootstrapBody
} from './map';
import {
	tillSeriesDetailQuery,
	tillSeriesGapsQuery,
	tillSeriesNewNamesQuery,
	tillSeriesOfOfficesQuery,
	tillSeriesQuery,
	tillSeriesTaxesQuery,
	tillTaxCatalogueQuery
} from './queries';

// Made-up offices and series (ids of the server's shape, tied to no doctor; `w61-b5` «Σχήματα»).
const OFFICE = '0199c000-0000-7000-8000-000000000101';
const APY = '0199c000-0000-7000-8000-000000000201';
const PSL = '0199c000-0000-7000-8000-000000000202';

/** One row as the wire may bring it — of the contract's shape, or broken on purpose (the mapper's negatives). */
const row = (id: string, extra: Record<string, unknown> = {}): never =>
	({
		id,
		financialBranchId: OFFICE,
		series: 'ΑΠΥ-Α',
		abbreviation: 'ΑΠΥ-Α',
		description: 'Απόδειξη Παροχής Υπηρεσιών',
		startNumber: 1,
		myDataType: '11.2',
		type: 'retail-sale',
		isCredit: false,
		isSale: true,
		isRetail: true,
		isInvoice: false,
		isCorrelated: false,
		isTaxFee: false,
		createdAt: '2026-11-01T10:00:00.000Z',
		updatedAt: '2026-11-27T10:00:00.000Z',
		isDefault: true,
		isStart: true,
		serviceOnly: true,
		nextNumber: 129,
		busy: false,
		archivedAt: null,
		lastDocument: { kind: 'receipt', issuedAt: '2026-11-27T10:15:00.000Z' },
		...extra
	}) as never;

function answer(status: number, body: unknown) {
	const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}
const ok = (data: unknown) => ({ status: 'success', message: '', data });
const sent = (fetchMock: ReturnType<typeof vi.fn>) => {
	const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
	const address = new URL(url);
	return {
		url: address.pathname.replace(/^\/api\/v1/u, ''),
		search: Object.fromEntries(address.searchParams),
		method: init.method,
		body: init.body ? JSON.parse(String(init.body)) : undefined
	};
};

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('the series of an office (wave 6.1 · screen 102, D-W61-52)', () => {
	it('🔴 D-W61-52 · U-65.6: one series field by field — its code (the abbreviation), its words, what it is for, the flags as they hold, the next number, a card payment, its last document; no office id, no type, no taxes', () => {
		expect(mapTillSeries(row(APY))).toEqual({
			id: APY,
			code: 'ΑΠΥ-Α',
			description: 'Απόδειξη Παροχής Υπηρεσιών',
			myDataType: '11.2',
			isRetail: true,
			isInvoice: false,
			isCredit: false,
			isDefault: true,
			isStart: true,
			serviceOnly: true,
			nextNumber: 129,
			busy: false,
			createdAt: '2026-11-01T10:00:00.000Z',
			archivedAt: null,
			lastDocument: { kind: 'receipt', issuedAt: '2026-11-27T10:15:00.000Z' }
		});
		const credit = mapTillSeries(
			row(PSL, {
				abbreviation: 'ΠΣΛ-Α',
				description: null,
				series: 'Πιστωτικό στοιχείο λιανικής',
				myDataType: '11.4',
				isCredit: true,
				isDefault: false,
				isStart: false,
				busy: true,
				archivedAt: '2026-10-29T08:00:00.000Z',
				lastDocument: null
			})
		);
		expect(credit).toMatchObject({
			code: 'ΠΣΛ-Α',
			description: 'Πιστωτικό στοιχείο λιανικής',
			isCredit: true,
			isRetail: true,
			busy: true,
			archivedAt: '2026-10-29T08:00:00.000Z',
			lastDocument: null
		});
		expect(Object.keys(credit ?? {})).not.toContain('financialBranchId');
		expect(Object.keys(credit ?? {})).not.toContain('type');
	});

	it('(negative) U-65.6: no id of the server’s, no code, no whole next number — no series; a flag only when it is `true`; a broken last document none; markup is kept as text', () => {
		expect(mapTillSeries(null)).toBeNull();
		expect(mapTillSeries(row('7'))).toBeNull();
		expect(mapTillSeries(row(APY, { abbreviation: '  ' }))).toBeNull();
		expect(mapTillSeries(row(APY, { abbreviation: 'Α'.repeat(51) }))).toBeNull();
		for (const nextNumber of [0, 1.5, '129', null, -1]) {
			expect(mapTillSeries(row(APY, { nextNumber })), String(nextNumber)).toBeNull();
		}
		const loose = mapTillSeries(
			row(APY, {
				isStart: 'true',
				isDefault: 1,
				busy: 'yes',
				isCredit: 'true',
				lastDocument: { kind: 'cheque', issuedAt: '2026-11-27T10:15:00.000Z' },
				archivedAt: 'not a date',
				description: '<b>Δική μου</b>'
			})
		);
		// D-W62-92 (card w62-w9): «takes services only» is the server's flag, `true` only when it says so.
		expect(mapTillSeries(row(APY, { serviceOnly: 'true' }))?.serviceOnly).toBe(false);
		expect(mapTillSeries(row(APY, { myDataType: '11.1', serviceOnly: false }))?.serviceOnly).toBe(
			false
		);
		expect(loose).toMatchObject({
			isStart: false,
			isDefault: false,
			busy: false,
			isCredit: false,
			lastDocument: null,
			archivedAt: null,
			description: '<b>Δική μου</b>'
		});
		expect(
			mapTillSeries(row(APY, { lastDocument: { kind: 'invoice', issuedAt: 'x' } }))?.lastDocument
		).toBeNull();
		expect(mapTillSeries(row(APY, { description: 'Α'.repeat(256) }))?.description).toBe('ΑΠΥ-Α');
	});

	it('the list in the server’s order — each series once, a broken row none, a broken answer empty', () => {
		expect(
			mapTillSeriesList([row(APY), row('x'), row(PSL, { abbreviation: 'ΠΣΛ-Α' }), row(APY)]).map(
				(series) => series.code
			)
		).toEqual(['ΑΠΥ-Α', 'ΠΣΛ-Α']);
		expect(mapTillSeriesList(null)).toEqual([]);
		expect(mapTillSeriesList({} as never)).toEqual([]);
	});

	it('🔴 D-W61-5E: «Δημιουργία βασικών σειρών» — how many it made (6 · 0); a broken count is 0', () => {
		expect(mapTillSeriesBootstrapped({ createdSeries: 6, skipped: 0 })).toBe(6);
		expect(mapTillSeriesBootstrapped({ createdSeries: 0, skipped: 6 })).toBe(0);
		for (const createdSeries of [-1, 1.5, '6', 101]) {
			expect(mapTillSeriesBootstrapped({ createdSeries } as never), String(createdSeries)).toBe(0);
		}
		expect(mapTillSeriesBootstrapped(null)).toBe(0);
	});

	it('🔴 D-W61-52: the two reads of an office — its active series, its archived ones (`archived=true`), with the cookies; nothing names a doctor', async () => {
		let fetchMock = answer(200, ok([row(APY)]));
		expect((await getTillSeries(OFFICE, false)).map((series) => series.id)).toEqual([APY]);
		expect(sent(fetchMock)).toEqual({
			url: '/erp-document-series/document-series',
			search: { financialBranchId: OFFICE },
			method: 'GET',
			body: undefined
		});
		const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
		expect(init.credentials).toBe('include');
		fetchMock = answer(200, ok([]));
		expect(await getTillSeries(OFFICE, true)).toEqual([]);
		expect(sent(fetchMock).search).toEqual({ financialBranchId: OFFICE, archived: 'true' });
		answer(403, { errorCode: 'EC403', errorMessage: 'Forbidden' });
		await expect(getTillSeries(OFFICE, false)).rejects.toBeInstanceOf(ApiError);
	});

	it('🔴 D-W61-53 / 54 / 5E: each write by its method, address and body — `start` and `restore` with `{}`, `bootstrap-defaults` with the office alone', async () => {
		let fetchMock = answer(200, ok(row(APY)));
		expect((await startTillSeries(APY))?.isStart).toBe(true);
		expect(sent(fetchMock)).toEqual({
			url: `/erp-document-series/document-series/${APY}/start`,
			search: {},
			method: 'POST',
			body: {}
		});
		fetchMock = answer(200, ok(row(APY, { abbreviation: 'ΑΠΥ-2025', isStart: false })));
		expect((await restoreTillSeries(APY))?.code).toBe('ΑΠΥ-2025');
		expect(sent(fetchMock)).toEqual({
			url: `/erp-document-series/document-series/${APY}/restore`,
			search: {},
			method: 'POST',
			body: {}
		});
		fetchMock = answer(201, ok({ createdSeries: 6, skipped: 0 }));
		expect(await bootstrapTillSeries(OFFICE)).toBe(6);
		expect(sent(fetchMock)).toEqual({
			url: '/erp-document-series/document-series/bootstrap-defaults',
			search: {},
			method: 'POST',
			body: { financialBranchId: OFFICE }
		});
	});

	it('(negative) U-65.6: an id with a path in it stays one segment of the address', async () => {
		const fetchMock = answer(404, { errorCode: 'EC404', errorMessage: 'Not found' });
		await expect(startTillSeries('../issuer')).rejects.toBeInstanceOf(ApiError);
		expect(sent(fetchMock).url).toBe('/erp-document-series/document-series/..%2Fissuer/start');
	});

	it('🔴 D-W61-52 · U-65.6: the reads are personal (gone at a sign-out), under the till’s one root and its `series` (one write makes every list old), never asked again after a refusal that is an answer', () => {
		for (const archived of [false, true]) {
			const query = tillSeriesQuery(OFFICE, archived);
			expect(query.queryKey).toEqual(['till', 'series', OFFICE, archived ? 'archived' : 'active']);
			expect(query.meta).toBe(personalQueryMeta);
			expect(query.refetchOnWindowFocus).toBe(false);
			const retry = query.retry as (failures: number, error: unknown) => boolean;
			for (const status of [401, 403, 404])
				expect(retry(0, new ApiError('x', status, '/erp'))).toBe(false);
			expect(retry(0, new ApiError('x', 503, '/erp'))).toBe(true);
			expect(retry(1, new ApiError('x', 503, '/erp'))).toBe(false);
		}
	});

	it('🔴 D-W61-59 (98’s dot): which offices of a till have no series — each office’s list read; one not answered fails the whole (no dot on what is not known)', async () => {
		const SECOND = '0199c000-0000-7000-8000-000000000102';
		const fetchMock = vi.fn(async (input: string | URL | Request) => {
			const office = new URL(String(input)).searchParams.get('financialBranchId');
			return new Response(JSON.stringify(ok(office === OFFICE ? [row(APY)] : [])), {
				status: 200
			});
		});
		vi.stubGlobal('fetch', fetchMock);
		expect(await getTillSeriesGaps([OFFICE, SECOND])).toEqual([SECOND]);
		expect(fetchMock).toHaveBeenCalledTimes(2);
		expect(await getTillSeriesGaps([])).toEqual([]);
		answer(503, { errorCode: 'EC503', errorMessage: 'down' });
		await expect(getTillSeriesGaps([OFFICE])).rejects.toBeInstanceOf(ApiError);
		const query = tillSeriesGapsQuery([OFFICE, SECOND]);
		expect(query.queryKey).toEqual(['till', 'series', 'gaps', `${OFFICE},${SECOND}`]);
		expect(query.meta).toBe(personalQueryMeta);
		expect(query.refetchOnWindowFocus).toBe('always');
	});
});

/** One series as `GET …/{id}` brings it (`w61-b6` «Σχήματα»): the list's row and the three facts of screen 103. */
const detail = (extra: Record<string, unknown> = {}): never =>
	({
		...(row(APY) as object),
		issuedCount: 128,
		isOnlyOfKind: true,
		afterRemoval: { defaultSeries: null, startSeries: { id: PSL, name: 'ΑΛΠ-Α' } },
		...extra
	}) as never;
const RULE = {
	id: '0199c000-0000-7000-8000-000000000301',
	documentSeriesId: APY,
	category: 'WITHHOLDING_TAX',
	categoryCode: 1,
	taxCategory: 3,
	taxPercent: 20,
	policy: 'AUTO_OVER_THRESHOLD',
	policyCode: 3,
	thresholdGrossAmountInCents: 30000,
	defaultAmountInCents: 0,
	createdAt: '2026-11-01T10:00:00.000Z',
	updatedAt: '2026-11-01T10:00:00.000Z'
};

describe('one series, its names, its taxes (wave 6.1 · screen 103, D-W61-60 … 65)', () => {
	it('🔴 D-W61-62 · U-65.6: one series field by field — the list’s facts, its office, its own description, its start, whether it carries taxes, what it issued, whether it is the only one of its kind, what follows its removal', () => {
		expect(mapTillSeriesDetail(detail())).toEqual({
			...mapTillSeries(row(APY)),
			officeId: OFFICE,
			ownDescription: 'Απόδειξη Παροχής Υπηρεσιών',
			startNumber: 1,
			isTaxFee: false,
			issuedCount: 128,
			isOnlyOfKind: true,
			afterRemoval: { defaultSeries: null, startSeries: { id: PSL, code: 'ΑΛΠ-Α' } }
		});
		expect(mapTillSeriesDetail(detail({ description: null }))?.ownDescription).toBeNull();
		expect(mapTillSeriesDetail(detail({ isTaxFee: true }))?.isTaxFee).toBe(true);
		expect(mapTillSeriesDetail(detail({ issuedCount: 0 }))?.issuedCount).toBe(0);
	});

	it('(negative) U-65.6: no office id, a count that is not whole, a start out of the server’s bounds — no series; a flag only when `true`; a named series without an id or a name none', () => {
		for (const extra of [
			{ financialBranchId: 'x' },
			{ financialBranchId: null },
			{ issuedCount: -1 },
			{ issuedCount: 1.5 },
			{ issuedCount: '3' },
			{ startNumber: 0 },
			{ startNumber: 10_000_000 },
			{ id: 'x' }
		]) {
			expect(mapTillSeriesDetail(detail(extra)), JSON.stringify(extra)).toBeNull();
		}
		expect(mapTillSeriesDetail(detail({ isOnlyOfKind: 'true', isTaxFee: 1 }))).toMatchObject({
			isOnlyOfKind: false,
			isTaxFee: false
		});
		expect(
			mapTillSeriesDetail(
				detail({
					afterRemoval: { defaultSeries: { id: 'x', name: 'ΑΠΥ' }, startSeries: { id: PSL } }
				})
			)?.afterRemoval
		).toEqual({ defaultSeries: null, startSeries: null });
		expect(mapTillSeriesDetail(detail({ afterRemoval: null }))?.afterRemoval).toEqual({
			defaultSeries: null,
			startSeries: null
		});
		expect(mapTillSeriesDetail(null)).toBeNull();
	});

	it('🔴 D-W61-61: the next free name of each of the six kinds — a name of the code’s bound, else none', () => {
		expect(
			mapTillSeriesNewNames({
				'11.2': 'ΑΠΥ-Γ',
				'11.1': 'ΑΛΠ-Β',
				'2.1': 'ΤΠΥ-Β',
				'1.1': 'ΤΙΠ-Α',
				'11.4': null,
				'5.2': 'x'.repeat(51)
			} as never)
		).toEqual({
			'11.2': 'ΑΠΥ-Γ',
			'11.1': 'ΑΛΠ-Β',
			'2.1': 'ΤΠΥ-Β',
			'1.1': 'ΤΙΠ-Α',
			'11.4': null,
			'5.2': null
		});
		expect(mapTillSeriesNewNames(null)['11.2']).toBeNull();
	});

	it('🔴 D-W61-65 · U-65.6: the tax rules field by field — the first of each tax, the rate of the server, a broken row none', () => {
		expect(mapTillSeriesTaxes([RULE] as never)).toEqual([
			{
				category: 'WITHHOLDING_TAX',
				policy: 'AUTO_OVER_THRESHOLD',
				taxCategory: 3,
				percent: 20,
				thresholdInCents: 30000
			}
		]);
		expect(
			mapTillSeriesTaxes([
				{ ...RULE, policy: 'DISABLED' },
				{ ...RULE, category: 'VAT' },
				{ ...RULE, taxCategory: 0 },
				{ ...RULE, taxPercent: 101 },
				{ ...RULE, taxCategory: 9, policy: 'AUTO', thresholdGrossAmountInCents: 0 },
				{ ...RULE, taxCategory: 10 },
				{
					...RULE,
					category: 'DIGITAL_TRANSACTION_FEE',
					taxCategory: 1,
					taxPercent: 1.2,
					policy: 'ASK_AT_PAYMENT'
				}
			] as never).map(
				(rule) => `${rule.category} ${rule.policy} ${rule.taxCategory} ${rule.percent}`
			)
		).toEqual(['WITHHOLDING_TAX AUTO 9 20', 'DIGITAL_TRANSACTION_FEE ASK_AT_PAYMENT 1 1.2']);
		expect(mapTillSeriesTaxes(null)).toEqual([]);
	});

	it('🔴 D-W61-6E: the server’s catalogue — each tax’s lines in its order and with its words (never ours), each code once', () => {
		const view = {
			categories: [
				{
					category: 'WITHHOLDING_TAX',
					code: 1,
					label: 'Παρακρατούμενοι φόροι',
					subcategories: [
						{
							taxCategory: 3,
							label: "Περιπτ. δ' - Αμοιβές συμβουλών διοίκησης - 20%",
							percent: 20
						},
						{ taxCategory: 1, label: "Περιπτ. β' - Τόκοι - 15%", percent: 15 },
						{ taxCategory: 1, label: 'διπλό', percent: 15 },
						{ taxCategory: 'x', label: 'σπασμένο', percent: 1 },
						{ taxCategory: 4, label: '<b>Τεχνικά έργα</b>', percent: 3 }
					]
				},
				{
					category: 'DIGITAL_TRANSACTION_FEE',
					code: 4,
					label: 'Τέλος ψηφιακής συναλλαγής',
					subcategories: [{ taxCategory: 1, label: 'Τέλος ψηφιακής συναλλαγής 1,2%', percent: 1.2 }]
				},
				{ category: 'OTHER', subcategories: [{ taxCategory: 1, label: 'x', percent: 1 }] }
			],
			policies: []
		};
		expect(mapTillTaxCatalogue(view as never)).toEqual({
			WITHHOLDING_TAX: [
				{ code: 3, label: "Περιπτ. δ' - Αμοιβές συμβουλών διοίκησης - 20%", percent: 20 },
				{ code: 1, label: "Περιπτ. β' - Τόκοι - 15%", percent: 15 },
				{ code: 4, label: '<b>Τεχνικά έργα</b>', percent: 3 }
			],
			DIGITAL_TRANSACTION_FEE: [{ code: 1, label: 'Τέλος ψηφιακής συναλλαγής 1,2%', percent: 1.2 }]
		});
		expect(mapTillTaxCatalogue(null)).toEqual({ WITHHOLDING_TAX: [], DIGITAL_TRANSACTION_FEE: [] });
	});

	it('🔴 D-W61-60 … 65: each read and write by its method, address and body — the ONE name as `series` and `abbreviation`, only what changed, `{}` for `DELETE` and `archive`, a tax whole', async () => {
		let fetchMock = answer(200, ok(detail()));
		expect((await getTillSeriesDetail(APY))?.issuedCount).toBe(128);
		expect(sent(fetchMock)).toMatchObject({
			url: `/erp-document-series/document-series/${APY}`,
			method: 'GET',
			search: {}
		});
		fetchMock = answer(200, ok({ '11.2': 'ΑΠΥ-Γ' }));
		expect((await getTillSeriesNewNames(OFFICE))['11.2']).toBe('ΑΠΥ-Γ');
		expect(sent(fetchMock)).toMatchObject({
			url: '/erp-document-series/document-series/new-names',
			method: 'GET',
			search: { financialBranchId: OFFICE }
		});
		fetchMock = answer(201, ok(detail()));
		await createTillSeries({
			officeId: OFFICE,
			name: 'ΑΠΥ-Γ',
			kind: '11.2',
			description: null,
			startNumber: 1,
			isDefault: false
		});
		expect(sent(fetchMock)).toEqual({
			url: '/erp-document-series/document-series',
			search: {},
			method: 'POST',
			body: {
				financialBranchId: OFFICE,
				series: 'ΑΠΥ-Γ',
				abbreviation: 'ΑΠΥ-Γ',
				startNumber: 1,
				myDataType: '11.2'
			}
		});
		fetchMock = answer(201, ok(detail()));
		await createTillSeries({
			officeId: OFFICE,
			name: 'ΑΠΥ-Κ',
			kind: '11.2',
			description: 'Κατ’ οίκον',
			startNumber: 12,
			isDefault: true
		});
		expect(sent(fetchMock).body).toEqual({
			financialBranchId: OFFICE,
			series: 'ΑΠΥ-Κ',
			abbreviation: 'ΑΠΥ-Κ',
			startNumber: 12,
			myDataType: '11.2',
			description: 'Κατ’ οίκον',
			isDefault: true
		});
		fetchMock = answer(200, ok(detail()));
		await updateTillSeries(APY, { name: 'ΑΠΥ-Ζ', description: null });
		expect(sent(fetchMock)).toEqual({
			url: `/erp-document-series/document-series/${APY}`,
			search: {},
			method: 'PATCH',
			body: { series: 'ΑΠΥ-Ζ', abbreviation: 'ΑΠΥ-Ζ', description: null }
		});
		fetchMock = answer(200, ok(detail()));
		await updateTillSeries(APY, { isDefault: true });
		expect(sent(fetchMock).body).toEqual({ isDefault: true });
		fetchMock = answer(200, ok({ id: APY }));
		await deleteTillSeries(APY);
		expect(sent(fetchMock)).toEqual({
			url: `/erp-document-series/document-series/${APY}`,
			search: {},
			method: 'DELETE',
			body: {}
		});
		fetchMock = answer(200, ok(row(APY)));
		await archiveTillSeries(APY);
		expect(sent(fetchMock)).toEqual({
			url: `/erp-document-series/document-series/${APY}/archive`,
			search: {},
			method: 'POST',
			body: {}
		});
		fetchMock = answer(200, ok([RULE]));
		expect(await getTillSeriesTaxes(APY)).toHaveLength(1);
		expect(sent(fetchMock)).toMatchObject({
			url: `/erp-document-series/document-series/${APY}/taxes`,
			method: 'GET'
		});
		for (const [input, body] of [
			[{ policy: 'DISABLED' }, { policy: 'DISABLED' }],
			[
				{ policy: 'AUTO', taxCategory: 3 },
				{ policy: 'AUTO', taxCategory: 3 }
			],
			[
				{ policy: 'AUTO_OVER_THRESHOLD', taxCategory: 3, thresholdInCents: 30000 },
				{ policy: 'AUTO_OVER_THRESHOLD', taxCategory: 3, thresholdGrossAmountInCents: 30000 }
			]
		] as const) {
			fetchMock = answer(200, ok([RULE]));
			await putTillSeriesTax(APY, 'WITHHOLDING_TAX', input);
			expect(sent(fetchMock)).toEqual({
				url: `/erp-document-series/document-series/${APY}/taxes/WITHHOLDING_TAX`,
				search: {},
				method: 'PUT',
				body
			});
		}
		fetchMock = answer(200, ok({ categories: [], policies: [] }));
		await getTillTaxCatalogue();
		expect(sent(fetchMock)).toMatchObject({
			url: '/erp-document-series/options/series-tax-categories',
			method: 'GET'
		});
	});

	it('(negative) U-65.6: an id with a path in it stays one segment — the read, the change, the deletion, the archive, a tax', async () => {
		for (const call of [
			() => getTillSeriesDetail('../issuer'),
			() => updateTillSeries('../issuer', { isDefault: true }),
			() => deleteTillSeries('../issuer'),
			() => archiveTillSeries('../issuer'),
			() => putTillSeriesTax('../issuer', 'DIGITAL_TRANSACTION_FEE', { policy: 'DISABLED' })
		]) {
			const fetchMock = answer(404, { errorCode: 'EC404', errorMessage: 'Not found' });
			await expect(call()).rejects.toBeInstanceOf(ApiError);
			expect(
				sent(fetchMock).url.startsWith('/erp-document-series/document-series/..%2Fissuer')
			).toBe(true);
		}
	});

	it('🔴 D-W61-62 · U-65.6: the reads of screen 103 are personal, under `series()` (a write makes them old with the lists) — the catalogue apart, read once; never asked again after a refusal that is an answer', () => {
		expect(tillSeriesDetailQuery(APY).queryKey).toEqual(['till', 'series', 'one', APY]);
		expect(tillSeriesTaxesQuery(APY).queryKey).toEqual(['till', 'series', 'one', APY, 'taxes']);
		expect(tillSeriesNewNamesQuery(OFFICE).queryKey).toEqual(['till', 'series', 'names', OFFICE]);
		expect(tillTaxCatalogueQuery().queryKey).toEqual(['till', 'tax-catalogue']);
		expect(tillTaxCatalogueQuery().staleTime).toBe(Infinity);
		for (const query of [
			tillSeriesDetailQuery(APY),
			tillSeriesTaxesQuery(APY),
			tillSeriesNewNamesQuery(OFFICE),
			tillTaxCatalogueQuery()
		]) {
			expect(query.meta).toBe(personalQueryMeta);
			expect(query.refetchOnWindowFocus).toBe(false);
			const retry = query.retry as (failures: number, error: unknown) => boolean;
			for (const status of [401, 403, 404])
				expect(retry(0, new ApiError('x', status, '/erp'))).toBe(false);
			expect(retry(0, new ApiError('x', 503, '/erp'))).toBe(true);
		}
	});
});

describe('🔴 D-W61-A0 · the first set-up’s series (wave 6.1 · screen 97, card w61-w10)', () => {
	const SECOND = '0199c000-0000-7000-8000-000000000102';

	it('🔴 D-W61-A0: «Συνεχίζω την αρίθμηση» — `bootstrap-defaults` with the office and the first numbers of its ΑΠΥ / ΤΠΥ', async () => {
		const fetchMock = answer(201, ok({ createdSeries: 0, skipped: 6 }));
		expect(await bootstrapTillSeries(OFFICE, { '11.2': 129, '2.1': 15 })).toBe(0);
		expect(sent(fetchMock)).toEqual({
			url: '/erp-document-series/document-series/bootstrap-defaults',
			search: {},
			method: 'POST',
			body: { financialBranchId: OFFICE, startNumbers: { '11.2': 129, '2.1': 15 } }
		});
	});

	it('🔴 D-W61-A0 (negative): a number out of the server’s bound (0, past 9 999 999, a fraction) or another kind is never sent — none left, no `startNumbers`', () => {
		expect(toTillSeriesBootstrapBody(OFFICE, { '11.2': 0, '2.1': 10_000_000 })).toEqual({
			financialBranchId: OFFICE
		});
		expect(toTillSeriesBootstrapBody(OFFICE, { '11.2': 1.5, '2.1': 9_999_999 })).toEqual({
			financialBranchId: OFFICE,
			startNumbers: { '2.1': 9_999_999 }
		});
		expect(
			toTillSeriesBootstrapBody(OFFICE, { '11.1': 5 } as unknown as { '11.2': number })
		).toEqual({ financialBranchId: OFFICE });
		expect(toTillSeriesBootstrapBody(OFFICE)).toEqual({ financialBranchId: OFFICE });
	});

	it('🔴 D-W61-A3: the active series of several offices — each office’s own list, by its id; one refused fails the whole', async () => {
		const fetchMock = vi.fn(async (input: string) =>
			new URL(input).searchParams.get('financialBranchId') === OFFICE
				? new Response(JSON.stringify(ok([row(APY)])), { status: 200 })
				: new Response(JSON.stringify(ok([])), { status: 200 })
		);
		vi.stubGlobal('fetch', fetchMock);
		const lists = await getTillSeriesOfOffices([OFFICE, SECOND, OFFICE]);
		expect(Object.keys(lists)).toEqual([OFFICE, SECOND]);
		expect(lists[OFFICE].map((entry) => entry.id)).toEqual([APY]);
		expect(lists[SECOND]).toEqual([]);
		expect(fetchMock).toHaveBeenCalledTimes(2);
		answer(403, { errorCode: 'EC403', errorMessage: 'Forbidden' });
		await expect(getTillSeriesOfOffices([OFFICE])).rejects.toBeInstanceOf(ApiError);
		const query = tillSeriesOfOfficesQuery([OFFICE, SECOND]);
		expect(query.queryKey).toEqual(['till', 'series', 'offices', `${OFFICE},${SECOND}`]);
		expect(query.meta).toBe(personalQueryMeta);
	});
});
