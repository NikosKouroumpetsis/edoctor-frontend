import { describe, expect, it } from 'vitest';
import type { TillAttention, TillAttentionFacts } from '$modules/till/api/documents';
import { tillCardStateName } from '$modules/till/lib/documents';
import { tillAmountText } from '$modules/till/lib/items';
import {
	tillAttentionAction,
	tillAttentionActionLabel,
	tillAttentionAllText,
	tillAttentionEntries,
	tillAttentionGroups,
	tillAttentionGroupTitle,
	tillAttentionHomeEntries,
	tillAttentionHomeWords,
	tillAttentionLead,
	tillAttentionMany,
	tillAttentionProviderWords,
	tillAttentionRowWords,
	tillAttentionWhen,
	tillAttentionCardTitle,
	tillAttentionPaymentAction,
	tillPaymentPage,
	tillProviderBlockLine,
	tillProviderBlockNotice
} from './index';

/*
 * 🔴 Wave 6.4 · screen 135 «Θέλουν προσοχή» and 96's section (card w64-w6; D-W64-61 … 6D, U-324): the rules — made-up
 * documents, names of nobody, ids tied to no doctor. «Now» is the prototype's: Saturday 14 November 2026, 12:40 in Athens.
 */

const NOW = Date.parse('2026-11-14T10:40:00.000Z');
const A = '0199a0d0-0000-7000-8000-0000000000b1';
const B = '0199a0d0-0000-7000-8000-0000000000b2';
const id = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;
/** The language's own spaces (a no-break one before «€») read as one. */
const words = (value: string | null) => (value ?? '').replace(/\s+/gu, ' ');

function row(n: number, extra: Partial<TillAttentionFacts> = {}): TillAttentionFacts {
	return {
		id: id(n),
		kind: 'rejected',
		cardState: null,
		payment: false,
		number: `ΑΠΥ-Α ${n}`,
		totalInCents: 4000,
		at: '2026-11-14T08:40:00.000Z',
		correct: false,
		retry: false,
		officeId: A,
		office: 'Κηφισίας 120',
		customer: null,
		rejection: null,
		attempt: null,
		since: null,
		overdue: false,
		device: null,
		...extra
	};
}

const FULL: TillAttention = {
	provider: { reason: 'credentials', since: '2026-11-14T10:10:00.000Z' },
	total: 8,
	rows: [
		row(125, { correct: true, rejection: 'card-not-found', customer: 'Ελένη Σταύρου' }),
		row(109, { rejection: 'number-taken' }),
		row(60, { kind: 'card', cardState: 'uncertain', device: 'Τερματικό ρεσεψιόν' }),
		row(129, { kind: 'card', device: 'iPhone 15', at: '2026-11-14T10:31:00.000Z' }),
		row(124, { kind: 'deferred', retry: true, since: '2026-11-14T07:50:00.000Z' }),
		row(7, { kind: 'flagged', payment: true }),
		row(8, { kind: 'flagged' }),
		row(123, { kind: 'printer', device: 'Samsung Galaxy A54', officeId: B, office: 'Πατησίων 45' }),
		row(118, { kind: 'info', at: '2026-11-13T07:30:00.000Z' })
	]
};
const page = { now: NOW, many: false, locale: 'el' as const };

describe('🔴 D-W64-61 · the groups and their order (wave 6.4, card w64-w6, screen 135)', () => {
	it('🔴 D-W64-61: the provider first, then «Δεν τα δέχτηκε η ΑΑΔΕ», «Πληρωμές με κάρτα», «Περιμένουν διαβίβαση», «Εκτυπωτές», «Για ενημέρωση» last and uncounted; each document once, the server’s order inside its group', () => {
		const entries = tillAttentionEntries(FULL, false);
		expect(entries.map((entry) => [entry.group, entry.key])).toEqual([
			['provider', 'provider'],
			['rejected', id(125)],
			['rejected', id(109)],
			['card', id(60)],
			['card', id(129)],
			['card', id(7)],
			['deferred', id(124)],
			['deferred', id(8)],
			['printer', id(123)],
			['info', id(118)]
		]);
		const groups = tillAttentionGroups(entries);
		expect(groups.map((group) => [group.id, group.entries.length, group.counted])).toEqual([
			['provider', 1, true],
			['rejected', 2, true],
			['card', 3, true],
			['deferred', 2, true],
			['printer', 1, true],
			['info', 1, false]
		]);
		expect(groups.map((group) => tillAttentionGroupTitle(group.id, 'el'))).toEqual([
			'Ο πάροχος',
			'Δεν τα δέχτηκε η ΑΑΔΕ',
			'Πληρωμές με κάρτα',
			'Περιμένουν διαβίβαση',
			'Εκτυπωτές',
			'Για ενημέρωση'
		]);
	});

	it('🔴 D-W64-68: 96 keeps the first two cards (the provider’s block first), never one of «Για ενημέρωση»; no group without a card', () => {
		expect(
			tillAttentionHomeEntries(tillAttentionEntries(FULL, false)).map((entry) => entry.key)
		).toEqual(['provider', id(125)]);
		const onlyInfo: TillAttention = { provider: null, total: 0, rows: [row(1, { kind: 'info' })] };
		expect(tillAttentionHomeEntries(tillAttentionEntries(onlyInfo, false))).toEqual([]);
		expect(tillAttentionGroups(tillAttentionEntries(null, false))).toEqual([]);
	});
});

