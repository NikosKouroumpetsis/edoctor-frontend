import { describe, expect, it } from 'vitest';
import type { TillDocumentFacts } from '$modules/till/api/documents';
import {
	TILL_DOCUMENTS_PAYS,
	tillCardStateName,
	tillDocumentsBand,
	tillDocumentsChipLabel,
	tillDocumentsChoiceCount,
	tillDocumentsDayLabel,
	tillDocumentsDays,
	tillDocumentsFiltersLabel,
	tillDocumentsNoChoices,
	tillDocumentsNoneText,
	tillDocumentsNote,
	tillDocumentsQueryOf,
	tillDocumentsRow,
	tillDocumentsSameChoices,
	tillDocumentsSearch,
	tillDocumentsShowText,
	tillDocumentsSpan,
	tillDocumentsStateLabel,
	tillDocumentsToggle,
	tillDocumentsTyped
} from './index';

/*
 * 🔴 Wave 6.4 · screen 130 «Παραστατικά» (card w64-w1; D-W64-11 … 1D): the list's rules — the prototype's day, Saturday 14
 * November 2026 (`docs.js`), made-up documents, names of nobody, ids tied to no doctor.
 */

const TODAY = '2026-11-14';
const A = '0199a0d0-0000-7000-8000-0000000000b1';
const B = '0199a0d0-0000-7000-8000-0000000000b2';
const OFFICES = [
	{ id: A, title: 'Κηφισίας 120', town: '115 26 Αθήνα', address: 'Κηφισίας 120, 115 26 Αθήνα' },
	{ id: B, title: 'Πατησίων 45', town: '104 34 Αθήνα', address: 'Πατησίων 45, 104 34 Αθήνα' }
];
const RANGE = { from: '2026-11-12', to: '2026-11-13' };
/** Every way of the contract's (`ErpFinancialDocumentPaymentMethod`): an old document may carry any of them. */
const WAYS: readonly TillDocumentFacts['method'][] = [
	'cash',
	'pos',
	'iris',
	'deposit',
	'iris-remote',
	'web-banking',
	'check',
	'credit',
	'free'
];
/** An amount as the language writes it: a no-break space before «€». */
const eur = (text: string) => text.replace(' €', '\u00a0€');

const row = (extra: Partial<TillDocumentFacts> = {}): TillDocumentFacts => ({
	id: '0199a0d0-0000-7000-8000-000000000128',
	officeId: A,
	at: '2026-11-14T10:20:00.000Z',
	customer: 'Βασιλική Θεοδώρου',
	number: 'ΑΠΥ-Α 128',
	kind: 'receipt',
	method: 'pos',
	totalInCents: 6000,
	stage: 'issued',
	cardState: null,
	aade: null,
	canceledBy: null,
	creditOf: null,
	canceledByYou: false,
	device: null,
	rejection: null,
	...extra
});

