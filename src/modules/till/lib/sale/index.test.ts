import { describe, expect, it } from 'vitest';
import type { TillSaleCart, TillSaleLine, TillSaleSeries } from '$modules/till/api/cart';
import type { TillItemFacts } from '$modules/till/api/items';
import {
	isTillSaleGoodsOnServices,
	tillSaleAmountChoices,
	tillSaleAmountCents,
	tillSaleAmountItemLine,
	tillSaleAmountRules,
	tillSaleAmountShown,
	tillSaleAmountTyped,
	tillSaleCatalogueLine,
	tillSaleGoodsAsk,
	tillSaleLineOfItem,
	tillSalePriceBody,
	tillSaleReceiptRows,
	tillSaleSeriesLine,
	tillSaleCancelBody,
	tillSaleCountText,
	tillSaleCustomerRow,
	tillSaleHeadLine,
	tillSaleItemCount,
	tillSaleLineText,
	tillSaleNextQuantity,
	tillSaleNoteCounter,
	tillSaleNoteOf,
	tillSaleNoteTyped,
	tillSaleQuantityText,
	tillSaleVatRows,
	tillSaleVatTag
} from './index';

const line = (extra: Partial<TillSaleLine> = {}): TillSaleLine => ({
	id: 'l1',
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
	maxLineInCents: null,
	maxQuantity: null,
	itemUnitInCents: 6000,
	ownPrice: false,
	warnings: [],
	...extra
});

const words = (value: string | null) => value?.replace(/\s/gu, ' ') ?? null;

const cart = (extra: Partial<TillSaleCart> = {}): TillSaleCart => ({
	id: 'c1',
	version: 1,
	officeId: 'o1',
	series: null,
	customer: null,
	// D-W62-A0: no patient linked.
	patient: null,
	// D-W62-G9: no appointment.
	appointment: null,
	lines: [],
	vatTable: [],
	totals: { netInCents: 0, vatInCents: 0, feeInCents: 0, taxInCents: 0, totalInCents: 0 },
	taxes: [],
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
	},
	...extra
});