describe('🔴 D-W64-67 · D-W64-6C · the ONE button of each card, by kind of doctor (wave 6.4, card w64-w6)', () => {
	// 🔴 D-W64-6C (table, U-324): Β (the till alone) and Γ (both) act; Δ (the till ended) only reads — every button that
	// changes something is «Το παραστατικό». Α (the marketplace alone) has no 135: the frame sends him to `/doctor`.
	it.each([
		[
			'Β / Γ',
			false,
			[
				'connect',
				'fix',
				'document',
				'declare',
				'open',
				'document',
				'send',
				'document',
				'devices',
				'document'
			]
		],
		[
			'Δ',
			true,
			[
				'connect',
				'document',
				'document',
				'document',
				'open',
				'document',
				'document',
				'document',
				'devices',
				'document'
			]
		]
	] as const)('🔴 D-W64-67 · D-W64-6C (table) · %s', (_kind, readOnly, actions) => {
		expect(tillAttentionEntries(FULL, readOnly).map((entry) => entry.action)).toEqual(actions);
	});

	it('🔴 D-W64-69 · D-W64-65: «Διόρθωση» ONLY with the server’s CORRECT, «Αποστολή τώρα» ONLY with its RETRY — else «Το παραστατικό»', () => {
		expect(tillAttentionAction(row(1, { correct: false }), false)).toBe('document');
		expect(tillAttentionAction(row(1, { correct: true }), false)).toBe('fix');
		expect(tillAttentionAction(row(1, { kind: 'deferred', retry: false }), false)).toBe('document');
		expect(tillAttentionAction(row(1, { kind: 'deferred', retry: true }), false)).toBe('send');
		expect(tillAttentionAction(row(1, { kind: 'deferred', retry: true }), true)).toBe('document');
	});

	it('🔴 D-W64-67: the buttons’ words', () => {
		expect(
			(['connect', 'fix', 'document', 'open', 'declare', 'send', 'devices'] as const).map(
				(action) => tillAttentionActionLabel(action, 'el')
			)
		).toEqual([
			'Σύνδεση παρόχου',
			'Διόρθωση',
			'Το παραστατικό',
			'Δείτε την πληρωμή',
			'Δήλωση',
			'Αποστολή τώρα',
			'Συσκευές και εκτυπωτές'
		]);
		expect(tillAttentionActionLabel('send', 'en')).toBe('Send now');
	});
});