describe('🔴 D-W64-1D · D-W64-14 · the periods (wave 6.4, screen 130)', () => {
	it('🔴 D-W64-14 (U-316.4): the week from Monday, the month and the year from their first day, up to today; «Όλες» none', () => {
		expect(tillDocumentsSpan('all', TODAY, RANGE)).toBeNull();
		expect(tillDocumentsSpan('today', TODAY, RANGE)).toEqual({ from: TODAY, to: TODAY });
		expect(tillDocumentsSpan('week', TODAY, RANGE)).toEqual({ from: '2026-11-09', to: TODAY });
		// A Monday is its own week's first day; a Sunday closes the week of the Monday before.
		expect(tillDocumentsSpan('week', '2026-11-09', RANGE)?.from).toBe('2026-11-09');
		expect(tillDocumentsSpan('week', '2026-11-15', RANGE)?.from).toBe('2026-11-09');
		// Across a month and a year.
		expect(tillDocumentsSpan('week', '2027-01-01', RANGE)?.from).toBe('2026-12-28');
		expect(tillDocumentsSpan('month', TODAY, RANGE)).toEqual({ from: '2026-11-01', to: TODAY });
		expect(tillDocumentsSpan('year', TODAY, RANGE)).toEqual({ from: '2026-01-01', to: TODAY });
	});

	it('🔴 D-W64-1D: «Από - έως» in its order whichever day was picked first; none while a day is missing', () => {
		expect(tillDocumentsSpan('range', TODAY, RANGE)).toEqual(RANGE);
		expect(tillDocumentsSpan('range', TODAY, { from: '2026-11-13', to: '2026-11-12' })).toEqual(
			RANGE
		);
		expect(tillDocumentsSpan('range', TODAY, { from: '', to: '2026-11-12' })).toBeNull();
		expect(tillDocumentsSpan('range', TODAY, { from: '13/11/2026', to: TODAY })).toBeNull();
	});

	it('🔴 D-W64-1D (`docs.js` `head`, `band`): the chip says the period or the days of «Από - έως»; the band its name and days', () => {
		expect(tillDocumentsChipLabel('all', null, 'el')).toBe('Όλες οι ημέρες');
		expect(tillDocumentsChipLabel('week', { from: '2026-11-09', to: TODAY }, 'el')).toBe(
			'Αυτή την εβδομάδα'
		);
		expect(tillDocumentsChipLabel('range', RANGE, 'el')).toBe('12–13 Νοεμβρίου');
		// English sets the dash between thin spaces.
		expect(tillDocumentsChipLabel('range', RANGE, 'en')).toBe('November 12\u2009–\u200913');
		const summary = { count: 18, takingsInCents: 106000, creditsInCents: 6000, netInCents: 100000 };
		const words = (period: 'week' | 'month' | 'year' | 'range') =>
			tillDocumentsBand(period, tillDocumentsSpan(period, TODAY, RANGE), summary, 'el');
		// Rewritten by w64-w8b Ε4 (live check 16/12): the credit notes with the minus sign (U+2212), the application's and the
		// prototype's (before: `Intl`'s hyphen, «-60,00 €»).
		expect(words('week')).toEqual({
			label: 'Αυτή την εβδομάδα · 9–14 Νοεμβρίου',
			amount: eur('1.060,00 €'),
			count: `18 παραστατικά · πιστωτικά ${eur('−60,00 €')}`
		});
		expect(words('month')?.label).toBe('Αυτόν τον μήνα · 1–14 Νοεμβρίου');
		expect(words('year')?.label).toBe('Φέτος · 1 Ιανουαρίου – 14 Νοεμβρίου');
		expect(words('range')?.label).toBe('12–13 Νοεμβρίου');
	});

	it('🔴 D-W64-14 (negative): no band for every day, for today, without the server’s sums; no credit notes, no «πιστωτικά»', () => {
		const summary = { count: 1, takingsInCents: 4000, creditsInCents: 0, netInCents: 4000 };
		expect(tillDocumentsBand('all', null, summary, 'el')).toBeNull();
		expect(tillDocumentsBand('today', { from: TODAY, to: TODAY }, summary, 'el')).toBeNull();
		expect(tillDocumentsBand('week', { from: '2026-11-09', to: TODAY }, null, 'el')).toBeNull();
		expect(tillDocumentsBand('week', { from: '2026-11-09', to: TODAY }, summary, 'el')?.count).toBe(
			'1 παραστατικό'
		);
	});
});

