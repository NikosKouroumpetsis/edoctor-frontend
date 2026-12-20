import { describe, expect, it } from 'vitest';
import type { TillItemFacts } from '$modules/till/api/items';
import {
	tillAmountText,
	tillSignedAmountText,
	tillArchivedItemLine,
	tillItemKind,
	tillItemLine,
	tillItemPriceText,
	tillItemProfileText,
	tillItemsEmptyBody,
	tillItemsFailureText,
	tillItemsFilterLabel,
	tillItemsGrouped,
	tillItemsGroups,
	tillItemsNoneText,
	tillItemsShown,
	tillItemsTyped,
	tillItemsUnlinkedLine,
	tillItemsUnlinkedTitle,
	tillItemVatText
} from './index';

// Made-up items of a doctor of the article 22 (`104-items` prototype's words; ids of the server's shape).
let serial = 0;
function item(description: string, extra: Partial<TillItemFacts> = {}): TillItemFacts {
	serial += 1;
	return {
		id: `0199a0d0-0000-7000-8000-${String(serial).padStart(12, '0')}`,
		description,
		type: 'service',
		vatRate: 0,
		article22: true,
		totalInCents: 6000,
		archivedAt: null,
		profileService: null,
		...extra
	};
}
const SERVICE = '0199a0d0-0000-7000-8000-00000000c001';
const words = (value: string) => value.replace(/\s/gu, ' ');

const ITEMS = [
	item('Ιατρική επίσκεψη', { profileService: { id: SERVICE, title: 'Επίσκεψη' } }),
	item('Επανέλεγχος', {
		totalInCents: 4000,
		profileService: { id: SERVICE, title: 'Επανέλεγχος' }
	}),
	item('Τηλεϊατρική συνεδρία', { totalInCents: 0 }),
	item('Ιατρικά αναλώσιμα', { type: 'good', vatRate: 24, article22: false, totalInCents: 500 }),
	item('Θερμόμετρο', { type: 'product', vatRate: 24, article22: false, totalInCents: 1250 })
];

