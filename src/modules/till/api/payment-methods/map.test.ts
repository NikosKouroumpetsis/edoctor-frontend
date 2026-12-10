import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import {
	getTillOfficeMenu,
	getTillOfficeMenusOfOffices,
	getTillPaymentMethodsOfOffices,
	setTillPaymentMethods
} from './endpoints';
import {
	mapTillOfficeMenu,
	mapTillPaymentMethods,
	mapTillPaymentMethodsList,
	toTillPaymentMethodsBody
} from './map';
import { tillOfficeMenuQuery, tillOfficeMenusQuery, tillPaymentMethodsQuery } from './queries';

/*
 * 🔴 Wave 6.1 · screen 97 (card w61-w10; D-W61-A2, D-W61-AG, `w61-b10` §3): an office's menu of payment and what the profile
 * declares — made-up rows of the contract's shape (`ErpPaymentMethodSettingsReadView`), ids tied to no doctor.
 */

const OFFICE = '0199a0d0-0000-7000-8000-0000000000b1';
const SECOND = '0199a0d0-0000-7000-8000-0000000000b2';
const row = (method: string, extra: Record<string, unknown> = {}) => ({
	id: '0199a0d0-0000-7000-8000-0000000000e1',
	officeId: OFFICE,
	method,
	provider: null,
	priority: 1,
	enabled: true,
	createdAt: '2026-11-01T10:00:00.000Z',
	updatedAt: '2026-11-27T10:00:00.000Z',
	...extra
});

function answer(status: number, body: unknown) {
	const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}
const ok = (data: unknown) => ({ status: 'success', message: '', data });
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

