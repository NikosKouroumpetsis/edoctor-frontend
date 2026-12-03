import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import { getTillPaymentMethodsOfOffices, setTillPaymentMethods } from './endpoints';
import { mapTillPaymentMethods, mapTillPaymentMethodsList, toTillPaymentMethodsBody } from './map';
import { tillPaymentMethodsQuery } from './queries';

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

	it('🔴 D-W61-A2 · U-65.6 (negative): the `PUT` body is the office and its rows only — at most 18, each at -1 or 1 … 18, a known way; never a `tenantUserId`', () => {
		const rows = Array.from({ length: 20 }, (_, index) => ({
			method: 'cash' as const,
			provider: null,
			priority: index + 1,
			enabled: true
		}));
		const body = toTillPaymentMethodsBody(OFFICE, [
			{ method: 'cash', provider: null, priority: 0, enabled: true },
			{ method: 'check', provider: null, priority: 19, enabled: true },
			{ method: 'bitcoin' as never, provider: null, priority: 1, enabled: true },
			...rows
		]);
		expect(Object.keys(body)).toEqual(['officeId', 'methods']);
		expect(body.methods).toHaveLength(18);
		expect(body.methods.every((entry) => entry.priority >= 1 && entry.priority <= 18)).toBe(true);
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
