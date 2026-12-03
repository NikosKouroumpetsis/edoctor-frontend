import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import {
	archiveTillItem,
	createTillItem,
	getTillItem,
	getTillItemDefaults,
	getTillItemReference,
	getTillProfileServices,
	updateTillItem
} from './endpoints';
import {
	mapTillItemDefaults,
	mapTillItemDetail,
	mapTillItemReference,
	mapTillProfileServices,
	toTillItemCreateBody,
	toTillItemUpdateBody
} from './map';
import {
	tillItemDefaultsQuery,
	tillItemQuery,
	tillItemReferenceQuery,
	tillProfileServicesQuery
} from './queries';

/*
 * Wave 6.1 · screen 105 «Το είδος» (D-W61-80 … 8A): the reads and writes of ONE item — field by field, each write by its
 * method, address and body. Made-up items and services (ids of the server's shape, tied to no doctor; `w61-b8` «Σχήματα»).
 */

const ITEM = '0199a0d0-0000-7000-8000-00000000a009';
const SERVICE = '0199a0d0-0000-7000-8000-00000000c001';
const OTHER = '0199a0d0-0000-7000-8000-00000000a001';

/** One item as the wire may bring it — of the contract's shape (`ErpItemListRowView`), or broken on purpose. */
const row = (extra: Record<string, unknown> = {}): never =>
	({
		id: ITEM,
		description: 'Επίσκεψη ιατρείου',
		measurementUnit: 'piece',
		type: 'service',
		vatRate: 0,
		vatExemption: 7,
		netAmountInCents: 5500,
		roundingDifference: 0,
		productType: 0,
		maxSellingPriceInCents: null,
		maxSellingQuantity: null,
		netAmount: 55,
		vatAmountInCents: 0,
		vatAmount: 0,
		totalAmountInCents: 5500,
		totalAmount: 55,
		archivedAt: null,
		createdAt: '2026-11-01T10:00:00.000Z',
		updatedAt: '2026-11-27T10:00:00.000Z',
		doctorService: { id: SERVICE, title: 'Απλή επίσκεψη', priceInCents: 6000 },
		...extra
	}) as never;

function answer(status: number, body: unknown) {
	const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}