describe('🔴 «Νέα απόδειξη» — what the page says (wave 6.2, screen 107, D-W62-66 … 6B)', () => {
	it('D-W62-68: the day, and before it the office when the till has more than one', () => {
		expect(tillSaleHeadLine('2026-11-14', null, 'el')).toBe('Σάββατο 14 Νοεμβρίου');
		expect(tillSaleHeadLine('2026-11-14', 'Κηφισίας 120', 'el')).toBe(
			'Κηφισίας 120 · Σάββατο 14 Νοεμβρίου'
		);
	});

	it('D-W62-6A · D-W62-0A: «{π} × {τιμή} · {ΦΠΑ}» — 104’s one tag, the quantity with a comma, two decimals and a dot in the thousands', () => {
		expect(words(tillSaleLineText(line(), 'el'))).toBe('1 × 60,00 € · Χωρίς ΦΠΑ');
		expect(
			words(
				tillSaleLineText(
					line({ quantity: 1.5, unitInCents: 120000, vatRate: 24, exempt: false }),
					'el'
				)
			)
		).toBe('1,5 × 1.200,00 € · ΦΠΑ 24 %');
		expect(tillSaleVatTag(line({ vatRate: 13, exempt: false }), 'en')).toBe('VAT 13%');
		expect(tillSaleQuantityText(2.125, 'el')).toBe('2,125');
		expect(tillSaleVatTag(line(), 'el')).not.toMatch(/άρ/u);
	});

	it('D-W62-69: «+» one more; «−» one less, or `null` (the line leaves) at 1 or below — a decimal quantity too, within three decimals', () => {
		expect(tillSaleNextQuantity(1, 1)).toBe(2);
		expect(tillSaleNextQuantity(3, -1)).toBe(2);
		expect(tillSaleNextQuantity(2, -1)).toBe(1);
		expect(tillSaleNextQuantity(1, -1)).toBeNull();
		expect(tillSaleNextQuantity(1.5, -1)).toBe(0.5);
		expect(tillSaleNextQuantity(0.5, -1)).toBeNull();
		expect(tillSaleNextQuantity(0.1, 1)).toBe(1.1);
		expect(tillSaleNextQuantity(2.333, 1)).toBe(3.333);
	});

	it('D-W62-68: the bar’s count — a whole quantity counts as many, a part of a unit as one; «1 είδος», «{ν} είδη»', () => {
		expect(tillSaleItemCount([line(), line({ id: 'l2', quantity: 3 })])).toBe(4);
		expect(tillSaleItemCount([line({ quantity: 1.5 })])).toBe(1);
		expect(tillSaleItemCount([])).toBe(0);
		expect(tillSaleCountText(1, 'el')).toBe('1 είδος');
		expect(tillSaleCountText(2, 'el')).toBe('2 είδη');
		expect(tillSaleCountText(0, 'en')).toBe('0 items');
	});

	it('D-W62-68 · D-W62-63 · U-169: «Πελάτης» — «Ιδιώτης»; «Λείπει» on an invoice; a patient by name; a business with «ΑΦΜ •••••0152 · Αθήνα», «ΑΦΜ ΕΕ» abroad', () => {
		expect(tillSaleCustomerRow(null, false, 'el')).toEqual({
			value: 'Ιδιώτης',
			line: 'Για ιδιώτη δεν χρειάζονται στοιχεία.',
			missing: false
		});
		expect(tillSaleCustomerRow(null, true, 'el')).toEqual({
			value: 'Λείπει',
			line: null,
			missing: true
		});
		expect(
			tillSaleCustomerRow(
				{
					kind: 'patient',
					name: 'Σοφία Ρήγα',
					taxTail: '',
					country: 'GR',
					city: null,
					traderId: null
				},
				true,
				'el'
			)
		).toEqual({ value: 'Σοφία Ρήγα', line: null, missing: false });
		const domestic = {
			kind: 'business' as const,
			name: 'Φαρμακευτική Αττικής Α.Ε.',
			taxTail: '0152',
			country: 'GR',
			city: 'Αθήνα',
			// D-W62-AB (card w62-w10): the business it is (111 marks its row).
			traderId: null
		};
		expect(tillSaleCustomerRow(domestic, true, 'el').line).toBe('ΑΦΜ •••••0152 · Αθήνα');
		expect(tillSaleCustomerRow({ ...domestic, country: 'DE', city: null }, true, 'el').line).toBe(
			'ΑΦΜ ΕΕ •••••0152'
		);
		expect(
			tillSaleCustomerRow({ ...domestic, taxTail: '', city: null }, true, 'el').line
		).toBeNull();
	});

	it('D-W62-6A: «Σύνολο» — a row for each rate above 0 of the server’s table, else «ΦΠΑ» with the receipt’s VAT', () => {
		const rows = (value: TillSaleCart) =>
			tillSaleVatRows(value, 'el').map((row) => ({ ...row, amount: words(row.amount) }));
		expect(rows(cart())).toEqual([{ key: 'vat', label: 'ΦΠΑ', amount: '0,00 €' }]);
		expect(
			rows(
				cart({
					vatTable: [
						{ rate: 0, netInCents: 3000, vatInCents: 0, totalInCents: 3000 },
						{ rate: 24, netInCents: 4839, vatInCents: 1161, totalInCents: 6000 },
						{ rate: 6, netInCents: 1132, vatInCents: 68, totalInCents: 1200 }
					]
				})
			)
		).toEqual([
			{ key: 'vat-24', label: 'ΦΠΑ 24 %', amount: '11,61 €' },
			{ key: 'vat-6', label: 'ΦΠΑ 6 %', amount: '0,68 €' }
		]);
	});

	it('D-W62-69 · U-255: what the window says leaves — many, one, none', () => {
		expect(tillSaleCancelBody(2, 'el')).toBe(
			'Τα 2 είδη φεύγουν. Δεν έχει κοπεί απόδειξη και δεν χρεώθηκε κανείς.'
		);
		expect(tillSaleCancelBody(1, 'el')).toBe(
			'Το είδος φεύγει. Δεν έχει κοπεί απόδειξη και δεν χρεώθηκε κανείς.'
		);
		expect(tillSaleCancelBody(0, 'el')).toBe('Δεν έχει κοπεί απόδειξη και δεν χρεώθηκε κανείς.');
	});

	it('🔴 D-W62-61 · U-65.6: «Σημείωση» — typed within 500 (never through an emoji), «{ν} / 500» in code points; sent with its lines, without a character the server refuses, empty as none', () => {
		const long = 'α'.repeat(499) + '🩺';
		expect(tillSaleNoteTyped(long)).toBe('α'.repeat(499));
		expect(tillSaleNoteTyped('x'.repeat(600))).toHaveLength(500);
		expect(tillSaleNoteCounter('🩺 ok', 'el')).toBe('4 / 500');
		expect(tillSaleNoteOf('  Νοέμβριος\r\nκαι\tΔεκέμβριος  ')).toBe('Νοέμβριος\nκαι Δεκέμβριος');
		expect(tillSaleNoteOf('a\u0007b\u200Bc\u202Ed\u0000e')).toBe('abcde');
		expect(tillSaleNoteOf('   \n  ')).toBeNull();
		expect(tillSaleNoteOf('')).toBeNull();
		expect(tillSaleNoteOf('<script>alert(1)</script>')).toBe('<script>alert(1)</script>');
	});
});

