import { describe, expect, it } from 'vitest';
import type {
	TillItemDefaults,
	TillItemDetailFacts,
	TillItemFacts,
	TillItemReference,
	TillProfileServiceChoice
} from '$modules/till/api/items';
import {
	hasTillItemProblems,
	isTillItemDescriptionTaken,
	isTillItemLimitProblem,
	isTillItemSameAsProfile,
	isTillItemTaxedDoctor,
	readTillItemCause,
	readTillItemRate,
	TILL_ITEM_NO_SERVICE,
	TILL_ITEM_PROBLEM_ORDER,
	tillItemAmountTyped,
	tillItemArchiveWords,
	tillItemBornVat,
	tillItemCauseText,
	tillItemChanged,
	tillItemChangePlan,
	tillItemDescriptionHelp,
	tillItemDescriptionTyped,
	tillItemExemptionChoices,
	tillItemExemptionLabel,
	tillItemFailureText,
	tillItemFirstProblem,
	tillItemInputOf,
	tillItemInRegime,
	tillItemNewValues,
	tillItemPriceCents,
	tillItemProblems,
	tillItemQuantityTyped,
	tillItemRateChoices,
	tillItemSavedValues,
	tillItemServiceChoices,
	tillItemServiceText,
	tillItemSplitText,
	tillItemStoredLink,
	tillItemTypeChoices,
	tillItemUnitChoices,
	tillItemWithRate,
	tillItemWithType,
	type TillItemValues
} from './index';

/*
 * Wave 6.1 · screen 105 «Το είδος» (U-245, U-253, U-255, U-260, U-262; D-W61-87 … 8C): the form's rules, pure. Made-up items
 * and services (ids of the server's shape, tied to no doctor).
 */

const ITEM = '0199a0d0-0000-7000-8000-00000000a009';
const OTHER = '0199a0d0-0000-7000-8000-00000000a001';
const VISIT = '0199a0d0-0000-7000-8000-00000000c001';
const CHECK = '0199a0d0-0000-7000-8000-00000000c002';

const EXEMPT: TillItemDefaults = { vatRate: 0, vatExemption: 7, regime: 'standard' };
const TAXED: TillItemDefaults = { vatRate: 24, vatExemption: null, regime: 'standard' };
const REFERENCE: TillItemReference = {
	exemptions: [
		{ code: 1, label: 'Χωρίς ΦΠΑ - άρθρο 3 του Κώδικα ΦΠΑ' },
		{ code: 7, label: 'Χωρίς ΦΠΑ - άρθρο 22 του Κώδικα ΦΠΑ' },
		{ code: 20, label: 'ΦΠΑ εμπεριεχόμενος - άρθρο 43 του Κώδικα ΦΠΑ' },
		{ code: 27, label: 'Λοιπές εξαιρέσεις ΦΠΑ' }
	],
	reducedRates: { 24: 17, 13: 9, 6: 4 }
};

const item = (extra: Partial<TillItemDetailFacts> = {}): TillItemDetailFacts => ({
	id: ITEM,
	description: 'Ιατρική επίσκεψη',
	type: 'service',
	unit: 'piece',
	vatRate: 0,
	vatExemption: 7,
	totalInCents: 6000,
	maxPriceInCents: null,
	maxQuantity: null,
	archivedAt: null,
	...extra
});
const service = (
	id: string,
	title: string,
	tied: { id: string; description: string } | null = null
): TillProfileServiceChoice => ({ id, title, priceInCents: 6000, item: tied });
const listed = (id: string, description: string): TillItemFacts => ({
	id,
	description,
	type: 'service',
	vatRate: 0,
	article22: true,
	totalInCents: 0,
	archivedAt: null,
	profileService: null
});
/** A text with every space one plain space (the language's amounts carry a no-break space before «€»). */
const words = (text: string | null | undefined) => text?.replace(/\s+/gu, ' ').trim() ?? null;
const values = (extra: Partial<TillItemValues> = {}): TillItemValues => ({
	...tillItemSavedValues(item(), VISIT, 'el'),
	...extra
});

