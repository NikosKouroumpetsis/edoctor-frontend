import { afterEach, describe, expect, it, vi } from 'vitest';
import { personalQueryMeta } from '$shared/query';
import {
	abandonTillSaleCart,
	addTillSaleLine,
	addTillSaleServiceLine,
	answerTillSaleTax,
	changeTillSaleLine,
	createTillSaleCart,
	getTillSaleCart,
	removeTillSaleLine,
	setTillSaleQuantity,
	setTillSaleSeries,
	writeTillSaleNote
} from './endpoints';
import { mapTillSaleCart } from './map';
import { tillSaleCartQuery } from './queries';

const CART = '0199a0d0-0000-7000-8000-0000000000d1';
const OFFICE = '0199a0d0-0000-7000-8000-0000000000b1';
const SERIES = '0199a0d0-0000-7000-8000-0000000000c1';
const WHOLE_TAX_NUMBER = '800000152';

const line = (number: number, extra: Record<string, unknown> = {}) => ({
	id: `0199a0d0-0000-7000-8000-0000000001${String(number).padStart(2, '0')}`,
	lineNumber: number,
	sourceErpItemId: null,
	sourceDoctorServiceId: null,
	description: 'Ιατρική επίσκεψη',
	measurementUnit: 'piece',
	type: 'service',
	productType: 1,
	quantity: 1,
	grossUnitAmountInCents: 6000,
	lineTotalInputInCents: null,
	nominalVatRate: 0,
	vatCategory: 'zero',
	vatReduction: 0,
	vatRate: 0,
	vatExemption: 7,
	selectedPriceInCents: 6000,
	netAmountInCents: 6000,
	vatAmountInCents: 0,
	totalAmountInCents: 6000,
	roundingDifference: 0,
	maxSellingPriceInCents: 20000,
	maxSellingQuantity: null,
	warnings: [],
	...extra
});

const view = (extra: Record<string, unknown> = {}) => ({
	id: CART,
	doctorId: '0199a0d0-0000-7000-8000-0000000000a1',
	officeId: OFFICE,
	status: 'ACTIVE',
	version: 4,
	series: {
		id: SERIES,
		series: 'Α',
		abbreviation: 'ΑΠΥ-Α',
		description: 'Απόδειξη παροχής υπηρεσιών',
		myDataType: '11.2',
		startNumber: 1,
		nextNumberPeek: 129,
		busy: null,
		characteristics: { isInvoice: false, isRetail: true }
	},
	issuer: { taxNumber: '094259216', businessName: 'Clinic A' },
	counterpart: null,
	patientId: null,
	appointmentId: null,
	// D-W62-EF (`w62-b14b`): the whole mobile / email left the cart's answer — planted, never read (U-169).
	smsRecipient: '6900000000',
	email: 'logistirio@example.test',
	notes: null,
	lines: [
		line(1),
		line(2, {
			description: 'Ηλεκτροκαρδιογράφημα ηρεμίας',
			grossUnitAmountInCents: 3000,
			totalAmountInCents: 3000
		})
	],
	vatTable: [{ vatRate: 0, netAmountInCents: 9000, vatAmountInCents: 0, totalAmountInCents: 9000 }],
	taxes: [],
	totals: {
		netAmountInCents: 9000,
		vatAmountInCents: 0,
		feeAmountInCents: 0,
		taxAmountInCents: 0,
		totalAmountInCents: 9000
	},
	allowedPaymentMethods: [],
	readiness: {
		aade: 'GREEN',
		provider: 'GREEN',
		account: { blocked: false },
		cardPaymentsAvailable: true,
		canCheckout: true,
		checkoutBlockers: [],
		receiptSms: { available: true, reason: null, unitsLeft: null },
		notices: []
	},
	...extra
});