describe('🔴 D-W64-12 · D-W64-13 · what the list is asked for (wave 6.4, screen 130)', () => {
	it('🔴 D-W64-12: the words, the period’s days, the choices; one office, else every office', () => {
		const choices = {
			kinds: ['invoice' as const],
			methods: ['pos' as const, 'cash' as const],
			states: ['REJECTED' as const],
			office: B
		};
		expect(tillDocumentsQueryOf('Θεοδ', 'week', RANGE, choices, TODAY)).toEqual({
			search: 'Θεοδ',
			from: '2026-11-09',
			to: TODAY,
			kinds: ['invoice'],
			methods: ['pos', 'cash'],
			states: ['REJECTED'],
			officeIds: [B]
		});
		expect(tillDocumentsQueryOf('', 'all', RANGE, tillDocumentsNoChoices(), TODAY)).toEqual({
			search: '',
			from: null,
			to: null,
			kinds: [],
			methods: [],
			states: [],
			officeIds: []
		});
	});

	it('🔴 D-W64-12 (`docs.js` `nFilters`): «Φίλτρα 3» counts each choice and an office; the same choices in any order are the same', () => {
		const choices = {
			kinds: ['receipt' as const],
			methods: ['pos' as const],
			states: ['REJECTED' as const, 'AWAITING_TRANSMISSION' as const],
			office: A
		};
		expect(tillDocumentsChoiceCount(choices)).toBe(5);
		expect(tillDocumentsChoiceCount(tillDocumentsNoChoices())).toBe(0);
		expect(
			tillDocumentsSameChoices(choices, {
				...choices,
				states: ['AWAITING_TRANSMISSION', 'REJECTED']
			})
		).toBe(true);
		expect(tillDocumentsSameChoices(choices, { ...choices, office: null })).toBe(false);
		expect(tillDocumentsToggle(['pos'], 'cash')).toEqual(['pos', 'cash']);
		expect(tillDocumentsToggle(['pos', 'cash'], 'pos')).toEqual(['cash']);
		expect(tillDocumentsFiltersLabel(3, 'el')).toBe('Φίλτρα, 3 ενεργά φίλτρα');
		expect(tillDocumentsFiltersLabel(0, 'el')).toBe('Φίλτρα');
	});

	// Rewritten by D-W64-1H (orchestrator, live check 13/12 22:0x; 97 §4.1): «Πληρωμή» is the prototype's four rows, as the
	// application's, no longer every way of the contract's (D-W64-12 · U-222 of card w64-w1).
	it('🔴 D-W64-1H (`docs.js` `PAYS`): «Πληρωμή» is four rows — Μετρητά, Κάρτα, IRIS (on the spot and from afar), the deposit; a row asks for its ways, IRIS counts once in «Φίλτρα ν»', () => {
		expect(TILL_DOCUMENTS_PAYS.map((pay) => [pay.id, [...pay.methods]])).toEqual([
			['cash', ['cash']],
			['pos', ['pos']],
			['iris', ['iris', 'iris-remote']],
			['deposit', ['deposit']]
		]);
		const choices = { ...tillDocumentsNoChoices(), methods: ['iris' as const, 'cash' as const] };
		expect(tillDocumentsQueryOf('', 'all', RANGE, choices, TODAY).methods).toEqual([
			'iris',
			'iris-remote',
			'cash'
		]);
		expect(tillDocumentsChoiceCount(choices)).toBe(2);
		expect(
			tillDocumentsQueryOf(
				'',
				'all',
				RANGE,
				{ ...tillDocumentsNoChoices(), methods: ['deposit'] },
				TODAY
			).methods
		).toEqual(['deposit']);
	});

	it('🔴 U-65.6 · D-W64-13: the words without a hidden character, their spaces folded, at most the server’s 100', () => {
		expect(tillDocumentsSearch('  ΑΠΥ-Α\u200b   128 \u0007')).toBe('ΑΠΥ-Α 128');
		expect(tillDocumentsSearch('\u202e\u2066')).toBe('');
		expect(tillDocumentsSearch('α'.repeat(140))).toHaveLength(100);
		expect(tillDocumentsTyped('α'.repeat(140))).toHaveLength(100);
		// Never through an emoji: a pair cut in two is dropped whole.
		expect(tillDocumentsTyped(`${'α'.repeat(99)}😀`)).toBe('α'.repeat(99));
	});

	it('🔴 D-W64-13 · D-W64-14: «Εμφάνιση {ν} παραστατικών» and «Κανένα παραστατικό για «…»» with or without the filters', () => {
		expect(tillDocumentsShowText(10, 'el')).toBe('Εμφάνιση 10 παραστατικών');
		expect(tillDocumentsShowText(1, 'el')).toBe('Εμφάνιση 1 παραστατικού');
		expect(tillDocumentsShowText(0, 'el')).toBe('Κανένα παραστατικό');
		expect(tillDocumentsShowText(10, 'en')).toBe('Show 10 documents');
		expect(tillDocumentsNoneText('Παπαδόπουλος', false, 'el')).toBe(
			'Κανένα παραστατικό για «Παπαδόπουλος».'
		);
		expect(tillDocumentsNoneText('Παπαδόπουλος', true, 'el')).toBe(
			'Κανένα παραστατικό για «Παπαδόπουλος» με αυτά τα φίλτρα.'
		);
		expect(tillDocumentsNoneText('', true, 'el')).toBe('Κανένα παραστατικό με αυτά τα φίλτρα.');
	});
});

