import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import { getTillItems, getTillUnlinkedServices, restoreTillItem, seedTillItems } from './endpoints';
import {
	mapTillItem,
	mapTillItemsPage,
	mapTillItemsSeeded,
	mapTillUnlinkedServices,
	mergeTillItems
} from './map';
import { tillItemsQuery, tillUnlinkedServicesQuery } from './queries';

// Made-up items and services (ids of the server's shape, tied to no doctor; `w61-b7` «Σχήματα»).
const VISIT = '0199a0d0-0000-7000-8000-00000000a001';
const GOODS = '0199a0d0-0000-7000-8000-00000000a002';
const SERVICE = '0199a0d0-0000-7000-8000-00000000c001';
const OTHER_SERVICE = '0199a0d0-0000-7000-8000-00000000c003';

/** One row as the wire may bring it — of the contract's shape, or broken on purpose (the mapper's negatives). */
const row = (id: string, extra: Record<string, unknown> = {}): never =>
	({
		id,
		description: 'Ιατρική επίσκεψη',
		measurementUnit: 'piece',
		type: 'service',
		vatRate: 0,
		vatExemption: 7,
		netAmountInCents: 4000,
		roundingDifference: 0,
		productType: 0,
		maxSellingPriceInCents: null,
		maxSellingQuantity: null,
		netAmount: 40,
		vatAmountInCents: 0,
		vatAmount: 0,
		totalAmountInCents: 4000,
		totalAmount: 40,
		archivedAt: null,
		createdAt: '2026-11-01T10:00:00.000Z',
		updatedAt: '2026-11-27T10:00:00.000Z',
		doctorService: { id: SERVICE, title: 'Απλή επίσκεψη', priceInCents: 6000 },
		...extra
	}) as never;

