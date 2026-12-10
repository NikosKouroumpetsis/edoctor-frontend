import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTillBrowserStation, mapTillStationId } from '$modules/till/api/stations';
import { checkoutTillSale } from './endpoints';
import { mapTillSaleCart, mapTillSaleCheckout } from './map';

const id = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const CART = id(0xd1);
const KEY = `till-sale:${CART}:${id(0xaa)}`;

const view = (extra: Record<string, unknown> = {}) => ({
	id: CART,
	officeId: id(0xb1),
	status: 'ACTIVE',
	version: 4,
	series: null,
	counterpart: null,
	patient: null,
	// D-W62-EF (`w62-b14b`): the whole mobile / email left the cart's answer — planted, never read (U-169).
	smsRecipient: '6977000123',
	smsRecipientSource: 'PATIENT',
	smsRecipientMasked: '+30 69•• ••• 123',
	email: 'logistirio@example.test',
	emailMasked: 'l***o@example.test',
	emailSource: 'TRADER',
	notes: null,
	lines: [],
	vatTable: [],
	taxes: [],
	totals: {
		netAmountInCents: 9000,
		vatAmountInCents: 0,
		feeAmountInCents: 0,
		taxAmountInCents: 0,
		totalAmountInCents: 9000
	},
	allowedPaymentMethods: [
		{
			method: 'cash',
			provider: null,
			priority: 1,
			enabled: true,
			configured: true,
			available: true,
			unavailableReason: null
		},
		{
			method: 'pos',
			provider: 'viva',
			priority: 2,
			enabled: true,
			configured: true,
			available: false,
			unavailableReason: 'PROVIDER_DOWN'
		},
		{
			method: 'iris-remote',
			provider: 'none',
			priority: -1,
			enabled: false,
			configured: true,
			available: false,
			unavailableReason: 'METHOD_DISABLED'
		},
		{
			method: 'pos',
			provider: 'mystery',
			priority: 3,
			enabled: true,
			configured: true,
			available: true,
			unavailableReason: null
		},
		{
			method: 'bitcoin',
			provider: null,
			priority: 4,
			enabled: true,
			configured: true,
			available: true,
			unavailableReason: null
		}
	],
	readiness: {
		account: { blocked: false },
		checkoutBlockers: ['TAX_ANSWER_MISSING', 'CART_EMPTY', 'TAX_ANSWER_MISSING'],
		receiptSms: { available: false, reason: 'NO_SMS_UNITS', unitsLeft: 0 }
	},
	...extra
});

type Call = { method: string; path: string; headers: Headers; body: unknown };

function serve(reply: unknown, status = 200) {
	const calls: Call[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(String(input));
			calls.push({
				method: init?.method ?? 'GET',
				path: url.pathname.replace(/^\/api\/v1/u, ''),
				headers: new Headers(init?.headers),
				body: init?.body ? JSON.parse(String(init.body)) : undefined
			});
			return new Response(JSON.stringify({ status: 'success', message: '', data: reply }), {
				status
			});
		})
	);
	return calls;
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('🔴 screen 112 «Πληρωμή» · what the receipt says of the payment (wave 6.2, card w62-w11; D-W62-B2, B4, B7)', () => {
	it('D-W62-B4: the office’s ways field by field — a provider of none is no provider, one the page does not know (or a way) drops its row; the provider down named', () => {
		const cart = mapTillSaleCart(view());
		expect(cart?.payment.methods).toEqual([
			{
				method: 'cash',
				provider: null,
				priority: 1,
				enabled: true,
				configured: true,
				available: true,
				down: false
			},
			{
				method: 'pos',
				provider: 'viva',
				priority: 2,
				enabled: true,
				configured: true,
				available: false,
				down: true
			},
			{
				method: 'iris-remote',
				provider: null,
				priority: -1,
				enabled: false,
				configured: true,
				available: false,
				down: false
			}
		]);
		expect(cart?.payment.sms).toEqual({ available: false, refusal: 'NO_SMS_UNITS', unitsLeft: 0 });
	});

	it('🔴 D-W62-BJ: the SMS units left as the server counts them — a whole number ≥ 0 when the platform sends it, `null` when the receipt provider does; anything else is no count', () => {
		const units = (unitsLeft: unknown) =>
			mapTillSaleCart(
				view({
					readiness: {
						account: { blocked: false },
						checkoutBlockers: [],
						receiptSms: { available: true, reason: null, unitsLeft }
					}
				})
			)?.payment.sms;
		expect(units(3)).toEqual({ available: true, refusal: null, unitsLeft: 3 });
		expect(units(null)).toEqual({ available: true, refusal: null, unitsLeft: null });
		for (const wrong of [-1, 2.5, '7', Number.NaN, Number.MAX_SAFE_INTEGER + 2, undefined]) {
			expect(units(wrong)?.unitsLeft, String(wrong)).toBeNull();
		}
	});

	it('D-W62-B7: the blockers in the SERVER’s order, each once (the long reason is its first)', () => {
		expect(mapTillSaleCart(view())?.blockers).toEqual(['TAX_ANSWER_MISSING', 'CART_EMPTY']);
	});

	it('🔴 U-169 · D-W62-B2 (negative): the mobile and the email ONLY masked, with where they came from — the whole ones never read, a value without a mask never kept', () => {
		const cart = mapTillSaleCart(view());
		expect(cart?.payment).toEqual(
			expect.objectContaining({
				smsMasked: '+30 69•• ••• 123',
				smsSource: 'PATIENT',
				emailMasked: 'l***o@example.test',
				emailSource: 'TRADER'
			})
		);
		expect(JSON.stringify(cart)).not.toMatch(/6977000123|logistirio@example\.test/u);
		const unmasked = mapTillSaleCart(
			view({
				smsRecipientMasked: '6977000123',
				emailMasked: 'logistirio@example.test',
				emailSource: 'SOMEONE'
			})
		);
		expect(unmasked?.payment).toEqual(
			expect.objectContaining({ smsMasked: null, emailMasked: null, emailSource: null })
		);
		expect(JSON.stringify(unmasked)).not.toMatch(/6977000123|logistirio/u);
	});
});

