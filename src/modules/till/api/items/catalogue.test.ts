import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import { getTillItemCatalogue, seedTillItems } from './endpoints';
import { mapTillItemCatalogue, toTillItemsSeedBody } from './map';
import { tillItemCatalogueQuery } from './queries';

/*
 * 🔴 Wave 6.1 · screen 97 (card w61-w10; D-W61-A1, `w61-b10` §2): the starter catalogue as it would be born for the doctor and
 * «Έτοιμα είδη» with the doctor's choice — made-up entries of the contract's shape (`ErpItemCatalogueEntryView`).
 */

const entry = (code: string, extra: Record<string, unknown> = {}) => ({
	code,
	description: 'Ιατρική επίσκεψη',
	type: 'service',
	vatRate: 0,
	vatExemption: 7,
	...extra
});

function answer(status: number, body: unknown) {
	const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}
const ok = (data: unknown) => ({ status: 'success', message: '', data });
const sent = (fetchMock: ReturnType<typeof vi.fn>) => {
	const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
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

describe('🔴 D-W61-A1 · the starter catalogue (wave 6.1, screen 97)', () => {
	it('🔴 D-W61-A1 · U-65.6: entry by entry in the server’s order — its code, words, type and VAT; a reason only as a reason', () => {
		expect(
			mapTillItemCatalogue([
				entry('visit'),
				entry('consumables', {
					description: 'Ιατρικά αναλώσιμα',
					type: 'good',
					vatRate: 24,
					vatExemption: null
				})
			] as never)
		).toEqual([
			{
				code: 'visit',
				description: 'Ιατρική επίσκεψη',
				type: 'service',
				vatRate: 0,
				vatExemption: 7
			},
			{
				code: 'consumables',
				description: 'Ιατρικά αναλώσιμα',
				type: 'good',
				vatRate: 24,
				vatExemption: null
			}
		]);
	});

	it('🔴 D-W61-A1 · U-89.1 (negative): an unknown code («Τηλεϊατρική»), a code twice, no words, an unknown type or rate — none; a broken answer is no catalogue', () => {
		expect(
			mapTillItemCatalogue([
				entry('video-call'),
				entry('visit'),
				entry('visit', { description: 'Δεύτερη' }),
				entry('recheck', { description: '   ' }),
				entry('opinion', { type: 'gift' }),
				entry('medical-act', { vatRate: 17 }),
				entry('taxed-service', { vatExemption: 99, vatRate: 0 }),
				'<b>x</b>'
			] as never)
		).toEqual([
			{
				code: 'visit',
				description: 'Ιατρική επίσκεψη',
				type: 'service',
				vatRate: 0,
				vatExemption: 7
			}
		]);
		expect(mapTillItemCatalogue(null)).toEqual([]);
		expect(mapTillItemCatalogue({ rows: [] } as never)).toEqual([]);
		// Markup in the words stays words (the page writes them as text, never HTML).
		expect(
			mapTillItemCatalogue([entry('visit', { description: '<img src=x onerror=1>' })] as never)[0]
				.description
		).toBe('<img src=x onerror=1>');
	});

	it('🔴 D-W61-A1: `GET /erp-item/items/catalogue` with the cookies, nothing naming a doctor; personal, never asked again after a refusal that is an answer', async () => {
		const fetchMock = answer(200, ok([entry('visit')]));
		expect(await getTillItemCatalogue()).toHaveLength(1);
		expect(sent(fetchMock)).toEqual({
			url: '/erp-item/items/catalogue',
			search: {},
			method: 'GET',
			body: undefined
		});
		const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
		expect(init.credentials).toBe('include');
		const query = tillItemCatalogueQuery();
		expect(query.queryKey).toEqual(['till', 'items', 'catalogue']);
		expect(query.meta).toBe(personalQueryMeta);
		const retry = query.retry as (failures: number, error: unknown) => boolean;
		for (const status of [401, 403, 404])
			expect(retry(0, new ApiError('x', status, '/erp'))).toBe(false);
	});
});

describe('🔴 D-W61-A1 · «Έτοιμα είδη» with the doctor’s choice (wave 6.1, screen 97)', () => {
	it('🔴 D-W61-7A · D-W61-A1: nothing chosen ⇒ `{}` (the 104’s button, as before); codes and prices ⇒ both, prices in cents', async () => {
		expect(toTillItemsSeedBody()).toEqual({});
		let fetchMock = answer(200, ok({ createdItems: 6, skipped: 0 }));
		expect(await seedTillItems()).toBe(6);
		expect(sent(fetchMock).body).toEqual({});
		fetchMock = answer(200, ok({ createdItems: 3, skipped: 0 }));
		expect(
			await seedTillItems({
				codes: ['visit', 'recheck', 'consumables'],
				prices: [{ code: 'visit', totalInCents: 6000 }]
			})
		).toBe(3);
		expect(sent(fetchMock)).toEqual({
			url: '/erp-item/items/actions/seed-defaults',
			search: {},
			method: 'POST',
			body: {
				codes: ['visit', 'recheck', 'consumables'],
				prices: [{ code: 'visit', totalAmountInCents: 6000 }]
			}
		});
	});

	it('🔴 D-W61-A1 (negative): a code outside the catalogue or twice, a price of nothing chosen, twice, negative, fractional or past the column — never sent', () => {
		expect(
			toTillItemsSeedBody({
				codes: ['visit', 'visit', 'video-call' as never],
				prices: [
					{ code: 'visit', totalInCents: 6000 },
					{ code: 'visit', totalInCents: 7000 },
					{ code: 'opinion', totalInCents: 3000 },
					{ code: 'video-call' as never, totalInCents: 100 }
				]
			})
		).toEqual({ codes: ['visit'], prices: [{ code: 'visit', totalAmountInCents: 6000 }] });
		expect(
			toTillItemsSeedBody({
				prices: [
					{ code: 'visit', totalInCents: -1 },
					{ code: 'recheck', totalInCents: 10.5 },
					{ code: 'opinion', totalInCents: 2_147_483_648 },
					{ code: 'consumables', totalInCents: 0 }
				]
			})
		).toEqual({ prices: [{ code: 'consumables', totalAmountInCents: 0 }] });
		expect(toTillItemsSeedBody({ codes: [] })).toEqual({});
	});
});