const business = {
	source: 'TRADER',
	snapshot: {
		sourceErpTraderId: '0199a0d0-0000-7000-8000-000000000101',
		sourcePatientId: null,
		taxNumberMasked: '•••••0152',
		taxNumber: WHOLE_TAX_NUMBER,
		name: 'Φαρμακευτική Αττικής Α.Ε.',
		country: 'GR',
		city: 'Αθήνα',
		address: 'Λεωφόρος Κηφισίας 1',
		phoneNumber: '2106901200',
		taxOffice: 'ΦΑΕ Αθηνών'
	}
};

type Call = { method: string; path: string; search: Record<string, string>; body: unknown };

function serve(reply: unknown = view()) {
	const calls: Call[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(String(input));
			calls.push({
				method: init?.method ?? 'GET',
				path: url.pathname.replace(/^\/api\/v1/u, ''),
				search: Object.fromEntries(url.searchParams),
				body: init?.body ? JSON.parse(String(init.body)) : undefined
			});
			return new Response(JSON.stringify({ status: 'success', message: '', data: reply }), {
				status: 200
			});
		})
	);
	return calls;
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('🔴 D-W62-6B · «Νέα απόδειξη» — the whole receipt, field by field (wave 6.2, screen 107)', () => {
	it('D-W62-6B: id, version, office, series with its next number, «Ιδιώτης», lines, VAT table, totals, note, blockers — nothing of the delivery', () => {
		const cart = mapTillSaleCart(view());
		expect(cart).toEqual({
			id: CART,
			version: 4,
			officeId: OFFICE,
			series: {
				id: SERIES,
				code: 'ΑΠΥ-Α',
				name: 'Απόδειξη παροχής υπηρεσιών',
				isInvoice: false,
				nextNumber: 129,
				// D-W62-75 (card w62-w7): the receipt's series says whether it takes services only (108).
				serviceOnly: false,
				goodsSeries: null,
				// D-W62-A2 (card w62-w10): no business series in the answer, none on a receipt's private side.
				businessSeries: null,
				privateSeries: null
			},
			customer: null,
			// D-W62-A0 (card w62-w10): no patient in the answer.
			patient: null,
			// D-W62-G9 (card w62-w16): no appointment in the answer.
			appointment: null,
			lines: [
				{
					id: '0199a0d0-0000-7000-8000-000000000101',
					number: 1,
					itemId: null,
					description: 'Ιατρική επίσκεψη',
					unit: 'piece',
					type: 'service',
					quantity: 1,
					unitInCents: 6000,
					totalInCents: 6000,
					vatRate: 0,
					exempt: true,
					maxLineInCents: 20000,
					maxQuantity: null,
					itemUnitInCents: null,
					ownPrice: false,
					warnings: []
				},
				expect.objectContaining({ number: 2, unitInCents: 3000, totalInCents: 3000 })
			],
			vatTable: [{ rate: 0, netInCents: 9000, vatInCents: 0, totalInCents: 9000 }],
			totals: {
				netInCents: 9000,
				vatInCents: 0,
				feeInCents: 0,
				taxInCents: 0,
				totalInCents: 9000
			},
			taxes: [],
			notes: null,
			blockers: [],
			accountBlocked: false,
			// 🔴 D-W62-B2 · U-169 (card w62-w11, screen 112): the payment's facts — the whole mobile / email never read.
			// D-W62-BJ (card w62-w11b): the SMS units left, `null` when the receipt provider sends the SMS.
			// Widened by D-W63-52 (card w63-w5, screen 128 ⇒ 112): the doctor's open ways — an answer without the list keeps both.
			payment: {
				methods: [],
				smsMasked: null,
				smsSource: null,
				emailMasked: null,
				emailSource: null,
				sms: { available: true, refusal: null, unitsLeft: null },
				enabled: { sms: true, email: true }
			}
		});
		expect(JSON.stringify(cart)).not.toMatch(/example\.test|6900000000|094259216|doctorId/u);
	});

	it('🔴 D-W62-63 · U-169 (negative): a business — its name, the four last characters of the MASK, its country and city; the whole tax number never, even if the server sent it, nor its address, phone or tax office', () => {
		const cart = mapTillSaleCart(view({ counterpart: business }));
		expect(cart?.customer).toEqual({
			kind: 'business',
			name: 'Φαρμακευτική Αττικής Α.Ε.',
			taxTail: '0152',
			country: 'GR',
			city: 'Αθήνα',
			// D-W62-AB (card w62-w10): the business it is, for the row 111 marks.
			traderId: '0199a0d0-0000-7000-8000-000000000101'
		});
		const kept = JSON.stringify(cart);
		for (const hidden of [WHOLE_TAX_NUMBER, 'Κηφισίας', '2106901200', 'ΦΑΕ']) {
			expect(kept, hidden).not.toContain(hidden);
		}
		const unmasked = mapTillSaleCart(
			view({
				counterpart: {
					...business,
					snapshot: { ...business.snapshot, taxNumberMasked: WHOLE_TAX_NUMBER }
				}
			})
		);
		expect(unmasked?.customer?.taxTail).toBe('0152');
	});

	it('D-W62-6B: a patient by name alone; a rate of VAT and its rows; taxes, notes, the blockers the contract names; an invoice', () => {
		const cart = mapTillSaleCart(
			view({
				counterpart: {
					source: 'PATIENT',
					snapshot: { name: 'Σοφία Ρήγα', taxNumberMasked: '•••••0014', city: 'Αθήνα' }
				},
				series: { ...view().series, characteristics: { isInvoice: true }, nextNumberPeek: null },
				lines: [
					line(1, {
						vatRate: 24,
						vatExemption: null,
						quantity: 1.5,
						maxSellingQuantity: 20,
						warnings: ['ITEM_TOTAL_OVER_MAX', 7]
					})
				],
				vatTable: [
					{ vatRate: 24, netAmountInCents: 4839, vatAmountInCents: 1161, totalAmountInCents: 6000 }
				],
				taxes: [
					{
						id: '0199a0d0-0000-7000-8000-000000000201',
						sourceDocumentSeriesTaxId: '0199a0d0-0000-7000-8000-000000000301',
						category: 'WITHHOLDING_TAX',
						taxCategory: 3,
						taxPercent: 20,
						proceed: 'NOT_ASKED_YET',
						needsAnswer: true,
						thresholdGrossAmountInCents: 0,
						taxAmountInCents: 0,
						feeAmountInCents: 0,
						amountIfGrantedInCents: 968,
						willBePaid: false
					},
					{ id: 'x', category: 'OTHER', taxPercent: 1, taxAmountInCents: 1 }
				],
				notes: 'Πληρωμή για τις επισκέψεις\nΝοεμβρίου',
				readiness: {
					account: { blocked: true },
					checkoutBlockers: ['ACCOUNT_BLOCKED', 'COUNTERPART_REQUIRED', 'NOT_A_CODE']
				}
			})
		);
		expect(cart?.customer).toEqual({
			kind: 'patient',
			name: 'Σοφία Ρήγα',
			taxTail: '',
			country: 'GR',
			city: null,
			traderId: null
		});
		expect(cart?.series).toEqual(expect.objectContaining({ isInvoice: true, nextNumber: null }));
		expect(cart?.lines[0]).toEqual(
			expect.objectContaining({
				quantity: 1.5,
				vatRate: 24,
				exempt: false,
				maxQuantity: 20,
				warnings: ['ITEM_TOTAL_OVER_MAX']
			})
		);
		expect(cart?.vatTable).toEqual([
			{ rate: 24, netInCents: 4839, vatInCents: 1161, totalInCents: 6000 }
		]);
		// D-W62-90 · D-W62-91 (card w62-w9, screen 110): the tax's series rule, code, state, threshold and «Ναι» amount too.
		expect(cart?.taxes).toEqual([
			{
				id: '0199a0d0-0000-7000-8000-000000000201',
				seriesTaxId: '0199a0d0-0000-7000-8000-000000000301',
				kind: 'withholding',
				percent: 20,
				taxCategory: 3,
				proceed: 'NOT_ASKED_YET',
				needsAnswer: true,
				thresholdInCents: 0,
				amountInCents: 0,
				ifGrantedInCents: 968,
				willBePaid: false
			}
		]);
		expect(cart?.notes).toBe('Πληρωμή για τις επισκέψεις\nΝοεμβρίου');
		expect(cart?.blockers).toEqual(['ACCOUNT_BLOCKED', 'COUNTERPART_REQUIRED']);
		expect(cart?.accountBlocked).toBe(true);
	});

	it('D-W62-67 (negative): a receipt no longer open (paid, being paid, cancelled), an answer that is no receipt, a total that is no whole number of cents — none (`null`)', () => {
		for (const answer of [
			null,
			undefined,
			'cart',
			[],
			view({ status: 'CHECKED_OUT' }),
			view({ status: 'CHECKING_OUT' }),
			view({ status: 'ABANDONED' }),
			view({ id: 'not-an-id' }),
			view({ officeId: null }),
			view({ version: 0 }),
			view({ totals: { ...view().totals, totalAmountInCents: '9000' } }),
			view({ totals: { ...view().totals, netAmountInCents: 12.5 } }),
			view({ lines: Array.from({ length: 501 }, (_, index) => line(index + 1)) })
		]) {
			expect(mapTillSaleCart(answer), JSON.stringify(answer)?.slice(0, 80)).toBeNull();
		}
	});

	it('U-65.6 (negative): a broken line, a series without its code, markup in a word — a line dropped, no series, the markup a word', () => {
		const cart = mapTillSaleCart(
			view({
				series: { id: SERIES, abbreviation: '' },
				lines: [
					line(1, { description: '<b>Πράξη</b>' }),
					line(2, { quantity: 0 }),
					line(3, { totalAmountInCents: -1 }),
					line(4, { vatRate: 140 }),
					'line',
					null
				]
			})
		);
		expect(cart?.series).toBeNull();
		expect(cart?.lines.map((entry) => entry.description)).toEqual(['<b>Πράξη</b>']);
	});
});