describe('🔴 D-W64-11 · the rows and the days (wave 6.4, screen 130)', () => {
	it('🔴 D-W64-11 (`docs.js` `row`): time, the customer or «Ιδιώτης», «ΑΠΥ-Α 128 · Κάρτα», the amount', () => {
		expect(tillDocumentsRow(row(), [OFFICES[0]], 'el')).toEqual({
			id: row().id,
			time: '12:20',
			customer: 'Βασιλική Θεοδώρου',
			line: 'ΑΠΥ-Α 128 · Κάρτα',
			note: null,
			amount: eur('60,00 €'),
			look: 'plain'
		});
		expect(tillDocumentsRow(row({ customer: null, method: 'cash' }), [], 'el')).toMatchObject({
			customer: 'Ιδιώτης',
			line: 'ΑΠΥ-Α 128 · Μετρητά'
		});
	});

	it('🔴 D-W64-11: a credit note below 0 with «πιστωτικό της ΑΠΥ-Α 119»; with several offices each row names its office', () => {
		const credit = row({
			number: 'ΠΣΛ-Α 3',
			kind: 'credit',
			method: 'cash',
			creditOf: 'ΑΠΥ-Α 119',
			officeId: B
		});
		// Rewritten by D-W64-8C · Ε4 (w64-w8c): one minus, U+2212, as the app and the prototype (before: `Intl`'s hyphen).
		expect(tillDocumentsRow(credit, OFFICES, 'el')).toMatchObject({
			line: 'ΠΣΛ-Α 3 · πιστωτικό της ΑΠΥ-Α 119 · Μετρητά · Πατησίων 45',
			amount: eur('−60,00 €'),
			look: 'plain'
		});
		expect(tillDocumentsRow(row(), [OFFICES[0]], 'el').line).toBe('ΑΠΥ-Α 128 · Κάρτα');
	});

	it('🔴 D-W64-11 (`docs.js` `third`): the third line only when something is not done — red only for the AADE’s refusal', () => {
		const note = (extra: Partial<TillDocumentFacts>) => tillDocumentsNote(row(extra), 'el');
		expect(note({})).toBeNull();
		expect(note({ stage: 'card' })).toEqual({
			text: 'Πληρωμή με κάρτα σε εξέλιξη',
			tone: 'muted'
		});
		expect(note({ stage: 'canceled' })).toEqual({
			text: 'Δεν εκδόθηκε: η κάρτα δεν πέρασε',
			tone: 'muted'
		});
		// Rewritten by D-W64-1E (card w64-w1b): a cancellation by hand is the server's reason, never guessed from the way.
		expect(note({ stage: 'canceled', canceledByYou: true })?.text).toBe('Ακυρώθηκε από εσάς');
		expect(note({ canceledBy: 'ΠΣΛ-Α 3' })?.text).toBe('Ακυρώθηκε με το πιστωτικό ΠΣΛ-Α 3');
		expect(note({ aade: 'rejected' })).toEqual({ text: 'Δεν τη δέχτηκε η ΑΑΔΕ', tone: 'danger' });
		expect(note({ aade: 'deferred' })?.text).toBe('Περιμένει διαβίβαση');
		const look = (extra: Partial<TillDocumentFacts>) => tillDocumentsRow(row(extra), [], 'el').look;
		expect([
			look({ stage: 'canceled' }),
			look({ canceledBy: 'ΠΣΛ-Α 3' }),
			look({ stage: 'card' })
		]).toEqual(['struck', 'struck', 'waiting']);
	});

	it('🔴 D-W64-1E: ONE rule for one not issued, whatever its way — cancelled by hand «Ακυρώθηκε από εσάς», any other «Δεν εκδόθηκε: η κάρτα δεν πέρασε»; nothing else reads the reason', () => {
		const text = (canceledByYou: boolean, method: TillDocumentFacts['method']) =>
			tillDocumentsNote(row({ stage: 'canceled', canceledByYou, method }), 'el')?.text;
		for (const method of [...WAYS, null]) {
			expect([method, text(true, method)]).toEqual([method, 'Ακυρώθηκε από εσάς']);
			expect([method, text(false, method)]).toEqual([method, 'Δεν εκδόθηκε: η κάρτα δεν πέρασε']);
		}
		expect(tillDocumentsNote(row({ canceledByYou: true }), 'el')).toBeNull();
		expect(
			tillDocumentsNote(row({ stage: 'canceled', canceledByYou: true, method: 'pos' }), 'en')
		).toEqual({ text: 'Cancelled by you', tone: 'muted' });
	});

	// Rewritten by D-W64-1F (orchestrator's correction 13/12 21:4x, 97 §4.1): the device only while the card runs.
	it('🔴 D-W64-1F (`docs.js` `row`, `DOCS` 129): the card’s device after the way only while the card runs, the office last — never on an issued, refused or failed one, nor when the server names none', () => {
		const line = (extra: Partial<TillDocumentFacts>, offices = [OFFICES[0]]) =>
			tillDocumentsRow(row(extra), offices, 'el').line;
		expect(line({ stage: 'card', device: 'iPhone 15' })).toBe('ΑΠΥ-Α 128 · Κάρτα · iPhone 15');
		expect(line({ stage: 'card', device: 'iPhone 15', officeId: B }, OFFICES)).toBe(
			'ΑΠΥ-Α 128 · Κάρτα · iPhone 15 · Πατησίων 45'
		);
		expect([
			line({ device: 'Sunmi V3H' }),
			line({ device: 'Sunmi V3H', aade: 'rejected' }),
			line({ device: 'Sunmi V3H', canceledBy: 'ΠΣΛ-Α 3' }),
			line({ stage: 'canceled', device: 'Samsung Galaxy A54' }),
			line({ stage: 'canceled', canceledByYou: true, device: 'Samsung Galaxy A54' }),
			line({ stage: 'card', device: null })
		]).toEqual(Array(6).fill('ΑΠΥ-Α 128 · Κάρτα'));
	});

	it('🔴 D-W64-11 · D-W64-14: the rows by their Greek day, newest first, each day with the SERVER’s net (none when 0 or untold)', () => {
		const groups = tillDocumentsDays(
			[
				row({ id: 'a', at: '2026-11-14T10:20:00.000Z' }),
				row({ id: 'b', at: '2026-11-13T22:30:00.000Z' }),
				row({ id: 'c', at: '2026-11-13T21:30:00.000Z' }),
				row({ id: 'd', at: '2026-11-12T08:00:00.000Z' }),
				row({ id: 'e', at: '2025-03-03T08:00:00.000Z' })
			],
			[
				{ day: '2026-11-14', netInCents: 30000 },
				{ day: '2026-11-13', netInCents: 0 },
				{ day: '2025-03-03', netInCents: -6000 }
			],
			TODAY,
			[],
			'el'
		);
		expect(
			groups.map((group) => [group.label, group.net, group.rows.map((entry) => entry.id)])
		).toEqual([
			// 22:30 UTC of the 13th is past midnight in Athens: the 14th.
			['Σήμερα · Σάββατο 14 Νοεμβρίου', eur('300,00 €'), ['a', 'b']],
			['Χθες · Παρασκευή 13 Νοεμβρίου', null, ['c']],
			['Πέμπτη 12 Νοεμβρίου', null, ['d']],
			// Rewritten by D-W64-8C · Ε4 (w64-w8c): one minus, U+2212, as the app and the prototype (before: `Intl`'s hyphen).
			['Δευτέρα 3 Μαρτίου 2025', eur('−60,00 €'), ['e']]
		]);
		expect(tillDocumentsDayLabel(TODAY, TODAY, 'en')).toBe('Today · Saturday, November 14');
	});
});