describe('🔴 D-W61-A2 · an office’s menu of payment (wave 6.1, screen 97)', () => {
	it('🔴 D-W61-A2 · U-65.6: the stored rows field by field (no id, no office, no dates) and the ways the profile declares', () => {
		expect(
			mapTillPaymentMethods({
				items: [row('cash'), row('pos', { provider: 'viva', priority: 2, enabled: false })],
				profileMethods: ['cash', 'pos', 'iris']
			} as never)
		).toEqual({
			rows: [
				{ method: 'cash', provider: null, priority: 1, enabled: true },
				{ method: 'pos', provider: 'viva', priority: 2, enabled: false }
			],
			profile: ['cash', 'pos', 'iris']
		});
	});

	it('🔴 D-W61-A2 (negative): an unknown way or provider, a place of 0 or a fraction, a way twice with its provider, a switch that is no boolean — none or off; a broken answer is an empty menu', () => {
		expect(
			mapTillPaymentMethods({
				items: [
					row('bitcoin'),
					row('cash', { priority: 0 }),
					row('check', { priority: 1.5 }),
					row('pos', { provider: 'paypal', priority: 3 }),
					row('cash', { priority: -1, enabled: 'yes' }),
					row('cash', { priority: 4 })
				],
				profileMethods: ['cash', 'cash', 'student-card', '<b>']
			} as never)
		).toEqual({
			rows: [
				{ method: 'pos', provider: null, priority: 3, enabled: true },
				{ method: 'cash', provider: null, priority: -1, enabled: false }
			],
			profile: ['cash']
		});
		expect(mapTillPaymentMethods(null)).toEqual({ rows: [], profile: [] });
		expect(mapTillPaymentMethodsList({ items: 'x' } as never)).toEqual([]);
	});

	// Rewrites «at most 18, each at -1 or 1 … 18» by D-W62-14 (card w62-w1; `w62-b1` §Φρουροί, the orchestrator: 18 ⇒ 19 is
	// one place per pair of the server, `iris-remote` the nineteenth, U-289) — the bound's meaning is the same.
	it('🔴 D-W61-A2 · U-65.6 (negative): the `PUT` body is the office and its rows only — at most 19, each at -1 or 1 … 19, a known way; never a `tenantUserId`', () => {
		const rows = Array.from({ length: 20 }, (_, index) => ({
			method: 'cash' as const,
			provider: null,
			priority: index + 1,
			enabled: true
		}));
		const body = toTillPaymentMethodsBody(OFFICE, [
			{ method: 'cash', provider: null, priority: 0, enabled: true },
			{ method: 'check', provider: null, priority: 20, enabled: true },
			{ method: 'bitcoin' as never, provider: null, priority: 1, enabled: true },
			...rows
		]);
		expect(Object.keys(body)).toEqual(['officeId', 'methods']);
		expect(body.methods).toHaveLength(19);
		expect(body.methods.every((entry) => entry.priority >= 1 && entry.priority <= 19)).toBe(true);
		expect(body.methods.some((entry) => entry.method === 'check')).toBe(false);
	});

	it('🔴 U-289 · D-W62-11: «IRIS από απόσταση» (`iris-remote`) is a way of the menu — read, and sent without a provider', () => {
		expect(
			mapTillPaymentMethods({
				items: [row('iris-remote', { priority: 2 })],
				profileMethods: []
			} as never).rows
		).toEqual([{ method: 'iris-remote', provider: null, priority: 2, enabled: true }]);
		expect(
			toTillPaymentMethodsBody(OFFICE, [
				{ method: 'iris-remote', provider: null, priority: 1, enabled: true }
			]).methods
		).toEqual([{ method: 'iris-remote', provider: null, priority: 1, enabled: true }]);
	});

	it('🔴 D-W61-A3: the menus of several offices — one read each, by its id; a refusal fails the whole; personal, by the offices', async () => {
		const fetchMock = vi.fn(
			async () =>
				new Response(JSON.stringify(ok({ items: [], profileMethods: ['cash'] })), { status: 200 })
		);
		vi.stubGlobal('fetch', fetchMock);
		const menus = await getTillPaymentMethodsOfOffices([OFFICE, SECOND, OFFICE]);
		expect(Object.keys(menus)).toEqual([OFFICE, SECOND]);
		expect(fetchMock).toHaveBeenCalledTimes(2);
		expect(sent(fetchMock)).toEqual({
			url: '/erp-financial-settings/office/payment-methods',
			search: { officeId: OFFICE },
			method: 'GET',
			body: undefined
		});
		answer(403, { errorCode: 'EC403', errorMessage: 'Forbidden' });
		await expect(getTillPaymentMethodsOfOffices([OFFICE])).rejects.toBeInstanceOf(ApiError);
		const query = tillPaymentMethodsQuery([OFFICE, SECOND]);
		expect(query.queryKey).toEqual(['till', 'payment-methods', `${OFFICE},${SECOND}`]);
		expect(query.meta).toBe(personalQueryMeta);
		const retry = query.retry as (failures: number, error: unknown) => boolean;
		for (const status of [401, 403, 404])
			expect(retry(0, new ApiError('x', status, '/erp'))).toBe(false);
	});

	it('🔴 D-W61-AG: «Ολοκλήρωση» — `PUT` with the office and its complete menu, the stored menu answered', async () => {
		const fetchMock = answer(200, ok({ items: [row('cash')] }));
		expect(
			await setTillPaymentMethods(OFFICE, [
				{ method: 'cash', provider: null, priority: 1, enabled: true }
			])
		).toEqual([{ method: 'cash', provider: null, priority: 1, enabled: true }]);
		expect(sent(fetchMock)).toEqual({
			url: '/erp-financial-settings/office/payment-methods',
			search: {},
			method: 'PUT',
			body: {
				officeId: OFFICE,
				methods: [{ method: 'cash', provider: null, priority: 1, enabled: true }]
			}
		});
	});
});