describe('🔴 D-W62-69 · the receipt’s read and writes (wave 6.2, screen 107)', () => {
	it('D-W62-67: ONE receipt by its id (escaped) — a `GET` alone, personal, under the sale’s root', async () => {
		const calls = serve();
		expect(await getTillSaleCart(CART)).toEqual(expect.objectContaining({ id: CART, version: 4 }));
		await getTillSaleCart('../x');
		expect(calls.map((call) => [call.method, call.path])).toEqual([
			['GET', `/erp-cart/carts/${CART}`],
			['GET', '/erp-cart/carts/..%2Fx']
		]);
		const options = tillSaleCartQuery(CART);
		expect(options.queryKey).toEqual(['till', 'sale', 'cart', CART]);
		expect(options.meta).toEqual(personalQueryMeta);
	});

	it('D-W62-69: «−» / «+» `PATCH …/lines/{n}` with `quantity`; the last one `DELETE …/lines/{n}`; the note `PATCH` with `notes` (none: `null`); «Ακύρωση» `DELETE` — each with the version last read, nothing else', async () => {
		const calls = serve();
		await setTillSaleQuantity(CART, 2, 3, 4);
		await removeTillSaleLine(CART, 1, 5);
		await writeTillSaleNote(CART, 'Νοέμβριος', 6);
		await writeTillSaleNote(CART, null, 7);
		await abandonTillSaleCart(CART, 8);
		expect(calls).toEqual([
			{
				method: 'PATCH',
				path: `/erp-cart/carts/${CART}/lines/2`,
				search: {},
				body: { expectedVersion: 4, quantity: 3 }
			},
			{
				method: 'DELETE',
				path: `/erp-cart/carts/${CART}/lines/1`,
				search: {},
				body: { expectedVersion: 5 }
			},
			{
				method: 'PATCH',
				path: `/erp-cart/carts/${CART}`,
				search: {},
				body: { expectedVersion: 6, notes: 'Νοέμβριος' }
			},
			{
				method: 'PATCH',
				path: `/erp-cart/carts/${CART}`,
				search: {},
				body: { expectedVersion: 7, notes: null }
			},
			{
				method: 'DELETE',
				path: `/erp-cart/carts/${CART}`,
				search: {},
				body: { expectedVersion: 8 }
			}
		]);
	});
});

