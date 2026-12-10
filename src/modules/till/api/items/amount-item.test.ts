import { afterEach, describe, expect, it, vi } from 'vitest';
import { personalQueryMeta } from '$shared/query';
import { getTillAmountItem, saveTillAmountItem } from './endpoints';
import { mapTillAmountItem } from './map';
import { tillAmountItemQuery } from './queries';

const ITEM = '0199a0d0-0000-7000-8000-00000000a009';

const row = (extra: Record<string, unknown> = {}) => ({
	id: ITEM,
	description: 'Ιατρική επίσκεψη',
	measurementUnit: 'piece',
	type: 'service',
	vatRate: 0,
	vatExemption: 7,
	netAmountInCents: 4000,
	totalAmountInCents: 4000,
	archivedAt: null,
	doctorService: null,
	...extra
});

type Call = { method: string; path: string; body: unknown };

function serve(data: unknown) {
	const calls: Call[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			calls.push({
				method: init?.method ?? 'GET',
				path: new URL(String(input)).pathname.replace(/^\/api\/v1/u, ''),
				body: init?.body ? JSON.parse(String(init.body)) : undefined
			});
			return new Response(JSON.stringify({ status: 'success', message: '', data }), {
				status: 200
			});
		})
	);
	return calls;
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('🔴 D-W62-70 · D-W62-78 · «είδος για το Ποσό» (wave 6.2, card w62-w7, screen 108)', () => {
	it('D-W62-70: the item and where it comes from — `SAVED`, `FIRST_SERVICE` — field by field as the list shows it', () => {
		expect(mapTillAmountItem({ item: row(), source: 'SAVED' } as never)).toEqual({
			item: {
				id: ITEM,
				description: 'Ιατρική επίσκεψη',
				type: 'service',
				vatRate: 0,
				article22: true,
				totalInCents: 4000,
				archivedAt: null,
				profileService: null
			},
			source: 'SAVED'
		});
		expect(mapTillAmountItem({ item: row(), source: 'FIRST_SERVICE' } as never).source).toBe(
			'FIRST_SERVICE'
		);
	});

	it('D-W62-70 (negative): none, an archived item, a broken one, a source the contract does not name — `NONE` with no item', () => {
		for (const view of [
			{ item: null, source: 'NONE' },
			{ item: row({ archivedAt: '2026-11-30T10:00:00.000Z' }), source: 'SAVED' },
			{ item: row({ id: 'x' }), source: 'SAVED' },
			{ item: row(), source: 'ANY' },
			null,
			'Ιατρική επίσκεψη'
		]) {
			expect(mapTillAmountItem(view as never), JSON.stringify(view)).toEqual({
				item: null,
				source: 'NONE'
			});
		}
	});

	it('D-W62-75: read with a `GET` alone, personal, under the items’ root (a write of an item reads it again)', async () => {
		const calls = serve({ item: row(), source: 'FIRST_SERVICE' });
		expect((await getTillAmountItem()).item?.id).toBe(ITEM);
		expect(calls).toEqual([
			{ method: 'GET', path: '/erp-item/items/amount-item', body: undefined }
		]);
		const options = tillAmountItemQuery();
		expect(options.queryKey).toEqual(['till', 'items', 'amount-item']);
		expect(options.meta).toEqual(personalQueryMeta);
	});

	it('🔴 D-W62-78 «Να ανοίγει πάντα με αυτό το είδος»: `PUT …/amount-item` with `{ itemId }` alone — nothing that names a doctor', async () => {
		const calls = serve({ item: row(), source: 'SAVED' });
		expect(await saveTillAmountItem(ITEM)).toEqual(expect.objectContaining({ source: 'SAVED' }));
		expect(calls).toEqual([
			{ method: 'PUT', path: '/erp-item/items/amount-item', body: { itemId: ITEM } }
		]);
	});
});
