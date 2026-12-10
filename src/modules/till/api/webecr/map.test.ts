import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/svelte-query';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import {
	activateTillWebEcrTerminal,
	getTillWebEcrDoctorTerminals,
	getTillWebEcrRoutes,
	getTillWebEcrTerminal,
	linkTillWebEcrOffice,
	registerTillWebEcrTerminal,
	removeTillWebEcrTerminal,
	unlinkTillWebEcrOffice,
	updateTillWebEcrTerminal
} from './endpoints';
import {
	mapTillWebEcrRoutes,
	mapTillWebEcrTerminal,
	mapTillWebEcrTerminalList,
	toTillWebEcrCreateBody,
	toTillWebEcrUpdateBody
} from './map';
import {
	tillWebEcrDoctorTerminalsQuery,
	tillWebEcrRoutesQuery,
	tillWebEcrTerminalQuery
} from './queries';

/*
 * 🔴 Wave 6.2 · screen 122 «Τερματικό WebECR» (card w62-w3; D-W62-30 … 3A, `w62-b3` §4 / §5): the banks, one terminal, the
 * doctor's list and every write — made-up answers of the contract's shape, ids tied to no doctor, synthetic TIDs, names and
 * codes (the seed's of `w62-b3` §7, none of a person).
 */

const TERMINAL_ID = '0199a0d0-0000-7000-8000-0000000000e3';
const SEAT = '0199a0d0-0000-7000-8000-0000000000f1';
const GLYFADA = '0199a0d0-0000-7000-8000-0000000000f3';
const STATION = '0199a0d0-0000-7000-8000-0000000000a1';
const CODE = 'K7Q2-9XPM';

/** `w62-b3` §4's own example: «Γραφείο», in the seat and the third office, IRIS of the third only through it. */
const DETAIL = (extra: Record<string, unknown> = {}) => ({
	id: TERMINAL_ID,
	doctorId: '0199a0d0-0000-7000-8000-0000000000d1',
	nspType: 'mellon',
	acquirerType: 'nbg',
	bankTerminalId: 'SEEDBANK0003',
	internalTerminalId: 'SEEDINT0101',
	apiKeyMasked: '****9a1f',
	label: 'Γραφείο',
	friendlyName: 'Γραφείο',
	merchant: 'SEED-MERCHANT',
	terminalType: 2,
	isEnabled: true,
	locked: false,
	currentBatchNumber: 1,
	isTaCAccepted: true,
	taCAcceptanceDatetime: '2026-12-01T10:00:00.000Z',
	provisioned: true,
	provisionedAt: '2026-12-01T10:00:00.000Z',
	lastProvisionErrorCode: null,
	links: [
		{ officeId: SEAT, stationId: null },
		{ officeId: GLYFADA, stationId: null }
	],
	createdAt: '2026-12-04T10:00:00.000Z',
	updatedAt: '2026-12-04T10:00:00.000Z',
	hasUndecidedPayment: false,
	stopsIrisOfficeIds: [GLYFADA],
	...extra
});

