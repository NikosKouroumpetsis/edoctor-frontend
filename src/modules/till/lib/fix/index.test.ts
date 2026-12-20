import { describe, expect, it } from 'vitest';
import type {
	TillDocumentFacts,
	TillDocumentRejection,
	TillSaleIssued
} from '$modules/till/api/issued';
import { sampleDocument, sampleIssued } from '$modules/till/lib/sale-done/done.sample';
import {
	tillFixCanceledText,
	tillFixCancelReason,
	tillFixCancelSheet,
	tillFixCustomerLead,
	tillFixDateDefault,
	tillFixDateLead,
	tillFixDateProblem,
	tillFixIssueDate,
	tillFixLeaves,
	tillFixNumberSheet,
	tillFixPage,
	tillFixReason
} from './index';

/*
 * Wave 6.4 · screen 134 «Διόρθωση απορριφθέντος» in words (card w64-w5; D-W64-51 … 5C; `docs.js` `fxBody` / `fxSheet`):
 * 115's sample (ΑΠΥ-Α 129 of 90,00 €, 15:08 Athens on Sunday 6 December 2026, the server's now 15:10) refused by the AADE —
 * synthetic names, ids tied to nobody.
 */

const eur = (words: string) => words.replace(/ €/gu, ' €');
const REJECTION: TillDocumentRejection = {
	reason: 'card-not-found',
	suggested: 'restore',
	corrections: ['restore', 'issue-date', 'series-number'],
	cancel: { cardPaidInCents: 9000 },
	// Widened by w64-w5c (D-W64-5D): no MARK on record.
	mark: null
};
const refused = (
	rejection: Partial<TillDocumentRejection> | null = {},
	facts: Partial<TillDocumentFacts> = {},
	change: Partial<TillSaleIssued> = {}
): TillSaleIssued =>
	sampleIssued({
		paidWith: {
			method: 'pos',
			place: { kind: 'target-device', name: 'iPhone 15', provider: 'viva' }
		},
		customerName: 'Ελένη Σταύρου',
		...change,
		transmission: { state: 'rejected', mark: null, qrUrl: null, rejection: 'card-payment-missing' },
		document: sampleDocument({
			rejection: rejection === null ? null : { ...REJECTION, ...rejection },
			...facts
		})
	});
const invoice = (rejection: Partial<TillDocumentRejection> = {}) =>
	refused(
		{ reason: 'customer', suggested: 'counterpart', ...rejection },
		{
			kind: 'invoice',
			myDataType: '2.1',
			customer: { kind: 'trader', name: 'Γυμναστήριο Κίνηση Ο.Ε.', patient: null, traderId: null },
			trader: {
				name: 'Γυμναστήριο Κίνηση Ο.Ε.',
				taxNumber: '800418841',
				taxOffice: null,
				address: null,
				postalCode: null,
				city: null
			}
		},
		{
			series: { name: 'Τιμολόγια', code: 'ΤΠΥ-Α', number: 13 },
			customerName: 'Γυμναστήριο Κίνηση Ο.Ε.'
		}
	);