describe('🔴 D-W62-75 … 78 · «Προσθήκη στην απόδειξη» — what the receipt says of 108 and its one write (wave 6.2, card w62-w7)', () => {
	const ITEM = '0199a0d0-0000-7000-8000-0000000000e1';
	const GOODS = '0199a0d0-0000-7000-8000-0000000000c2';
	const goodsSeries = {
		id: GOODS,
		series: 'ΑΛΠ',
		abbreviation: 'ΑΛΠ-Α',
		description: 'Απόδειξη λιανικής πώλησης',
		myDataType: '11.1',
		nextNumberPeek: 41
	};

	it('D-W62-72 · D-W62-77: a series of services only — `serviceOnly` and the goods’ series of the office (its words, or none for the client to name by its type)', () => {
		const cart = mapTillSaleCart(
			view({ series: { ...view().series, serviceOnly: true, goodsSeries } })
		);
		expect(cart?.series).toEqual(
			expect.objectContaining({
				serviceOnly: true,
				goodsSeries: {
					id: GOODS,
					code: 'ΑΛΠ-Α',
					name: 'Απόδειξη λιανικής πώλησης',
					myDataType: '11.1',
					nextNumber: 41
				}
			})
		);
		const unnamed = mapTillSaleCart(
			view({
				series: {
					...view().series,
					serviceOnly: true,
					goodsSeries: { ...goodsSeries, description: null }
				}
			})
		);
		expect(unnamed?.series?.goodsSeries?.name).toBeNull();
	});

	it('D-W62-72 (negative): no goods’ series kept for a series that takes goods, nor one that is no series (no id, a word for an id)', () => {
		expect(
			mapTillSaleCart(view({ series: { ...view().series, serviceOnly: false, goodsSeries } }))
				?.series?.goodsSeries
		).toBeNull();
		for (const broken of [
			{ ...goodsSeries, id: 'ΑΛΠ' },
			{ ...goodsSeries, abbreviation: '' },
			{ ...goodsSeries, myDataType: null },
			'ΑΛΠ'
		]) {
			expect(
				mapTillSaleCart(
					view({ series: { ...view().series, serviceOnly: true, goodsSeries: broken } })
				)?.series?.goodsSeries
			).toBeNull();
		}
	});

	// D-W62-82 · D-W62-87 (card w62-w8, screen 109): the item's own price is kept now — «Κανονική τιμή» and «Επαναφορά» read it.
	it('D-W62-71 · D-W62-75: a line keeps the item it came from and «τιμή αυτής της απόδειξης» (`ownPrice`); D-W62-82: and the item’s own price (none when it is no whole number of cents)', () => {
		const cart = mapTillSaleCart(
			view({
				lines: [
					line(1, { sourceErpItemId: ITEM, ownPrice: true, itemGrossUnitAmountInCents: 4000 }),
					line(2, { sourceErpItemId: 'x', ownPrice: 'yes', itemGrossUnitAmountInCents: 40.5 }),
					line(3, { itemGrossUnitAmountInCents: -1 })
				]
			})
		);
		expect(cart?.lines[0]).toEqual(
			expect.objectContaining({ itemId: ITEM, ownPrice: true, itemUnitInCents: 4000 })
		);
		expect(cart?.lines[1]).toEqual(
			expect.objectContaining({ itemId: null, ownPrice: false, itemUnitInCents: null })
		);
		expect(cart?.lines[2]).toEqual(expect.objectContaining({ itemUnitInCents: null }));
	});

	it('🔴 D-W62-80 (card w62-w8): the item’s limits as they are now — the maximum LINE amount and the maximum quantity; none that is not above 0', () => {
		const cart = mapTillSaleCart(
			view({
				lines: [
					line(1, { maxSellingPriceInCents: 20000, maxSellingQuantity: 3 }),
					line(2, { maxSellingPriceInCents: 0, maxSellingQuantity: -2 })
				]
			})
		);
		expect(cart?.lines[0]).toEqual(
			expect.objectContaining({ maxLineInCents: 20000, maxQuantity: 3 })
		);
		expect(cart?.lines[1]).toEqual(
			expect.objectContaining({ maxLineInCents: null, maxQuantity: null })
		);
	});

	it('🔴 D-W62-8B · D-W62-82 (card w62-w8, screen 109): «Αποθήκευση» — ONE `PATCH …/lines/{n}` with the quantity AND the price, the version last read, nothing else', async () => {
		const calls = serve();
		await changeTillSaleLine(CART, 1, { quantity: 2, priceInCents: 5000 }, 4);
		expect(calls).toEqual([
			{
				method: 'PATCH',
				path: `/erp-cart/carts/${CART}/lines/1`,
				search: {},
				body: { expectedVersion: 4, quantity: 2, grossUnitPriceInCents: 5000 }
			}
		]);
	});

	it('🔴 D-W62-76 … 78: «+» `POST …/lines` — the item, one of it, the version; with the price of this receipt and the goods’ series only when given', async () => {
		const calls = serve();
		await addTillSaleLine(CART, { itemId: ITEM }, 4);
		await addTillSaleLine(CART, { itemId: ITEM, priceInCents: 8000 }, 5);
		await addTillSaleLine(CART, { itemId: ITEM, priceInCents: 1860, seriesId: GOODS }, 6);
		expect(calls).toEqual([
			{
				method: 'POST',
				path: `/erp-cart/carts/${CART}/lines`,
				search: {},
				body: { expectedVersion: 4, sourceErpItemId: ITEM, quantity: 1 }
			},
			{
				method: 'POST',
				path: `/erp-cart/carts/${CART}/lines`,
				search: {},
				body: {
					expectedVersion: 5,
					sourceErpItemId: ITEM,
					quantity: 1,
					grossUnitPriceInCents: 8000
				}
			},
			{
				method: 'POST',
				path: `/erp-cart/carts/${CART}/lines`,
				search: {},
				body: {
					expectedVersion: 6,
					sourceErpItemId: ITEM,
					quantity: 1,
					grossUnitPriceInCents: 1860,
					documentSeriesId: GOODS
				}
			}
		]);
	});
});