const ok = (data: unknown) => ({ status: 'success', message: '', data });
function answer(...replies: { status: number; body: unknown }[]) {
	const fetchMock = vi.fn(async () => {
		const reply = replies.shift() ?? { status: 500, body: {} };
		return new Response(JSON.stringify(reply.body), { status: reply.status });
	});
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}
const sent = (fetchMock: ReturnType<typeof vi.fn>, call = 0) => {
	const [url, init] = fetchMock.mock.calls[call] as unknown as [string, RequestInit];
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

describe('🔴 D-W62-3A · the banks the environment routes (wave 6.2, screen 122)', () => {
	it('🔴 D-W62-3A: each a known network and bank, in the server’s order; a bank twice is the first one’s', () => {
		expect(
			mapTillWebEcrRoutes([
				{ nspType: 'mellon', acquirerType: 'nexi' },
				{ nspType: 'mellon', acquirerType: 'nbg' },
				{ nspType: 'euronet', acquirerType: 'nbg' },
				{ nspType: 'euronet', acquirerType: 'euronet' }
			] as never)
		).toEqual([
			{ nsp: 'mellon', acquirer: 'nexi' },
			{ nsp: 'mellon', acquirer: 'nbg' },
			{ nsp: 'euronet', acquirer: 'euronet' }
		]);
	});

	it('U-65.6 (negative): an unknown network or bank, a missing field, a broken answer — none', () => {
		expect(
			mapTillWebEcrRoutes([
				{ nspType: 'paypal', acquirerType: 'nbg' },
				{ nspType: 'mellon', acquirerType: 'revolut' },
				{ nspType: 'mellon' },
				null,
				'mellon'
			] as never)
		).toEqual([]);
		for (const broken of [null, undefined, 'x', { routes: [] }]) {
			expect(mapTillWebEcrRoutes(broken as never)).toEqual([]);
		}
	});

	it('🔴 D-W62-3A: `GET …/doctor/webecr-terminals/routes` with the cookies, nothing in the request names a doctor; its own key, personal', async () => {
		const fetchMock = answer({
			status: 200,
			body: ok([{ nspType: 'mellon', acquirerType: 'mellon' }])
		});
		expect(await getTillWebEcrRoutes()).toEqual([{ nsp: 'mellon', acquirer: 'mellon' }]);
		expect(sent(fetchMock)).toEqual({
			url: '/erp-financial-settings/doctor/webecr-terminals/routes',
			search: {},
			method: 'GET',
			body: undefined
		});
		const query = tillWebEcrRoutesQuery();
		expect(query.queryKey).toEqual(['till', 'webecr-routes']);
		expect(query.meta).toBe(personalQueryMeta);
	});
});

describe('🔴 D-W62-38 · one terminal as its page reads it (wave 6.2, screen 122)', () => {
	it('🔴 D-W62-38 · U-169: its name, bank, network, TID, state, the day it was activated, the merchant, the offices it shows in, `hasUndecidedPayment`, `stopsIrisOfficeIds` — no key’s mask, internal id, batch or terms kept', () => {
		const facts = mapTillWebEcrTerminal(DETAIL() as never);
		expect(facts).toEqual({
			id: TERMINAL_ID,
			name: 'Γραφείο',
			nsp: 'mellon',
			acquirer: 'nbg',
			tid: 'SEEDBANK0003',
			state: 'active',
			activatedAt: '2026-12-01T10:00:00.000Z',
			merchant: 'SEED-MERCHANT',
			officeIds: [SEAT, GLYFADA],
			hasUndecidedPayment: false,
			stopsIrisOfficeIds: [GLYFADA]
		});
		expect(JSON.stringify(facts)).not.toMatch(/9a1f|SEEDINT0101|currentBatch|TaC/u);
	});

	// D-W62-3C (round 2 of card w62-w3): the name is ONLY the doctor's `label`; the bank's `friendlyName` is never one.
	it('🔴 D-W62-38 · D-W62-3C: waiting (no `provisionedAt`), off (activated, switched off); the doctor’s name, else none (the bank’s never); a station’s link is no office', () => {
		expect(
			mapTillWebEcrTerminal(
				DETAIL({ provisioned: false, provisionedAt: null, merchant: null }) as never
			)
		).toMatchObject({ state: 'waiting', activatedAt: null, merchant: null });
		expect(mapTillWebEcrTerminal(DETAIL({ isEnabled: false }) as never)?.state).toBe('off');
		expect(
			mapTillWebEcrTerminal(DETAIL({ label: 'Ρεσεψιόν', friendlyName: 'POS 1' }) as never)?.name
		).toBe('Ρεσεψιόν');
		expect(
			mapTillWebEcrTerminal(DETAIL({ label: null, friendlyName: 'POS 1' }) as never)?.name
		).toBeNull();
		expect(
			mapTillWebEcrTerminal(DETAIL({ label: '   ', friendlyName: 'POS 1' }) as never)?.name
		).toBeNull();
		expect(
			mapTillWebEcrTerminal(DETAIL({ label: '  ', friendlyName: null }) as never)?.name
		).toBeNull();
		expect(
			mapTillWebEcrTerminal(
				DETAIL({
					links: [
						{ officeId: SEAT, stationId: STATION },
						{ officeId: GLYFADA, stationId: null },
						{ officeId: GLYFADA, stationId: null }
					]
				}) as never
			)?.officeIds
		).toEqual([GLYFADA]);
	});

	it('U-65.6 (negative): no uuid, no TID, a TID past 64, booleans only as booleans, markup kept as text, a broken answer — none or the safe fact', () => {
		expect(mapTillWebEcrTerminal(DETAIL({ id: 'x' }) as never)).toBeNull();
		expect(mapTillWebEcrTerminal(DETAIL({ bankTerminalId: '' }) as never)).toBeNull();
		expect(mapTillWebEcrTerminal(DETAIL({ bankTerminalId: '1'.repeat(65) }) as never)).toBeNull();
		expect(mapTillWebEcrTerminal(DETAIL({ bankTerminalId: 'TID-OLD' }) as never)?.tid).toBe(
			'TID-OLD'
		);
		const odd = mapTillWebEcrTerminal(
			DETAIL({
				acquirerType: 'revolut',
				nspType: 'paypal',
				label: '<img src=x onerror=alert(1)>',
				isEnabled: 'true',
				hasUndecidedPayment: 'true',
				stopsIrisOfficeIds: ['x', GLYFADA, GLYFADA],
				provisionedAt: 'not a date'
			}) as never
		);
		expect(odd).toMatchObject({
			acquirer: null,
			nsp: null,
			name: '<img src=x onerror=alert(1)>',
			state: 'waiting',
			hasUndecidedPayment: false,
			stopsIrisOfficeIds: [GLYFADA]
		});
		for (const broken of [null, undefined, 'x', []]) {
			expect(mapTillWebEcrTerminal(broken as never)).toBeNull();
		}
		expect(
			mapTillWebEcrTerminalList([DETAIL(), DETAIL(), DETAIL({ id: 'x' }), 'x'] as never)
		).toHaveLength(1);
		expect(mapTillWebEcrTerminalList({ rows: [] } as never)).toEqual([]);
	});

	it('🔴 D-W62-38: `GET …/webecr-terminals/<id>` (escaped) and the doctor’s list without an office; under `terminals()`, personal, never again after a refusal that is an answer', async () => {
		let fetchMock = answer({ status: 200, body: ok(DETAIL()) });
		expect((await getTillWebEcrTerminal('../../x'))?.id).toBe(TERMINAL_ID);
		expect(sent(fetchMock).url).toBe('/erp-financial-settings/doctor/webecr-terminals/..%2F..%2Fx');
		fetchMock = answer({ status: 200, body: ok([DETAIL()]) });
		expect(await getTillWebEcrDoctorTerminals()).toHaveLength(1);
		expect(sent(fetchMock)).toMatchObject({
			url: '/erp-financial-settings/doctor/webecr-terminals',
			search: {}
		});
		const one = tillWebEcrTerminalQuery(TERMINAL_ID);
		expect(one.queryKey).toEqual(['till', 'terminals', 'webecr-one', TERMINAL_ID]);
		expect(tillWebEcrDoctorTerminalsQuery().queryKey).toEqual(['till', 'terminals', 'webecr-all']);
		for (const query of [one, tillWebEcrDoctorTerminalsQuery()]) {
			expect(query.meta).toBe(personalQueryMeta);
			const retry = query.retry as (failures: number, error: unknown) => boolean;
			for (const status of [401, 403, 404]) {
				expect(retry(0, new ApiError('x', status, '/erp'))).toBe(false);
			}
			expect(retry(0, new ApiError('x', 500, '/erp'))).toBe(true);
			expect(retry(1, new ApiError('x', 500, '/erp'))).toBe(false);
		}
	});
});

describe('🔴 D-W62-30 … 35 · the writes of a terminal (wave 6.2, screen 122)', () => {
	it('🔴 D-W62-30 / 32: a new one — its office, the bank’s pair, the TID as written, its name or `null`; never a `tenantUserId`', async () => {
		expect(
			toTillWebEcrCreateBody({
				officeId: SEAT,
				route: { nsp: 'mellon', acquirer: 'nbg' },
				tid: 'AB12',
				name: null
			})
		).toEqual({
			officeId: SEAT,
			nspType: 'mellon',
			acquirerType: 'nbg',
			bankTerminalId: 'AB12',
			label: null
		});
		const fetchMock = answer({ status: 201, body: ok(DETAIL({ provisionedAt: null })) });
		const made = await registerTillWebEcrTerminal({
			officeId: SEAT,
			route: { nsp: 'mellon', acquirer: 'nbg' },
			tid: 'SEEDBANK0003',
			name: 'Γραφείο'
		});
		expect(made?.state).toBe('waiting');
		expect(sent(fetchMock)).toEqual({
			url: '/erp-financial-settings/doctor/webecr-terminals',
			search: {},
			method: 'POST',
			body: {
				officeId: SEAT,
				nspType: 'mellon',
				acquirerType: 'nbg',
				bankTerminalId: 'SEEDBANK0003',
				label: 'Γραφείο'
			}
		});
	});

	it('🔴 D-W62-31 / 32: a change sends ONLY what changed — the name (`null` none), the switch, the bank’s pair together, the TID', async () => {
		expect(toTillWebEcrUpdateBody({ name: null })).toEqual({ label: null });
		expect(toTillWebEcrUpdateBody({ isEnabled: false })).toEqual({ isEnabled: false });
		expect(toTillWebEcrUpdateBody({ route: { nsp: 'euronet', acquirer: 'euronet' } })).toEqual({
			nspType: 'euronet',
			acquirerType: 'euronet'
		});
		expect(toTillWebEcrUpdateBody({ tid: 'AB12' })).toEqual({ bankTerminalId: 'AB12' });
		const fetchMock = answer({ status: 200, body: ok(DETAIL()) });
		await updateTillWebEcrTerminal(TERMINAL_ID, { name: 'Ρεσεψιόν' });
		expect(sent(fetchMock)).toEqual({
			url: `/erp-financial-settings/doctor/webecr-terminals/${TERMINAL_ID}`,
			search: {},
			method: 'PATCH',
			body: { label: 'Ρεσεψιόν' }
		});
	});

	it('🔴 D-W62-39: the code the terminal printed in the `provision` body ONLY — never in the address, its search or a header', async () => {
		const fetchMock = answer({ status: 200, body: ok(DETAIL()) });
		expect((await activateTillWebEcrTerminal(TERMINAL_ID, CODE))?.state).toBe('active');
		const call = sent(fetchMock);
		expect(call).toEqual({
			url: `/erp-financial-settings/doctor/webecr-terminals/${TERMINAL_ID}/provision`,
			search: {},
			method: 'POST',
			body: { authCode: CODE }
		});
		const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).not.toContain(CODE);
		expect(JSON.stringify(init.headers)).not.toContain(CODE);
	});

	it('🔴 D-W62-33 / 34 / 35: an office in (`POST …/links`) and out (`DELETE …/links`, its body), the removal (`DELETE`, an empty body)', async () => {
		let fetchMock = answer({ status: 200, body: ok(DETAIL()) });
		await linkTillWebEcrOffice(TERMINAL_ID, GLYFADA);
		expect(sent(fetchMock)).toMatchObject({
			url: `/erp-financial-settings/doctor/webecr-terminals/${TERMINAL_ID}/links`,
			method: 'POST',
			body: { officeId: GLYFADA }
		});
		fetchMock = answer({ status: 200, body: ok(DETAIL({ irisStoppedOfficeIds: [GLYFADA] })) });
		await unlinkTillWebEcrOffice(TERMINAL_ID, GLYFADA);
		expect(sent(fetchMock)).toMatchObject({
			url: `/erp-financial-settings/doctor/webecr-terminals/${TERMINAL_ID}/links`,
			method: 'DELETE',
			body: { officeId: GLYFADA }
		});
		fetchMock = answer({ status: 200, body: ok(DETAIL()) });
		await removeTillWebEcrTerminal(TERMINAL_ID);
		expect(sent(fetchMock)).toMatchObject({
			url: `/erp-financial-settings/doctor/webecr-terminals/${TERMINAL_ID}`,
			method: 'DELETE',
			body: {}
		});
	});

	it('🔴 D-W62-39 (negative): a refused activation carries no code of its own — and nothing of it reaches the query cache', async () => {
		answer({
			status: 422,
			body: { errorCode: 'EC422', errorMessage: 'Validation Error: WEBECR_INVALID_AUTH_CODE' }
		});
		const error = await activateTillWebEcrTerminal(TERMINAL_ID, CODE).catch((caught) => caught);
		expect(error).toBeInstanceOf(ApiError);
		expect(String((error as ApiError).message)).not.toContain(CODE);
		const client = new QueryClient();
		expect(JSON.stringify(client.getQueryCache().getAll())).not.toContain(CODE);
		expect(client.getMutationCache().getAll()).toEqual([]);
	});
});