const series = (extra: Partial<TillSaleSeries> = {}): TillSaleSeries => ({
	id: 's1',
	code: 'ΑΠΥ-Α',
	name: 'Απόδειξη παροχής υπηρεσιών',
	isInvoice: false,
	nextNumber: 129,
	serviceOnly: true,
	goodsSeries: {
		id: 's2',
		code: 'ΑΛΠ-Α',
		name: 'Απόδειξη λιανικής πώλησης',
		myDataType: '11.1',
		nextNumber: 41
	},
	// D-W62-A2: no business / private series to move to.
	businessSeries: null,
	privateSeries: null,
	...extra
});

/** The same value with the currency's no-break space written as a space (`Intl`'s «60,00 €»). */
const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value).replace(/\u00a0/gu, ' ')) as T;

const item = (extra: Partial<TillItemFacts> = {}): TillItemFacts => ({
	id: 'i1',
	description: 'Ιατρική επίσκεψη',
	type: 'service',
	vatRate: 0,
	article22: true,
	totalInCents: 6000,
	archivedAt: null,
	profileService: null,
	...extra
});

describe('🔴 «Προσθήκη στην απόδειξη» — what 108 says (wave 6.2, card w62-w7; D-W62-75 … 7A)', () => {
	it('D-W62-75 (U-272): a line at the price of this receipt says so after its VAT; another does not', () => {
		expect(words(tillSaleLineText(line({ ownPrice: true, unitInCents: 8000 }), 'el'))).toBe(
			'1 × 80,00 € · Χωρίς ΦΠΑ · τιμή αυτής της απόδειξης'
		);
		expect(
			words(tillSaleLineText(line({ ownPrice: true, exempt: false, vatRate: 24 }), 'en'))
		).toBe('1 × €60.00 · VAT 24% · price of this receipt');
		expect(words(tillSaleLineText(line(), 'el'))).toBe('1 × 60,00 € · Χωρίς ΦΠΑ');
	});

	it('D-W62-7A: the series under the title — «{σειρά} · {κωδικός}»; none without a series', () => {
		expect(tillSaleSeriesLine(series(), 'el')).toBe('Απόδειξη παροχής υπηρεσιών · ΑΠΥ-Α');
		expect(tillSaleSeriesLine(null, 'el')).toBeNull();
	});

	it('D-W62-76: the item’s «−» / «+» are those of the FIRST line made of it', () => {
		const lines = [
			line({ id: 'a', itemId: 'x' }),
			line({ id: 'b', itemId: 'i1' }),
			line({ id: 'c', itemId: 'i1' })
		];
		expect(tillSaleLineOfItem(lines, 'i1')?.id).toBe('b');
		expect(tillSaleLineOfItem(lines, 'i9')).toBeNull();
	});

	it('D-W62-76 · D-W62-77: the catalogue line — the price first, the VAT; «Τιμή στην απόδειξη» without one; a good on a receipt of services only says where it goes', () => {
		expect(plain(tillSaleCatalogueLine(item(), series(), 'el'))).toEqual({
			lead: '60,00 €',
			priced: true,
			rest: 'Χωρίς ΦΠΑ'
		});
		expect(tillSaleCatalogueLine(item({ totalInCents: 0 }), series(), 'el')).toEqual({
			lead: 'Τιμή στην απόδειξη',
			priced: false,
			rest: 'Χωρίς ΦΠΑ'
		});
		const good = item({ type: 'good', vatRate: 24, article22: false, totalInCents: 1860 });
		expect(words(tillSaleCatalogueLine(good, series(), 'el').rest)).toBe(
			'ΦΠΑ 24 % · μπαίνει σε απόδειξη λιανικής'
		);
		expect(tillSaleCatalogueLine(good, series({ isInvoice: true }), 'el').rest).toContain(
			'μπαίνει σε τιμολόγιο πώλησης'
		);
		expect(words(tillSaleCatalogueLine(good, series({ serviceOnly: false }), 'el').rest)).toBe(
			'ΦΠΑ 24 %'
		);
		expect(isTillSaleGoodsOnServices(series(), 'product')).toBe(true);
		expect(isTillSaleGoodsOnServices(series(), 'service')).toBe(false);
		expect(isTillSaleGoodsOnServices(null, 'good')).toBe(false);
	});

	it('D-W62-77: the question of a good — the goods’ series by its words, or by its myDATA type without them; none in the office: «Παραστατικά»', () => {
		expect(tillSaleGoodsAsk(series(), 'Ιατρικά αναλώσιμα', 'el')).toEqual({
			title: 'Τα αγαθά θέλουν απόδειξη λιανικής',
			body: 'Η «Απόδειξη παροχής υπηρεσιών» δέχεται μόνο υπηρεσίες. Αυτή η απόδειξη θα κοπεί ως «Απόδειξη λιανικής πώλησης» (ΑΛΠ-Α), με τις υπηρεσίες και το «Ιατρικά αναλώσιμα». Οι επόμενες ανοίγουν πάλι όπως πριν.',
			ready: true
		});
		const unnamed = series({
			goodsSeries: { id: 's2', code: 'ΑΛΠ', name: null, myDataType: '11.1', nextNumber: 1 }
		});
		expect(tillSaleGoodsAsk(unnamed, 'Γάζες', 'el').body).toContain(
			'«Απόδειξη λιανικής πώλησης» (ΑΛΠ)'
		);
		const none = tillSaleGoodsAsk(series({ goodsSeries: null }), 'Γάζες', 'el');
		expect(none.ready).toBe(false);
		expect(none.body).toBe(
			'Η «Απόδειξη παροχής υπηρεσιών» δέχεται μόνο υπηρεσίες και το ιατρείο δεν έχει σειρά για απόδειξη λιανικής. Προσθέστε μία στις «Σειρές παραστατικών».'
		);
		const invoice = tillSaleGoodsAsk(
			series({ isInvoice: true, name: 'Τιμολόγιο παροχής υπηρεσιών', goodsSeries: null }),
			'Γάζες',
			'el'
		);
		expect(invoice.title).toBe('Τα αγαθά θέλουν τιμολόγιο πώλησης');
		expect(invoice.body).toContain('σειρά για τιμολόγιο πώλησης');
	});

	it('D-W62-76: the price window’s words — with the VAT when the item has one', () => {
		expect(tillSalePriceBody(0, 'el')).toBe(
			'Αυτό το είδος δεν έχει σταθερή τιμή. Γράψτε τι πληρώνει ο ασθενής.'
		);
		expect(tillSalePriceBody(24, 'el')).toBe(
			'Αυτό το είδος δεν έχει σταθερή τιμή. Γράψτε τι πληρώνει ο ασθενής, μαζί με τον ΦΠΑ 24 %.'
		);
	});

	it('🔴 D-W62-78 · D-W62-73: an amount typed — the comma in Greek, the dot in English, 7 digits and 2 decimals; in cents only above 0 and within the bound', () => {
		expect(tillSaleAmountRules('el')).toEqual({ separator: ',', maxDigits: 7, maxDecimals: 2 });
		expect(tillSaleAmountRules('en').separator).toBe('.');
		expect(tillSaleAmountTyped('80.505', 'el')).toBe('80,50');
		expect(tillSaleAmountTyped('123456789', 'el')).toBe('1234567');
		expect(tillSaleAmountCents('80,5')).toBe(8050);
		expect(tillSaleAmountCents('80,')).toBe(8000);
		expect(tillSaleAmountCents('0.01')).toBe(1);
		for (const none of ['', '0', '0,00', ',', 'abc', '21474836,48', '99999999']) {
			expect(tillSaleAmountCents(none), none).toBeNull();
		}
		expect(tillSaleAmountCents('21474836,47')).toBe(2_147_483_647);
		expect(tillSaleAmountShown('', 'el')).toBe('0 €');
		expect(tillSaleAmountShown('80,5', 'el')).toBe('80,5 €');
	});

	it('D-W62-78 (U-272): what the receipt writes for the amount — the VAT and «η προεπιλογή σας» / «μόνο αυτή τη φορά»; the window’s choices, services first', () => {
		expect(tillSaleAmountItemLine(item(), true, 'el')).toBe('Χωρίς ΦΠΑ · η προεπιλογή σας');
		expect(
			words(tillSaleAmountItemLine(item({ vatRate: 24, article22: false }), false, 'el'))
		).toBe('ΦΠΑ 24 % · μόνο αυτή τη φορά');
		const choices = tillSaleAmountChoices(
			[
				item({
					id: 'g',
					description: 'Ιατρικά αναλώσιμα',
					type: 'good',
					vatRate: 24,
					totalInCents: 1860
				}),
				item(),
				item({ id: 't', description: 'Εξέταση κατ’ οίκον', totalInCents: 0 })
			],
			'i1',
			'el'
		);
		expect(choices.map((choice) => choice.value)).toEqual(['i1', 't', 'g']);
		expect(words(choices[0].detail)).toBe('60,00 € · Χωρίς ΦΠΑ · η προεπιλογή σας');
		expect(choices[1].detail).toBe('Χωρίς σταθερή τιμή · Χωρίς ΦΠΑ');
		expect(words(choices[2].detail)).toBe('18,60 € · ΦΠΑ 24 %');
	});

	it('D-W62-7A: the card’s lines — « × {π}» above one only, the line’s amount', () => {
		expect(
			plain(
				tillSaleReceiptRows([line(), line({ id: 'b', quantity: 2, totalInCents: 12000 })], 'el')
			)
		).toEqual([
			{ id: 'l1', description: 'Ιατρική επίσκεψη', times: null, amount: '60,00 €' },
			{ id: 'b', description: 'Ιατρική επίσκεψη', times: '× 2', amount: '120,00 €' }
		]);
	});
});
