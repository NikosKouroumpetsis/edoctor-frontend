import { describe, expect, it } from 'vitest';
import type { TillSaleCart, TillSaleTax } from '$modules/till/api/cart';
import type { TillTaxCatalogue } from '$modules/till/api/series';
import {
	isTillSaleTaxAsking,
	tillSaleHasAskingTax,
	tillSaleTaxAnswerOf,
	tillSaleTaxCards,
	tillSaleTaxRows
} from './index';

const RULE = '0199a0d0-0000-7000-8000-000000000301';

const tax = (extra: Partial<TillSaleTax> = {}): TillSaleTax => ({
	id: '0199a0d0-0000-7000-8000-000000000201',
	seriesTaxId: RULE,
	kind: 'withholding',
	percent: 20,
	taxCategory: 3,
	proceed: 'NOT_ASKED_YET',
	needsAnswer: true,
	thresholdInCents: 0,
	amountInCents: 0,
	ifGrantedInCents: 7200,
	willBePaid: false,
	...extra
});

/** A made-up invoice ΤΠΥ-Α of 360,00 € (no VAT), with the taxes given. */
const cart = (taxes: TillSaleTax[], net = 36000): TillSaleCart => ({
	id: '0199a0d0-0000-7000-8000-0000000000d1',
	version: 4,
	officeId: '0199a0d0-0000-7000-8000-0000000000b1',
	series: {
		id: '0199a0d0-0000-7000-8000-0000000000c3',
		code: 'ΤΠΥ-Α',
		name: 'Τιμολόγιο παροχής υπηρεσιών',
		isInvoice: true,
		nextNumber: 15,
		serviceOnly: true,
		goodsSeries: null,
		// D-W62-A2: the targets of 111, none here.
		businessSeries: null,
		privateSeries: null
	},
	customer: null,
	patient: null,
	appointment: null,
	lines: [],
	vatTable: [],
	totals: {
		netInCents: net,
		vatInCents: 0,
		feeInCents: 0,
		taxInCents: 0,
		totalInCents: net
	},
	taxes,
	notes: null,
	blockers: [],
	accountBlocked: false,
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

const CATALOGUE: TillTaxCatalogue = {
	WITHHOLDING_TAX: [
		{ code: 3, label: 'Περιπτ. δ΄ - Αμοιβές συμβουλών διοίκησης - 20%', percent: 20 }
	],
	DIGITAL_TRANSACTION_FEE: [{ code: 1, label: 'Τέλος ψηφιακής συναλλαγής 1,2%', percent: 1.2 }]
};

/** The same value with the currency's no-break space written as a space (`Intl`'s «72,00 €»). */
const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value).replace(/\u00a0/gu, ' ')) as T;
const cardsOf = (...args: Parameters<typeof tillSaleTaxCards>) => plain(tillSaleTaxCards(...args));
const rowsOf = (...args: Parameters<typeof tillSaleTaxRows>) => plain(tillSaleTaxRows(...args));