/**
 * 🔴 w64-w4c D-W64-4F (`97` §4.4, the decision on the question of w64-w4b): a credit note whose card refund runs says
 * «Επιστροφή με κάρτα σε εξέλιξη» on 130's row, never «Πληρωμή με κάρτα σε εξέλιξη» — the same words as 131, from ONE
 * place of the lib (`tillCardStateName` since w64-w7d / w64-w7e; before `tillDocumentsCardText`). Synthetic rows.
 */
describe('🔴 w64-w4c D-W64-4F · 130’s row of a credit note whose refund runs (card w64-w4c)', () => {
	it('🔴 w64-w4c D-W64-4F: a credit note running on the card — «Επιστροφή με κάρτα σε εξέλιξη» (muted, waiting); a receipt and an invoice keep «Πληρωμή με κάρτα σε εξέλιξη»', () => {
		const credit = row({ kind: 'credit', number: 'ΠΣΛ-Α 4', creditOf: 'ΑΠΥ-Α 128', stage: 'card' });
		expect(tillDocumentsNote(credit, 'el')).toEqual({
			text: 'Επιστροφή με κάρτα σε εξέλιξη',
			tone: 'muted'
		});
		expect(tillDocumentsRow(credit, [], 'el').note?.text).toBe('Επιστροφή με κάρτα σε εξέλιξη');
		expect(tillDocumentsRow(credit, [], 'el').look).toBe('waiting');
		expect(JSON.stringify(tillDocumentsRow(credit, [], 'el'))).not.toMatch(/Πληρωμή/u);
		expect(tillDocumentsNote(credit, 'en')?.text).toBe('Card refund in progress');
		for (const kind of ['receipt', 'invoice'] as const) {
			expect(tillDocumentsNote(row({ kind, stage: 'card' }), 'el')?.text, kind).toBe(
				'Πληρωμή με κάρτα σε εξέλιξη'
			);
		}
		expect(tillDocumentsNote(credit, 'el')?.text).toBe(tillCardStateName('running', true, 'el'));
	});
});