describe('🔴 D-W64-63 · D-W64-64 · D-W64-6B · the words of each card (wave 6.4, card w64-w6)', () => {
	it('🔴 D-W64-63: the provider’s block by its reason, since when — never the provider’s text', () => {
		const since = '2026-11-14T10:10:00.000Z';
		const line = (reason: 'credentials' | 'no-credits' | 'locked' | 'other') =>
			tillAttentionProviderWords({ reason, since }, page).line;
		expect(tillAttentionProviderWords({ reason: 'credentials', since }, page).title).toBe(
			'Ο πάροχος δεν δέχεται αποδείξεις'
		);
		expect(line('credentials')).toBe(
			'Τα στοιχεία σύνδεσης δεν ισχύουν πια, από σήμερα 12:10. Μέχρι να διορθωθούν, δεν εκδίδεται καμία απόδειξη.'
		);
		expect(line('no-credits')).toBe(
			'Τελείωσαν οι μονάδες στον πάροχο, από σήμερα 12:10. Μέχρι να ανανεωθούν, δεν εκδίδεται καμία απόδειξη.'
		);
		expect(line('locked')).toBe(
			'Η συνδρομή στον πάροχο είναι κλειδωμένη, από σήμερα 12:10. Μέχρι να ξεκλειδωθεί, δεν εκδίδεται καμία απόδειξη.'
		);
		expect(line('other')).toBe(
			'Ο πάροχος δεν δέχεται αποδείξεις από σήμερα 12:10. Μέχρι να λυθεί, δεν εκδίδεται καμία απόδειξη.'
		);
		expect(tillAttentionProviderWords({ reason: 'other', since: null }, page).line).toBeNull();
	});

	it('🔴 D-W64-64 · D-W64-51: a refused one — «{αριθμός} · {ποσό}», its reason in plain words as 131 / 134 · the customer or «Ιδιώτης» · when; no reason of the five ⇒ none', () => {
		const card = tillAttentionRowWords(
			row(125, { rejection: 'card-not-found', customer: 'Ελένη Σταύρου' }),
			page
		);
		expect(words(card.title)).toBe('ΑΠΥ-Α 125 · 40,00 €');
		expect(card.line).toBe('Δεν βρήκε την πληρωμή με κάρτα · Ελένη Σταύρου · σήμερα 10:40');
		expect(
			tillAttentionRowWords(row(109, { rejection: null, at: '2026-11-03T09:20:00.000Z' }), page)
				.line
		).toBe('Ιδιώτης · 3 Νοεμβρίου, 11:20');
	});

	it('🔴 D-W64-64: card payments — one that runs (113, a refund 133), one nobody knows (114)', () => {
		const running = tillAttentionRowWords(
			row(129, { kind: 'card', device: 'iPhone 15', at: '2026-11-14T10:31:00.000Z' }),
			page
		);
		expect(words(running.title)).toBe('Πληρωμή με κάρτα σε εξέλιξη · 40,00 €');
		expect(running.line).toBe('ΑΠΥ-Α 129 · iPhone 15 · ξεκίνησε 12:31');
		expect(
			words(
				tillAttentionRowWords(row(3, { kind: 'card', attempt: { id: id(9), refund: true } }), page)
					.title
			)
		).toBe('Επιστροφή με κάρτα σε εξέλιξη · 40,00 €');
		const unknown = tillAttentionRowWords(
			row(60, {
				kind: 'card',
				cardState: 'uncertain',
				device: 'Τερματικό ρεσεψιόν',
				at: '2026-11-13T16:02:00.000Z'
			}),
			page
		);
		expect(words(unknown.title)).toBe('Δεν ξέρουμε αν πέρασε η κάρτα · 40,00 €');
		expect(unknown.line).toBe('Τερματικό ρεσεψιόν · χθες 18:02. Δηλώστε τι έδειξε το τερματικό');
		expect(
			tillAttentionRowWords(
				row(61, { kind: 'card', cardState: 'uncertain', at: '2026-11-13T16:02:00.000Z' }),
				page
			).line
		).toBe('Χθες 18:02. Δηλώστε τι έδειξε το τερματικό');
	});

	it('🔴 D-W64-64 · D-W64-61: one that waits for the provider — «Σε ετεροχρονισμό από {πότε}…»; past 36 hours «… · πάνω από 36 ώρες» and «Ο πάροχος δεν απαντά από {πότε}…»', () => {
		const waits = tillAttentionRowWords(
			row(124, { kind: 'deferred', since: '2026-11-14T07:50:00.000Z' }),
			page
		);
		expect(words(waits.title)).toBe('ΑΠΥ-Α 124 · 40,00 €');
		expect(waits.line).toBe(
			'Σε ετεροχρονισμό από σήμερα 09:50· ο πάροχος δεν απαντά. Φεύγει μόνη της μόλις απαντήσει'
		);
		const late = tillAttentionRowWords(
			row(124, { kind: 'deferred', since: '2026-11-12T07:50:00.000Z', overdue: true }),
			page
		);
		expect(words(late.title)).toBe('ΑΠΥ-Α 124 · 40,00 € · πάνω από 36 ώρες');
		expect(late.line).toBe(
			'Ο πάροχος δεν απαντά από 12 Νοεμβρίου, 09:50. Η ΑΑΔΕ θέλει τις αποδείξεις μέσα σε λίγες ημέρες· αν συνεχίσει, μιλήστε με τον πάροχο'
		);
	});

	it('🔴 D-W64-66: a printer that did not answer — «Ο εκτυπωτής του {συσκευή} δεν απάντησε», «Στην {αριθμός}, {πότε}. Η απόδειξη ισχύει· …»', () => {
		const printer = tillAttentionRowWords(
			row(123, { kind: 'printer', device: 'Samsung Galaxy A54', at: '2026-11-14T07:15:00.000Z' }),
			page
		);
		expect(printer).toEqual({
			title: 'Ο εκτυπωτής του Samsung Galaxy A54 δεν απάντησε',
			line: 'Στην ΑΠΥ-Α 123, σήμερα 09:15. Η απόδειξη ισχύει· τυπώστε την ξανά όταν ανοίξει ο εκτυπωτής'
		});
		expect(tillAttentionRowWords(row(1, { kind: 'printer' }), page).title).toBe(
			'Ο εκτυπωτής δεν απάντησε'
		);
	});

	it('🔴 D-W64-61: «Για ενημέρωση» — «{αριθμός} · ακυρώθηκε με αριθμό», «Χθες 09:30. Ο αριθμός μένει κενός στη σειρά. …»', () => {
		expect(
			tillAttentionRowWords(row(118, { kind: 'info', at: '2026-11-13T07:30:00.000Z' }), page)
		).toEqual({
			title: 'ΑΠΥ-Α 118 · ακυρώθηκε με αριθμό',
			line: 'Χθες 09:30. Ο αριθμός μένει κενός στη σειρά. Ο λογιστής το βλέπει στην εξαγωγή.'
		});
	});

	it('🔴 D-W64-62: the office at the end of each line ONLY with more than one office', () => {
		const many = { ...page, many: true };
		expect(tillAttentionRowWords(row(125, { rejection: 'card-not-found' }), many).line).toBe(
			'Δεν βρήκε την πληρωμή με κάρτα · Ιδιώτης · σήμερα 10:40 · Κηφισίας 120'
		);
		expect(
			tillAttentionRowWords(row(125, { rejection: 'card-not-found' }), page).line
		).not.toContain('Κηφισίας');
		expect(
			tillAttentionRowWords(row(118, { kind: 'info', at: '2026-11-13T07:30:00.000Z' }), many).line
		).toBe(
			'Χθες 09:30 · Κηφισίας 120. Ο αριθμός μένει κενός στη σειρά. Ο λογιστής το βλέπει στην εξαγωγή.'
		);
		expect(tillAttentionMany(2, [])).toBe(true);
		expect(tillAttentionMany(1, [row(1), row(2, { officeId: B })])).toBe(false);
		// Not read yet: the documents say it.
		expect(tillAttentionMany(null, [row(1), row(2, { officeId: B })])).toBe(true);
		expect(tillAttentionMany(null, [row(1), row(2)])).toBe(false);
	});

	it('🔴 D-W64-68: 96’s card keeps its own words for a refused one (the reason first in its line) and a card payment', () => {
		expect(tillAttentionHomeWords(row(125, { rejection: 'card-not-found' }), page)).toEqual({
			title: 'Η απόδειξη ΑΠΥ-Α 125 δεν διαβιβάστηκε',
			line: expect.stringMatching(/^Δεν βρήκε την πληρωμή με κάρτα · 40,00\s€ · 10:40$/u)
		});
		expect(words(tillAttentionHomeWords(row(5), page).line)).toBe('40,00 € · 10:40');
		expect(tillAttentionHomeWords(row(129, { kind: 'card' }), page).title).toBe(
			'Πληρωμή με κάρτα σε εξέλιξη'
		);
		// Rewritten by w64-w6e (D-W64-6J; w64-w6d had drawn them as 135's card): «δεν ξέρουμε» and a refund are 96's card
		// again — the name without the amount.
		expect(
			tillAttentionHomeWords(row(60, { kind: 'card', cardState: 'uncertain' }), page).title
		).toBe('Δεν ξέρουμε αν πέρασε η κάρτα');
		expect(
			tillAttentionHomeWords(row(3, { kind: 'card', attempt: { id: id(9), refund: true } }), page)
				.title
		).toBe('Επιστροφή με κάρτα σε εξέλιξη');
		// Any other kind: its card of 135.
		expect(
			tillAttentionHomeWords(row(123, { kind: 'printer', device: 'iPhone 15' }), page).title
		).toBe('Ο εκτυπωτής του iPhone 15 δεν απάντησε');
	});

	it('🔴 D-W64-6B: the page’s line — «από όλα τα ιατρεία» only with more than one office; one thing, and none', () => {
		expect(tillAttentionLead(6, true, 'el')).toBe(
			'6 πράγματα σας περιμένουν, από όλα τα ιατρεία, το πιο επείγον πρώτο.'
		);
		expect(tillAttentionLead(6, false, 'el')).toBe(
			'6 πράγματα σας περιμένουν, το πιο επείγον πρώτο.'
		);
		expect(tillAttentionLead(1, true, 'el')).toBe(
			'1 πράγμα σας περιμένει, από όλα τα ιατρεία, το πιο επείγον πρώτο.'
		);
		expect(tillAttentionLead(0, true, 'el')).toBeNull();
		expect(tillAttentionAllText(6, 'el')).toBe('Όλα τα «Θέλουν προσοχή» (6)');
	});

	it('{πότε} on the platform’s clock (D-118): today, yesterday, another day, another year; the time alone on request; none', () => {
		expect(tillAttentionWhen('2026-11-14T08:40:00.000Z', NOW, 'el')).toBe('σήμερα 10:40');
		expect(tillAttentionWhen('2026-11-14T08:40:00.000Z', NOW, 'el', true)).toBe('10:40');
		expect(tillAttentionWhen('2026-11-13T16:02:00.000Z', NOW, 'el')).toBe('χθες 18:02');
		expect(tillAttentionWhen('2026-11-03T09:20:00.000Z', NOW, 'el')).toBe('3 Νοεμβρίου, 11:20');
		expect(tillAttentionWhen('2025-11-03T09:20:00.000Z', NOW, 'el')).toBe(
			'3 Νοεμβρίου 2025, 11:20'
		);
		// An instant a wrong clock puts ahead reads as today.
		expect(tillAttentionWhen('2026-11-15T08:40:00.000Z', NOW, 'el')).toBe('σήμερα 10:40');
		expect(tillAttentionWhen(null, NOW, 'el')).toBe('');
		expect(tillAttentionWhen('x', NOW, 'el')).toBe('');
		expect(tillAttentionWhen('2026-11-14T08:40:00.000Z', NOW, 'en')).toBe('today 10:40');
	});
});

