import { describe, expect, it } from 'vitest';
import type {
	TillItemDefaults,
	TillItemFacts,
	TillItemReference,
	TillProfileServiceChoice
} from '$modules/till/api/items';
import {
	hasTillFromServicesProblems,
	isTillFromServicesCauseAsked,
	isTillFromServicesCauseMissing,
	isTillFromServicesDuplicate,
	tillFromServicesCount,
	tillFromServicesCreatedText,
	tillFromServicesCreateLabel,
	tillFromServicesFailureText,
	tillFromServicesInput,
	tillFromServicesLabel,
	tillFromServicesNote,
	tillFromServicesPrice,
	tillFromServicesRowProblems,
	tillFromServicesRows,
	tillFromServicesState,
	tillFromServicesTiedRows,
	tillFromServicesVatText,
	type TillFromServicesRow
} from './index';

/*
 * Wave 6.1 · screen 106 «Από τις υπηρεσίες μου» (D-W61-93 … 95): the page's rules, pure. Made-up services of the profile and
 * items of the doctor's (the prototype's words, `till.js` `msProfile`, `MS_PRICE`; ids of the server's shape).
 */

const VISIT = '0199a0d0-0000-7000-8000-00000000c001';
const CHECK = '0199a0d0-0000-7000-8000-00000000c002';
const HOLTER = '0199a0d0-0000-7000-8000-00000000c004';
const STRESS = '0199a0d0-0000-7000-8000-00000000c005';
const VISIT_ITEM = '0199a0d0-0000-7000-8000-00000000a001';
const CHECK_ITEM = '0199a0d0-0000-7000-8000-00000000a002';

const service = (
	id: string,
	title: string,
	priceInCents: number,
	item: TillProfileServiceChoice['item'] = null
): TillProfileServiceChoice => ({ id, title, priceInCents, item });

const PROFILE = [
	service(VISIT, 'Επίσκεψη', 6000, { id: VISIT_ITEM, description: 'Ιατρική επίσκεψη' }),
	service(CHECK, 'Επανέλεγχος', 4000, { id: CHECK_ITEM, description: 'ΕΠΑΝΕΛΕΓΧΟΣ' }),
	service(HOLTER, 'Holter ρυθμού', 8000),
	service(STRESS, 'Δοκιμασία κόπωσης', 0)
];

const item = (id: string, description: string, totalInCents: number): TillItemFacts => ({
	id,
	description,
	type: 'service',
	vatRate: 0,
	article22: true,
	totalInCents,
	archivedAt: null,
	profileService: null
});
const ITEMS = [item(VISIT_ITEM, 'Ιατρική επίσκεψη', 6000), item(CHECK_ITEM, 'ΕΠΑΝΕΛΕΓΧΟΣ', 0)];

const EXEMPT: TillItemDefaults = { vatRate: 0, vatExemption: 7, regime: 'standard' };
const TAXED: TillItemDefaults = { vatRate: 24, vatExemption: null, regime: 'standard' };
const REFERENCE: TillItemReference = {
	exemptions: [{ code: 7, label: 'Χωρίς ΦΠΑ - άρθρο 22 του Κώδικα ΦΠΑ' }],
	reducedRates: { 24: 17, 13: 9, 6: 4 }
};

const words = (value: string | null | undefined) => value?.replace(/\s/gu, ' ');
const rows = () => tillFromServicesRows(PROFILE, 'el');
const at = (list: TillFromServicesRow[], id: string, change: Partial<TillFromServicesRow>) =>
	list.map((row) => (row.serviceId === id ? { ...row, ...change } : row));

