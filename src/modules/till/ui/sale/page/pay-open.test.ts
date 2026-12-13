import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/svelte';
import { goto } from '$app/navigation';
import { tillStationStorageKey } from '$shared/config/env';
import { readTillStation, writeTillStation } from '$shared/storage/till-station-storage';
import { tillWriteFailureText } from '$modules/till/lib/business';
import { recallTillSaleGiven } from '$modules/till/ui/done/hooks';
import {
	CART,
	CART_PATH,
	ECR,
	IPHONE,
	SEAT,
	STATION,
	STATIONS_PATH,
	SUNMI,
	id,
	openPay,
	refused,
	type PayCall
} from './pay.sample';

// Rewritten by D-W62-EC (card w62-w14b, round B of 115): the gate opened and left as a notion — no `vi.mock` of it any more;
// every press here is the page as it ships, stubbed (never live, U-294.2).

const NOW = new Date('2026-11-14T10:00:00.000Z');
const DOCUMENT = id(0xdd);
const ATTEMPT = id(0xa1);
/** 🔴 D-W62-EC: the checkout's answer of a card / IRIS — the document and its payment. */
const charged = {
	status: 201,
	body: {
		status: 'success',
		message: '',
		data: { cartId: CART, document: { id: DOCUMENT }, paymentAttempt: { id: ATTEMPT } }
	}
};
const KEY = new RegExp(`^till-sale:${CART}:[0-9a-f-]{36}$`, 'u');
const ready = () => screen.findByTestId('till-sale-pay-methods');
const checkouts = (calls: PayCall[]) =>
	calls.filter((call) => call.path === `${CART_PATH}/checkout`);
const stations = (calls: PayCall[]) =>
	calls.filter((call) => call.path === STATIONS_PATH && call.method === 'POST');
const issue = () => fireEvent.click(screen.getByTestId('till-sale-pay-action'));

beforeEach(() => {
	vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
	vi.mocked(goto).mockClear();
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.unstubAllGlobals();
	window.localStorage.clear();
});