describe('🔴 w64-w6c · D-W64-6H · the notice of a blocked account on 107, 112 and 101 (wave 6.4, screen 135’s finding)', () => {
	const since = '2026-11-14T10:10:00.000Z';
	const reasons = [
		[
			'credentials',
			'Τα στοιχεία σύνδεσης δεν ισχύουν πια, από σήμερα 12:10. Μέχρι να διορθωθούν, δεν εκδίδεται καμία απόδειξη.'
		],
		[
			'no-credits',
			'Τελείωσαν οι μονάδες στον πάροχο, από σήμερα 12:10. Μέχρι να ανανεωθούν, δεν εκδίδεται καμία απόδειξη.'
		],
		[
			'locked',
			'Η συνδρομή στον πάροχο είναι κλειδωμένη, από σήμερα 12:10. Μέχρι να ξεκλειδωθεί, δεν εκδίδεται καμία απόδειξη.'
		],
		[
			'other',
			'Ο πάροχος δεν δέχεται αποδείξεις από σήμερα 12:10. Μέχρι να λυθεί, δεν εκδίδεται καμία απόδειξη.'
		]
	] as const;

	it('🔴 w64-w6c · D-W64-6H (U-309): «Ο πάροχος δεν δέχεται αποδείξεις», the reason’s sentence of 135 since when, then 107 «… πληρώνεται μόλις λυθεί.», 112 «… εκδίδεται μόλις λυθεί.», 101 nothing more', () => {
		for (const [reason, sentence] of reasons) {
			const block = { reason, since };
			// ONE place: the same sentence as 135's card of the provider.
			expect(tillProviderBlockLine(block, NOW, 'el')).toBe(sentence);
			expect(tillAttentionProviderWords(block, page).line).toBe(sentence);
			expect(tillProviderBlockNotice(block, 'sale', NOW, 'el')).toEqual({
				title: 'Ο πάροχος δεν δέχεται αποδείξεις',
				line: `${sentence} Η απόδειξη μένει ανοιχτή και πληρώνεται μόλις λυθεί.`
			});
			expect(tillProviderBlockNotice(block, 'issue', NOW, 'el')).toEqual({
				title: 'Ο πάροχος δεν δέχεται αποδείξεις',
				line: `${sentence} Η απόδειξη μένει ανοιχτή και εκδίδεται μόλις λυθεί.`
			});
			expect(tillProviderBlockNotice(block, 'provider', NOW, 'el')).toEqual({
				title: 'Ο πάροχος δεν δέχεται αποδείξεις',
				line: sentence
			});
		}
		expect(tillProviderBlockNotice({ reason: 'no-credits', since }, 'sale', NOW, 'en')).toEqual({
			title: 'The provider does not accept receipts',
			line: 'The credits at the provider ran out, since today 12:10. Until they are renewed, no receipt is issued. The receipt stays open and is paid as soon as it is resolved.'
		});
	});

	it('🔴 w64-w6c · D-W64-6H (U-309): no instant of the block reads «anything else» — never the words of a check of the connection', () => {
		for (const reason of ['credentials', 'no-credits', 'locked', 'other'] as const) {
			const notice = tillProviderBlockNotice({ reason, since: null }, 'sale', NOW, 'el');
			expect(notice.line).toBe(
				'Μέχρι να λυθεί, δεν εκδίδεται καμία απόδειξη. Η απόδειξη μένει ανοιχτή και πληρώνεται μόλις λυθεί.'
			);
			expect(notice.line).not.toMatch(/στοιχεία σύνδεσης|θέλει έλεγχο/u);
		}
		expect(
			tillProviderBlockNotice({ reason: 'other', since: 'x' }, 'provider', NOW, 'el').line
		).toBe('Μέχρι να λυθεί, δεν εκδίδεται καμία απόδειξη.');
		// 135's card keeps its title alone without an instant (D-W64-63 unchanged).
		expect(tillProviderBlockLine({ reason: 'other', since: null }, NOW, 'el')).toBeNull();
	});
});