describe('«Από τις υπηρεσίες μου» — the rows (wave 6.1 · screen 106, D-W61-94)', () => {
	it('🔴 D-W61-94 · U-260.2: the services without an ACTIVE item, the profile’s order — every one chosen and closed, the text its name, the price its profile’s with two decimals (0: empty)', () => {
		expect(rows()).toEqual([
			{
				serviceId: HOLTER,
				title: 'Holter ρυθμού',
				profileCents: 8000,
				description: 'Holter ρυθμού',
				price: '80,00',
				chosen: true,
				open: false
			},
			{
				serviceId: STRESS,
				title: 'Δοκιμασία κόπωσης',
				profileCents: 0,
				description: 'Δοκιμασία κόπωσης',
				price: '',
				chosen: true,
				open: false
			}
		]);
		expect(tillFromServicesRows(PROFILE, 'en')[0].price).toBe('80.00');
		expect(tillFromServicesCount(rows())).toBe(2);
		expect(tillFromServicesCount(at(rows(), HOLTER, { chosen: false }))).toBe(1);
	});

	it('🔴 D-W61-94: where the page stands — no service, every one with an item, or some without', () => {
		expect(tillFromServicesState([])).toBe('none');
		expect(tillFromServicesState(PROFILE.slice(0, 2))).toBe('done');
		expect(tillFromServicesState(PROFILE)).toBe('open');
	});

	it('🔴 D-W61-94 · U-260 (`till.js` `msRow`): the row’s words and line — «Όπως στο προφίλ» while the text is the name as written, else «Στο προφίλ «…»»; « · εκεί {ποσό}» when the price typed is another', () => {
		const [holter] = rows();
		expect(tillFromServicesLabel(holter)).toBe('Holter ρυθμού');
		expect(tillFromServicesNote(holter, 'el')).toBe('Όπως στο προφίλ');
		const edited = { ...holter, description: 'Holter ρυθμού 24 ωρών', price: '85' };
		expect(tillFromServicesLabel(edited)).toBe('Holter ρυθμού 24 ωρών');
		expect(words(tillFromServicesNote(edited, 'el'))).toBe(
			'Στο προφίλ «Holter ρυθμού» · εκεί 80,00 €'
		);
		expect(words(tillFromServicesNote(edited, 'en'))).toBe(
			'In the profile “Holter ρυθμού” · there €80.00'
		);
		// Another case is another text (the receipt writes it as it is); the price «80» is the profile's.
		expect(
			tillFromServicesNote({ ...holter, description: 'HOLTER ΡΥΘΜΟΥ', price: '80' }, 'el')
		).toBe('Στο προφίλ «Holter ρυθμού»');
		// Empty, the row says the name; a price that is no amount says nothing of the profile's.
		const empty = { ...holter, description: '  ', price: '80,' };
		expect(tillFromServicesLabel(empty)).toBe('Holter ρυθμού');
		expect(tillFromServicesNote(empty, 'el')).toBe('Στο προφίλ «Holter ρυθμού»');
	});

	it('🔴 D-W61-94 (`till.js` `.k-iamt`): the price at a row’s end — the final amount, «Τιμή στην απόδειξη» when empty, nothing while it is no amount', () => {
		const [holter, stress] = rows();
		const priced = tillFromServicesPrice(holter, 'el');
		expect({ ...priced, text: words(priced?.text) }).toEqual({ text: '80,00 €', priced: true });
		expect(tillFromServicesPrice(stress, 'el')).toEqual({
			text: 'Τιμή στην απόδειξη',
			priced: false
		});
		for (const price of ['80,', '1,234', '-5', '1e3', '999999999']) {
			expect(tillFromServicesPrice({ ...holter, price }, 'el'), price).toBeNull();
		}
	});

	it('🔴 D-W61-94 (`till.js` `msDup`): the same text as an active item or another CHOSEN row — neither accents nor case told apart; a row left out, an empty text, the row itself never', () => {
		const list = rows();
		const [holter, stress] = list;
		expect(isTillFromServicesDuplicate(holter, list, ITEMS)).toBe(false);
		expect(
			isTillFromServicesDuplicate({ ...holter, description: ' ιατρικη ΕΠΙΣΚΕΨΗ ' }, list, ITEMS)
		).toBe(true);
		const same = at(list, HOLTER, { description: 'δοκιμασια κοπωσης' });
		expect(isTillFromServicesDuplicate(same[0], same, ITEMS)).toBe(true);
		const out = at(same, STRESS, { chosen: false });
		expect(isTillFromServicesDuplicate(out[0], out, ITEMS)).toBe(false);
		expect(isTillFromServicesDuplicate({ ...stress, description: '' }, list, ITEMS)).toBe(false);
		expect(isTillFromServicesDuplicate(stress, list, [])).toBe(false);
	});

	it('🔴 D-W61-94 · U-260.4: «Έχουν ήδη είδος» — the services with an item, the profile’s order, «Είδος με την ίδια περιγραφή» (neither accents nor case, the 104’s rule) or «Είδος «…»», the item’s price; none while the list is unread', () => {
		expect(
			tillFromServicesTiedRows(PROFILE, ITEMS, 'el').map((row) => ({
				...row,
				price: words(row.price)
			}))
		).toEqual([
			{
				serviceId: VISIT,
				title: 'Επίσκεψη',
				itemId: VISIT_ITEM,
				line: 'Είδος «Ιατρική επίσκεψη»',
				price: '60,00 €',
				priced: true
			},
			{
				serviceId: CHECK,
				title: 'Επανέλεγχος',
				itemId: CHECK_ITEM,
				line: 'Είδος με την ίδια περιγραφή',
				price: 'Τιμή στην απόδειξη',
				priced: false
			}
		]);
		expect(tillFromServicesTiedRows(PROFILE, [], 'en')[0]).toMatchObject({
			line: 'Item “Ιατρική επίσκεψη”',
			price: null,
			priced: false
		});
	});
});

