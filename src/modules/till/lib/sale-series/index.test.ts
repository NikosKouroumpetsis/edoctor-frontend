import { describe, expect, it } from 'vitest';
import type { TillSaleCart, TillSaleLine } from '$modules/till/api/cart';
import type { TillSeriesFacts } from '$modules/till/api/series';
import {
	tillSaleHasGoods,
	tillSaleSeriesBody,
	tillSaleSeriesDone,
	tillSaleSeriesGroups,
	tillSaleSeriesMarkText
} from './index';

let made = 0;
/** A made-up series of the office (`w61-b5` «Σχήματα»); its type's flags given. */
const series = (code: string, extra: Partial<TillSeriesFacts> = {}): TillSeriesFacts => {
	made += 1;
	return {
		id: `0199c000-0000-7000-8000-${String(made).padStart(12, '0')}`,
		code,
		description: `Σειρά ${code}`,
		myDataType: '11.2',
		isRetail: true,
		isInvoice: false,
		isCredit: false,
		isDefault: true,
		isStart: false,
		serviceOnly: true,
		nextNumber: 10 + made,
		busy: false,
		createdAt: `2026-11-01T10:00:0${made % 10}.000Z`,
		archivedAt: null,
		lastDocument: null,
		...extra
	};
};
const INVOICE = { isRetail: false, isInvoice: true };

const OFFICE = () => {
	const apy = series('ΑΠΥ-Α', { isStart: true });
	const alp = series('ΑΛΠ-Α', { myDataType: '11.1', serviceOnly: false });
	const tpy = series('ΤΠΥ-Α', { ...INVOICE, myDataType: '2.1' });
	const tip = series('ΤΙΠ-Α', { ...INVOICE, myDataType: '1.1', serviceOnly: false });
	const psl = series('ΠΣΛ-Α', { myDataType: '11.4', isCredit: true, serviceOnly: false });
	const old = series('ΑΠΥ-Ζ', { isDefault: false, archivedAt: '2026-10-01T10:00:00.000Z' });
	return { apy, alp, tpy, tip, psl, old, list: [tip, psl, tpy, old, alp, apy] };
};

const lineOf = (type: TillSaleLine['type']): TillSaleLine => ({
	id: '0199a0d0-0000-7000-8000-000000000101',
	number: 1,
	itemId: null,
	description: 'Είδος',
	unit: 'piece',
	type,
	quantity: 1,
	unitInCents: 1000,
	totalInCents: 1000,
	vatRate: 0,
	exempt: true,
	maxLineInCents: null,
	maxQuantity: null,
	itemUnitInCents: null,
	ownPrice: false,
	warnings: []
});

const cart = (
	seriesId: string | null,
	lines: TillSaleLine[] = [lineOf('service')]
): TillSaleCart => ({
	id: '0199a0d0-0000-7000-8000-0000000000d1',
	version: 4,
	officeId: '0199a0d0-0000-7000-8000-0000000000b1',
	series: seriesId
		? {
				id: seriesId,
				code: 'ΑΠΥ-Α',
				name: 'Απόδειξη παροχής υπηρεσιών',
				isInvoice: false,
				nextNumber: 129,
				serviceOnly: true,
				goodsSeries: null,
				// D-W62-A2: the targets of 111, none here.
				businessSeries: null,
				privateSeries: null
			}
		: null,
	customer: null,
	patient: null,
	appointment: null,
	lines,
	vatTable: [],
	totals: { netInCents: 1000, vatInCents: 0, feeInCents: 0, taxInCents: 0, totalInCents: 1000 },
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
	}
});

