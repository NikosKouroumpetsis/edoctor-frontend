import { afterEach, describe, expect, it, vi } from 'vitest';
import { personalQueryMeta } from '$shared/query';
import { getTillItemsCount } from './endpoints';
import { tillItemsCountQuery } from './queries';

/* 🔴 Wave 6.1 · screen 96 (card w61-w11; D-W61-B7): how many active items the doctor has — made-up answers. */

const item = {
	id: '0199a0d0-0000-7000-8000-0000000000c1',
	code: 'visit',
	description: 'Ιατρική επίσκεψη',
	type: 'service',
	measurementUnit: 1,
	totalAmountInCents: 6000,
	vatRate: 0,
	vatExemption: 7,
	archivedAt: null
};

function answer(data: unknown) {
	const fetchMock = vi.fn(
		async () =>
			new Response(JSON.stringify({ status: 'success', message: '', data }), { status: 200 })
	);
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('🔴 D-W61-B7 · «Είδη και τιμές» of the first set-up (wave 6.1, screen 96)', () => {
	it('one row asked, the server’s count read — `GET` alone', async () => {
		const fetchMock = answer({ rows: [item], total: 7 });
		expect(await getTillItemsCount()).toBe(7);
		const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
		const address = new URL(url);
		expect(address.pathname.replace(/^\/api\/v1/u, '')).toBe('/erp-item/items');
		expect(Object.fromEntries(address.searchParams)).toEqual({ limit: '1' });
		expect(init.method).toBe('GET');
	});

	it('U-65.6 (negative): a count that is no whole number counts what was answered; none is 0', async () => {
		answer({ rows: [item], total: 'many' });
		expect(await getTillItemsCount()).toBe(1);
		answer({ rows: [], total: 0 });
		expect(await getTillItemsCount()).toBe(0);
		answer(null);
		expect(await getTillItemsCount()).toBe(0);
	});

	it('under the items’ root (a write of an item reads it again), personal, read again at the front', () => {
		const options = tillItemsCountQuery();
		expect(options.queryKey).toEqual(['till', 'items', 'count']);
		expect(options.meta).toEqual(personalQueryMeta);
		expect(options.refetchOnWindowFocus).toBe('always');
	});
});