describe('«Από τις υπηρεσίες μου» — what is sent (D-W61-90 · D-W61-95)', () => {
	it('🔴 D-W61-95 (`till.js` `msErr`): once tried — a chosen row without text, or with a price that is no amount; a row left out never; nothing before the press', () => {
		const [holter] = rows();
		const bad = { ...holter, description: ' ', price: '80,' };
		expect(tillFromServicesRowProblems(bad, false)).toEqual({ description: false, price: false });
		expect(tillFromServicesRowProblems(bad, true)).toEqual({ description: true, price: true });
		expect(tillFromServicesRowProblems({ ...bad, chosen: false }, true)).toEqual({
			description: false,
			price: false
		});
		expect(tillFromServicesRowProblems({ ...holter, price: '' }, true)).toEqual({
			description: false,
			price: false
		});
	});

	it('🔴 U-253 · D-W61-94: the reason is asked only under «Απαλλαγή από ΦΠΑ σε όλα» with services that carry VAT; missing only once tried', () => {
		expect(isTillFromServicesCauseAsked({ ...TAXED, regime: 'zero' })).toBe(true);
		expect(isTillFromServicesCauseAsked({ ...EXEMPT, regime: 'zero' })).toBe(false);
		expect(isTillFromServicesCauseAsked({ ...TAXED, regime: 'reduced' })).toBe(false);
		expect(isTillFromServicesCauseAsked({ ...TAXED, regime: null })).toBe(false);
		expect(isTillFromServicesCauseMissing({ ...TAXED, regime: 'zero' }, null, false)).toBe(false);
		expect(isTillFromServicesCauseMissing({ ...TAXED, regime: 'zero' }, null, true)).toBe(true);
		expect(isTillFromServicesCauseMissing({ ...TAXED, regime: 'zero' }, 27, true)).toBe(false);
		expect(isTillFromServicesCauseMissing(EXEMPT, null, true)).toBe(false);
	});

	it('🔴 D-W61-90 · U-260: the chosen rows in order, their text trimmed and final price (empty 0); the reason only where asked; `null` with none chosen or a problem', () => {
		const list = at(rows(), HOLTER, { description: '  Holter ρυθμού 24 ωρών ', price: '85,5' });
		expect(tillFromServicesInput(list, EXEMPT, null)).toEqual({
			rows: [
				{ doctorServiceId: HOLTER, description: 'Holter ρυθμού 24 ωρών', totalInCents: 8550 },
				{ doctorServiceId: STRESS, description: 'Δοκιμασία κόπωσης', totalInCents: 0 }
			],
			vatExemption: null
		});
		// A reason chosen while the scheme does not ask one is never sent.
		expect(tillFromServicesInput(list, EXEMPT, 27)?.vatExemption).toBeNull();
		const zero = { ...TAXED, regime: 'zero' as const };
		expect(tillFromServicesInput(list, zero, null)).toBeNull();
		expect(tillFromServicesInput(list, zero, 27)?.vatExemption).toBe(27);
		const one = at(list, STRESS, { chosen: false, price: 'x' });
		expect(
			tillFromServicesInput(one, EXEMPT, null)?.rows.map((row) => row.doctorServiceId)
		).toEqual([HOLTER]);
		expect(tillFromServicesInput(at(one, HOLTER, { chosen: false }), EXEMPT, null)).toBeNull();
		expect(tillFromServicesInput(at(list, STRESS, { description: '' }), EXEMPT, null)).toBeNull();
		expect(tillFromServicesInput(at(list, STRESS, { price: '1,234' }), EXEMPT, null)).toBeNull();
		expect(hasTillFromServicesProblems(at(list, STRESS, { price: '1,234' }), EXEMPT, null)).toBe(
			true
		);
		expect(hasTillFromServicesProblems(list, zero, null)).toBe(true);
		expect(hasTillFromServicesProblems(list, EXEMPT, null)).toBe(false);
	});

	it('🔴 U-253 · D-W61-94 (`till.js` `msVat`): the one VAT line — the article 22, a profession’s rate, with what the receipts carry under the reduced rates, the scheme’s own sentence', () => {
		expect(tillFromServicesVatText(EXEMPT, null, 'el')).toBe(
			'Χωρίς ΦΠΑ (άρθρο 22), όπως ισχύει για την ειδικότητά σας. Τον αλλάζετε μέσα σε κάθε είδος.'
		);
		expect(tillFromServicesVatText(TAXED, REFERENCE, 'el')).toBe(
			'ΦΠΑ 24 %, όπως ισχύει για την ειδικότητά σας. Τον αλλάζετε μέσα σε κάθε είδος.'
		);
		expect(tillFromServicesVatText({ ...TAXED, regime: 'reduced' }, REFERENCE, 'el')).toBe(
			'ΦΠΑ 24 % (στις αποδείξεις σας 17 %), όπως ισχύει για την ειδικότητά σας. Τον αλλάζετε μέσα σε κάθε είδος.'
		);
		// No catalogue read: the nominal rate alone.
		expect(tillFromServicesVatText({ ...TAXED, regime: 'reduced' }, null, 'en')).toBe(
			'VAT 24%, as applies to your specialty. You change it inside each item.'
		);
		for (const defaults of [
			{ ...TAXED, regime: 'zero' as const },
			{ ...EXEMPT, regime: 'zero' as const }
		]) {
			expect(tillFromServicesVatText(defaults, REFERENCE, 'el')).toBe(
				'Χωρίς ΦΠΑ, με το ειδικό καθεστώς σας.'
			);
		}
	});

	it('🔴 D-W61-94: the bar and the toast count — one, many, none', () => {
		expect(tillFromServicesCreateLabel(0, 'el')).toBe('Δημιουργία ειδών');
		expect(tillFromServicesCreateLabel(1, 'el')).toBe('Δημιουργία 1 είδους');
		expect(tillFromServicesCreateLabel(3, 'el')).toBe('Δημιουργία 3 ειδών');
		expect(tillFromServicesCreateLabel(3, 'en')).toBe('Create 3 items');
		expect(tillFromServicesCreatedText(1, 'el')).toBe('Δημιουργήθηκε 1 είδος');
		expect(tillFromServicesCreatedText(2, 'el')).toBe('Δημιουργήθηκαν 2 είδη');
		expect(tillFromServicesCreatedText(2, 'en')).toBe('2 items created');
	});

	it('🔴 D-W61-95: a refusal in the till’s words — the scheme’s sentence, the bound’s, else «Η αλλαγή δεν αποθηκεύτηκε…»; never the server’s', () => {
		expect(tillFromServicesFailureText('vat-regime', 'el')).toMatch(
			/^Με το ειδικό καθεστώς «Απαλλαγή από ΦΠΑ σε όλα»/u
		);
		expect(tillFromServicesFailureText('rate-limited', 'el')).toBe(
			'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'
		);
		for (const failure of ['changed', 'forbidden', 'invalid', 'unknown', 'locked'] as const) {
			expect(tillFromServicesFailureText(failure, 'el'), failure).toBe(
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			);
		}
	});
});