describe('🔴 w64-w6d · D-W64-6I · the title of a card payment by its attempt’s kind, the same on 96 and 135', () => {
	const sale = { id: id(9), refund: false };
	const refund = { id: id(9), refund: true };

	it('🔴 w64-w6d · D-W64-6I (U-309): ONE title — runs: SALE «Πληρωμή με κάρτα…», REFUND «Επιστροφή με κάρτα…»; nobody knows: SALE «…πέρασε η κάρτα», REFUND 133’s «Δεν ξέρουμε αν έγινε η επιστροφή»', () => {
		expect(tillAttentionCardTitle({ cardState: 'running', attempt: sale }, 'el')).toBe(
			'Πληρωμή με κάρτα σε εξέλιξη'
		);
		expect(tillAttentionCardTitle({ cardState: 'running', attempt: refund }, 'el')).toBe(
			'Επιστροφή με κάρτα σε εξέλιξη'
		);
		expect(tillAttentionCardTitle({ cardState: 'uncertain', attempt: sale }, 'el')).toBe(
			'Δεν ξέρουμε αν πέρασε η κάρτα'
		);
		expect(tillAttentionCardTitle({ cardState: 'uncertain', attempt: refund }, 'el')).toBe(
			'Δεν ξέρουμε αν έγινε η επιστροφή'
		);
		expect(tillAttentionCardTitle({ cardState: 'uncertain', attempt: null }, 'el')).toBe(
			'Δεν ξέρουμε αν πέρασε η κάρτα'
		);
		expect(tillAttentionCardTitle({ cardState: 'uncertain', attempt: refund }, 'en')).toBe(
			'We do not know whether the refund went through'
		);
	});

	// Rewritten by w64-w6e (D-W64-6J; before: 96 = 135's whole card): the same NAME on 96 and 135 — 135 adds the amount.
	it('🔴 w64-w6d · D-W64-6I (U-309): Γ’s live card — a refund nobody knows the end of — reads the same on 96 and 135, never «πέρασε η κάρτα»', () => {
		for (const facts of [
			row(70, { kind: 'card', cardState: 'uncertain', attempt: refund, totalInCents: 6000 }),
			row(71, { kind: 'card', cardState: 'uncertain', attempt: sale }),
			row(72, { kind: 'card', attempt: refund })
		]) {
			const home = tillAttentionHomeWords(facts, page);
			const card = tillAttentionRowWords(facts, page);
			expect(words(card.title)).toBe(
				`${home.title} · ${words(tillAmountText(facts.totalInCents, 'el'))}`
			);
		}
		const live = tillAttentionRowWords(
			row(70, { kind: 'card', cardState: 'uncertain', attempt: refund, totalInCents: 6000 }),
			page
		);
		expect(words(live.title)).toBe('Δεν ξέρουμε αν έγινε η επιστροφή · 60,00 €');
		expect(live.title).not.toContain('πέρασε η κάρτα');
	});

	it('🔴 w64-w6d · D-W64-6I (negative): a sale that runs keeps 96’s line «ποσό · ώρα» under the same title', () => {
		const home = tillAttentionHomeWords(row(129, { kind: 'card', attempt: sale }), page);
		expect(home.title).toBe('Πληρωμή με κάρτα σε εξέλιξη');
		expect(words(home.line)).toBe('40,00 € · 10:40');
		expect(
			words(tillAttentionRowWords(row(129, { kind: 'card', attempt: sale }), page).title)
		).toBe('Πληρωμή με κάρτα σε εξέλιξη · 40,00 €');
	});
});