describe('🔴 D-W64-58 · D-W64-1G (card w64-w5, screen 130 ⇒ 134): a refused row says why, in the category’s words', () => {
	it('D-W64-58: «Δεν τη δέχτηκε η ΑΑΔΕ · δεν βρήκε την πληρωμή με κάρτα» (red), each of the five; none of them «Δεν τη δέχτηκε η ΑΑΔΕ» alone', () => {
		const text = (rejection: TillDocumentFacts['rejection'], locale: 'el' | 'en' = 'el') =>
			tillDocumentsNote(row({ aade: 'rejected', rejection }), locale);
		expect(text('card-not-found')).toEqual({
			text: 'Δεν τη δέχτηκε η ΑΑΔΕ · δεν βρήκε την πληρωμή με κάρτα',
			tone: 'danger'
		});
		expect(
			(['number-taken', 'customer', 'issue-date', 'provider-may-hold'] as const).map(
				(rejection) => text(rejection)?.text
			)
		).toEqual([
			'Δεν τη δέχτηκε η ΑΑΔΕ · ο αριθμός υπάρχει ήδη στην ΑΑΔΕ',
			'Δεν τη δέχτηκε η ΑΑΔΕ · τα στοιχεία του πελάτη δεν είναι σωστά',
			'Δεν τη δέχτηκε η ΑΑΔΕ · η ημερομηνία δεν γίνεται δεκτή',
			'Δεν τη δέχτηκε η ΑΑΔΕ · ο πάροχος ίσως την έχει ακόμη'
		]);
		expect(text(null)?.text).toBe('Δεν τη δέχτηκε η ΑΑΔΕ');
		expect(text('card-not-found', 'en')?.text).toMatch(/ · the card payment was not found$/u);
	});
});

/*
 * 🔴 w64-w7d · D-W64-7D (screen 136, live check): a payment with support (`MANUAL_REVIEW`, closed by support alone) is
 * «πέρασε στην υποστήριξη» everywhere — never «Δεν ξέρουμε…» nor «… σε εξέλιξη». ONE map for 131, 135 and 96, from the
 * messages of 113 / 133 that exist. Breaks if a state takes another's name.
 */
