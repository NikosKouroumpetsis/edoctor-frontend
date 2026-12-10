import { describe, expect, it } from 'vitest';
import type { TillSaleLine } from '$modules/till/api/cart';
import {
	tillSaleFieldAmount,
	tillSaleLineByNumber,
	tillSaleLineChange,
	tillSaleLineDraftOf,
	tillSaleLineErrors,
	tillSaleLineItemPrice,
	tillSaleLineLimits,
	tillSaleLineResetPrice,
	tillSaleLineStep,
	tillSaleLineView,
	type TillSaleLineDraft
} from './index';

const ITEM = '0199a0d0-0000-7000-8000-0000000000e1';

const line = (extra: Partial<TillSaleLine> = {}): TillSaleLine => ({
	id: 'l1',
	number: 1,
	itemId: ITEM,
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

const draft = (extra: Partial<TillSaleLineDraft> = {}): TillSaleLineDraft => ({
	quantity: 1,
	price: '60',
	tried: false,
	...extra
});

const words = (value: string | null) => value?.replace(/\s/gu, ' ') ?? null;

describe('🔴 screen 109 «Η γραμμή» — the line’s rules (wave 6.2, card w62-w8; D-W62-84 … 8B)', () => {
	it('D-W62-84: the line by its number — none when it is not there', () => {
		const lines = [line(), line({ id: 'l2', number: 2 })];
		expect(tillSaleLineByNumber(lines, 2)?.id).toBe('l2');
		expect(tillSaleLineByNumber(lines, 3)).toBeNull();
	});

	it('D-W62-85 / 87: the price in euros as the field holds it — never cents; the language’s sign', () => {
		expect(tillSaleFieldAmount(6000, 'el')).toBe('60');
		expect(tillSaleFieldAmount(6050, 'el')).toBe('60,50');
		expect(tillSaleFieldAmount(6005, 'en')).toBe('60.05');
		expect(tillSaleFieldAmount(0, 'el')).toBe('0');
		expect(tillSaleLineDraftOf(line({ quantity: 2, unitInCents: 5000 }), 'el')).toEqual({
			quantity: 2,
			price: '50',
			tried: false
		});
	});

	it('🔴 D-W62-86: ± 1 on what is there — never under 1 (the line leaves by «Αφαίρεση»), never past 9 999 999; a decimal stays one', () => {
		expect(tillSaleLineStep(1, 1)).toBe(2);
		expect(tillSaleLineStep(1, -1)).toBe(1);
		expect(tillSaleLineStep(2, -1)).toBe(1);
		expect(tillSaleLineStep(1.5, 1)).toBe(2.5);
		expect(tillSaleLineStep(1.5, -1)).toBe(1.5);
		expect(tillSaleLineStep(9_999_999, 1)).toBe(9_999_999);
		expect(tillSaleLineStep(9_999_998, 1)).toBe(9_999_999);
	});

	it('D-W62-87: the item’s fixed price — none for an item of 0 or a line without one', () => {
		expect(tillSaleLineItemPrice(line())).toBe(6000);
		expect(tillSaleLineItemPrice(line({ itemUnitInCents: 0 }))).toBeNull();
		expect(tillSaleLineItemPrice(line({ itemUnitInCents: null }))).toBeNull();
		expect(tillSaleLineResetPrice(line({ itemUnitInCents: 4050 }), 'el')).toBe('40,50');
		expect(tillSaleLineResetPrice(line({ itemUnitInCents: 0 }), 'el')).toBeNull();
	});

	it('🔴 D-W62-88: «Γράψτε μια τιμή πάνω από 0.» after «Αποθήκευση» (at once for an item with no fixed price); the maximum amount and the maximum quantity at once, one at a time', () => {
		const empty = draft({ price: '' });
		expect(tillSaleLineErrors(empty, line(), 'el')).toEqual({ price: null, quantity: null });
		expect(tillSaleLineErrors({ ...empty, tried: true }, line(), 'el').price).toBe(
			'Γράψτε μια τιμή πάνω από 0.'
		);
		expect(tillSaleLineErrors(draft({ price: '0', tried: true }), line(), 'el').price).toBe(
			'Γράψτε μια τιμή πάνω από 0.'
		);
		expect(tillSaleLineErrors(empty, line({ itemUnitInCents: 0 }), 'el').price).toBe(
			'Γράψτε μια τιμή πάνω από 0.'
		);
		const limited = line({ maxLineInCents: 20000, maxQuantity: 3 });
		expect(words(tillSaleLineErrors(draft({ price: '600' }), limited, 'el').price)).toBe(
			'Πάνω από το ανώτατο ποσό του είδους (200,00 €). Μήπως γράψατε ένα μηδενικό παραπάνω;'
		);
		expect(tillSaleLineErrors(draft({ price: '200' }), limited, 'el')).toEqual({
			price: null,
			quantity: null
		});
		expect(tillSaleLineErrors(draft({ price: '40', quantity: 4 }), limited, 'el')).toEqual({
			price: null,
			quantity: 'Πάνω από την ανώτατη ποσότητα του είδους (3).'
		});
		expect(
			words(tillSaleLineErrors(draft({ price: '60', quantity: 4 }), limited, 'el').price)
		).toBe('Πάνω από το ανώτατο ποσό του είδους (200,00 €). Μήπως γράψατε ένα μηδενικό παραπάνω;');
	});

	it('D-W62-89: «Όρια του είδους: …» — both, the amount alone, the quantity alone; none without an item or a limit', () => {
		expect(words(tillSaleLineLimits(line({ maxLineInCents: 20000, maxQuantity: 3 }), 'el'))).toBe(
			'Όρια του είδους: ανώτατο ποσό γραμμής 200,00 € · ανώτατη ποσότητα 3.'
		);
		expect(words(tillSaleLineLimits(line({ maxLineInCents: 20000 }), 'el'))).toBe(
			'Όρια του είδους: ανώτατο ποσό γραμμής 200,00 €.'
		);
		expect(tillSaleLineLimits(line({ maxQuantity: 20 }), 'el')).toBe(
			'Όρια του είδους: ανώτατη ποσότητα 20.'
		);
		expect(tillSaleLineLimits(line(), 'el')).toBeNull();
		expect(tillSaleLineLimits(line({ itemId: null, maxQuantity: 3 }), 'el')).toBeNull();
		expect(words(tillSaleLineLimits(line({ maxLineInCents: 20000, maxQuantity: 3 }), 'en'))).toBe(
			'Item limits: maximum line amount €200.00 · maximum quantity 3.'
		);
	});

	it('D-W62-85 … 8A (`q9=open`): «Χωρίς ΦΠΑ · Υπηρεσία», no unit, «−» off at 1; «Τιμή (€)», «Η τιμή του είδους…», no «Επαναφορά»; «1 × 60,00 €»', () => {
		const view = tillSaleLineView(draft(), line(), 'el');
		expect(view.lead).toBe('Χωρίς ΦΠΑ · Υπηρεσία');
		expect(view.quantity).toEqual({
			value: '1',
			unit: null,
			hint: null,
			canDecrease: false,
			canIncrease: true,
			error: null
		});
		expect(view.price).toEqual({
			label: 'Τιμή (€)',
			help: 'Η τιμή του είδους. Αν την αλλάξετε, ισχύει μόνο για αυτή την απόδειξη.',
			reset: false,
			limits: null,
			error: null
		});
		expect(words(view.total.amount)).toBe('60,00 €');
		expect(words(view.total.line)).toBe('1 × 60,00 €');
	});

	it('D-W62-87 (`q9=changed`): 2 at 50 — «Τιμή μονάδας (€)», «Κανονική τιμή 60,00 €…» with «Επαναφορά», «2 × 50,00 €» = 100,00 €', () => {
		const view = tillSaleLineView(draft({ quantity: 2, price: '50' }), line(), 'el');
		expect(view.quantity.canDecrease).toBe(true);
		expect(view.price.label).toBe('Τιμή μονάδας (€)');
		expect(words(view.price.help)).toBe(
			'Κανονική τιμή 60,00 €. Η αλλαγή ισχύει μόνο για αυτή την απόδειξη.'
		);
		expect(view.price.reset).toBe(true);
		expect(words(view.total.amount)).toBe('100,00 €');
		expect(words(view.total.line)).toBe('2 × 50,00 €');
	});

	it('D-W62-87 (`q9=noprice`): an item with no fixed price — «Αυτό το είδος δεν έχει σταθερή τιμή…», never «Επαναφορά»', () => {
		const view = tillSaleLineView(
			draft({ price: '35' }),
			line({ itemUnitInCents: 0, unitInCents: 3500, ownPrice: true }),
			'el'
		);
		expect(view.price.help).toBe('Αυτό το είδος δεν έχει σταθερή τιμή· γράφεται σε κάθε απόδειξη.');
		expect(view.price.reset).toBe(false);
	});

	it('D-W62-86 · D-W62-8A (`q9=goods`, `taxed`): a good — «Σε τεμάχια, χωρίς δεκαδικά.» and «τεμάχια» under the number; VAT inside the total', () => {
		const good = line({
			type: 'good',
			vatRate: 24,
			exempt: false,
			unitInCents: 500,
			itemUnitInCents: 500,
			maxQuantity: 20
		});
		const view = tillSaleLineView(draft({ quantity: 3, price: '5' }), good, 'el');
		expect(view.lead).toBe('ΦΠΑ 24 % · Αγαθό');
		expect(view.quantity.unit).toBe('τεμάχια');
		expect(view.quantity.hint).toBe('Σε τεμάχια, χωρίς δεκαδικά.');
		expect(words(view.total.amount)).toBe('15,00 €');
		expect(words(view.total.line)).toBe('3 × 5,00 € · μέσα ΦΠΑ 24 %: 2,90 €');
		const english = tillSaleLineView(draft({ quantity: 3, price: '5' }), good, 'en');
		expect(english.quantity.hint).toBe('In pieces, no decimals.');
		expect(words(english.total.line)).toBe('3 × €5.00 · includes VAT 24 %: €2.90');
		expect(
			tillSaleLineView(draft(), line({ unit: 'kilogram', type: 'good' }), 'el').quantity.unit
		).toBe('κιλά');
	});

	it('D-W62-8A: the total of an empty price is 0 — a preview, the server’s sums hold after «Αποθήκευση»', () => {
		const view = tillSaleLineView(draft({ price: '' }), line(), 'el');
		expect(words(view.total.amount)).toBe('0,00 €');
		expect(words(view.total.line)).toBe('1 × 0,00 €');
	});

	it('🔴 D-W62-8B: ONE change with the quantity AND the price; nothing when nothing changed, the line is gone or the price is no price', () => {
		const lines = [line()];
		expect(tillSaleLineChange(lines, 1, draft({ quantity: 2, price: '50' }))).toEqual({
			quantity: 2,
			priceInCents: 5000
		});
		expect(tillSaleLineChange(lines, 1, draft({ price: '600' }))).toEqual({
			quantity: 1,
			priceInCents: 60000
		});
		expect(tillSaleLineChange(lines, 1, draft())).toBeNull();
		expect(tillSaleLineChange(lines, 1, draft({ price: '60,00' }))).toBeNull();
		expect(tillSaleLineChange(lines, 2, draft({ quantity: 2 }))).toBeNull();
		expect(tillSaleLineChange(lines, 1, draft({ price: '' }))).toBeNull();
		expect(tillSaleLineChange(lines, 1, draft({ price: '0' }))).toBeNull();
	});
});
