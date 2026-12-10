import { describe, expect, it } from 'vitest';
import { load } from './+page';

const run = (path: string) => load({ params: { path } } as never);

function thrown(call: () => unknown): { status?: number } {
	try {
		call();
	} catch (error) {
		return error as { status?: number };
	}
	return {};
}

const CART = '0199a0d0-0000-7000-8000-0000000000d1';
const ATTEMPT = '0199a0d0-0000-7000-8000-0000000000a1';

describe('routes/doctor/(dashboard)/till-sale/[...path] load (wave 6.2, D-W62-66, screen 107)', () => {
	it('🔴 D-W62-66: «Νέα απόδειξη» of one receipt — its server id in the address, read against the closed list', () => {
		expect(run(CART)).toEqual({ address: { page: 'cart', cartId: CART } });
		expect(run(CART.toUpperCase())).toEqual({
			address: { page: 'cart', cartId: CART.toUpperCase() }
		});
	});

	it('🔴 D-W62-75 (card w62-w7): «Προσθήκη στην απόδειξη» of the same receipt — `<cartId>/add`, nothing under it', () => {
		expect(run(`${CART}/add`)).toEqual({ address: { page: 'add', cartId: CART } });
	});

	it('🔴 D-W62-84 (card w62-w8): «Η γραμμή» of the same receipt — `<cartId>/line/<n>`, a whole number from 1', () => {
		expect(run(`${CART}/line/1`)).toEqual({
			address: { page: 'line', cartId: CART, lineNumber: 1 }
		});
		expect(run(`${CART}/line/12`)).toEqual({
			address: { page: 'line', cartId: CART, lineNumber: 12 }
		});
	});

	it('🔴 D-W62-A7 (card w62-w10): «Πελάτης» of the same receipt — `<cartId>/customer` and `<cartId>/customer/new`', () => {
		expect(run(`${CART}/customer`)).toEqual({ address: { page: 'customer', cartId: CART } });
		expect(run(`${CART}/customer/new`)).toEqual({
			address: { page: 'customer-new', cartId: CART }
		});
	});

	it('🔴 D-W62-B7 (card w62-w11): «Πληρωμή» of the same receipt — `<cartId>/pay`, nothing under it', () => {
		expect(run(`${CART}/pay`)).toEqual({ address: { page: 'pay', cartId: CART } });
	});

	it('🔴 D-W62-C5 (card w62-w12): «Κάρτα σε εξέλιξη» of the same receipt — `<cartId>/payments/<attemptId>`, a server id', () => {
		expect(run(`${CART}/payments/${ATTEMPT}`)).toEqual({
			address: { page: 'run', cartId: CART, attemptId: ATTEMPT }
		});
		expect(run(`${CART}/payments/${ATTEMPT.toUpperCase()}`)).toEqual({
			address: { page: 'run', cartId: CART, attemptId: ATTEMPT.toUpperCase() }
		});
	});

	it('🔴 D-W62-E4 (card w62-w14): «Εκδόθηκε» — `done/<documentId>`, the issued receipt by its server id, no receipt in it', () => {
		const document = '0199a0d0-0000-7000-8000-0000000000dd';
		expect(run(`done/${document}`)).toEqual({ address: { page: 'done', documentId: document } });
		expect(run(`done/${document.toUpperCase()}`)).toEqual({
			address: { page: 'done', documentId: document.toUpperCase() }
		});
	});

	// D-W62-84 (card w62-w8): 109 is in the list now — `…/lines/1` stays out, and so do its look-alikes.
	it('🔴 D-W62-66 · D-W62-75 · D-W62-C5 · U-65.6 (negative): anything out of the closed list is a 404 — the sale without a receipt, a look-alike, a word, a slash more, a page that comes with its screen (115)', () => {
		for (const path of [
			'',
			'x',
			'new',
			'add',
			'done',
			`${CART}/`,
			// D-W62-75: 108 is in the list now — its look-alikes are not.
			`${CART}/add/`,
			`${CART}/add/new`,
			`${CART}/Add`,
			`${CART}/adds`,
			`add/${CART}`,
			`${CART}/lines/1`,
			// D-W62-84: the look-alikes of 109.
			`${CART}/line`,
			`${CART}/line/`,
			`${CART}/line/0`,
			`${CART}/line/01`,
			`${CART}/line/-1`,
			`${CART}/line/1.5`,
			`${CART}/line/1,5`,
			`${CART}/line/x`,
			`${CART}/line/1/y`,
			`${CART}/line/1/`,
			`${CART}/line/1234567`,
			`${CART}/Line/1`,
			`${CART}/line/%31`,
			`line/1`,
			// D-W62-A7 (card w62-w10): 111 is in the list now — its look-alikes (a tax number in the step's place) are not.
			`${CART}/customer/`,
			`${CART}/customer/094014201`,
			`${CART}/customer/new/`,
			`${CART}/customers`,
			`${CART}/Customer`,
			// D-W62-B7 (card w62-w11): 112 is in the list now — its look-alikes are not. Rewrites «… and 113 / 114
			// (`payments/<id>`), are not» by D-W62-C5 (card w62-w12): 113 joined the list.
			`${CART}/pay/`,
			`${CART}/pay/now`,
			`${CART}/Pay`,
			`${CART}/pays`,
			`${CART}/payment`,
			`${CART}/pay/${CART}`,
			`${CART}/pay%2F`,
			`pay/${CART}`,
			// D-W62-C5 (card w62-w12): 113 is in the list now (`payments/<attemptId>`, above) — its look-alikes are not.
			`${CART}/payments`,
			`${CART}/payments/`,
			`${CART}/payments/x`,
			`${CART}/payments/${ATTEMPT}/`,
			`${CART}/payments/${ATTEMPT}/x`,
			`${CART}/payments/${ATTEMPT}x`,
			`${CART}/payment/${ATTEMPT}`,
			`${CART}/Payments/${ATTEMPT}`,
			`${CART}/payments/%3Cscript%3E`,
			`payments/${ATTEMPT}`,
			// Rewritten by D-W62-E4 (card w62-w14): 115 joined the list (`done/<documentId>`, above) — its
			// look-alikes did not.
			'done/',
			'done/x',
			`done/${CART}/`,
			`done/${CART}/x`,
			`done/${CART}x`,
			`Done/${CART}`,
			`${CART}/done/${CART}`,
			'0199a0d0-0000-7000-8000-0000000000d',
			'0199a0d0-0000-7000-8000-0000000000d1x',
			'%3Cscript%3E',
			'../till',
			'../till-settings'
		]) {
			expect(thrown(() => run(path)).status, path).toBe(404);
		}
	});
});