describe('«Το είδος» — what the form holds (wave 6.1 · screen 105, D-W61-89)', () => {
	it('🔴 U-253 · D-W61-89 (`till.js` `ieBorn`): a service is born with the doctor’s VAT (the article 22 when he is exempt, VAT when his profession is not), goods always 24 % without a reason', () => {
		expect(tillItemBornVat('service', EXEMPT)).toEqual({ rate: 0, cause: 7 });
		expect(tillItemBornVat('service', TAXED)).toEqual({ rate: 24, cause: null });
		expect(tillItemBornVat('good', EXEMPT)).toEqual({ rate: 24, cause: null });
		expect(tillItemBornVat('product', EXEMPT)).toEqual({ rate: 24, cause: null });
		expect(isTillItemTaxedDoctor(TAXED)).toBe(true);
		expect(isTillItemTaxedDoctor(EXEMPT)).toBe(false);
	});

	it('🔴 D-W61-89 (`m-new.png`, `m-taxed.png`, `m-zero.png`): a new item — a service, every field empty, the VAT the doctor’s; under «Απαλλαγή από ΦΠΑ σε όλα» 0 % with the doctor’s own reason or none (never guessed)', () => {
		expect(tillItemNewValues(EXEMPT)).toEqual({
			description: '',
			price: '',
			type: 'service',
			unit: 'piece',
			rate: 0,
			cause: 7,
			link: null,
			maxPrice: '',
			maxQuantity: ''
		});
		expect(tillItemNewValues(TAXED)).toMatchObject({ rate: 24, cause: null });
		expect(tillItemNewValues({ ...EXEMPT, regime: 'zero' })).toMatchObject({ rate: 0, cause: 7 });
		expect(tillItemNewValues({ ...TAXED, regime: 'zero' })).toMatchObject({ rate: 0, cause: null });
	});

	it('🔴 D-W61-89 (`105-item.html` «Server»: «τιμή 0 από τον server = κενό πεδίο»): an item that exists — its price with two decimals (0 empty), its limits, its service; under `zero` an item kept with VAT shows 0 % and the doctor’s reason', () => {
		expect(tillItemSavedValues(item(), VISIT, 'el')).toEqual({
			description: 'Ιατρική επίσκεψη',
			price: '60,00',
			type: 'service',
			unit: 'piece',
			rate: 0,
			cause: 7,
			link: VISIT,
			maxPrice: '',
			maxQuantity: ''
		});
		expect(tillItemSavedValues(item({ totalInCents: 0 }), null, 'el').price).toBe('');
		expect(tillItemSavedValues(item(), null, 'en').price).toBe('60.00');
		expect(
			tillItemSavedValues(
				item({
					type: 'good',
					unit: 'litre',
					vatRate: 24,
					vatExemption: null,
					maxPriceInCents: 20000,
					maxQuantity: 1.5
				}),
				VISIT,
				'el'
			)
		).toMatchObject({
			unit: 'litre',
			rate: 24,
			cause: null,
			link: null,
			maxPrice: '200,00',
			maxQuantity: '1,5'
		});
		// 🔴 D-W61-8F: saved as the server keeps it; the scheme makes the form's values, so a 24 % item reads as changed.
		const zero = { ...EXEMPT, regime: 'zero' as const };
		const taxedItem = tillItemSavedValues(item({ vatRate: 24, vatExemption: null }), null, 'el');
		expect(taxedItem).toMatchObject({ rate: 24, cause: null });
		expect(tillItemInRegime(taxedItem, zero)).toMatchObject({ rate: 0, cause: 7 });
		expect(tillItemInRegime(taxedItem, { ...TAXED, regime: 'zero' })).toMatchObject({
			rate: 0,
			cause: null
		});
		expect(tillItemChanged(taxedItem, tillItemInRegime(taxedItem, zero))).toBe(true);
		const exemptItem = tillItemSavedValues(item(), null, 'el');
		expect(tillItemChanged(exemptItem, tillItemInRegime(exemptItem, zero))).toBe(false);
		expect(tillItemInRegime(values({ rate: 13 }), EXEMPT).rate).toBe(13);
	});

	it('🔴 U-65.6 (negative): what is typed keeps no control character and stays inside the server’s bounds; an amount keeps digits and one sign', () => {
		expect(tillItemDescriptionTyped('Ιατρική\u0007 επίσκεψη\n')).toBe('Ιατρική επίσκεψη');
		expect(tillItemDescriptionTyped('α'.repeat(600))).toHaveLength(500);
		expect(tillItemDescriptionTyped('<script>x</script>')).toBe('<script>x</script>');
		expect(tillItemAmountTyped('60,50 €')).toBe('60,50');
		expect(tillItemAmountTyped('-5e3')).toBe('53');
		expect(tillItemAmountTyped('1'.repeat(20))).toHaveLength(11);
		expect(tillItemQuantityTyped('12 τεμ.')).toBe('12.');
		expect(tillItemQuantityTyped('9'.repeat(20))).toHaveLength(10);
	});

	it('🔴 D-W61-0A · D-W61-89: the final price — empty is 0 («Τιμή στην απόδειξη»), a comma or a dot and two decimals at most, never above the column; anything else no amount', () => {
		expect(tillItemPriceCents('')).toBe(0);
		expect(tillItemPriceCents('  ')).toBe(0);
		expect(tillItemPriceCents('60')).toBe(6000);
		expect(tillItemPriceCents('60,5')).toBe(6050);
		expect(tillItemPriceCents('60.50')).toBe(6050);
		expect(tillItemPriceCents('21474836,47')).toBe(2_147_483_647);
		for (const bad of ['60,', '60,505', '-5', '6e2', 'abc', '21474836,48', '1.000,00']) {
			expect(tillItemPriceCents(bad), bad).toBeNull();
		}
	});
});