describe('🔴 D-W62-98 · «Φόροι του τιμολογίου» (wave 6.2, card w62-w9, screen 110 on 107)', () => {
	it('D-W62-98 (`q10=over`): on by itself above its threshold — «−72,00 €», «…πάνω από 300,00 €, όπως ορίσατε στη σειρά ΤΠΥ-Α.»', () => {
		const over = tax({
			proceed: 'AUTO_GRANTED_OVER',
			needsAnswer: false,
			thresholdInCents: 30000,
			amountInCents: 7200,
			willBePaid: true
		});
		expect(cardsOf(cart([over]), null, 'el')).toEqual([
			expect.objectContaining({
				title: 'Παρακράτηση φόρου 20 %',
				value: '−72,00 €',
				line: 'Μπαίνει μόνη της πάνω από 300,00 €, όπως ορίσατε στη σειρά ΤΠΥ-Α.',
				asks: false,
				required: false
			})
		]);
	});

	it('D-W62-98 · D-W62-9C (`q10=under`): below it — «Όχι σε αυτό το τιμολόγιο», «…· αυτό είναι {ποσό}.» (the server’s net + VAT)', () => {
		const under = tax({
			proceed: 'AUTO_GRANTED_OVER',
			needsAnswer: false,
			thresholdInCents: 30000,
			ifGrantedInCents: 4800
		});
		const [card] = cardsOf(cart([under], 24000), null, 'el');
		expect(card).toEqual(
			expect.objectContaining({
				value: 'Όχι σε αυτό το τιμολόγιο',
				line: 'Μπαίνει μόνη της πάνω από 300,00 €· αυτό είναι 240,00 €.'
			})
		);
	});

	it('D-W62-98: «Πάντα» — «−{ποσό}», «Μπαίνει μόνη της, όπως ορίσατε στη σειρά ΤΠΥ-Α.»; the fee «+{ποσό}» under 103’s word', () => {
		const always = tax({
			proceed: 'AUTO_GRANTED',
			needsAnswer: false,
			amountInCents: 7200,
			willBePaid: true
		});
		const fee = tax({
			seriesTaxId: null,
			kind: 'fee',
			percent: 1.2,
			taxCategory: 1,
			proceed: 'AUTO_GRANTED',
			needsAnswer: false,
			amountInCents: 432,
			ifGrantedInCents: 432,
			willBePaid: true
		});
		expect(
			cardsOf(cart([always, fee]), null, 'el').map((card) => [card.title, card.value, card.line])
		).toEqual([
			['Παρακράτηση φόρου 20 %', '−72,00 €', 'Μπαίνει μόνη της, όπως ορίσατε στη σειρά ΤΠΥ-Α.'],
			['Τέλος ψηφιακής συναλλαγής', '+4,32 €', 'Μπαίνει μόνη της, όπως ορίσατε στη σειρά ΤΠΥ-Α.']
		]);
	});

	it('D-W62-98 · D-W62-91 (`q10=ask`, `askyes`): asking — the kind as the server’s catalogue writes it, «Απαντήστε…» while unanswered, «Ναι · −{amountIfGranted}»', () => {
		const [asking] = cardsOf(cart([tax()]), CATALOGUE, 'el');
		expect(asking).toEqual(
			expect.objectContaining({
				key: RULE,
				value: null,
				line: 'Περιπτ. δ΄ - Αμοιβές συμβουλών διοίκησης - 20%. Η σειρά ΤΠΥ-Α ρωτά σε κάθε τιμολόγιο.',
				asks: true,
				required: true,
				answer: null,
				yes: 'Ναι · −72,00 €'
			})
		);
		const [yes] = cardsOf(
			cart([tax({ proceed: 'GRANTED_AT_ASKED', needsAnswer: false })]),
			null,
			'el'
		);
		expect(yes).toEqual(
			expect.objectContaining({
				line: 'Παρακράτηση φόρου 20 %. Η σειρά ΤΠΥ-Α ρωτά σε κάθε τιμολόγιο.',
				required: false,
				answer: 'yes'
			})
		);
		const [no] = cardsOf(cart([tax({ proceed: 'NOT_GRANTED_AT_ASKED' })]), null, 'el');
		expect(no.answer).toBe('no');
		const [feeAsks] = cardsOf(
			cart([tax({ kind: 'fee', percent: 1.2, taxCategory: 1, ifGrantedInCents: 432 })]),
			CATALOGUE,
			'en'
		);
		expect(feeAsks).toEqual(
			expect.objectContaining({
				title: 'Digital transaction fee',
				line: 'Τέλος ψηφιακής συναλλαγής 1,2%. Series ΤΠΥ-Α asks on every invoice.',
				yes: 'Yes · +€4.32'
			})
		);
	});

	it('(negative) a tax that is off is not shown; a receipt without taxes has no card and no row', () => {
		expect(cardsOf(cart([tax({ proceed: 'DISABLED' })]), null, 'el')).toEqual([]);
		expect(cardsOf(cart([]), null, 'el')).toEqual([]);
		expect(rowsOf(cart([]), 'el')).toEqual([]);
		expect(tillSaleHasAskingTax(null)).toBe(false);
		expect(tillSaleHasAskingTax(cart([tax({ proceed: 'AUTO_GRANTED' })]))).toBe(false);
		expect(tillSaleHasAskingTax(cart([tax({ proceed: 'NOT_GRANTED_AT_ASKED' })]))).toBe(true);
	});

	it('D-W62-99: «Σύνολο» — each tax that goes on before «Πληρωτέο», the server’s amount (the fee «+»); none that does not', () => {
		const rows = rowsOf(
			cart([
				tax({ proceed: 'GRANTED_AT_ASKED', amountInCents: 7200, willBePaid: true }),
				tax({
					seriesTaxId: null,
					kind: 'fee',
					percent: 1.2,
					proceed: 'AUTO_GRANTED',
					amountInCents: 432,
					willBePaid: true
				}),
				tax({ seriesTaxId: 'x', proceed: 'NOT_GRANTED_AT_ASKED' })
			]),
			'el'
		);
		expect(rows.map((row) => [row.label, row.amount])).toEqual([
			['Παρακράτηση φόρου 20 %', '−72,00 €'],
			['Τέλος ψηφιακής συναλλαγής', '+4,32 €']
		]);
	});

	it('🔴 D-W62-90 · D-W62-9C: «Ναι» ⇒ «Όχι» ⇒ «Ναι» — each the tax’s id of the receipt last read (new at each write), found by its series’ rule; the same answer, a tax gone or one that does not ask writes nothing', () => {
		const first = cart([tax()]);
		expect(tillSaleTaxAnswerOf(first, RULE, 'yes')).toEqual({
			taxId: '0199a0d0-0000-7000-8000-000000000201',
			proceed: 'GRANTED_AT_ASKED'
		});
		const second = cart([
			tax({ id: '0199a0d0-0000-7000-8000-000000000205', proceed: 'GRANTED_AT_ASKED' })
		]);
		expect(tillSaleTaxAnswerOf(second, RULE, 'no')).toEqual({
			taxId: '0199a0d0-0000-7000-8000-000000000205',
			proceed: 'NOT_GRANTED_AT_ASKED'
		});
		expect(tillSaleTaxAnswerOf(second, RULE, 'yes')).toBeNull();
		expect(tillSaleTaxAnswerOf(second, 'another', 'no')).toBeNull();
		expect(
			tillSaleTaxAnswerOf(cart([tax({ proceed: 'AUTO_GRANTED_OVER' })]), RULE, 'no')
		).toBeNull();
		expect(isTillSaleTaxAsking(tax({ proceed: 'DISABLED' }))).toBe(false);
	});
});