describe('🔴 D-W62-BD · the ONE checkout of 112, its key and its body (card w62-w11; stubbed, never live)', () => {
	it('D-W62-BD · B0 · B2 · B3: `POST …/checkout` with the key in the header alone and the body of the plan — nothing the plan does not name', async () => {
		const calls = serve({ cartId: CART, document: { id: id(0xdd) }, paymentAttempt: null });
		const done = await checkoutTillSale(
			CART,
			{
				expectedVersion: 4,
				method: 'pos',
				provider: 'viva',
				targetStationId: id(0xe2),
				delivery: 'SMS',
				smsRecipient: '6977000123',
				printStationId: id(0xe9)
			},
			KEY
		);
		expect(done).toEqual({ documentId: id(0xdd), attemptId: null });
		expect(calls).toHaveLength(1);
		expect(calls[0].method).toBe('POST');
		expect(calls[0].path).toBe(`/erp-cart/carts/${CART}/checkout`);
		expect(calls[0].headers.get('Idempotency-Key')).toBe(KEY);
		expect(calls[0].body).toEqual({
			expectedVersion: 4,
			payment: { method: 'pos', provider: 'viva', targetStationId: id(0xe2) },
			delivery: { method: 'SMS', smsRecipient: '6977000123' },
			print: { stationId: id(0xe9) }
		});
		await checkoutTillSale(
			CART,
			{ expectedVersion: 5, method: 'iris-remote', reference: 'RF18 5390', delivery: 'PRINT' },
			KEY
		);
		expect(calls[1].body).toEqual({
			expectedVersion: 5,
			payment: { method: 'iris-remote', reference: 'RF18 5390' },
			delivery: { method: 'PRINT' }
		});
		await checkoutTillSale(
			CART,
			{
				expectedVersion: 6,
				method: 'iris',
				provider: 'webecr',
				terminalId: id(0xf1),
				delivery: 'EMAIL',
				email: 'a@example.test'
			},
			KEY
		);
		expect(calls[2].body).toEqual({
			expectedVersion: 6,
			payment: { method: 'iris', provider: 'webecr', terminalId: id(0xf1) },
			delivery: { method: 'EMAIL', email: 'a@example.test' }
		});
	});

	it('D-W62-BD: the answer as the next page needs it — the document and, for a card, the payment; (negative) none that is no answer', () => {
		expect(
			mapTillSaleCheckout({
				cartId: CART,
				status: 'CHECKED_OUT',
				document: {
					id: id(0xdd),
					status: 'PAYMENT_PENDING',
					series: { abbreviation: 'ΑΠΥ', number: 43 },
					totals: {}
				},
				transmission: null,
				print: null,
				paymentAttempt: { id: id(0xa1), status: 'CREATED', kind: null, expiresAt: null },
				instruction: null
			} as never)
		).toEqual({ documentId: id(0xdd), attemptId: id(0xa1) });
		expect(mapTillSaleCheckout(null)).toBeNull();
		expect(mapTillSaleCheckout({ document: { id: 'x' } } as never)).toBeNull();
	});

	it('🔴 D-W62-BB: this browser as a station — `BROWSER_CLIENT` on `web`, printing from the browser, its name and a claim code; nothing of the person', async () => {
		const calls = serve({ id: id(0xe9), stationName: 'edoctor web' }, 201);
		expect(await createTillBrowserStation(id(0xb1), 'edoctor web', id(0xcc))).toBe(id(0xe9));
		expect(calls[0]).toEqual(
			expect.objectContaining({ method: 'POST', path: '/erp-print-station/office/stations' })
		);
		expect(calls[0].body).toEqual({
			officeId: id(0xb1),
			stationName: 'edoctor web',
			stationType: 'BROWSER_CLIENT',
			platform: 'web',
			browserColorPrintEnabled: true,
			claimCode: id(0xcc)
		});
		expect(mapTillStationId({ id: 'Υπολογιστής' } as never)).toBeNull();
		expect(mapTillStationId(null)).toBeNull();
	});
});