describe('«Το είδος» — its problems and its warnings (D-W61-8A)', () => {
	it('🔴 D-W61-8A (`m-newerr.png`, `m-nocause.png`): nothing before «Αποθήκευση»; then no description, a half-typed price, «Χωρίς ΦΠΑ» without a reason, a limit that is no amount or under the price, a quantity that is no number', () => {
		const wrong = values({
			description: ' ',
			price: '60,',
			cause: null,
			maxPrice: '2,005',
			maxQuantity: 'x'
		});
		expect(hasTillItemProblems(tillItemProblems(wrong, false))).toBe(false);
		expect(tillItemProblems(wrong, true)).toEqual({
			description: true,
			price: true,
			cause: true,
			maxPrice: 'invalid',
			maxQuantity: true
		});
		expect(tillItemProblems(values({ maxPrice: '50' }), true).maxPrice).toBe('below');
		expect(tillItemProblems(values({ maxPrice: '600' }), true).maxPrice).toBeNull();
		expect(tillItemProblems(values({ maxPrice: '50', price: '' }), true).maxPrice).toBeNull();
		expect(tillItemProblems(values({ rate: 24, cause: null }), true).cause).toBe(false);
		expect(isTillItemLimitProblem(tillItemProblems(values({ maxQuantity: '1,234' }), true))).toBe(
			true
		);
		expect(hasTillItemProblems(tillItemProblems(values(), true))).toBe(false);
	});

	it('🔴 D-W61-8G (`till.js` `ieSave`): the first problem in the page’s order — description, price, reason, price limit, quantity limit; none, none', () => {
		expect(TILL_ITEM_PROBLEM_ORDER).toEqual([
			'description',
			'price',
			'cause',
			'maxPrice',
			'maxQuantity'
		]);
		const first = (extra: Partial<TillItemValues>) =>
			tillItemFirstProblem(tillItemProblems(values(extra), true));
		expect(
			first({ description: '', price: '60,', cause: null, maxPrice: 'x', maxQuantity: 'x' })
		).toBe('description');
		expect(first({ price: '60,', cause: null, maxQuantity: 'x' })).toBe('price');
		expect(first({ cause: null, maxPrice: '50', maxQuantity: 'x' })).toBe('cause');
		expect(first({ maxPrice: '50', maxQuantity: 'x' })).toBe('maxPrice');
		expect(first({ maxPrice: '2,005' })).toBe('maxPrice');
		expect(first({ maxQuantity: '1,234' })).toBe('maxQuantity');
		expect(first({})).toBeNull();
		// Nothing before «Αποθήκευση» was pressed.
		expect(tillItemFirstProblem(tillItemProblems(values({ description: '' }), false))).toBeNull();
	});

	it('🔴 D-W61-89 (`till.js` `ieDup`, `m-dup.png`): another ACTIVE item with the same description — neither accents nor case told apart, never the item itself, never an empty one', () => {
		const list = [listed(OTHER, 'Επανέλεγχος'), listed(ITEM, 'Ιατρική επίσκεψη')];
		expect(isTillItemDescriptionTaken(' ΕΠΑΝΕΛΕΓΧΟΣ ', list, null)).toBe(true);
		expect(isTillItemDescriptionTaken('επανέλεγχος', list, ITEM)).toBe(true);
		expect(isTillItemDescriptionTaken('Ιατρική επίσκεψη', list, ITEM)).toBe(false);
		expect(isTillItemDescriptionTaken('Επανέλεγχος καρδιάς', list, null)).toBe(false);
		expect(isTillItemDescriptionTaken('  ', list, null)).toBe(false);
	});

	it('🔴 D-W61-89 (`till.js` `k-ftype`): goods turn a NEW item’s VAT to 24 % while the doctor did not touch it, and back; a touched VAT, an item that exists and `zero` keep theirs; a service is measured in pieces', () => {
		const fresh = tillItemNewValues(EXEMPT);
		const goods = tillItemWithType(fresh, 'good', false, EXEMPT);
		expect(goods).toMatchObject({ type: 'good', rate: 24, cause: null });
		expect(tillItemWithType(goods, 'service', false, EXEMPT)).toMatchObject({ rate: 0, cause: 7 });
		expect(tillItemWithType(fresh, 'good', true, EXEMPT)).toMatchObject({ rate: 0, cause: 7 });
		expect(tillItemWithType(fresh, 'good', false, { ...EXEMPT, regime: 'zero' })).toMatchObject({
			rate: 0,
			cause: 7
		});
		expect(tillItemWithType({ ...goods, unit: 'litre' }, 'service', true, EXEMPT).unit).toBe(
			'piece'
		);
		expect(tillItemWithType({ ...goods, unit: 'litre' }, 'product', true, EXEMPT).unit).toBe(
			'litre'
		);
	});

	it('🔴 D-W61-89 (`till.js` `k-frate`): «Χωρίς ΦΠΑ» starts with the article 22 only for a service of a doctor who is exempt — never guessed for a profession with VAT or for goods; a reason chosen stays', () => {
		expect(tillItemWithRate(values({ rate: 24, cause: null }), 0, EXEMPT).cause).toBe(7);
		expect(tillItemWithRate(values({ rate: 24, cause: null }), 0, TAXED).cause).toBeNull();
		expect(
			tillItemWithRate(values({ type: 'good', rate: 24, cause: null }), 0, EXEMPT).cause
		).toBeNull();
		expect(tillItemWithRate(values({ rate: 24, cause: 27 }), 0, EXEMPT).cause).toBe(27);
		expect(tillItemWithRate(values(), 13, EXEMPT)).toMatchObject({ rate: 13, cause: 7 });
	});

	it('«Αποθήκευση» lights up with a change of what the form holds — the words as trimmed', () => {
		const saved = values();
		expect(tillItemChanged(saved, saved)).toBe(false);
		expect(tillItemChanged(saved, { ...saved, description: ' Ιατρική επίσκεψη ' })).toBe(false);
		expect(tillItemChanged(saved, { ...saved, price: '65,00' })).toBe(true);
		expect(tillItemChanged(saved, { ...saved, link: null })).toBe(true);
		expect(tillItemChanged(saved, { ...saved, rate: 24 })).toBe(true);
		expect(tillItemChanged(saved, { ...saved, maxQuantity: '5' })).toBe(true);
	});
});