const ok = (data: unknown) => ({ status: 'success', message: '', data });
const sentAt = (fetchMock: ReturnType<typeof vi.fn>, index = 0) => {
	const [url, init] = fetchMock.mock.calls[index] as [string, RequestInit];
	const address = new URL(url);
	return {
		url: address.pathname.replace(/^\/api\/v1/u, ''),
		search: Object.fromEntries(address.searchParams),
		method: init.method,
		credentials: init.credentials,
		body: init.body ? JSON.parse(String(init.body)) : undefined
	};
};

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('ONE item of the doctor’s (wave 6.1 · screen 105, D-W61-80 … 84)', () => {
	it('🔴 D-W61-89 · U-65.6: one item field by field — its description, type, unit, VAT pair, final price, two limits, when it was archived; nothing else (no net, no rounding, no service of its own)', () => {
		expect(
			mapTillItemDetail(
				row({
					type: 'good',
					measurementUnit: 'litre',
					vatRate: 24,
					vatExemption: null,
					totalAmountInCents: 1250,
					maxSellingPriceInCents: 20000,
					maxSellingQuantity: 5
				})
			)
		).toEqual({
			id: ITEM,
			description: 'Επίσκεψη ιατρείου',
			type: 'good',
			unit: 'litre',
			vatRate: 24,
			vatExemption: null,
			totalInCents: 1250,
			maxPriceInCents: 20000,
			maxQuantity: 5,
			archivedAt: null
		});
		expect(mapTillItemDetail(row())).toMatchObject({ vatRate: 0, vatExemption: 7, unit: 'piece' });
	});

	it('(negative) U-65.6: no id of the server’s, no description, an unknown type, a rate not of the four, a broken price — no item; a reason with a rate none; a limit of 0 or out of the column none; an unknown unit «Τεμάχια»; markup kept as text', () => {
		for (const broken of [
			{ id: 'x' },
			{ description: '' },
			{ description: 'x'.repeat(501) },
			{ type: 'gift' },
			{ vatRate: 17 },
			{ vatRate: '24' },
			{ totalAmountInCents: -1 },
			{ totalAmountInCents: 1.5 },
			{ totalAmountInCents: null }
		]) {
			expect(mapTillItemDetail(row(broken)), JSON.stringify(broken)).toBeNull();
		}
		expect(mapTillItemDetail(null)).toBeNull();
		expect(mapTillItemDetail(row({ vatRate: 24, vatExemption: 7 }))?.vatExemption).toBeNull();
		expect(mapTillItemDetail(row({ vatExemption: 32 }))?.vatExemption).toBeNull();
		expect(mapTillItemDetail(row({ maxSellingPriceInCents: 0 }))?.maxPriceInCents).toBeNull();
		expect(
			mapTillItemDetail(row({ maxSellingPriceInCents: 2_147_483_648 }))?.maxPriceInCents
		).toBeNull();
		expect(mapTillItemDetail(row({ maxSellingQuantity: 0 }))?.maxQuantity).toBeNull();
		expect(mapTillItemDetail(row({ maxSellingQuantity: 10_000_000 }))?.maxQuantity).toBeNull();
		expect(mapTillItemDetail(row({ measurementUnit: 'barrel' }))?.unit).toBe('piece');
		expect(mapTillItemDetail(row({ description: '<b>x</b>' }))?.description).toBe('<b>x</b>');
		expect(mapTillItemDetail(row({ archivedAt: '2026-11-28T10:00:00.000Z' }))?.archivedAt).toBe(
			'2026-11-28T10:00:00.000Z'
		);
	});

	it('🔴 D-W61-81: the services of the profile in its order — each with its price and its ACTIVE item, each once; a broken item or price none', () => {
		expect(
			mapTillProfileServices([
				{
					id: SERVICE,
					title: 'Απλή επίσκεψη',
					priceInCents: 6000,
					item: { id: OTHER, description: 'Ιατρική επίσκεψη' }
				},
				{
					id: '0199a0d0-0000-7000-8000-00000000c003',
					title: 'Βεβαίωση υγείας',
					priceInCents: 3500,
					item: null
				},
				{ id: SERVICE, title: 'twice', priceInCents: 1, item: null },
				{ id: 'x', title: 'broken', priceInCents: 1, item: null },
				{
					id: '0199a0d0-0000-7000-8000-00000000c004',
					title: 'Holter',
					priceInCents: -5,
					item: { id: 'x', description: 'broken' }
				}
			] as never)
		).toEqual([
			{
				id: SERVICE,
				title: 'Απλή επίσκεψη',
				priceInCents: 6000,
				item: { id: OTHER, description: 'Ιατρική επίσκεψη' }
			},
			{
				id: '0199a0d0-0000-7000-8000-00000000c003',
				title: 'Βεβαίωση υγείας',
				priceInCents: 3500,
				item: null
			},
			{ id: '0199a0d0-0000-7000-8000-00000000c004', title: 'Holter', priceInCents: 0, item: null }
		]);
		expect(mapTillProfileServices(null)).toEqual([]);
		expect(mapTillProfileServices({} as never)).toEqual([]);
	});

	it('the server’s catalogues — the reasons in the server’s order and words (each code once, a broken one none), the reduced rate of each nominal one', () => {
		expect(
			mapTillItemReference({
				itemTypes: [],
				measurementUnits: [],
				vatRates: {
					standard: [24, 13, 6, 0],
					reducedMap: { '24': 17, '13': 9, '6': 4 },
					myDataCategoryMap: {}
				},
				vatExemptions: [
					{ code: 7, label: 'Χωρίς ΦΠΑ - άρθρο 22 του Κώδικα ΦΠΑ' },
					{ code: 1, label: 'Χωρίς ΦΠΑ - άρθρο 3 του Κώδικα ΦΠΑ' },
					{ code: 7, label: 'twice' },
					{ code: 40, label: 'out of the list' },
					{ code: 2, label: '' }
				]
			})
		).toEqual({
			exemptions: [
				{ code: 7, label: 'Χωρίς ΦΠΑ - άρθρο 22 του Κώδικα ΦΠΑ' },
				{ code: 1, label: 'Χωρίς ΦΠΑ - άρθρο 3 του Κώδικα ΦΠΑ' }
			],
			reducedRates: { 24: 17, 13: 9, 6: 4 }
		});
		expect(mapTillItemReference(null)).toBeNull();
		expect(
			mapTillItemReference({ vatExemptions: [], vatRates: { reducedMap: { '24': 'x' } } } as never)
		).toEqual({ exemptions: [], reducedRates: {} });
	});

	it('🔴 U-253 · D-W61-82: the VAT a new item is born with and the issuer’s scheme — a reason only with 0, a scheme from the closed list (none before an issuer); no rate is no answer', () => {
		expect(
			mapTillItemDefaults({
				vatExemption: 7,
				vatRate: 0,
				chosenByDoctor: false,
				servicesOnDefault: 4,
				issuerVatCategory: 'zero'
			})
		).toEqual({ vatRate: 0, vatExemption: 7, regime: 'zero' });
		expect(
			mapTillItemDefaults({
				vatExemption: 7,
				vatRate: 24,
				chosenByDoctor: true,
				servicesOnDefault: 0,
				issuerVatCategory: null
			})
		).toEqual({ vatRate: 24, vatExemption: null, regime: null });
		expect(
			mapTillItemDefaults({ vatRate: 24, issuerVatCategory: 'islands' } as never)?.regime
		).toBeNull();
		expect(mapTillItemDefaults({ vatRate: 17 } as never)).toBeNull();
		expect(mapTillItemDefaults(null)).toBeNull();
	});

	it('🔴 D-W61-80 / 83: «Δημιουργία είδους»’s body — every field, the final price (never a net one, never `roundingDifference`), the VAT pair explicit, the reason `null` with a rate, the service only when named', () => {
		expect(
			toTillItemCreateBody({
				description: 'Επίσκεψη ιατρείου',
				type: 'service',
				unit: 'piece',
				vatRate: 0,
				vatExemption: 7,
				totalInCents: 5500,
				maxPriceInCents: null,
				maxQuantity: null,
				doctorServiceId: SERVICE
			})
		).toEqual({
			description: 'Επίσκεψη ιατρείου',
			type: 'service',
			measurementUnit: 'piece',
			vatRate: 0,
			vatExemption: 7,
			totalAmountInCents: 5500,
			maxSellingPriceInCents: null,
			maxSellingQuantity: null,
			doctorServiceId: SERVICE
		});
		const goods = toTillItemCreateBody({
			description: 'Ιατρικά αναλώσιμα',
			type: 'good',
			unit: 'litre',
			vatRate: 24,
			vatExemption: 7,
			totalInCents: 0,
			maxPriceInCents: 20000,
			maxQuantity: 5
		});
		expect(goods).toMatchObject({ vatRate: 24, vatExemption: null, totalAmountInCents: 0 });
		expect(goods).not.toHaveProperty('doctorServiceId');
		expect(goods).not.toHaveProperty('netAmountInCents');
		expect(goods).not.toHaveProperty('roundingDifference');
	});

	it('🔴 D-W61-80 / 89: «Αποθήκευση»’s body — ONLY what changed; untying is `doctorServiceId: null`; a rate with its reason together', () => {
		expect(toTillItemUpdateBody({ description: 'Επίσκεψη' })).toEqual({ description: 'Επίσκεψη' });
		expect(toTillItemUpdateBody({ doctorServiceId: null })).toEqual({ doctorServiceId: null });
		expect(toTillItemUpdateBody({ vatRate: 24, vatExemption: 7 })).toEqual({
			vatRate: 24,
			vatExemption: null
		});
		expect(toTillItemUpdateBody({ vatRate: 0, vatExemption: 7 })).toEqual({
			vatRate: 0,
			vatExemption: 7
		});
		expect(toTillItemUpdateBody({})).toEqual({});
	});

	it('🔴 D-W61-80 / 84 · D-W61-89: each read and write by its method, address and body, with the cookies; nothing names a doctor (no `tenantUserId`)', async () => {
		let fetchMock = answer(200, ok(row()));
		expect(await getTillItem(ITEM)).toMatchObject({ id: ITEM });
		expect(sentAt(fetchMock)).toMatchObject({
			url: `/erp-item/items/${ITEM}`,
			search: {},
			method: 'GET',
			credentials: 'include'
		});
		const input = {
			description: 'Επίσκεψη ιατρείου',
			type: 'service' as const,
			unit: 'piece' as const,
			vatRate: 0 as const,
			vatExemption: 7,
			totalInCents: 5500,
			maxPriceInCents: null,
			maxQuantity: null
		};
		fetchMock = answer(201, ok(row()));
		expect(await createTillItem(input)).toMatchObject({ id: ITEM });
		expect(sentAt(fetchMock)).toMatchObject({ url: '/erp-item/items', method: 'POST' });
		expect(sentAt(fetchMock).body).not.toHaveProperty('tenantUserId');
		fetchMock = answer(200, ok(row()));
		await updateTillItem(ITEM, { doctorServiceId: SERVICE });
		expect(sentAt(fetchMock)).toMatchObject({
			url: `/erp-item/items/${ITEM}`,
			method: 'PATCH',
			body: { doctorServiceId: SERVICE }
		});
		fetchMock = answer(200, ok(row({ archivedAt: '2026-11-29T00:00:00.000Z' })));
		expect(await archiveTillItem(ITEM)).toMatchObject({ archivedAt: '2026-11-29T00:00:00.000Z' });
		expect(sentAt(fetchMock)).toMatchObject({
			url: `/erp-item/items/${ITEM}`,
			method: 'DELETE',
			body: {}
		});
		fetchMock = answer(200, ok([]));
		expect(await getTillProfileServices()).toEqual([]);
		expect(sentAt(fetchMock).url).toBe('/erp-item/items/profile-services');
		fetchMock = answer(200, ok({ vatExemptions: [], vatRates: { reducedMap: {} } }));
		await getTillItemReference();
		expect(sentAt(fetchMock).url).toBe('/erp-item/items/reference-data');
		fetchMock = answer(200, ok({ vatRate: 0, vatExemption: 7, issuerVatCategory: null }));
		await getTillItemDefaults();
		expect(sentAt(fetchMock).url).toBe('/erp-item/items/defaults');
	});

	it('(negative) U-65.6: an id with a path in it stays one segment of the address; a refusal is an error of the API', async () => {
		const fetchMock = answer(404, { errorCode: 'EC404', errorMessage: 'Not found' });
		await expect(updateTillItem('../issuer', { description: 'x' })).rejects.toBeInstanceOf(
			ApiError
		);
		expect(sentAt(fetchMock).url).toBe('/erp-item/items/..%2Fissuer');
		await expect(archiveTillItem('a/b')).rejects.toBeInstanceOf(ApiError);
		expect(sentAt(fetchMock, 1).url).toBe('/erp-item/items/a%2Fb');
	});

	it('🔴 D-W61-89 · U-65.6: the reads are personal, under `items()` (a write of an item makes them old), the catalogues a key of their own read once; never asked again after a refusal that is an answer', () => {
		for (const [query, key] of [
			[tillItemQuery(ITEM), ['till', 'items', 'one', ITEM]],
			[tillProfileServicesQuery(), ['till', 'items', 'profile-services']],
			[tillItemDefaultsQuery(), ['till', 'items', 'defaults']],
			[tillItemReferenceQuery(), ['till', 'item-reference']]
		] as const) {
			expect(query.queryKey).toEqual(key);
			expect(query.meta).toBe(personalQueryMeta);
			const retry = query.retry as (failures: number, error: unknown) => boolean;
			for (const status of [401, 403, 404])
				expect(retry(0, new ApiError('x', status, '/erp'))).toBe(false);
			expect(retry(0, new ApiError('x', 503, '/erp'))).toBe(true);
		}
		expect(tillItemReferenceQuery().staleTime).toBe(Infinity);
		expect(tillItemQuery(ITEM).staleTime).toBe(0);
	});
});
