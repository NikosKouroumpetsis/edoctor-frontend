import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/svelte';
import { goto } from '$app/navigation';
import { writeTillStation } from '$shared/storage/till-station-storage';
import {
	BROWSER,
	CART,
	CHECKOUT_PATH,
	ECR,
	NEW_ATTEMPT,
	NOW,
	OFFICE,
	SUNMI,
	cartView,
	ended,
	id,
	ok,
	openFail,
	refused,
	uncertain
} from './fail.sample';

// Rewritten by D-W62-EC (card w62-w14b, round B of 115): the gate opened and left as a notion — no `vi.mock` of it any more;
// «Δοκιμάστε ξανά» / «Συνέχεια» are the page as it ships, stubbed (never live, U-294.2).

const page = () => screen.findByTestId('till-sale-fail');
const KEY = new RegExp(`^till-sale:${CART}:[0-9a-f-]{36}$`, 'u');

beforeEach(() => {
	vi.useFakeTimers({
		now: NOW,
		shouldAdvanceTime: true,
		toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance']
	});
	vi.mocked(goto).mockClear();
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.unstubAllGlobals();
	window.localStorage.clear();
});

describe('🔴 D-W62-D6 · D9 · DB · EC · DE · 114’s presses (card w62-w13, w62-w14b; stubbed — never live, U-294.2)', () => {
	it('🔴 D-W62-D6 · DE (the whole view): «Δοκιμάστε ξανά» reads the receipt and the office’s places, then ONE new checkout — the same way, device (by its `place.id`) and print, a NEW key — ⇒ 113 of the new payment', async () => {
		writeTillStation(OFFICE, BROWSER);
		const { calls, writes } = openFail({ attempt: ended() });
		await page();
		expect(writes()).toEqual([]);
		const again = screen.getByTestId('till-sale-fail-again');
		expect(again).not.toHaveAttribute('href');
		void fireEvent.click(again);
		void fireEvent.click(again);
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${CART}/payments/${NEW_ATTEMPT}`, {
				replaceState: true
			})
		);
		expect(writes()).toHaveLength(1);
		const [checkout] = writes();
		expect(checkout.path).toBe(CHECKOUT_PATH);
		expect(checkout.headers.get('Idempotency-Key')).toMatch(KEY);
		expect(checkout.body).toEqual({
			expectedVersion: 5,
			payment: { method: 'pos', provider: 'viva', targetStationId: SUNMI },
			delivery: { method: 'PRINT' },
			print: { stationId: BROWSER }
		});
		expect(calls.map((call) => call.path)).toContain(`/erp-cart/carts/${CART}`);
	});

	// Rewritten by D-W62-DE (card w62-w14b): «the same terminal by its name» — by the server's `place.id` now.
	it('D-W62-D6 · DE: at the WebECR terminal — the same terminal by its `place.id` (renamed meanwhile, still the same)', async () => {
		writeTillStation(OFFICE, BROWSER);
		const { writes } = openFail({
			attempt: ended({
				outcome: 'CANCELLED_AT_TERMINAL',
				phase: 'CANCELLED',
				place: { kind: 'WEBECR', id: ECR, name: 'Παλιό όνομα', provider: 'webecr' },
				delivery: { method: 'PRINT', recipientMasked: null, printsOnTarget: false }
			})
		});
		await page();
		await fireEvent.click(screen.getByTestId('till-sale-fail-again'));
		await waitFor(() => expect(writes()).toHaveLength(1));
		expect(writes()[0].body).toMatchObject({
			payment: { method: 'pos', provider: 'webecr', terminalId: ECR }
		});
	});

	it('🔴 D-W62-DE (negative): a payment without `place.id` (or another place of the same name) is no place to retry — 112 opens, NO checkout', async () => {
		for (const place of [
			{ kind: 'TARGET_DEVICE', id: null, name: 'Sunmi V3H ρεσεψιόν', provider: 'viva' },
			{ kind: 'TARGET_DEVICE', id: id(0xe7), name: 'Sunmi V3H ρεσεψιόν', provider: 'viva' }
		]) {
			cleanup();
			vi.mocked(goto).mockClear();
			writeTillStation(OFFICE, BROWSER);
			const { writes } = openFail({ attempt: ended({ place }) });
			await page();
			await fireEvent.click(screen.getByTestId('till-sale-fail-again'));
			await waitFor(() =>
				expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${CART}/pay`, { replaceState: true })
			);
			expect(writes()).toEqual([]);
		}
	});

	it('🔴 D-W62-EC: a new checkout answered with the issued receipt and no payment ⇒ 115 of it', async () => {
		writeTillStation(OFFICE, BROWSER);
		openFail({
			attempt: ended(),
			checkouts: [ok({ cartId: CART, document: { id: id(0xdd) } }, 201)]
		});
		await page();
		await fireEvent.click(screen.getByTestId('till-sale-fail-again'));
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/done/${id(0xdd)}`, {
				replaceState: true
			})
		);
	});

	it('🔴 D-W62-D6 (negative, a view that lacks something): no station of this browser, a recipient typed by hand and not kept, a receipt no longer open — 112 opens, NO checkout', async () => {
		for (const [attempt, station, cart] of [
			[ended(), false, undefined],
			[
				ended({
					delivery: { method: 'SMS', recipientMasked: '+30 69•• ••• 001', printsOnTarget: false }
				}),
				true,
				undefined
			],
			[ended(), true, { ...cartView(CART), status: 'CHECKED_OUT' }]
		] as const) {
			cleanup();
			window.localStorage.clear();
			vi.mocked(goto).mockClear();
			if (station) writeTillStation(OFFICE, BROWSER);
			const { writes } = openFail({ attempt, cart });
			await page();
			await fireEvent.click(screen.getByTestId('till-sale-fail-again'));
			await waitFor(() =>
				expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${CART}/pay`, { replaceState: true })
			);
			expect(writes()).toEqual([]);
		}
	});

	it('🔴 D-W62-D1 · D4: the terminal held by an earlier payment ⇒ that payment’s 114 with this receipt as `?from`', async () => {
		writeTillStation(OFFICE, BROWSER);
		const HELD = id(0xa0);
		const HELD_CART = id(0xc0);
		openFail({
			attempt: ended(),
			checkouts: [
				refused(409, `Already exist: WEBECR_TERMINAL_AWAITS_DECISION:${HELD}`, {
					attemptId: HELD,
					documentId: id(0xd0),
					cartId: HELD_CART
				})
			]
		});
		await page();
		await fireEvent.click(screen.getByTestId('till-sale-fail-again'));
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(
				`/doctor/till-sale/${HELD_CART}/payments/${HELD}?from=${CART}`,
				{ replaceState: true }
			)
		);
	});

	it('🔴 D-W62-D9 (`q14=lost`): an answer that never came — «Η σύνδεση χάθηκε τη στιγμή της χρέωσης»; «Συνέχεια» is the SAME checkout with the SAME key, once', async () => {
		writeTillStation(OFFICE, BROWSER);
		const { writes } = openFail({ attempt: ended(), checkouts: [refused(503, 'down')] });
		await page();
		await fireEvent.click(screen.getByTestId('till-sale-fail-again'));
		await waitFor(() =>
			expect(screen.getByTestId('till-sale-fail-title')).toHaveTextContent(
				'Η σύνδεση χάθηκε τη στιγμή της χρέωσης'
			)
		);
		expect(screen.getByTestId('till-sale-fail')).toHaveAttribute('data-kind', 'lost');
		const resume = screen.getByTestId('till-sale-fail-continue');
		void fireEvent.click(resume);
		void fireEvent.click(resume);
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${CART}/payments/${NEW_ATTEMPT}`, {
				replaceState: true
			})
		);
		const [first, second] = writes();
		expect(writes()).toHaveLength(2);
		expect(second.headers.get('Idempotency-Key')).toBe(first.headers.get('Idempotency-Key'));
		expect(second.body).toEqual(first.body);
	});

	// Rewritten by D-W62-EC (card w62-w14b): «still leads to «Ταμείο» until 115» — 115 exists: the issued receipt's.
	it('🔴 D-W62-DB · EC: «Δήλωση: πληρώθηκε» ⇒ 115 of the issued receipt', async () => {
		openFail({
			attempt: uncertain(),
			decisions: [
				ok(
					uncertain({
						phase: 'APPROVED',
						outcome: null,
						awaitsDecision: false,
						documentId: id(0xdd)
					})
				)
			]
		});
		await page();
		await fireEvent.click(screen.getByRole('radio', { name: /^Πληρώθηκε/u }));
		await fireEvent.click(screen.getByTestId('till-sale-fail-declare'));
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/done/${id(0xdd)}`, {
				replaceState: true
			})
		);
	});
});