describe('🔴 D-W62-90 … 97 · screen 110 — the series of this receipt and the answers of its taxes (wave 6.2, card w62-w9)', () => {
	const TAX = '0199a0d0-0000-7000-8000-000000000201';
	const tax = (extra: Record<string, unknown> = {}) => ({
		id: TAX,
		sourceDocumentSeriesTaxId: '0199a0d0-0000-7000-8000-000000000301',
		category: 'WITHHOLDING_TAX',
		taxCategory: 3,
		taxPercent: 20,
		proceed: 'AUTO_GRANTED_OVER',
		needsAnswer: false,
		thresholdGrossAmountInCents: 30000,
		taxAmountInCents: 7200,
		feeAmountInCents: 0,
		amountIfGrantedInCents: 7200,
		willBePaid: true,
		...extra
	});

	it('D-W62-97: «Αλλαγή» — `PUT …/series` with the series and the version last read, nothing else (the office’s default is not named)', async () => {
		const calls = serve();
		await setTillSaleSeries(CART, SERIES, 4);
		expect(calls).toEqual([
			{
				method: 'PUT',
				path: `/erp-cart/carts/${CART}/series`,
				search: {},
				body: { expectedVersion: 4, documentSeriesId: SERIES }
			}
		]);
	});

	it('D-W62-90: «Ναι» / «Όχι» — `PUT …/taxes/answers` with ONE answer: the tax’s id of the version last read, its answer, that version', async () => {
		const calls = serve();
		await answerTillSaleTax(CART, TAX, 'GRANTED_AT_ASKED', 5);
		await answerTillSaleTax(CART, TAX, 'NOT_GRANTED_AT_ASKED', 6);
		expect(calls.map((call) => [call.method, call.path, call.body])).toEqual([
			[
				'PUT',
				`/erp-cart/carts/${CART}/taxes/answers`,
				{ expectedVersion: 5, answers: [{ taxId: TAX, proceed: 'GRANTED_AT_ASKED' }] }
			],
			[
				'PUT',
				`/erp-cart/carts/${CART}/taxes/answers`,
				{ expectedVersion: 6, answers: [{ taxId: TAX, proceed: 'NOT_GRANTED_AT_ASKED' }] }
			]
		]);
	});

	it('D-W62-91: the fee by its own amount; (negative, U-65.6) a state the contract does not name is none of the asking ones (`DISABLED`), a «Ναι» amount that is no whole number of cents the amount now, a threshold that is none 0', () => {
		const cart = mapTillSaleCart(
			view({
				taxes: [
					tax(),
					tax({
						id: '0199a0d0-0000-7000-8000-000000000202',
						sourceDocumentSeriesTaxId: 'not-an-id',
						category: 'DIGITAL_TRANSACTION_FEE',
						taxPercent: 1.2,
						proceed: 'ASKED_SOMEHOW',
						thresholdGrossAmountInCents: null,
						taxAmountInCents: 0,
						feeAmountInCents: 120,
						amountIfGrantedInCents: 1.5
					})
				]
			})
		);
		expect(cart?.taxes.map((entry) => [entry.kind, entry.proceed, entry.amountInCents])).toEqual([
			['withholding', 'AUTO_GRANTED_OVER', 7200],
			['fee', 'DISABLED', 120]
		]);
		expect(cart?.taxes[0]).toEqual(
			expect.objectContaining({ thresholdInCents: 30000, ifGrantedInCents: 7200 })
		);
		expect(cart?.taxes[1]).toEqual(
			expect.objectContaining({ seriesTaxId: null, thresholdInCents: 0, ifGrantedInCents: 120 })
		);
	});
});