describe('🔴 w64-w7d · D-W64-7D · where a card payment stands ⇒ its ONE name (screen 136)', () => {
	it('🔴 w64-w7d · D-W64-7D: a sale — on the terminal, nobody knows, with support', () => {
		expect(tillCardStateName('running', false, 'el')).toBe('Πληρωμή με κάρτα σε εξέλιξη');
		expect(tillCardStateName('uncertain', false, 'el')).toBe('Δεν ξέρουμε αν πέρασε η κάρτα');
		expect(tillCardStateName('review', false, 'el')).toBe('Η πληρωμή πέρασε στην υποστήριξη');
		expect(tillCardStateName('review', false, 'en')).toBe('The payment went to support');
	});

	it('🔴 w64-w7d · D-W64-7D: money going back — the refund’s words, never the payment’s', () => {
		expect(tillCardStateName('running', true, 'el')).toBe('Επιστροφή με κάρτα σε εξέλιξη');
		expect(tillCardStateName('uncertain', true, 'el')).toBe('Δεν ξέρουμε αν έγινε η επιστροφή');
		expect(tillCardStateName('review', true, 'el')).toBe('Η επιστροφή πέρασε στην υποστήριξη');
		expect(tillCardStateName('review', true, 'en')).toBe('The refund went to support');
	});

	it('🔴 w64-w7d · D-W64-7D: 130’s row «σε εξέλιξη» is the same map’s «running»', () => {
		expect(tillDocumentsNote(row({ stage: 'card' }), 'el')?.text).toBe(
			tillCardStateName('running', false, 'el')
		);
		expect(tillDocumentsNote(row({ stage: 'card', kind: 'credit' }), 'el')?.text).toBe(
			tillCardStateName('running', true, 'el')
		);
	});
});

/*
 * 🔴 w64-w7e · D-W64-7E (`97` §4.7, the answer to w64-w7d's question): 130's row of a card payment that has not closed
 * takes its name from the SAME map as 131 / 135 / 96 — on the terminal, nobody knows, with support. The filter «Κατάσταση»
 * keeps its ONE row «Πληρωμή με κάρτα σε εξέλιξη» for all three (the server's `CARD_IN_PROGRESS`).
 */
describe('🔴 w64-w7e · D-W64-7E · 130’s row by where its card payment stands', () => {
	it('🔴 w64-w7e · D-W64-7E: a receipt — «σε εξέλιξη», «Δεν ξέρουμε αν πέρασε η κάρτα», «Η πληρωμή πέρασε στην υποστήριξη»; muted and waiting', () => {
		const note = (extra: Partial<TillDocumentFacts>) =>
			tillDocumentsNote(row({ stage: 'card', ...extra }), 'el');
		expect(note({ cardState: 'running' })).toEqual({
			text: 'Πληρωμή με κάρτα σε εξέλιξη',
			tone: 'muted'
		});
		expect(note({ cardState: 'uncertain' })).toEqual({
			text: 'Δεν ξέρουμε αν πέρασε η κάρτα',
			tone: 'muted'
		});
		expect(note({ cardState: 'review' })).toEqual({
			text: 'Η πληρωμή πέρασε στην υποστήριξη',
			tone: 'muted'
		});
		expect(tillDocumentsRow(row({ stage: 'card', cardState: 'review' }), [], 'el').look).toBe(
			'waiting'
		);
		expect(note({ cardState: 'review' })?.text).toBe(tillCardStateName('review', false, 'el'));
	});

	it('🔴 w64-w7e · D-W64-7E: a credit note — the refund’s words; the filter’s row stays «Πληρωμή με κάρτα σε εξέλιξη»', () => {
		const credit = (cardState: TillDocumentFacts['cardState']) =>
			tillDocumentsNote(row({ kind: 'credit', stage: 'card', cardState }), 'el')?.text;
		expect(credit('uncertain')).toBe('Δεν ξέρουμε αν έγινε η επιστροφή');
		expect(credit('review')).toBe('Η επιστροφή πέρασε στην υποστήριξη');
		expect(tillDocumentsStateLabel('CARD_IN_PROGRESS', 'el')).toBe('Πληρωμή με κάρτα σε εξέλιξη');
	});
});