describe('🔴 w64-w6e · D-W64-6J · every card payment on 96 in D-W61-B6’s form (`135-attention/shots/m-96.png`)', () => {
	const sale = { id: id(9), refund: false };
	const refund = { id: id(9), refund: true };

	it('🔴 w64-w6e · D-W64-6J (U-309): runs, «δεν ξέρουμε», manual review — SALE or REFUND — the name without the amount, then «ποσό · ώρα»; never 135’s line', () => {
		for (const [facts, name] of [
			[row(1, { kind: 'card', attempt: sale }), 'Πληρωμή με κάρτα σε εξέλιξη'],
			[row(2, { kind: 'card', attempt: refund }), 'Επιστροφή με κάρτα σε εξέλιξη'],
			[
				row(3, { kind: 'card', cardState: 'uncertain', attempt: sale }),
				'Δεν ξέρουμε αν πέρασε η κάρτα'
			],
			[
				row(4, {
					kind: 'card',
					cardState: 'uncertain',
					attempt: refund,
					device: 'Τερματικό ρεσεψιόν'
				}),
				'Δεν ξέρουμε αν έγινε η επιστροφή'
			],
			[
				row(5, { kind: 'card', cardState: 'uncertain', attempt: null }),
				'Δεν ξέρουμε αν πέρασε η κάρτα'
			]
		] as const) {
			const home = tillAttentionHomeWords(facts, page);
			expect(home.title).toBe(name);
			expect(home.title).toBe(tillAttentionCardTitle(facts, 'el'));
			expect(words(home.line)).toBe('40,00 € · 10:40');
			expect(home.line).not.toMatch(/Δηλώστε|ξεκίνησε|Τερματικό/u);
		}
		expect(
			words(
				tillAttentionHomeWords(
					row(6, { kind: 'card', cardState: 'uncertain', attempt: refund, totalInCents: 6000 }),
					{ ...page, many: true }
				).line
			)
		).toBe('60,00 € · 10:40 · Κηφισίας 120');
	});

	it('🔴 w64-w6e · D-W64-6J (negative): 135 keeps its own line — the name with the amount, «{συσκευή} · πότε. Δηλώστε…»', () => {
		const card = tillAttentionRowWords(
			row(4, {
				kind: 'card',
				cardState: 'uncertain',
				attempt: refund,
				device: 'Τερματικό ρεσεψιόν',
				totalInCents: 6000
			}),
			page
		);
		expect(words(card.title)).toBe('Δεν ξέρουμε αν έγινε η επιστροφή · 60,00 €');
		expect(card.line).toBe('Τερματικό ρεσεψιόν · σήμερα 10:40. Δηλώστε τι έδειξε το τερματικό');
	});
});