describe('🔴 D-W62-G0 · G1 · G5 · screen 117 — a receipt from an appointment (wave 6.2, card w62-w16)', () => {
	const APPOINTMENT = '0199a0d0-0000-7000-8000-0000000001a1';
	const SERVICE = '0199a0d0-0000-7000-8000-0000000001a2';
	const ITEM = '0199a0d0-0000-7000-8000-0000000001a3';
	const appointment = (services: unknown[]) => ({
		id: APPOINTMENT,
		startTime: '2026-11-14T07:30:00.000Z',
		status: 'completed',
		services
	});

	it('D-W62-G5 · G9: the appointment of the receipt — its id, start, each active service with its share in cents, its item, «λείπει είδος»; the blocker kept', () => {
		const cart = mapTillSaleCart(
			view({
				appointmentId: APPOINTMENT,
				appointment: appointment([
					{
						doctorServiceId: SERVICE,
						title: 'Υπέρηχος καρδιάς',
						quantity: 1,
						amountInCents: 8000,
						itemId: null,
						missingItem: true
					}
				]),
				readiness: {
					account: { blocked: false },
					checkoutBlockers: ['CART_EMPTY', 'APPOINTMENT_ITEM_MISSING']
				}
			})
		);
		expect(cart?.appointment).toEqual({
			id: APPOINTMENT,
			startTime: '2026-11-14T07:30:00.000Z',
			services: [
				{
					serviceId: SERVICE,
					title: 'Υπέρηχος καρδιάς',
					amountInCents: 8000,
					itemId: null,
					missingItem: true
				}
			]
		});
		expect(cart?.blockers).toEqual(['CART_EMPTY', 'APPOINTMENT_ITEM_MISSING']);
	});

	it('🔴 U-65.6 (negative): an appointment without its id or its start is none; a service without its id, title or whole cents is dropped', () => {
		expect(
			mapTillSaleCart(view({ appointment: { id: 'x', startTime: '2026-11-14T07:30:00.000Z' } }))
				?.appointment
		).toBeNull();
		expect(
			mapTillSaleCart(view({ appointment: { id: APPOINTMENT, startTime: 'today' } }))?.appointment
		).toBeNull();
		const services = mapTillSaleCart(
			view({
				appointment: appointment([
					{ doctorServiceId: 'not-an-id', title: 'Α', amountInCents: 1, missingItem: true },
					{ doctorServiceId: SERVICE, title: '', amountInCents: 1, missingItem: true },
					{ doctorServiceId: SERVICE, title: 'Β', amountInCents: 1.5, missingItem: true },
					{
						doctorServiceId: SERVICE,
						title: 'Γ',
						amountInCents: 100,
						itemId: 'x',
						missingItem: 'yes'
					}
				])
			})
		)?.appointment?.services;
		expect(services).toEqual([
			{ serviceId: SERVICE, title: 'Γ', amountInCents: 100, itemId: null, missingItem: false }
		]);
	});

	it('🔴 D-W62-G0 · G8: «Απόδειξη» of an appointment — ONE `POST /erp-cart/carts` with the office and the appointment alone (no patient, no series), `replace` only when asked', async () => {
		const calls = serve(view({ appointmentId: APPOINTMENT }));
		expect(await createTillSaleCart(OFFICE, false, APPOINTMENT)).toBe(CART);
		await createTillSaleCart(OFFICE, true, APPOINTMENT);
		await createTillSaleCart(OFFICE);
		expect(calls).toEqual([
			{
				method: 'POST',
				path: '/erp-cart/carts',
				search: {},
				body: { officeId: OFFICE, appointmentId: APPOINTMENT }
			},
			{
				method: 'POST',
				path: '/erp-cart/carts',
				search: { replace: 'true' },
				body: { officeId: OFFICE, appointmentId: APPOINTMENT }
			},
			{ method: 'POST', path: '/erp-cart/carts', search: {}, body: { officeId: OFFICE } }
		]);
	});

	it('🔴 D-W62-G1 · GA: «Διαλέξτε είδος» — ONE `POST …/lines` with the item, the service and (with «πάντα») the tie; never a quantity or a price', async () => {
		const calls = serve();
		await addTillSaleServiceLine(CART, { itemId: ITEM, serviceId: SERVICE, link: true }, 4);
		await addTillSaleServiceLine(CART, { itemId: ITEM, serviceId: SERVICE, link: false }, 5);
		expect(calls.map((call) => [call.method, call.path, call.body])).toEqual([
			[
				'POST',
				`/erp-cart/carts/${CART}/lines`,
				{
					expectedVersion: 4,
					sourceErpItemId: ITEM,
					sourceDoctorServiceId: SERVICE,
					linkDoctorService: true
				}
			],
			[
				'POST',
				`/erp-cart/carts/${CART}/lines`,
				{ expectedVersion: 5, sourceErpItemId: ITEM, sourceDoctorServiceId: SERVICE }
			]
		]);
	});
});