describe('🔴 screen 134 «Διόρθωση απορριφθέντος» in words (wave 6.4, card w64-w5; D-W64-51 … 5C)', () => {
	it('D-W64-51: the reason in plain words — each of the five categories with its title and sentence (never a code), the kind and the number over «Διόρθωση», the card', () => {
		const page = tillFixPage(refused(), null, 'el');
		expect(page.eyebrow).toBe('Απόδειξη παροχής υπηρεσιών · ΑΠΥ-Α 129');
		expect(page.title).toBe('Διόρθωση');
		expect(page.reason).toEqual({
			title: 'Δεν βρήκε την πληρωμή με κάρτα',
			body: 'Η ΑΑΔΕ δεν βρήκε την πληρωμή με κάρτα που γράφει η απόδειξη. Συνήθως ο πάροχος της κάρτας τη δηλώνει λίγο αργότερα· στείλτε την ξανά σε λίγα λεπτά.'
		});
		expect(page.amount).toBe(eur('90,00 €'));
		expect(page.number).toBe('ΑΠΥ-Α 129 · Κυριακή 6 Δεκεμβρίου, 15:08');
		expect(page.line).toBe('Κάρτα · Viva · iPhone 15 · Ελένη Σταύρου');
		const titles = (['number-taken', 'customer', 'issue-date', 'provider-may-hold'] as const).map(
			(reason) => tillFixPage(refused({ reason }), null, 'el').reason.title
		);
		expect(titles).toEqual([
			'Ο αριθμός υπάρχει ήδη στην ΑΑΔΕ',
			'Τα στοιχεία του πελάτη δεν είναι σωστά',
			'Η ημερομηνία δεν γίνεται δεκτή',
			'Ο πάροχος ίσως την έχει ακόμη'
		]);
		expect(tillFixPage(refused({ reason: 'provider-may-hold' }), null, 'el').reason.body).toBe(
			'Ο πάροχος δεν απάντησε καθαρά και ίσως κρατά ήδη την απόδειξη. Πρώτα στείλτε την ξανά· άλλη διόρθωση γίνεται μόνο αν απαντήσει «όχι».'
		);
		expect(tillFixPage(refused({ reason: 'card-not-found' }), null, 'en').reason.title).toBe(
			'The card payment was not found'
		);
	});

	it('D-W64-51 (negative): none of the five — «Δεν τη δέχτηκε η ΑΑΔΕ» with 115’s word of the provider’s code, no «Προτείνεται»; an invoice says «το τιμολόγιο», never «η απόδειξη»', () => {
		const page = tillFixPage(
			refused({ reason: null, suggested: null, corrections: ['restore'] }),
			null,
			'el'
		);
		expect(page.reason).toEqual({
			title: 'Δεν τη δέχτηκε η ΑΑΔΕ',
			body: 'Ο πάροχος δεν βρίσκει ολοκληρωμένη πληρωμή με κάρτα για την απόδειξη.'
		});
		expect(page.rows.map((row) => row.suggested)).toEqual([false]);
		const bill = tillFixPage(invoice({ reason: 'card-not-found' }), null, 'el');
		expect(bill.eyebrow).toBe('Τιμολόγιο παροχής υπηρεσιών · ΤΠΥ-Α 13');
		expect(`${bill.reason.body} ${bill.foot} ${bill.cancel?.label}`).not.toMatch(/απόδειξη/u);
		expect(bill.foot).toBe(
			'Μετά τη διόρθωση το τιμολόγιο στέλνεται ξανά μόνο του στην ΑΑΔΕ. Η πληρωμή μένει όπως είναι.'
		);
	});

	it('D-W64-51: «Τι θέλετε να κάνετε» — the suggested one first with «Προτείνεται», the rest in the server’s order, «Αλλαγή αριθμού» naming the next free number once read; the foot under them', () => {
		const page = tillFixPage(
			refused({
				reason: 'number-taken',
				suggested: 'series-number',
				corrections: ['restore', 'issue-date', 'series-number']
			}),
			{ number: 130, busy: false },
			'el'
		);
		expect(page.rows).toEqual([
			{
				id: 'series-number',
				title: 'Αλλαγή αριθμού',
				line: 'Παίρνει τον επόμενο ελεύθερο της σειράς: ΑΠΥ-Α 130.',
				suggested: true
			},
			{
				id: 'restore',
				title: 'Ξανά αποστολή',
				line: 'Στέλνεται όπως είναι. Για ό,τι διορθώθηκε αλλού, π.χ. ο πάροχος δήλωσε την πληρωμή.',
				suggested: false
			},
			{
				id: 'issue-date',
				title: 'Αλλαγή ημερομηνίας',
				line: 'Μόνο προς τα πίσω, έως σήμερα.',
				suggested: false
			}
		]);
		expect(page.foot).toBe(
			'Μετά τη διόρθωση η απόδειξη στέλνεται ξανά μόνη της στην ΑΑΔΕ. Η πληρωμή μένει όπως είναι.'
		);
		expect(tillFixPage(refused({ suggested: null }), null, 'el').rows[2].line).toBe(
			'Παίρνει τον επόμενο ελεύθερο της σειράς.'
		);
		// The customer only on an invoice — the server's own list (D-118): the page never adds a correction.
		expect(tillFixPage(invoice(), null, 'el').rows.map((row) => row.id)).toEqual([
			'counterpart',
			'restore',
			'issue-date',
			'series-number'
		]);
		expect(
			tillFixPage(refused({ reason: 'provider-may-hold', corrections: ['restore'] }), null, 'el')
				.rows
		).toHaveLength(1);
	});

	it('D-W64-56: refused WITH a MARK — the reason alone: no correction, no foot, no cancel', () => {
		const page = tillFixPage(
			refused({ suggested: null, corrections: [], cancel: null }),
			null,
			'el'
		);
		expect(page.reason.title).toBe('Δεν βρήκε την πληρωμή με κάρτα');
		expect(page.rows).toEqual([]);
		expect(page.foot).toBeNull();
		expect(page.cancel).toBeNull();
	});

	it('🔴 w64-w5c · D-W64-5D: refused WITH a MARK — the reason’s title stays, its sentence says the MARK and that nothing is corrected or sent again from here (never «στείλτε την ξανά»); an invoice’s own words', () => {
		const marked = { suggested: null, corrections: [], cancel: null, mark: '400000000134505' };
		const page = tillFixPage(refused(marked), null, 'el');
		expect(page.reason).toEqual({
			title: 'Δεν βρήκε την πληρωμή με κάρτα',
			body: "Η απόδειξη έχει ήδη MARK 400000000134505 από την ΑΑΔΕ, γι' αυτό δεν διορθώνεται ούτε ξαναστέλνεται από εδώ."
		});
		expect(page.reason.body).not.toMatch(/στείλτε|ξανά σε λίγα/u);
		expect(tillFixPage(invoice(marked), null, 'el').reason.body).toBe(
			"Το τιμολόγιο έχει ήδη MARK 400000000134505 από την ΑΑΔΕ, γι' αυτό δεν διορθώνεται ούτε ξαναστέλνεται από εδώ."
		);
		expect(tillFixPage(refused(marked), null, 'en').reason.body).toBe(
			'The receipt already has MARK 400000000134505 from the AADE, so it is neither corrected nor sent again from here.'
		);
		// Without a MARK the sentence of its reason, as before.
		expect(tillFixPage(refused(), null, 'el').reason.body).toMatch(
			/στείλτε την ξανά σε λίγα λεπτά/u
		);
	});

	it('D-W64-55: «Ακύρωση της απόδειξης» last and quiet — with a card «Τα χρήματα της κάρτας δεν επιστρέφονται μόνα τους.», its window with «Πληρώθηκε 90,00 € με κάρτα»; IRIS its own word; cash none', () => {
		expect(tillFixPage(refused(), null, 'el').cancel).toEqual({
			label: 'Ακύρωση της απόδειξης',
			line: 'Δεν μετρά πουθενά και δεν πηγαίνει στην ΑΑΔΕ. Τα χρήματα της κάρτας δεν επιστρέφονται μόνα τους.'
		});
		expect(tillFixCancelSheet(refused(), 'el')).toEqual({
			title: 'Ακύρωση της ΑΠΥ-Α 129;',
			body: 'Η απόδειξη δεν μετρά πουθενά και δεν πηγαίνει στην ΑΑΔΕ. Ο αριθμός μένει κενός στη σειρά, με την ακύρωση γραμμένη. Δεν αναιρείται.',
			paid: {
				title: eur('Πληρώθηκε 90,00 € με κάρτα'),
				body: 'Η ακύρωση δεν επιστρέφει τα χρήματα. Αν θέλετε να τα πάρει πίσω ο ασθενής, δώστε τα σε μετρητά ή κάντε επιστροφή από την εφαρμογή του παρόχου.'
			},
			help: 'Μένει στο ιστορικό της απόδειξης.'
		});
		const iris = refused({}, {}, { paidWith: { method: 'iris', place: null } });
		expect(tillFixCancelSheet(iris, 'el').paid?.title).toBe(eur('Πληρώθηκε 90,00 € με IRIS'));
		const cash = refused(
			{ cancel: { cardPaidInCents: null } },
			{},
			{
				paidWith: { method: 'cash', place: null }
			}
		);
		expect(tillFixPage(cash, null, 'el').cancel?.line).toBe(
			'Δεν μετρά πουθενά και δεν πηγαίνει στην ΑΑΔΕ.'
		);
		expect(tillFixCancelSheet(cash, 'el').paid).toBeNull();
		expect(tillFixCancelSheet(invoice(), 'el').title).toBe('Ακύρωση του ΤΠΥ-Α 13;');
		expect(tillFixCanceledText(refused(), 'el')).toBe('Η ΑΠΥ-Α 129 ακυρώθηκε');
	});

	it('D-W64-55 · U-65.6: «Γιατί ακυρώνεται» — trimmed, 1 … 500, no control character; else nothing is sent', () => {
		expect(tillFixCancelReason('  Κόπηκε κατά λάθος  ')).toBe('Κόπηκε κατά λάθος');
		expect(tillFixCancelReason('<b>λάθος</b>')).toBe('<b>λάθος</b>');
		expect(tillFixCancelReason('x'.repeat(500))).toHaveLength(500);
		for (const typed of ['', '   ', 'x'.repeat(501), 'λάθος\u0000', 'α\u0085β']) {
			expect(tillFixCancelReason(typed), JSON.stringify(typed)).toBeNull();
		}
	});

	it('D-W64-53: the reason of a correction is the till’s own — nobody types it', () => {
		expect(tillFixReason({ correction: 'restore' }, 'el')).toBe('Ξανά αποστολή');
		expect(tillFixReason({ correction: 'issue-date', day: '2026-11-13' }, 'el')).toBe(
			'Αλλαγή ημερομηνίας σε 13/11/2026'
		);
		expect(tillFixReason({ correction: 'series-number', number: 'ΑΠΥ-Α 130' }, 'el')).toBe(
			'Αλλαγή αριθμού σε ΑΠΥ-Α 130'
		);
		expect(tillFixReason({ correction: 'counterpart', registry: true }, 'el')).toBe(
			'Ενημέρωση πελάτη από το μητρώο'
		);
		expect(
			tillFixReason({ correction: 'counterpart', registry: false, name: 'Κίνηση Ο.Ε.' }, 'el')
		).toBe('Αλλαγή πελάτη σε Κίνηση Ο.Ε.');
		expect(tillFixReason({ correction: 'counterpart', registry: false, name: ' ' }, 'el')).toBe(
			'Αλλαγή πελάτη'
		);
		// U-65.6: a name with control characters never reaches the reason with them; the reason keeps the server's bound.
		const long = tillFixReason(
			{ correction: 'counterpart', registry: false, name: `Α\u0000${'Β'.repeat(600)}` },
			'el'
		);
		expect(long.includes('\u0000')).toBe(false);
		expect(long.length).toBeLessThanOrEqual(500);
	});

	it('D-W64-52: «Ημερομηνία έκδοσης» — opens on the day it was paid, «μόνο προς τα πίσω, έως σήμερα» by the SERVER’s today; a day that is none is refused', () => {
		const paid = Date.parse('2026-12-04T09:30:00.000Z');
		const issued = refused(
			{ reason: 'issue-date', suggested: 'issue-date' },
			{
				history: [
					{ kind: 'paid', at: paid, stationName: null, stationKind: null, printerName: null }
				]
			}
		);
		expect(tillFixDateDefault(issued)).toBe('2026-12-04');
		expect(tillFixDateDefault(refused())).toBe('2026-12-06');
		expect(tillFixDateLead(issued, 'el')).toBe('ΑΠΥ-Α 129 · σήμερα γράφει Κυριακή 6 Δεκεμβρίου');
		expect(tillFixDateProblem('2026-12-06', issued, 'el')).toBeNull();
		expect(tillFixDateProblem('2026-11-13', issued, 'el')).toBeNull();
		for (const day of ['2026-12-07', '2027-01-01', '2026-02-30', 'abc', '', '13/11/2026']) {
			expect(tillFixDateProblem(day, issued, 'el'), day).toBe('Μόνο προς τα πίσω, έως σήμερα.');
			expect(tillFixIssueDate(day, issued), day).toBeNull();
		}
	});

	it('D-W64-52: the day is sent as an instant — the document’s own time moved to that day, never past the server’s now', () => {
		const issued = refused();
		// 15:08 Athens of Friday 13 November (winter time, +02:00).
		expect(tillFixIssueDate('2026-11-13', issued)).toBe('2026-11-13T13:08:00.000Z');
		// Today at 15:08 is before the server's 15:10 — kept; a document of 23:50 moved to today is the server's now.
		expect(tillFixIssueDate('2026-12-06', issued)).toBe('2026-12-06T13:08:00.000Z');
		const late = refused({}, {}, { issuedAt: Date.parse('2026-12-01T21:50:00.000Z') });
		expect(tillFixIssueDate('2026-12-06', late)).toBe('2026-12-06T13:10:00.000Z');
	});

	it('D-W64-51: «Αλλαγή αριθμού» and «Αλλαγή πελάτη» in words — the series, now, the server’s next; the business with its whole tax number', () => {
		expect(tillFixNumberSheet(refused(), { number: 130, busy: false }, 'el')).toEqual({
			lead: 'Η απόδειξη παίρνει τον επόμενο ελεύθερο αριθμό της σειράς της. Ο ΑΠΥ-Α 129 δεν ξαναχρησιμοποιείται και μένει γραμμένος ως κενό.',
			series: 'Απόδειξη παροχής υπηρεσιών · ΑΠΥ-Α',
			now: 'ΑΠΥ-Α 129',
			next: 'ΑΠΥ-Α 130'
		});
		expect(tillFixNumberSheet(refused(), null, 'el').next).toBeNull();
		expect(tillFixCustomerLead(invoice(), 'el')).toBe('Γυμναστήριο Κίνηση Ο.Ε. · ΑΦΜ 800418841');
	});

	it('D-W64-5B · U-245.7: 134 leaves for its 131 — an ended licence (Δ), a document no longer refused or not issued', () => {
		expect(tillFixLeaves(refused(), false)).toBe(false);
		expect(tillFixLeaves(refused(), true)).toBe(true);
		// Corrected meanwhile: on its way to the AADE again (`transmitting`), or transmitted.
		const corrected = sampleIssued({
			transmission: { state: 'transmitting', mark: null, qrUrl: null, rejection: null }
		});
		expect(tillFixLeaves(corrected, false)).toBe(true);
		const sent = sampleIssued();
		expect(tillFixLeaves(sent, false)).toBe(true);
		expect(tillFixLeaves(refused({}, { stage: 'canceled', canceledByYou: true }), false)).toBe(
			true
		);
	});
});