/** An office's bundle of the contract's shape (`w62-b1` §2), only what screen 120 reads filled in. */
const bundle = (office: Record<string, unknown> | null) => ({
	doctor: { esp: null, gsis: null, worldlineDoctor: null },
	office,
	health: null,
	account: { blocked: false }
});
const effective = (
	method: string,
	provider: string | null,
	priority: number,
	enabled: boolean,
	configured: boolean
) => ({ method, provider, priority, enabled, configured });
const terminal = (extra: Record<string, unknown>) => ({
	id: '0199a0d0-0000-7000-8000-0000000000f1',
	doctorId: '0199a0d0-0000-7000-8000-0000000000f2',
	nspType: 'X',
	acquirerType: 'Y',
	bankTerminalId: '16004533',
	internalTerminalId: null,
	apiKeyMasked: '****9a1f',
	label: null,
	friendlyName: null,
	merchant: 'Μ',
	terminalType: null,
	isEnabled: true,
	locked: false,
	currentBatchNumber: null,
	isTaCAccepted: true,
	taCAcceptanceDatetime: null,
	provisioned: true,
	provisionedAt: '2026-11-20T10:00:00.000Z',
	lastProvisionErrorCode: null,
	links: [],
	createdAt: '2026-11-20T10:00:00.000Z',
	updatedAt: '2026-11-20T10:00:00.000Z',
	...extra
});