describe('🔴 D-W62-95 … 97 · «Παραστατικό για αυτή την απόδειξη» (wave 6.2, card w62-w9, screen 110)', () => {
	it('D-W62-95 (`q10=sheet`): «Αποδείξεις», «Τιμολόγια» + «Θέλουν πελάτη…» in 102’s order — no credit, no archived; «ανοίγει πρώτη» on the start, «προεπιλογή για επιχείρηση» on the FIRST default of the invoices (D-W62-9C); the receipt’s series chosen', () => {
		const office = OFFICE();
		const groups = tillSaleSeriesGroups(office.list, cart(office.apy.id), 'el');
		expect(groups.map((group) => [group.id, group.title, group.hint])).toEqual([
			['receipts', 'Αποδείξεις', null],
			['invoices', 'Τιμολόγια', 'Θέλουν πελάτη επιχείρηση με ΑΦΜ.']
		]);
		expect(
			groups.map((group) => group.rows.map((row) => [row.code, row.mark, row.chosen, row.closed]))
		).toEqual([
			[
				['ΑΠΥ-Α', 'start', true, false],
				['ΑΛΠ-Α', null, false, false]
			],
			[
				['ΤΠΥ-Α', 'business', false, false],
				['ΤΙΠ-Α', null, false, false]
			]
		]);
		expect(groups[0].rows[0].number).toBe(office.apy.nextNumber);
	});

	it('D-W62-95 (`q10=two`): a second series of a type follows the first, with no mark; a group without series is not written', () => {
		const office = OFFICE();
		const apyk = series('ΑΠΥ-Κ', { isDefault: false, createdAt: '2026-11-02T10:00:00.000Z' });
		const groups = tillSaleSeriesGroups([apyk, office.apy, office.alp], cart(office.apy.id), 'el');
		expect(groups.map((group) => group.id)).toEqual(['receipts']);
		expect(groups[0].rows.map((row) => [row.code, row.mark])).toEqual([
			['ΑΠΥ-Α', 'start'],
			['ΑΠΥ-Κ', null],
			['ΑΛΠ-Α', null]
		]);
	});

	it('🔴 D-W62-96 (`q10=goods`): with a good on the receipt, a series of services only is closed (the server’s `serviceOnly`, never a table of ours)', () => {
		const office = OFFICE();
		const goods = cart(office.alp.id, [lineOf('service'), lineOf('good')]);
		expect(tillSaleHasGoods(goods)).toBe(true);
		expect(tillSaleHasGoods(cart(null, [lineOf('product')]))).toBe(true);
		expect(tillSaleHasGoods(cart(null))).toBe(false);
		const closed = tillSaleSeriesGroups(office.list, goods, 'el').flatMap((group) =>
			group.rows.filter((row) => row.closed).map((row) => row.code)
		);
		expect(closed).toEqual(['ΑΠΥ-Α', 'ΤΠΥ-Α']);
		const flipped = tillSaleSeriesGroups(
			[{ ...office.apy, serviceOnly: false }, office.tip],
			goods,
			'el'
		).flatMap((group) => group.rows.map((row) => row.closed));
		expect(flipped).toEqual([false, false]);
	});

	it('D-W62-95: «Μόνο για αυτή. Οι επόμενες ανοίγουν πάλι με {σειρά εκκίνησης}…»; the receipt’s own code without a start; none without any', () => {
		const office = OFFICE();
		expect(tillSaleSeriesBody(office.list, cart(office.tpy.id), 'el')).toBe(
			'Μόνο για αυτή. Οι επόμενες ανοίγουν πάλι με ΑΠΥ-Α· την προεπιλογή την αλλάζετε στις «Σειρές παραστατικών».'
		);
		expect(tillSaleSeriesBody([office.tip], cart(office.tip.id), 'en')).toBe(
			'For this one only. The next ones open with ΑΠΥ-Α again. You change the default in “Document series”.'
		);
		expect(tillSaleSeriesBody([office.tip], cart(null), 'el')).toBeNull();
	});

	it('D-W62-95 · D-W62-97: the marks after the number and the toast in both languages', () => {
		expect(tillSaleSeriesMarkText('start', 'el')).toBe(' · ανοίγει πρώτη');
		expect(tillSaleSeriesMarkText('business', 'en')).toBe(' · default for a business');
		expect(tillSaleSeriesMarkText(null, 'el')).toBe('');
		const chosen = cart('0199c000-0000-7000-8000-000000000001').series;
		expect(chosen && tillSaleSeriesDone(chosen, 'el')).toBe(
			'Αυτή η απόδειξη: Απόδειξη παροχής υπηρεσιών (ΑΠΥ-Α)'
		);
		expect(chosen && tillSaleSeriesDone(chosen, 'en')).toBe(
			'This receipt: Απόδειξη παροχής υπηρεσιών (ΑΠΥ-Α)'
		);
	});
});