/*
 * 🔴 w64-w7d · D-W64-7D (`97` §4.7, live check of 136): a payment with support (`manualReview`, closed by support alone)
 * is «πέρασε στην υποστήριξη» on 135 and 96 — never «Δεν ξέρουμε…» nor «Δηλώστε…» — with «Το παραστατικό» (131); it stays
 * in the cards' group and in its order. The name is 131's map (`tillCardStateName`).
 */
describe('🔴 w64-w7d · D-W64-7D · a payment with support on 135 and 96', () => {
	const sale = { id: id(9), refund: false };
	const refund = { id: id(9), refund: true };
	const support = (n: number, extra: Partial<TillAttentionFacts> = {}) =>
		row(n, {
			kind: 'card',
			cardState: 'review',
			attempt: sale,
			number: 'ΑΠΥ-Α 8',
			device: 'Τερματικό ρεσεψιόν',
			at: '2026-11-13T16:02:00.000Z',
			...extra
		});

	it('🔴 w64-w7d · D-W64-7D: the title — SALE «Η πληρωμή πέρασε στην υποστήριξη», REFUND «Η επιστροφή πέρασε στην υποστήριξη»; the same name as 131', () => {
		expect(tillAttentionCardTitle({ cardState: 'review', attempt: sale }, 'el')).toBe(
			'Η πληρωμή πέρασε στην υποστήριξη'
		);
		expect(tillAttentionCardTitle({ cardState: 'review', attempt: refund }, 'el')).toBe(
			'Η επιστροφή πέρασε στην υποστήριξη'
		);
		expect(tillAttentionCardTitle({ cardState: 'review', attempt: null }, 'el')).toBe(
			tillCardStateName('review', false, 'el')
		);
	});

	it('🔴 w64-w7d · D-W64-7D: 135’s card — the name with the amount and the line of one that runs, never «Δεν ξέρουμε» nor «Δηλώστε»', () => {
		const card = tillAttentionRowWords(support(8, { totalInCents: 6000 }), page);
		expect(words(card.title)).toBe('Η πληρωμή πέρασε στην υποστήριξη · 60,00 €');
		expect(card.line).toBe('ΑΠΥ-Α 8 · Τερματικό ρεσεψιόν · ξεκίνησε χθες 18:02');
		expect(`${card.title} ${card.line}`).not.toMatch(/Δεν ξέρουμε|Δηλώστε|σε εξέλιξη/u);
		expect(words(tillAttentionRowWords(support(9, { attempt: refund }), page).title)).toBe(
			'Η επιστροφή πέρασε στην υποστήριξη · 40,00 €'
		);
	});

	it('🔴 w64-w7d · D-W64-7D: 96’s card — the same name without the amount, then «ποσό · ώρα»', () => {
		const home = tillAttentionHomeWords(support(8, { at: '2026-11-14T08:40:00.000Z' }), page);
		expect(home.title).toBe('Η πληρωμή πέρασε στην υποστήριξη');
		expect(words(home.line)).toBe('40,00 € · 10:40');
		expect(tillAttentionHomeWords(support(9, { attempt: refund }), page).title).toBe(
			'Η επιστροφή πέρασε στην υποστήριξη'
		);
	});

	it('🔴 w64-w7d · D-W64-7D: «Το παραστατικό» — with or without its licence, never «Δήλωση»; it stays in the cards’ group', () => {
		expect(tillAttentionAction(support(8), false)).toBe('document');
		expect(tillAttentionAction(support(8), true)).toBe('document');
		expect(tillAttentionAction(support(8, { attempt: refund }), false)).toBe('document');
		// Negative: nobody knows ⇒ «Δήλωση»; one that runs ⇒ «Δείτε την πληρωμή».
		expect(tillAttentionAction(support(8, { cardState: 'uncertain' }), false)).toBe('declare');
		expect(tillAttentionAction(support(8, { cardState: 'running' }), false)).toBe('open');
		const entries = tillAttentionEntries(
			{ provider: null, total: 2, rows: [support(8), row(129, { kind: 'card' })] },
			false
		);
		expect(entries.map((entry) => [entry.group, entry.action])).toEqual([
			['card', 'document'],
			['card', 'open']
		]);
	});
});

