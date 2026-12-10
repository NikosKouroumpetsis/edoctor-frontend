import { afterEach, describe, expect, it, vi } from 'vitest';
import { personalQueryMeta } from '$shared/query';
import { getTillOpenCart } from './endpoints';
import { mapTillOpenCart } from './map';
import { tillOpenCartQuery } from './queries';

/*
 * 🔴 Wave 6.1 · screen 96 «Ανοιχτή απόδειξη» (card w61-w11; D-W61-B6): the office's ACTIVE cart — made-up answers of the
 * contract's shape (`ErpCartView`), names of nobody, a synthetic tax number.
 */

const OFFICE = '0199a0d0-0000-7000-8000-0000000000b1';
const line = (description: string) => ({ id: OFFICE, description, totalAmountInCents: 5000 });
const cart = (extra: Record<string, unknown> = {}) => ({
	id: '0199a0d0-0000-7000-8000-0000000000d1',
	status: 'ACTIVE',
	counterpart: {
		source: 'PATIENT',
		snapshot: {
			name: 'Αντώνης Πέτρου',
			taxNumber: '800000014',
			address: 'Οδός 1',
			phoneNumber: '2100000000'
		}
	},
	notes: 'σημείωση',
	// D-W62-EF (`w62-b14b`): the whole email is no field of the cart any more — planted, as a server of before sent it.
	email: 'patient@seed.edoctor.test',
	lines: [line('Ιατρική επίσκεψη'), line('Ιατρική πράξη')],
	totals: { totalAmountInCents: 10000 },
	...extra
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('🔴 D-W61-B6 · «Ανοιχτή απόδειξη» (wave 6.1, screen 96)', () => {
	it('🔴 D-W61-B6 · U-169: the customer’s NAME, the lines’ descriptions, the total — no tax number, address, phone, email or notes kept', () => {
		const open = mapTillOpenCart(cart() as never);
		expect(open).toEqual({
			// 🔴 D-W62-ED (card w62-w14b): its server id too — «Συνέχεια» and «Υπάρχει ανοιχτή απόδειξη» open its 107.
			id: '0199a0d0-0000-7000-8000-0000000000d1',
			customer: 'Αντώνης Πέτρου',
			lines: ['Ιατρική επίσκεψη', 'Ιατρική πράξη'],
			count: 2,
			totalInCents: 10000
		});
		expect(JSON.stringify(open)).not.toMatch(/800000014|Οδός|2100000000|seed\.edoctor|σημείωση/u);
	});

	it('🔴 D-W61-B6: no customer chosen ⇒ `null` («Ιδιώτης»); markup stays a word', () => {
		expect(
			mapTillOpenCart(cart({ counterpart: null, lines: [line('<b>Πράξη</b>')] }) as never)
		).toEqual({
			id: '0199a0d0-0000-7000-8000-0000000000d1',
			customer: null,
			lines: ['<b>Πράξη</b>'],
			count: 1,
			totalInCents: 10000
		});
	});

	it('🔴 D-W61-BB: «{ν} είδη» counts the cart’s lines — one with no description too; what is no line does not count', () => {
		const open = mapTillOpenCart(
			cart({
				lines: [line('Ιατρική επίσκεψη'), { id: OFFICE, description: '  ' }, 'line', null]
			}) as never
		);
		expect(open?.lines).toEqual(['Ιατρική επίσκεψη']);
		expect(open?.count).toBe(2);
	});

	it('(negative) none, an empty cart (nothing begun), another state, a total that is no whole number, a broken answer — no open receipt', () => {
		for (const view of [
			null,
			cart({ lines: [] }),
			cart({ status: 'CHECKING_OUT' }),
			cart({ status: 'ABANDONED' }),
			cart({ totals: { totalAmountInCents: '100' } }),
			// D-W62-ED: an id that is no server id is no receipt to open.
			cart({ id: 'x' }),
			'cart',
			[]
		]) {
			expect(mapTillOpenCart(view as never), JSON.stringify(view)).toBeNull();
		}
	});

	it('one office’s cart, read with the cookies — `GET` alone (D-W61-B5: nothing written on opening)', async () => {
		const fetchMock = vi.fn(
			async () =>
				new Response(JSON.stringify({ status: 'success', message: '', data: null }), {
					status: 200
				})
		);
		vi.stubGlobal('fetch', fetchMock);
		expect(await getTillOpenCart(OFFICE)).toBeNull();
		const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
		const address = new URL(url);
		expect(address.pathname.replace(/^\/api\/v1/u, '')).toBe('/erp-cart/carts/active');
		expect(Object.fromEntries(address.searchParams)).toEqual({ officeId: OFFICE });
		expect(init.method).toBe('GET');
		const options = tillOpenCartQuery(OFFICE);
		expect(options.queryKey).toEqual(['till', 'day', 'cart', OFFICE]);
		expect(options.meta).toEqual(personalQueryMeta);
	});
});