describe('🔴 D-W62-BD · EC · 112’s presses (card w62-w11, w62-w14b; stubbed — never live, U-294.2)', () => {
	it('🔴 D-W62-B7: 107’s «Πληρωμή» is the link to 112 when nothing locks it; locked, it stays off with its reason', async () => {
		openPay({}, 'cart');
		await screen.findByTestId('till-sale-total');
		expect(screen.getByTestId('till-sale-total-pay')).toHaveAttribute(
			'href',
			`/doctor/till-sale/${CART}/pay`
		);
		expect(screen.getByTestId('till-sale-bar-pay')).toHaveAttribute(
			'href',
			`/doctor/till-sale/${CART}/pay`
		);
		cleanup();
		openPay({ blockers: ['CART_EMPTY'] }, 'cart');
		await screen.findByTestId('till-sale-total-why');
		expect(screen.getByTestId('till-sale-total-pay')).toBeDisabled();
		expect(screen.getByTestId('till-sale-total-pay')).not.toHaveAttribute('href');
	});

	// Rewritten by D-W62-EC (card w62-w14b): «⇒ «Ταμείο»» (until 115) — the issued receipt's 115, «Δόθηκαν» in the page's memory.
	it('🔴 D-W62-BB · BD · EC: the first payment in the office makes this browser a station, then ONE checkout with its key in the header — cash, Print, «Δόθηκαν» never sent; ⇒ 115 of the issued receipt with «Δόθηκαν» in the page’s memory alone', async () => {
		const { calls, client } = openPay();
		await ready();
		expect(window.localStorage.getItem(tillStationStorageKey)).toBeNull();
		await fireEvent.input(screen.getByTestId('till-sale-pay-given-field'), {
			target: { value: '100' }
		});
		await issue();
		await waitFor(() => expect(checkouts(calls)).toHaveLength(1));
		expect(stations(calls)).toHaveLength(1);
		expect(stations(calls)[0].body).toEqual(
			expect.objectContaining({
				officeId: SEAT,
				stationName: 'edoctor web',
				stationType: 'BROWSER_CLIENT',
				platform: 'web'
			})
		);
		expect(readTillStation(SEAT)).toBe(STATION);
		const [checkout] = checkouts(calls);
		expect(checkout.headers.get('Idempotency-Key')).toMatch(KEY);
		expect(checkout.body).toEqual({
			expectedVersion: 4,
			payment: { method: 'cash' },
			delivery: { method: 'PRINT' },
			print: { stationId: STATION }
		});
		expect(JSON.stringify(checkout.body)).not.toMatch(/100|given/u);
		expect(calls.indexOf(stations(calls)[0])).toBeLessThan(calls.indexOf(checkout));
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/done/${DOCUMENT}`, {
				replaceState: true
			})
		);
		// D-W62-B9 · E5: «Δόθηκαν» (100,00 €) for 115 in the query cache of the tab alone — marked personal, never stored.
		expect(recallTillSaleGiven(client, DOCUMENT)).toBe(10_000);
	});

	it('🔴 D-W62-EC: a card ⇒ ONE checkout (a double press is one) ⇒ 113 of its payment; no «Δόθηκαν» kept', async () => {
		const { calls, client } = openPay({ checkout: [charged] });
		await ready();
		await fireEvent.click(screen.getByTestId('till-sale-pay-method-pos'));
		const action = screen.getByTestId('till-sale-pay-action');
		void fireEvent.click(action);
		void fireEvent.click(action);
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${CART}/payments/${ATTEMPT}`, {
				replaceState: true
			})
		);
		expect(checkouts(calls)).toHaveLength(1);
		expect(goto).toHaveBeenCalledTimes(1);
		expect(recallTillSaleGiven(client, DOCUMENT)).toBeNull();
	});

	it('🔴 D-W62-BB (negative): a station this browser remembers in the office is not written again; the key of a new payment is new', async () => {
		writeTillStation(SEAT, id(0xe7));
		const { calls } = openPay();
		await ready();
		await issue();
		await waitFor(() => expect(checkouts(calls)).toHaveLength(1));
		expect(stations(calls)).toEqual([]);
		expect(checkouts(calls)[0].body).toEqual(
			expect.objectContaining({ print: { stationId: id(0xe7) } })
		);
	});

	// Rewrites «the server's own sentence» (D-W62-BB) by D-W63-20 (card w63-w2): the server's CODE, never its words.
	it('D-W62-BB · D-W63-20: a name the office holds steps to «edoctor web (2)» (the server’s code `PRINT_STATION_NAME_TAKEN`); nothing else is guessed', async () => {
		const { calls } = openPay({
			station: [
				refused(
					409,
					'Already exist: PRINT_STATION_NAME_TAKEN: another active station of the doctor in this office already has this name.'
				)
			]
		});
		await ready();
		await issue();
		await waitFor(() => expect(checkouts(calls)).toHaveLength(1));
		expect(
			stations(calls).map((call) => (call.body as { stationName: string }).stationName)
		).toEqual(['edoctor web', 'edoctor web (2)']);
	});

	it('🔴 D-W62-BD: a double press is ONE checkout; an answer that never came keeps the key — the same press again is the same payment', async () => {
		const { calls, messages } = openPay({
			checkout: [{ status: 503, body: { errorMessage: 'down' } }]
		});
		await ready();
		const action = screen.getByTestId('till-sale-pay-action');
		void fireEvent.click(action);
		void fireEvent.click(action);
		await waitFor(() => expect(checkouts(calls)).toHaveLength(1));
		await waitFor(() => expect(messages()).toHaveLength(1));
		expect(messages()[0]).toBe(tillWriteFailureText('unknown', 'el'));
		await issue();
		await waitFor(() => expect(checkouts(calls)).toHaveLength(2));
		const [first, second] = checkouts(calls);
		expect(second.headers.get('Idempotency-Key')).toBe(first.headers.get('Idempotency-Key'));
		expect(stations(calls)).toHaveLength(1);
	});

	it('D-W62-BD (negative): a refusal of the server frees the key (a new press is a new payment), reads the receipt again and says it in 107’s words; 429 its own', async () => {
		const { calls, messages } = openPay({
			checkout: [refused(409, 'Already exist: version'), refused(429, 'Too many requests')]
		});
		await ready();
		const reads = () => calls.filter((call) => call.path === CART_PATH).length;
		const before = reads();
		await issue();
		await waitFor(() => expect(messages()).toEqual([tillWriteFailureText('unknown', 'el')]));
		expect(reads()).toBeGreaterThan(before);
		await issue();
		await waitFor(() => expect(messages()).toHaveLength(2));
		expect(messages()[1]).toBe(tillWriteFailureText('rate-limited', 'el'));
		const [first, second] = checkouts(calls);
		expect(second.headers.get('Idempotency-Key')).not.toBe(first.headers.get('Idempotency-Key'));
		expect(goto).not.toHaveBeenCalled();
	});

	it('🔴 D-W62-BB · BC (`q12=smsnew` · `email`): the field’s error at the first «Έκδοση», nothing sent; a right one ⇒ ONE checkout with it (the email trimmed)', async () => {
		const { calls } = openPay();
		await ready();
		await fireEvent.click(screen.getByTestId('till-sale-pay-delivery-SMS'));
		await issue();
		expect(await screen.findByText('Γράψτε ένα ελληνικό κινητό, π.χ. 69…')).toBeInTheDocument();
		expect(checkouts(calls)).toEqual([]);
		expect(stations(calls)).toEqual([]);
		await fireEvent.input(screen.getByTestId('till-sale-pay-sms-field'), {
			target: { value: '697 000 0001' }
		});
		await issue();
		await waitFor(() => expect(checkouts(calls)).toHaveLength(1));
		expect(checkouts(calls)[0].body).toEqual(
			expect.objectContaining({ delivery: { method: 'SMS', smsRecipient: '6970000001' } })
		);
		cleanup();
		const again = openPay();
		await ready();
		await fireEvent.click(screen.getByTestId('till-sale-pay-delivery-EMAIL'));
		await fireEvent.input(screen.getByTestId('till-sale-pay-email-field'), {
			target: { value: 'λάθος' }
		});
		await issue();
		expect(await screen.findByText('Γράψτε ένα σωστό email.')).toBeInTheDocument();
		await fireEvent.input(screen.getByTestId('till-sale-pay-email-field'), {
			target: { value: ' logistirio@example.test ' }
		});
		await issue();
		await waitFor(() => expect(checkouts(again.calls)).toHaveLength(1));
		expect(checkouts(again.calls)[0].body).toEqual(
			expect.objectContaining({ delivery: { method: 'EMAIL', email: 'logistirio@example.test' } })
		);
	});

	it('🔴 U-169 · D-W62-B2: a stored mobile is never sent back (the server keeps it) — SMS to the patient sends no recipient', async () => {
		const { calls } = openPay({ patient: true });
		await ready();
		await issue();
		await waitFor(() => expect(checkouts(calls)).toHaveLength(1));
		expect(checkouts(calls)[0].body).toEqual(
			expect.objectContaining({ delivery: { method: 'SMS' } })
		);
		expect(JSON.stringify(calls.map((call) => call.body))).not.toMatch(/6971000001/u);
	});

	it('🔴 D-W62-BD · B0 · B3: the body of each way — WebECR with its terminal, a device of the office as the target, IRIS on a device, «IRIS από απόσταση» with its reference, deposit', async () => {
		const bodies: unknown[] = [];
		const pay = async (choose: () => Promise<unknown>) => {
			cleanup();
			const { calls } = openPay();
			await ready();
			await choose();
			await issue();
			await waitFor(() => expect(checkouts(calls)).toHaveLength(1));
			bodies.push(checkouts(calls)[0].body);
		};
		const pick = (testId: string) => fireEvent.click(screen.getByTestId(testId));
		await pay(() => pick('till-sale-pay-method-pos'));
		await pay(async () => {
			await pick('till-sale-pay-method-pos');
			await pick(`till-sale-pay-where-device:${IPHONE}`);
		});
		await pay(() => pick('till-sale-pay-method-iris'));
		await pay(async () => {
			await pick('till-sale-pay-method-iris-remote');
			await fireEvent.input(screen.getByTestId('till-sale-pay-reference-field'), {
				target: { value: ' IRIS 4827 1936 ' }
			});
		});
		await pay(() => pick('till-sale-pay-method-deposit'));
		const print = { method: 'PRINT' };
		expect(bodies).toEqual([
			{
				expectedVersion: 4,
				payment: { method: 'pos', provider: 'webecr', terminalId: ECR },
				delivery: print,
				print: { stationId: STATION }
			},
			{
				expectedVersion: 4,
				payment: { method: 'pos', provider: 'viva', targetStationId: IPHONE },
				delivery: print,
				print: { stationId: STATION }
			},
			{
				expectedVersion: 4,
				payment: { method: 'iris', provider: 'viva', targetStationId: SUNMI },
				delivery: print,
				print: { stationId: STATION }
			},
			{
				expectedVersion: 4,
				payment: { method: 'iris-remote', reference: 'IRIS 4827 1936' },
				delivery: print,
				print: { stationId: STATION }
			},
			{
				expectedVersion: 4,
				payment: { method: 'deposit' },
				delivery: print,
				print: { stationId: STATION }
			}
		]);
	});

	it('D-W62-BC (negative): the provider blocked or the card down — no press sends anything', async () => {
		const { calls } = openPay({ blockers: ['ACCOUNT_BLOCKED'] });
		await ready();
		expect(screen.getByTestId('till-sale-pay-action')).toBeDisabled();
		await issue();
		expect(checkouts(calls)).toEqual([]);
		expect(stations(calls)).toEqual([]);
	});
});