describe('the rules of «Είδη και τιμές» (wave 6.1 · screen 104, D-W61-79 … 7E)', () => {
	it('🔴 D-W61-79: «Όλα · Υπηρεσίες · Αγαθά» — the server’s «προϊόν» with the goods; the filters’ words, the catalogue’s own', () => {
		expect(tillItemKind('service')).toBe('service');
		expect(tillItemKind('good')).toBe('good');
		expect(tillItemKind('product')).toBe('good');
		expect(
			(['all', 'service', 'good'] as const).map((filter) => tillItemsFilterLabel(filter, 'el'))
		).toEqual(['Όλα', 'Υπηρεσίες', 'Αγαθά']);
		expect(
			(['all', 'service', 'good'] as const).map((filter) => tillItemsFilterLabel(filter, 'en'))
		).toEqual(['All', 'Services', 'Goods']);
	});

	it('🔴 D-W61-79 · §20.3: the search as it is typed — neither accents nor case told apart, the final sigma too, words trimmed; the filter’s kind', () => {
		const shown = (filter: 'all' | 'service' | 'good', typed: string) =>
			tillItemsShown(ITEMS, filter, typed).map((entry) => entry.description);
		expect(shown('all', '')).toHaveLength(5);
		expect(shown('all', 'επ')).toEqual(['Ιατρική επίσκεψη', 'Επανέλεγχος']);
		expect(shown('all', '  ΕΠΙΣΚΕΨΗ ')).toEqual(['Ιατρική επίσκεψη']);
		expect(shown('all', 'τηλειατρικη')).toEqual(['Τηλεϊατρική συνεδρία']);
		expect(shown('all', 'αναλωσιμα')).toEqual(['Ιατρικά αναλώσιμα']);
		expect(shown('all', 'ιατρικος')).toEqual([]);
		expect(shown('service', '')).toEqual([
			'Ιατρική επίσκεψη',
			'Επανέλεγχος',
			'Τηλεϊατρική συνεδρία'
		]);
		expect(shown('good', '')).toEqual(['Ιατρικά αναλώσιμα', 'Θερμόμετρο']);
		expect(shown('good', 'ιατρικ')).toEqual(['Ιατρικά αναλώσιμα']);
	});

	it('(negative) U-65.6: a search is words, never a pattern — markup and regex characters match only themselves; the typed words cut at the server’s 200', () => {
		const odd = [item('Εξέταση (κατ’ οίκον)'), item('<b>Δική μου</b>')];
		expect(tillItemsShown(odd, 'all', '.*').map((entry) => entry.description)).toEqual([]);
		expect(tillItemsShown(odd, 'all', '(κατ').map((entry) => entry.description)).toEqual([
			'Εξέταση (κατ’ οίκον)'
		]);
		expect(tillItemsShown(odd, 'all', '<b>').map((entry) => entry.description)).toEqual([
			'<b>Δική μου</b>'
		]);
		expect(tillItemsTyped('α'.repeat(250))).toHaveLength(200);
		expect(tillItemsTyped('επίσκεψη')).toBe('επίσκεψη');
	});

	it('🔴 D-W61-79: «Όλα» with nothing typed shows two groups with their counts — «Υπηρεσίες» then «Αγαθά», a group without items not written; a filter or a search one list', () => {
		expect(tillItemsGrouped('all', '')).toBe(true);
		expect(tillItemsGrouped('all', '  ')).toBe(true);
		expect(tillItemsGrouped('all', 'επ')).toBe(false);
		expect(tillItemsGrouped('good', '')).toBe(false);
		expect(tillItemsGroups(ITEMS, 'el').map((group) => [group.title, group.items.length])).toEqual([
			['Υπηρεσίες', 3],
			['Αγαθά', 2]
		]);
		expect(tillItemsGroups(ITEMS.slice(0, 2), 'el').map((group) => group.id)).toEqual(['services']);
	});

	it('🔴 D-W61-79 (`till.js` `ieVatText`): the VAT — «Χωρίς ΦΠΑ (άρθρο 22)» for the article’s exemption, «Χωρίς ΦΠΑ» for another exemption, else «ΦΠΑ {ν} %»', () => {
		expect(tillItemVatText(ITEMS[0], 'el')).toBe('Χωρίς ΦΠΑ (άρθρο 22)');
		expect(tillItemVatText(ITEMS[0], 'en')).toBe('No VAT (article 22)');
		expect(tillItemVatText(ITEMS[3], 'el')).toBe('ΦΠΑ 24 %');
		expect(tillItemVatText(ITEMS[3], 'en')).toBe('VAT 24%');
		expect(tillItemVatText(item('x', { vatRate: 0, article22: false }), 'el')).toBe('Χωρίς ΦΠΑ');
		expect(tillItemVatText(item('x', { vatRate: 0, article22: false }), 'en')).toBe('No VAT');
		expect(tillItemVatText(item('x', { vatRate: 6, article22: false }), 'el')).toBe('ΦΠΑ 6 %');
	});

	it('🔴 U-260.4 · D-W61-79: tied to a service — «υπηρεσία του προφίλ» when the description is its name (neither accents nor case told apart, as the application), «στο προφίλ «…»» when it is another; none untied', () => {
		expect(tillItemProfileText(ITEMS[1], false, 'el')).toBe('υπηρεσία του προφίλ');
		expect(tillItemProfileText(ITEMS[0], false, 'el')).toBe('στο προφίλ «Επίσκεψη»');
		expect(tillItemProfileText(ITEMS[0], false, 'en')).toBe('in the profile “Επίσκεψη”');
		expect(
			tillItemProfileText(
				item('ΕΠΑΝΕΛΕΓΧΟΣ', { profileService: { id: SERVICE, title: 'Επανέλεγχος' } }),
				false,
				'el'
			)
		).toBe('υπηρεσία του προφίλ');
		expect(tillItemProfileText(ITEMS[2], false, 'el')).toBeNull();
		expect(tillItemLine(ITEMS[0], false, 'el')).toBe(
			'Χωρίς ΦΠΑ (άρθρο 22) · στο προφίλ «Επίσκεψη»'
		);
		expect(tillItemLine(ITEMS[1], false, 'el')).toBe('Χωρίς ΦΠΑ (άρθρο 22) · υπηρεσία του προφίλ');
		expect(tillItemLine(ITEMS[3], false, 'el')).toBe('ΦΠΑ 24 %');
	});

	it('🔴 D-W61-7E (negative): the till’s licence alone — nothing of the profile, even of an item the server ties', () => {
		for (const entry of ITEMS.slice(0, 2)) {
			expect(tillItemProfileText(entry, true, 'el')).toBeNull();
			expect(tillItemLine(entry, true, 'el')).toBe('Χωρίς ΦΠΑ (άρθρο 22)');
		}
	});

	it('🔴 D-W61-0A · D-W61-79: the FINAL price with its two decimals in the language; 0 is «Τιμή στην απόδειξη», never «0,00 €»', () => {
		expect(words(tillItemPriceText(ITEMS[0], 'el'))).toBe('60,00 €');
		expect(words(tillItemPriceText(ITEMS[3], 'el'))).toBe('5,00 €');
		expect(words(tillItemPriceText(ITEMS[4], 'en'))).toBe('€12.50');
		expect(words(tillAmountText(123456, 'el'))).toBe('1.234,56 €');
		expect(tillItemPriceText(ITEMS[2], 'el')).toBe('Τιμή στην απόδειξη');
		expect(tillItemPriceText(ITEMS[2], 'en')).toBe('Price on the receipt');
	});

	it('🔴 w64-w8b Ε4: ONE place writes a negative amount — the minus sign (U+2212) before its size, in both languages; zero and more as ever', () => {
		expect(words(tillSignedAmountText(-6000, 'el'))).toBe('\u221260,00 €');
		expect(words(tillSignedAmountText(-123456, 'el'))).toBe('\u22121.234,56 €');
		expect(tillSignedAmountText(-1250, 'en')).toBe('\u2212€12.50');
		expect(words(tillSignedAmountText(0, 'el'))).toBe('0,00 €');
		expect(words(tillSignedAmountText(6000, 'el'))).toBe('60,00 €');
		expect(tillSignedAmountText(-6000, 'el')).not.toContain('-');
	});

	it('🔴 D-W64-8C · Ε4 (w64-w8c): every amount of the till below 0 goes through the same rule — `tillAmountText` never writes `Intl`’s hyphen; zero is never signed', () => {
		for (const [cents, locale] of [
			[-6000, 'el'],
			[-123456, 'el'],
			[-1, 'el'],
			[-1250, 'en']
		] as const) {
			expect(tillAmountText(cents, locale)).toBe(tillSignedAmountText(cents, locale));
			expect(tillAmountText(cents, locale)).not.toMatch(/-/u);
			expect(tillAmountText(cents, locale).startsWith('\u2212')).toBe(true);
		}
		expect(words(tillAmountText(-0, 'el'))).toBe('0,00 €');
		expect(words(tillAmountText(6000, 'el'))).toBe('60,00 €');
	});

	it('🔴 D-W61-79: an archived item’s line — «Δεν μπαίνει πια σε απόδειξη · {ΦΠΑ} · {τιμή}»', () => {
		expect(words(tillArchivedItemLine(item('Triplex καρδιάς', { totalInCents: 8000 }), 'el'))).toBe(
			'Δεν μπαίνει πια σε απόδειξη · Χωρίς ΦΠΑ (άρθρο 22) · 80,00 €'
		);
		expect(tillArchivedItemLine(item('x', { totalInCents: 0 }), 'en')).toBe(
			'No longer goes on a receipt · No VAT (article 22) · Price on the receipt'
		);
	});

	it('🔴 D-W61-79: nothing shown — the words typed (trimmed) in «Κανένα είδος για «…».», else «Δεν έχετε είδη αυτού του τύπου.»', () => {
		expect(tillItemsNoneText(' υπέρηχος ', 'el')).toBe('Κανένα είδος για «υπέρηχος».');
		expect(tillItemsNoneText('<b>x</b>', 'en')).toBe('No item for “<b>x</b>”.');
		expect(tillItemsNoneText('', 'el')).toBe('Δεν έχετε είδη αυτού του τύπου.');
		expect(tillItemsNoneText('  ', 'en')).toBe('You have no items of this type.');
	});

	it('🔴 D-W61-7B: the services without an item — one or many, by name, and what an item would do for them', () => {
		expect(tillItemsUnlinkedTitle(1, 'el')).toBe('1 υπηρεσία του προφίλ σας δεν έχει είδος');
		expect(tillItemsUnlinkedTitle(3, 'el')).toBe('3 υπηρεσίες του προφίλ σας δεν έχουν είδος');
		expect(tillItemsUnlinkedTitle(2, 'en')).toBe('2 services in your profile have no item');
		expect(
			tillItemsUnlinkedLine(
				[
					{ id: SERVICE, title: 'Holter ρυθμού' },
					{ id: SERVICE, title: 'Δοκιμασία κόπωσης' }
				],
				'el'
			)
		).toBe(
			'Holter ρυθμού · Δοκιμασία κόπωσης. Χωρίς είδος, η απόδειξη ενός τέτοιου ραντεβού δεν συμπληρώνεται μόνη της.'
		);
	});

	it('🔴 D-W61-7A · D-W61-7E: «Δεν έχετε είδη»’s words — the doctor with a profile’s, the till’s licence alone’s', () => {
		expect(tillItemsEmptyBody(false, 'el')).toBe(
			'Χωρίς είδος δεν μπαίνει γραμμή στην απόδειξη. Φτιάξτε ένα για κάθε υπηρεσία του προφίλ σας, ή ξεκινήστε από τα έτοιμα.'
		);
		expect(tillItemsEmptyBody(true, 'el')).toBe(
			'Χωρίς είδος δεν μπαίνει γραμμή στην απόδειξη. Ξεκινήστε από τα έτοιμα είδη και βάλτε τις τιμές σας.'
		);
	});

	it('🔴 D-W61-7D: a refusal in the till’s words — too many in the bound’s, anything else the change not saved; never the server’s', () => {
		expect(tillItemsFailureText('rate-limited', 'el')).toBe(
			'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'
		);
		for (const failure of ['gone', 'forbidden', 'invalid', 'unknown', 'locked'] as const) {
			expect(tillItemsFailureText(failure, 'el'), failure).toBe(
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			);
		}
	});
});