/* 🔴 w64-w7c · D-W64-7C (`97` §4.7): the ONE decision of where a payment opens, for 75, 96 and 135. */
describe('🔴 w64-w7c · D-W64-7C · tillPaymentPage / tillAttentionPaymentAction', () => {
	const CART_ID = '0199a0d0-0000-7000-8000-0000000000d1';
	const DOC = '0199a0d0-0000-7000-8000-0000000000dd';
	const ORIGINAL = '0199a0d0-0000-7000-8000-0000000000c5';
	const sale = (cartId: string | null, documentId: string | null) => ({
		refund: false,
		cartId,
		documentId,
		originalId: null
	});

	it('🔴 D-W64-7C: a sale with its receipt ⇒ 113 / 114; with none of its own ⇒ its document’s 131; with no document either ⇒ 135; a refund ⇒ 133 by the original, without one ⇒ 135', () => {
		expect(tillPaymentPage(sale(CART_ID, DOC))).toEqual({ page: 'run', cartId: CART_ID });
		expect(tillPaymentPage(sale(null, DOC))).toEqual({ page: 'document', documentId: DOC });
		expect(tillPaymentPage(sale(null, null))).toEqual({ page: 'attention' });
		expect(
			tillPaymentPage({ refund: true, cartId: null, documentId: DOC, originalId: ORIGINAL })
		).toEqual({ page: 'refund', documentId: ORIGINAL });
		expect(
			tillPaymentPage({ refund: true, cartId: null, documentId: DOC, originalId: null })
		).toEqual({
			page: 'attention'
		});
	});

	it('🔴 D-W64-7C: the card’s button (96 / 135) — «Δήλωση» / «Δείτε την πληρωμή» become «Το παραστατικό» only for a payment of no receipt; (negative) every other button, an unread place, a payment with its receipt stay', () => {
		for (const action of ['declare', 'open'] as const) {
			expect(tillAttentionPaymentAction(action, sale(null, DOC)), action).toBe('document');
			expect(tillAttentionPaymentAction(action, sale(CART_ID, DOC)), action).toBe(action);
			expect(tillAttentionPaymentAction(action, null), action).toBe(action);
			expect(tillAttentionPaymentAction(action, undefined), action).toBe(action);
			expect(tillAttentionPaymentAction(action, sale(null, null)), action).toBe(action);
		}
		for (const action of ['fix', 'send', 'devices', 'connect', 'document'] as const) {
			expect(tillAttentionPaymentAction(action, sale(null, DOC)), action).toBe(action);
		}
		expect(
			tillAttentionActionLabel(tillAttentionPaymentAction('declare', sale(null, DOC)), 'el')
		).toBe('Το παραστατικό');
	});
});