describe('🔴 D-W62-13 · an office’s menu with `configured`, from its bundle (wave 6.2, screen 120)', () => {
	// D-W62-3C (round 2 of card w62-w3): each WebECR terminal that works by the doctor's name (`label`) and the bank's TID —
	// the bank's `friendlyName` is never a name (it was the first one read); the TID stays for «Τερματικό {TID}».
	it('🔴 D-W62-13 · D-W62-3C · U-169: the menu row by row in the server’s order with `configured`, the WebECR terminals that work by the doctor’s name and the TID — no bank’s name, no key’s mask, no id kept', () => {
		const facts = mapTillOfficeMenu(
			bundle({
				viva: { id: 'v', officeId: OFFICE, tid: '16004533' },
				paymentMethods: [
					effective('cash', null, 1, true, true),
					effective('pos', 'viva', 2, true, true),
					effective('pos', 'webecr', 3, true, true),
					effective('iris-remote', null, -1, true, true)
				],
				webEcrTerminals: [
					terminal({
						friendlyName: 'POS ΤΡΑΠΕΖΑΣ',
						label: '  Ρεσεψιόν ',
						bankTerminalId: '55018801'
					}),
					terminal({ label: 'Γραφείο', bankTerminalId: '55018802' }),
					terminal({ friendlyName: 'POS ΤΡΑΠΕΖΑΣ', bankTerminalId: ' 55018803 ' }),
					terminal({ label: 'Ρεσεψιόν', bankTerminalId: '55018801' }),
					terminal({ label: 'Κλειστό', isEnabled: false }),
					terminal({ label: 'Χωρίς ενεργοποίηση', provisioned: false, provisionedAt: null })
				]
			}) as never
		);
		expect(facts).toEqual({
			rows: [
				{ method: 'cash', provider: null, priority: 1, enabled: true, configured: true },
				{ method: 'pos', provider: 'viva', priority: 2, enabled: true, configured: true },
				{ method: 'pos', provider: 'webecr', priority: 3, enabled: true, configured: true },
				{ method: 'iris-remote', provider: null, priority: -1, enabled: true, configured: true }
			],
			webEcrTerminals: [
				{ name: 'Ρεσεψιόν', tid: '55018801' },
				{ name: 'Γραφείο', tid: '55018802' },
				{ name: null, tid: '55018803' }
			]
		});
		expect(JSON.stringify(facts)).not.toMatch(/16004533|9a1f|0199a0d0|POS ΤΡΑΠΕΖΑΣ/u);
	});

	// D-W62-3C (round 2 of card w62-w3): a name too long or blank leaves the terminal NAMELESS («Τερματικό {TID}»), no
	// longer out; only a terminal without the bank's TID (none, blank, past 64) is none.
	it('U-65.6 · D-W62-3C (negative): a row without `configured` as a boolean, an unknown way, a pair twice — none; a terminal’s name too long or blank — nameless; without a TID — none; no office — an empty menu', () => {
		expect(
			mapTillOfficeMenu(
				bundle({
					paymentMethods: [
						effective('cash', null, 1, true, 'yes' as never),
						{ method: 'deposit', provider: null, priority: 1, enabled: true },
						effective('bitcoin', null, 1, true, true),
						effective('check', null, 2, true, true),
						effective('check', null, 3, false, true)
					],
					webEcrTerminals: [
						terminal({ label: 'Χ'.repeat(121), bankTerminalId: '55018804' }),
						terminal({ friendlyName: '   ', label: '   ', bankTerminalId: '55018805' }),
						terminal({ label: 'Χωρίς TID', bankTerminalId: '   ' }),
						terminal({ label: 'Μακρύ TID', bankTerminalId: '1'.repeat(65) }),
						terminal({ label: 'Όχι κείμενο', bankTerminalId: 55018806 })
					]
				}) as never
			)
		).toEqual({
			rows: [{ method: 'check', provider: null, priority: 2, enabled: true, configured: true }],
			webEcrTerminals: [
				{ name: null, tid: '55018804' },
				{ name: null, tid: '55018805' }
			]
		});
		expect(mapTillOfficeMenu(bundle(null) as never)).toEqual({ rows: [], webEcrTerminals: [] });
		expect(mapTillOfficeMenu(null)).toEqual({ rows: [], webEcrTerminals: [] });
	});

	it('🔴 D-W62-13: ONE read — `GET /erp-financial-settings/bundle?officeId` with the cookies, nothing naming a doctor; under the menus’ root, personal, no retry after an answer', async () => {
		const fetchMock = answer(200, ok(bundle({ paymentMethods: [], webEcrTerminals: [] })));
		expect(await getTillOfficeMenu(OFFICE)).toEqual({ rows: [], webEcrTerminals: [] });
		expect(sent(fetchMock)).toEqual({
			url: '/erp-financial-settings/bundle',
			search: { officeId: OFFICE },
			method: 'GET',
			body: undefined
		});
		const query = tillOfficeMenuQuery(OFFICE);
		expect(query.queryKey).toEqual(['till', 'payment-methods', 'office', OFFICE]);
		expect(query.meta).toBe(personalQueryMeta);
		expect(query.refetchOnWindowFocus).toBe(false);
		const retry = query.retry as (failures: number, error: unknown) => boolean;
		for (const status of [401, 403, 404])
			expect(retry(0, new ApiError('x', status, '/erp'))).toBe(false);
		expect(retry(0, new ApiError('x', 500, '/erp'))).toBe(true);
	});

	it('🔴 D-W62-1A (screen 97): the menus of several offices — one bundle each, by its id, only the rows kept; a refusal fails the whole; under the menus’ root, personal', async () => {
		const fetchMock = vi.fn(
			async () =>
				new Response(
					JSON.stringify(
						ok(
							bundle({
								viva: { id: 'v', officeId: OFFICE, tid: '16004533' },
								paymentMethods: [effective('pos', 'viva', 1, true, false)],
								webEcrTerminals: [terminal({ label: 'Ρεσεψιόν' })]
							})
						)
					),
					{ status: 200 }
				)
		);
		vi.stubGlobal('fetch', fetchMock);
		const menus = await getTillOfficeMenusOfOffices([OFFICE, SECOND, OFFICE]);
		expect(menus).toEqual({
			[OFFICE]: [
				{ method: 'pos', provider: 'viva', priority: 1, enabled: true, configured: false }
			],
			[SECOND]: [{ method: 'pos', provider: 'viva', priority: 1, enabled: true, configured: false }]
		});
		expect(fetchMock).toHaveBeenCalledTimes(2);
		expect(sent(fetchMock, 1)).toEqual({
			url: '/erp-financial-settings/bundle',
			search: { officeId: SECOND },
			method: 'GET',
			body: undefined
		});
		expect(JSON.stringify(menus)).not.toMatch(/16004533|Ρεσεψιόν/u);
		answer(403, { errorCode: 'EC403', errorMessage: 'Forbidden' });
		await expect(getTillOfficeMenusOfOffices([OFFICE])).rejects.toBeInstanceOf(ApiError);
		const query = tillOfficeMenusQuery([OFFICE, SECOND]);
		expect(query.queryKey).toEqual(['till', 'payment-methods', 'offices', `${OFFICE},${SECOND}`]);
		expect(query.meta).toBe(personalQueryMeta);
		const retry = query.retry as (failures: number, error: unknown) => boolean;
		for (const status of [401, 403, 404])
			expect(retry(0, new ApiError('x', status, '/erp'))).toBe(false);
	});
});