describe('«Το είδος» — what a press sends (D-W61-80 / 83 · U-260.3)', () => {
	it('🔴 D-W61-80: «Δημιουργία είδους» — every field, the price as the final amount (empty 0), the reason only with 0, the service only for a service and never for the till’s licence alone; nothing while a problem stands', () => {
		const typed = {
			...tillItemNewValues(EXEMPT),
			description: ' Επίσκεψη ιατρείου ',
			price: '55',
			link: VISIT
		};
		expect(tillItemInputOf(typed, false)).toEqual({
			description: 'Επίσκεψη ιατρείου',
			type: 'service',
			unit: 'piece',
			vatRate: 0,
			vatExemption: 7,
			totalInCents: 5500,
			maxPriceInCents: null,
			maxQuantity: null,
			doctorServiceId: VISIT
		});
		expect(tillItemInputOf(typed, true)).not.toHaveProperty('doctorServiceId');
		expect(
			tillItemInputOf({ ...typed, type: 'good', unit: 'kilogram', rate: 24, price: '' }, false)
		).toMatchObject({ type: 'good', unit: 'kilogram', vatExemption: null, totalInCents: 0 });
		expect(tillItemInputOf({ ...typed, type: 'good' }, false)).not.toHaveProperty(
			'doctorServiceId'
		);
		expect(tillItemInputOf({ ...typed, link: null }, false)).not.toHaveProperty('doctorServiceId');
		expect(tillItemInputOf({ ...typed, maxPrice: '0', maxQuantity: '2,5' }, false)).toMatchObject({
			maxPriceInCents: null,
			maxQuantity: 2.5
		});
		// 🔴 D-W61-8A: «Χωρίς ΦΠΑ» without a reason never reaches the server.
		expect(tillItemInputOf({ ...typed, cause: null }, false)).toBeNull();
		expect(tillItemInputOf({ ...typed, price: '60,' }, false)).toBeNull();
	});

	it('🔴 D-W61-80 / 89 · U-260.3: «Αποθήκευση» — ONLY what changed; the VAT pair whole; tying and untying the service; the description and the price never follow the service', () => {
		const saved = values();
		expect(tillItemChangePlan(item(), VISIT, saved, false)).toBeNull();
		expect(tillItemChangePlan(item(), VISIT, { ...saved, description: 'Επίσκεψη' }, false)).toEqual(
			{ description: 'Επίσκεψη' }
		);
		expect(tillItemChangePlan(item(), VISIT, { ...saved, rate: 24 }, false)).toEqual({
			vatRate: 24,
			vatExemption: null
		});
		expect(tillItemChangePlan(item(), VISIT, { ...saved, cause: 27 }, false)).toEqual({
			vatRate: 0,
			vatExemption: 27
		});
		expect(tillItemChangePlan(item(), VISIT, { ...saved, link: CHECK }, false)).toEqual({
			doctorServiceId: CHECK
		});
		expect(tillItemChangePlan(item(), VISIT, { ...saved, link: null }, false)).toEqual({
			doctorServiceId: null
		});
		expect(
			tillItemChangePlan(item(), VISIT, { ...saved, price: '', maxPrice: '200' }, false)
		).toEqual({
			totalInCents: 0,
			maxPriceInCents: 20000
		});
	});

	it('🔴 D-W61-8C · D-W61-80 (negative): the till’s licence alone never sends a service; goods never carry one (the server unties it with the type)', () => {
		const saved = values();
		expect(tillItemChangePlan(item(), VISIT, { ...saved, link: CHECK }, true)).toBeNull();
		expect(
			tillItemChangePlan(item(), VISIT, { ...saved, type: 'good', rate: 24, link: VISIT }, false)
		).toEqual({ type: 'good', vatRate: 24, vatExemption: null });
	});

	it('🔴 D-W61-82 (`w61-b8` κρίση 2): under `zero` an item kept with VAT is saved at 0 % with its reason the first time anything of it is saved', () => {
		const kept = item({ vatRate: 24, vatExemption: null });
		const zero = { ...EXEMPT, regime: 'zero' as const };
		const shown = tillItemInRegime(tillItemSavedValues(kept, null, 'el'), zero);
		expect(tillItemChangePlan(kept, null, { ...shown, description: 'Επίσκεψη' }, false)).toEqual({
			description: 'Επίσκεψη',
			vatRate: 0,
			vatExemption: 7
		});
	});

	it('the service the server ties the item to — the one whose active item it is', () => {
		const services = [
			service(VISIT, 'Απλή επίσκεψη', { id: OTHER, description: 'x' }),
			service(CHECK, 'Επανέλεγχος', { id: ITEM, description: 'y' })
		];
		expect(tillItemStoredLink(ITEM, services)).toBe(CHECK);
		expect(tillItemStoredLink('0199a0d0-0000-7000-8000-00000000a0ff', services)).toBeNull();
	});
});