/** A made-up item id of the server's shape, the n-th. */
const idOf = (index: number) =>
	`0199a0d0-0000-7000-8000-${String(100000 + index).padStart(12, '0')}`;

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
		body: init.body ? JSON.parse(String(init.body)) : undefined
	};
};

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('the doctor’s items (wave 6.1 · screen 104, D-W61-72 / 73)', () => {
	it('🔴 D-W61-72 · U-65.6: one item field by field — its description, its type, its rate and the article 22’s exemption, its FINAL price in cents, the service of the profile it is tied to (id and title); no net amount, no unit, no price of the service', () => {
		expect(mapTillItem(row(VISIT))).toEqual({
			id: VISIT,
			description: 'Ιατρική επίσκεψη',
			type: 'service',
			vatRate: 0,
			article22: true,
			totalInCents: 4000,
			archivedAt: null,
			profileService: { id: SERVICE, title: 'Απλή επίσκεψη' }
		});
		const goods = mapTillItem(
			row(GOODS, {
				description: 'Ιατρικά αναλώσιμα',
				type: 'good',
				vatRate: 24,
				vatExemption: null,
				totalAmountInCents: 1860,
				archivedAt: '2026-10-29T08:00:00.000Z',
				doctorService: null
			})
		);
		expect(goods).toMatchObject({
			type: 'good',
			vatRate: 24,
			article22: false,
			totalInCents: 1860,
			archivedAt: '2026-10-29T08:00:00.000Z',
			profileService: null
		});
		for (const key of ['netAmountInCents', 'measurementUnit', 'priceInCents', 'vatExemption']) {
			expect(Object.keys(goods ?? {}), key).not.toContain(key);
		}
		expect(mapTillItem(row(GOODS, { type: 'product' }))?.type).toBe('product');
	});

	it('🔴 D-W61-79: the article 22 only with BOTH the rate 0 and the exemption 7 — another exemption, or 7 with a rate, is not it', () => {
		expect(mapTillItem(row(VISIT, { vatExemption: 3 }))?.article22).toBe(false);
		expect(mapTillItem(row(VISIT, { vatRate: 24, vatExemption: 7 }))?.article22).toBe(false);
		expect(mapTillItem(row(VISIT, { vatExemption: '7' }))?.article22).toBe(false);
	});

	it('(negative) U-65.6: no id of the server’s, no description, an unknown type, a rate or a price out of bounds — no item; a broken service none; a broken archive date none; markup is kept as text', () => {
		expect(mapTillItem(null)).toBeNull();
		expect(mapTillItem(row('7'))).toBeNull();
		expect(mapTillItem(row(VISIT, { description: '  ' }))).toBeNull();
		expect(mapTillItem(row(VISIT, { description: 'Α'.repeat(501) }))).toBeNull();
		expect(mapTillItem(row(VISIT, { type: 'gift' }))).toBeNull();
		for (const vatRate of [-1, 101, '24', null, Number.NaN]) {
			expect(mapTillItem(row(VISIT, { vatRate })), String(vatRate)).toBeNull();
		}
		for (const totalAmountInCents of [-1, 1.5, '4000', null, 2 ** 60]) {
			expect(
				mapTillItem(row(VISIT, { totalAmountInCents })),
				String(totalAmountInCents)
			).toBeNull();
		}
		for (const doctorService of [
			{ id: 'x', title: 'Απλή επίσκεψη' },
			{ id: SERVICE, title: ' ' },
			{ id: SERVICE },
			'Απλή επίσκεψη',
			[SERVICE]
		]) {
			expect(mapTillItem(row(VISIT, { doctorService }))?.profileService).toBeNull();
		}
		expect(mapTillItem(row(VISIT, { archivedAt: 'not a date' }))?.archivedAt).toBeNull();
		expect(
			mapTillItem(row(VISIT, { description: '<img src=x onerror=alert(1)>' }))?.description
		).toBe('<img src=x onerror=alert(1)>');
		expect(mapTillItem(row(VISIT, { totalAmountInCents: 0 }))?.totalInCents).toBe(0);
	});

	it('one page in the server’s order — each item once, a broken row none, the server’s count; a broken answer empty', () => {
		expect(
			mapTillItemsPage({ rows: [row(VISIT), row('x'), row(GOODS), row(VISIT)], total: 9 } as never)
		).toEqual({
			items: [mapTillItem(row(VISIT)), mapTillItem(row(GOODS))],
			total: 9
		});
		expect(mapTillItemsPage(null)).toEqual({ items: [], total: 0 });
		expect(mapTillItemsPage({ rows: 'x', total: -1 } as never)).toEqual({ items: [], total: 0 });
		const visit = mapTillItem(row(VISIT));
		expect(mergeTillItems(visit ? [visit] : [], [null, mapTillItem(row(VISIT))])).toEqual([visit]);
	});

	it('🔴 D-W61-74: the services of the profile without an item, in the profile’s order — each once, a broken row none', () => {
		expect(
			mapTillUnlinkedServices([
				{ id: OTHER_SERVICE, title: 'Βεβαίωση υγείας', priceInCents: 3500 },
				{ id: 'x', title: 'Σπασμένη' },
				{ id: SERVICE, title: 'Holter ρυθμού', priceInCents: 9500 },
				{ id: OTHER_SERVICE, title: 'Διπλή', priceInCents: 1 }
			] as never)
		).toEqual([
			{ id: OTHER_SERVICE, title: 'Βεβαίωση υγείας' },
			{ id: SERVICE, title: 'Holter ρυθμού' }
		]);
		expect(mapTillUnlinkedServices(null)).toEqual([]);
		expect(mapTillUnlinkedServices({} as never)).toEqual([]);
	});

	it('🔴 D-W61-7A: «Έτοιμα είδη» — how many it made (7 · 0); a broken count is 0', () => {
		expect(mapTillItemsSeeded({ createdItems: 7, skipped: 0 })).toBe(7);
		expect(mapTillItemsSeeded({ createdItems: 0, skipped: 7 })).toBe(0);
		for (const createdItems of [-1, 1.5, '7', 101]) {
			expect(mapTillItemsSeeded({ createdItems } as never), String(createdItems)).toBe(0);
		}
		expect(mapTillItemsSeeded(null)).toBe(0);
	});

	it('🔴 D-W61-72 · §20.3: the active list — EVERY page (100 a page, `limit`/`offset`) until the server’s count is read, with the cookies; nothing names a doctor, no word of a search is sent', async () => {
		const first = Array.from({ length: 100 }, (_, index) => row(idOf(index)));
		const second = [row(idOf(100)), row(idOf(101))];
		const fetchMock = vi.fn(async (input: string | URL | Request) => {
			const offset = new URL(String(input)).searchParams.get('offset');
			return new Response(
				JSON.stringify(ok({ rows: offset === '0' ? first : second, total: 102, limit: 100 })),
				{ status: 200 }
			);
		});
		vi.stubGlobal('fetch', fetchMock);
		const items = await getTillItems(false);
		expect(items).toHaveLength(102);
		expect(fetchMock).toHaveBeenCalledTimes(2);
		expect(sentAt(fetchMock, 0)).toEqual({
			url: '/erp-item/items',
			search: { limit: '100', offset: '0' },
			method: 'GET',
			body: undefined
		});
		expect(sentAt(fetchMock, 1).search).toEqual({ limit: '100', offset: '100' });
		const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
		expect(init.credentials).toBe('include');
	});

	it('🔴 D-W61-73: the archived list (`archived=true`), one page when the count is read; a refusal is an error of the API', async () => {
		const fetchMock = answer(
			200,
			ok({ rows: [row(VISIT, { archivedAt: '2026-10-29T08:00:00.000Z' })], total: 1 })
		);
		expect((await getTillItems(true)).map((item) => item.archivedAt)).toEqual([
			'2026-10-29T08:00:00.000Z'
		]);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(sentAt(fetchMock).search).toEqual({ archived: 'true', limit: '100', offset: '0' });
		answer(403, { errorCode: 'EC403', errorMessage: 'Forbidden' });
		await expect(getTillItems(false)).rejects.toBeInstanceOf(ApiError);
	});

	it('(negative) U-65.6: a broken `total` never reads on and on — an empty page stops it, and 20 pages at most', async () => {
		let fetchMock = answer(200, ok({ rows: [], total: 5000 }));
		expect(await getTillItems(false)).toEqual([]);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		let page = 0;
		fetchMock = vi.fn(async () => {
			page += 1;
			const rows = Array.from({ length: 100 }, (_, index) => row(idOf(page * 100 + index)));
			return new Response(JSON.stringify(ok({ rows, total: 1_000_000 })), { status: 200 });
		});
		vi.stubGlobal('fetch', fetchMock);
		expect(await getTillItems(false)).toHaveLength(2000);
		expect(fetchMock).toHaveBeenCalledTimes(20);
	});

	it('🔴 D-W61-74: the services without an item — their own address, with the cookies, nothing names a doctor', async () => {
		const fetchMock = answer(
			200,
			ok([{ id: SERVICE, title: 'Holter ρυθμού', priceInCents: 9500 }])
		);
		expect(await getTillUnlinkedServices()).toEqual([{ id: SERVICE, title: 'Holter ρυθμού' }]);
		expect(sentAt(fetchMock)).toEqual({
			url: '/erp-item/items/services-without-item',
			search: {},
			method: 'GET',
			body: undefined
		});
	});

	it('🔴 D-W61-73 / 7A: each write by its method, address and body — `restore` and `seed-defaults` with `{}`', async () => {
		let fetchMock = answer(200, ok(row(VISIT, { doctorService: null })));
		expect(await restoreTillItem(VISIT)).toMatchObject({ id: VISIT, profileService: null });
		expect(sentAt(fetchMock)).toEqual({
			url: `/erp-item/items/${VISIT}/restore`,
			search: {},
			method: 'POST',
			body: {}
		});
		fetchMock = answer(200, ok({ createdItems: 7, skipped: 0 }));
		expect(await seedTillItems()).toBe(7);
		expect(sentAt(fetchMock)).toEqual({
			url: '/erp-item/items/actions/seed-defaults',
			search: {},
			method: 'POST',
			body: {}
		});
	});

	it('(negative) U-65.6: an id with a path in it stays one segment of the address', async () => {
		const fetchMock = answer(404, { errorCode: 'EC404', errorMessage: 'Not found' });
		await expect(restoreTillItem('../issuer')).rejects.toBeInstanceOf(ApiError);
		expect(sentAt(fetchMock).url).toBe('/erp-item/items/..%2Fissuer/restore');
	});

	it('🔴 D-W61-72 · U-65.6: the reads are personal (gone at a sign-out), under the till’s one root and its `items` (one write makes them all old), never asked again after a refusal that is an answer', () => {
		for (const [query, key] of [
			[tillItemsQuery(false), ['till', 'items', 'active']],
			[tillItemsQuery(true), ['till', 'items', 'archived']],
			[tillUnlinkedServicesQuery(), ['till', 'items', 'unlinked']]
		] as const) {
			expect(query.queryKey).toEqual(key);
			expect(query.meta).toBe(personalQueryMeta);
			expect(query.refetchOnWindowFocus).toBe(false);
			const retry = query.retry as (failures: number, error: unknown) => boolean;
			for (const status of [401, 403, 404])
				expect(retry(0, new ApiError('x', status, '/erp'))).toBe(false);
			expect(retry(0, new ApiError('x', 503, '/erp'))).toBe(true);
			expect(retry(1, new ApiError('x', 503, '/erp'))).toBe(false);
		}
	});
});