describe('🔴 D-W62-D1 · D4 · D9 · 112’s charge that did not reach its end (card w62-w13, screen 114; stubbed)', () => {
	it('🔴 D-W62-D1 · D4: the terminal waits for a statement about an earlier payment ⇒ that payment’s 114 with this receipt as `?from` (the key freed)', async () => {
		const HELD = id(0xa0);
		const HELD_CART = id(0xc0);
		const { calls } = openPay({
			checkout: [
				{
					status: 409,
					body: {
						errorCode: 'EC415',
						errorMessage: `Already exist: WEBECR_TERMINAL_AWAITS_DECISION:${HELD}`,
						details: { attemptId: HELD, documentId: id(0xd0), cartId: HELD_CART }
					}
				}
			]
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-sale-pay-method-pos'));
		await issue();
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(
				`/doctor/till-sale/${HELD_CART}/payments/${HELD}?from=${CART}`
			)
		);
		expect(checkouts(calls)).toHaveLength(1);
	});

	it('D-W62-DD (negative): the same refusal without the receipt (another office’s) is said in 107’s words — no 114', async () => {
		const { messages } = openPay({
			checkout: [refused(409, 'Already exist: WEBECR_TERMINAL_AWAITS_DECISION')]
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-sale-pay-method-pos'));
		await issue();
		await waitFor(() => expect(messages()).toEqual([tillWriteFailureText('unknown', 'el')]));
		expect(goto).not.toHaveBeenCalled();
	});

	// Rewritten by D-W62-EC (card w62-w14b): «⇒ «Ταμείο»» — «Η σύνδεση χάθηκε» is live now; once answered, 113 of the payment.
	it('🔴 D-W62-D4 · D9 · EC (`q14=lost`): a card’s answer that never came — 114’s «Η σύνδεση χάθηκε τη στιγμή της χρέωσης» in 112’s address; «Συνέχεια» = the SAME checkout with the SAME key, once ⇒ 113', async () => {
		const { calls } = openPay({
			checkout: [{ status: 503, body: { errorMessage: 'down' } }, charged]
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-sale-pay-method-pos'));
		await issue();
		await waitFor(() =>
			expect(screen.getByTestId('till-sale-fail-title')).toHaveTextContent(
				'Η σύνδεση χάθηκε τη στιγμή της χρέωσης'
			)
		);
		expect(screen.queryByTestId('till-sale-pay')).toBeNull();
		expect(screen.getByTestId('till-sale-fail-where')).toHaveTextContent('Ρεσεψιόν · WebECR');
		const resume = screen.getByTestId('till-sale-fail-continue');
		void fireEvent.click(resume);
		void fireEvent.click(resume);
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${CART}/payments/${ATTEMPT}`, {
				replaceState: true
			})
		);
		const [first, second] = checkouts(calls);
		expect(checkouts(calls)).toHaveLength(2);
		expect(second.headers.get('Idempotency-Key')).toBe(first.headers.get('Idempotency-Key'));
		expect(second.body).toEqual(first.body);
		expect(stations(calls)).toHaveLength(1);
	});
});

describe('🔴 D-W62-BI · D-W63-23 · a station of this browser that is gone (wave 6.3, card w63-w2)', () => {
	it('🔴 D-W63-23: the office’s fresh list no longer has the station it remembers (removed from another device) — the press makes it again, ONE new station, and the checkout prints there', async () => {
		writeTillStation(SEAT, id(0xe7));
		const { calls } = openPay({ devices: [] });
		await ready();
		await waitFor(() =>
			expect(
				calls.filter((call) => call.path === STATIONS_PATH && call.method === 'GET')
			).toHaveLength(1)
		);
		await issue();
		await waitFor(() => expect(checkouts(calls)).toHaveLength(1));
		expect(stations(calls)).toHaveLength(1);
		expect(readTillStation(SEAT)).toBe(STATION);
		expect(checkouts(calls)[0].body).toEqual(
			expect.objectContaining({ print: { stationId: STATION } })
		);
	});

	it('🔴 D-W63-23 (negative): the list has it — no new station; the one it remembers', async () => {
		writeTillStation(SEAT, id(0xe7));
		const { calls } = openPay({
			devices: [
				{
					id: id(0xe7),
					stationName: 'edoctor web',
					stationType: 'BROWSER_CLIENT',
					platform: 'web',
					browserColorPrintEnabled: true
				}
			]
		});
		await ready();
		await issue();
		await waitFor(() => expect(checkouts(calls)).toHaveLength(1));
		expect(stations(calls)).toEqual([]);
		expect(checkouts(calls)[0].body).toEqual(
			expect.objectContaining({ print: { stationId: id(0xe7) } })
		);
	});
});