describe('«Το είδος» — its words (D-W61-89)', () => {
	it('🔴 D-W61-89 (`till.js` `IE_RATE`): «ΦΠΑ» whole — what each rate is; under «Μειωμένοι συντελεστές» what the receipts carry', () => {
		expect(tillItemRateChoices(EXEMPT, REFERENCE, 'el')).toEqual([
			{ value: '24', label: '24 %', note: 'Κανονικός συντελεστής' },
			{ value: '13', label: '13 %', note: 'Μειωμένος συντελεστής' },
			{ value: '6', label: '6 %', note: 'Υπερμειωμένος συντελεστής' },
			{ value: '0', label: 'Χωρίς ΦΠΑ', note: 'Με αιτία απαλλαγής' }
		]);
		expect(
			tillItemRateChoices({ ...EXEMPT, regime: 'reduced' }, REFERENCE, 'el').map(
				(choice) => choice.note
			)
		).toEqual([
			'Στις αποδείξεις σας 17 %',
			'Στις αποδείξεις σας 9 %',
			'Στις αποδείξεις σας 4 %',
			'Με αιτία απαλλαγής'
		]);
		expect(tillItemRateChoices(EXEMPT, REFERENCE, 'en')[0]).toEqual({
			value: '24',
			label: '24%',
			note: 'Standard rate'
		});
		expect(readTillItemRate('13')).toBe(13);
		expect(readTillItemRate('17')).toBeNull();
	});

	it('🔴 D-W61-89 (`till.js` `ieSplit`, `m-vat.png`, `m-reduced.png`): «Καθαρή αξία … · ΦΠΑ … %» only with a price and a rate — the final price whole; the reduced rate under its scheme; none under `zero`', () => {
		expect(words(tillItemSplitText(values({ rate: 24 }), EXEMPT, REFERENCE, 'el'))).toBe(
			'Καθαρή αξία 48,39 € · ΦΠΑ 24 % 11,61 €'
		);
		expect(
			words(
				tillItemSplitText(values({ rate: 24 }), { ...EXEMPT, regime: 'reduced' }, REFERENCE, 'el')
			)
		).toBe('Καθαρή αξία 51,28 € · ΦΠΑ 17 % 8,72 €');
		expect(words(tillItemSplitText(values({ rate: 24 }), EXEMPT, REFERENCE, 'en'))).toBe(
			'Net value €48.39 · VAT 24% €11.61'
		);
		expect(tillItemSplitText(values(), EXEMPT, REFERENCE, 'el')).toBeNull();
		expect(tillItemSplitText(values({ rate: 24, price: '' }), EXEMPT, REFERENCE, 'el')).toBeNull();
		expect(
			tillItemSplitText(values({ rate: 24, price: '60,' }), EXEMPT, REFERENCE, 'el')
		).toBeNull();
		expect(
			tillItemSplitText(values({ rate: 24 }), { ...EXEMPT, regime: 'zero' }, REFERENCE, 'el')
		).toBeNull();
	});

	it('🔴 D-W61-89 (`till.js` `ieCause`): a reason in the server’s words without «Χωρίς ΦΠΑ - », its first letter a capital; the list in the server’s order; none chosen «Δεν έχετε διαλέξει»', () => {
		expect(tillItemExemptionLabel('Χωρίς ΦΠΑ - άρθρο 22 του Κώδικα ΦΠΑ')).toBe(
			'Άρθρο 22 του Κώδικα ΦΠΑ'
		);
		expect(tillItemExemptionLabel('Λοιπές εξαιρέσεις ΦΠΑ')).toBe('Λοιπές εξαιρέσεις ΦΠΑ');
		expect(tillItemExemptionLabel('ΦΠΑ εμπεριεχόμενος - άρθρο 43 του Κώδικα ΦΠΑ')).toBe(
			'ΦΠΑ εμπεριεχόμενος - άρθρο 43 του Κώδικα ΦΠΑ'
		);
		expect(tillItemExemptionChoices(REFERENCE.exemptions).map((choice) => choice.value)).toEqual([
			'1',
			'7',
			'20',
			'27'
		]);
		expect(tillItemCauseText(7, REFERENCE.exemptions, 'el')).toBe('Άρθρο 22 του Κώδικα ΦΠΑ');
		expect(tillItemCauseText(null, REFERENCE.exemptions, 'el')).toBe('Δεν έχετε διαλέξει');
		expect(tillItemCauseText(31, REFERENCE.exemptions, 'el')).toBe('Δεν έχετε διαλέξει');
		expect(readTillItemCause('7', REFERENCE.exemptions)).toBe(7);
		expect(readTillItemCause('31', REFERENCE.exemptions)).toBeNull();
	});

	it('🔴 D-W61-89 (`till.js` `IE_TYPE`, `IE_UNIT`): the three types with what each is, the four units', () => {
		expect(tillItemTypeChoices('el')).toEqual([
			{ value: 'service', label: 'Υπηρεσία', detail: 'Επίσκεψη, εξέταση, συνεδρία, γνωμάτευση.' },
			{
				value: 'good',
				label: 'Εμπόρευμα',
				detail: 'Κάτι που αγοράζετε και το πουλάτε όπως είναι, π.χ. αναλώσιμα.'
			},
			{ value: 'product', label: 'Προϊόν', detail: 'Κάτι που φτιάχνετε εσείς και το πουλάτε.' }
		]);
		expect(tillItemUnitChoices('el').map((choice) => choice.label)).toEqual([
			'Τεμάχια',
			'Κιλά',
			'Λίτρα',
			'Κυβικά μέτρα'
		]);
	});

	it('🔴 D-W61-89 (`till.js` `ieSheet` `link`, `m-link.png`): «Καμία» first, each service with its price on the profile and — when ANOTHER item has it — « · τώρα με το είδος «…»»; the row’s line', () => {
		const services = [
			service(VISIT, 'Απλή επίσκεψη', { id: OTHER, description: 'Ιατρική επίσκεψη' }),
			service(CHECK, 'Επανέλεγχος', { id: ITEM, description: 'Επανέλεγχος' })
		];
		expect(
			tillItemServiceChoices(services, ITEM, 'el').map((choice) => ({
				...choice,
				detail: words(choice.detail)
			}))
		).toEqual([
			{
				value: TILL_ITEM_NO_SERVICE,
				label: 'Καμία',
				detail: 'Το είδος το διαλέγετε εσείς στην απόδειξη.'
			},
			{
				value: VISIT,
				label: 'Απλή επίσκεψη',
				detail: '60,00 € στο προφίλ · τώρα με το είδος «Ιατρική επίσκεψη»'
			},
			{ value: CHECK, label: 'Επανέλεγχος', detail: '60,00 € στο προφίλ' }
		]);
		expect(words(tillItemServiceText(services[0], 'el'))).toBe(
			'Απλή επίσκεψη · 60,00 € στο προφίλ'
		);
		expect(tillItemServiceText(null, 'el')).toBe('Καμία');
		expect(TILL_ITEM_NO_SERVICE).not.toMatch(/^[\dA-Fa-f-]{36}$/u);
	});

	it('🔴 U-260.2 (`m-open.png`, `m-same.png`): under the description what it is; tied, that the profile’s name does not change — and «Τώρα είναι ίδια.» when the words are the service’s own (as written)', () => {
		const visit = service(VISIT, 'Απλή επίσκεψη');
		expect(tillItemDescriptionHelp('Ιατρική επίσκεψη', null, 'el')).toBe(
			'Αυτό γράφει η απόδειξη και αυτό διαβιβάζεται στην ΑΑΔΕ.'
		);
		expect(tillItemDescriptionHelp('Ιατρική επίσκεψη', visit, 'el')).toBe(
			'Αυτό γράφει η απόδειξη και αυτό διαβιβάζεται στην ΑΑΔΕ. Το όνομα στο προφίλ σας δεν αλλάζει.'
		);
		expect(tillItemDescriptionHelp(' Απλή επίσκεψη ', visit, 'el')).toBe(
			'Αυτό γράφει η απόδειξη και αυτό διαβιβάζεται στην ΑΑΔΕ. Το όνομα στο προφίλ σας δεν αλλάζει. Τώρα είναι ίδια.'
		);
		expect(isTillItemSameAsProfile('Απλή επίσκεψη', visit)).toBe(true);
		expect(isTillItemSameAsProfile('ΑΠΛΗ ΕΠΙΣΚΕΨΗ', visit)).toBe(false);
	});

	it('🔴 U-255 (`m-arch.png`): «Αρχειοθέτηση είδους;» — what stops, what stays, and the service left without an item when there is one; markup stays text', () => {
		expect(tillItemArchiveWords('Ιατρική επίσκεψη', service(VISIT, 'Απλή επίσκεψη'), 'el')).toEqual(
			{
				title: 'Αρχειοθέτηση είδους;',
				body: 'Το «Ιατρική επίσκεψη» δεν θα μπαίνει πια σε απόδειξη. Οι αποδείξεις που το έχουν μένουν όπως είναι, και το επαναφέρετε όποτε θέλετε από τα «Αρχειοθετημένα». Η υπηρεσία «Απλή επίσκεψη» του προφίλ μένει χωρίς είδος, και η απόδειξη ενός τέτοιου ραντεβού δεν θα συμπληρώνεται μόνη της.',
				action: 'Αρχειοθέτηση είδους'
			}
		);
		expect(tillItemArchiveWords('<b>x</b>', null, 'el').body).toBe(
			'Το «<b>x</b>» δεν θα μπαίνει πια σε απόδειξη. Οι αποδείξεις που το έχουν μένουν όπως είναι, και το επαναφέρετε όποτε θέλετε από τα «Αρχειοθετημένα».'
		);
	});

	it('🔴 D-W61-8A: a refusal in the till’s words — VAT under «Απαλλαγή από ΦΠΑ σε όλα» its scheme’s sentence, too many the bound’s, anything else «Η αλλαγή δεν αποθηκεύτηκε…»', () => {
		expect(tillItemFailureText('vat-regime', 'el')).toBe(
			'Με το ειδικό καθεστώς «Απαλλαγή από ΦΠΑ σε όλα» καμία απόδειξή σας δεν έχει ΦΠΑ. Το είδος χρειάζεται μόνο την αιτία της απαλλαγής.'
		);
		expect(tillItemFailureText('rate-limited', 'el')).toBe(
			'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'
		);
		for (const failure of [
			'service-gone',
			'link-type',
			'gone',
			'forbidden',
			'invalid',
			'unknown'
		] as const) {
			expect(tillItemFailureText(failure, 'el'), failure).toBe(
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			);
		}
	});
});
