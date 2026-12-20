import { describe, expect, it } from 'vitest';
import type { TillDocumentFacts, TillSaleIssued } from '$modules/till/api/issued';
import {
	DONE_BROWSER_STATION,
	DONE_JOB,
	DONE_MOBILE,
	DONE_OFFICE,
	DONE_QR,
	doneId,
	sampleDocument,
	sampleIssued
} from '$modules/till/lib/sale-done/done.sample';
import { tillCardStateName } from '$modules/till/lib/documents';
import { tillDocumentPage, tillDocumentPdfName, type TillDocumentContext } from './index';

/*
 * Wave 6.4 · screen 131 «Το παραστατικό» in words (card w64-w2; D-W64-21 … 2L; `docs.js` `docBody`): 115's samples (ΑΠΥ-Α
 * 129 of 90,00 €, 15:08 Athens on Sunday 6 December 2026, the server's now 15:10) with what 131 adds — synthetic names,
 * ids tied to nobody, a masked mobile.
 */

// An amount as the locale writes it: the space before «€» is a no-break one.
const eur = (words: string) => words.replace(/ €/gu, '\u00a0€');
const at = (time: string, day = '2026-12-06') => Date.parse(`${day}T${time}:00.000+02:00`);
const OFFICES = [
	{ id: DONE_OFFICE, title: 'Κηφισίας 120', town: '115 26 Αθήνα', address: 'Κηφισίας 120' }
];
const BOTH: TillDocumentContext = { offices: OFFICES, readOnly: false, marketplace: true };
const issuedOf = (facts: Partial<TillDocumentFacts>, change: Partial<TillSaleIssued> = {}) =>
	sampleIssued({ ...change, document: sampleDocument(facts) });
const pageOf = (
	facts: Partial<TillDocumentFacts>,
	change: Partial<TillSaleIssued> = {},
	context: TillDocumentContext = BOTH,
	locale: 'el' | 'en' = 'el'
) => tillDocumentPage(issuedOf(facts, change), context, locale);
const rowOf = (page: ReturnType<typeof tillDocumentPage>, id: string) =>
	page.rows.find((row) => row.id === id);
/** One line of «Ιστορικό» as the mapper keeps it (a print's names only on a print, w64-w2b F3). */
const line = (
	kind: TillDocumentFacts['history'][number]['kind'],
	time: number,
	names: {
		stationName?: string;
		stationKind?: 'device' | 'browser';
		printerName?: string;
	} = {}
) => ({ kind, at: time, stationName: null, stationKind: null, printerName: null, ...names });
/** One send as the mapper keeps it. */
const send = (change: Partial<TillDocumentFacts['deliveries'][number]>) => ({
	method: 'PRINT' as const,
	status: 'done' as const,
	at: at('15:08'),
	recipientMasked: null,
	stationName: null,
	stationKind: null,
	printerName: null,
	copy: false,
	failure: null,
	...change
});

describe('🔴 screen 131 «Το παραστατικό» in words (wave 6.4, card w64-w2; D-W64-21 … 2L)', () => {
	it('🔴 D-W64-2L (`d31=128`): the kind, the number, «Σήμερα · {ημέρα} 2026, {ώρα}»; 115’s card — the amount, the way, «{ν} είδη · {πελάτης}», the QR', () => {
		const page = pageOf({}, { customerName: 'Σοφία Ρήγα' });
		expect(page.eyebrow).toBe('Απόδειξη παροχής υπηρεσιών');
		expect(page.title).toBe('ΑΠΥ-Α 129');
		expect(page.lead).toBe('Σήμερα · Κυριακή 6 Δεκεμβρίου 2026, 15:08');
		expect(page.amount).toBe(eur('90,00 €'));
		expect(page.struck).toBe(false);
		expect(page.way).toBe('Μετρητά');
		expect(page.summary).toBe('2 είδη · Σοφία Ρήγα');
		expect(page.qr).toEqual({
			value: DONE_QR,
			title: 'Σκανάρετε για την απόδειξη',
			body: 'Ο ασθενής τη βλέπει και την κρατά στο κινητό του.'
		});
		expect(page.note).toBeNull();
		// Yesterday and an earlier day; English its own words.
		const yesterday = pageOf({}, { issuedAt: at('17:30', '2026-12-05') });
		expect(yesterday.lead).toBe('Χθες · Σάββατο 5 Δεκεμβρίου 2026, 17:30');
		const older = pageOf({}, { issuedAt: at('10:00', '2026-11-12') });
		expect(older.lead).toBe('Πέμπτη 12 Νοεμβρίου 2026, 10:00');
		const english = pageOf({}, {}, BOTH, 'en').lead;
		expect(english.startsWith('Today · ')).toBe(true);
		expect(english.endsWith(', 15:08')).toBe(true);
	});

	it('🔴 D-W64-11: the kind’s ONE name by myDATA — an invoice, a credit note (below 0, «Σύνολο πιστωτικού»); another type the series’ own name', () => {
		const invoice = pageOf(
			{ kind: 'invoice', myDataType: '2.1' },
			{ series: { name: 'Τιμολόγια', code: 'ΤΠΥ-Α', number: 14 } }
		);
		expect(invoice.eyebrow).toBe('Τιμολόγιο παροχής υπηρεσιών');
		expect(invoice.qr?.title).toBe('Σκανάρετε για το τιμολόγιο');
		expect(invoice.qr?.body).toBe('Ο πελάτης το βλέπει στο myDATA της ΑΑΔΕ.');
		const credit = pageOf(
			{
				kind: 'credit',
				myDataType: '11.4',
				totals: { netInCents: 6000, vatInCents: 0, totalInCents: 6000 }
			},
			{ series: { name: 'Πιστωτικά λιανικής', code: 'ΠΣΛ-Α', number: 3 }, amountInCents: 6000 }
		);
		expect(credit.eyebrow).toBe('Πιστωτικό στοιχείο λιανικής');
		// Rewritten by D-W64-8C · Ε4 (w64-w8c): one minus, U+2212, as the app and the prototype (before: `Intl`'s hyphen).
		expect(credit.amount).toBe(eur('−60,00 €'));
		expect(credit.sums).toEqual({
			net: eur('−60,00 €'),
			vat: eur('0,00 €'),
			totalLabel: 'Σύνολο πιστωτικού',
			total: eur('−60,00 €')
		});
		expect(pageOf({ myDataType: null }).eyebrow).toBe('Απόδειξη παροχής υπηρεσιών');
		expect(
			pageOf({ myDataType: '8.1' }, { series: { name: null, code: 'ΑΛΛ', number: 1 } }).eyebrow
		).toBe('ΑΛΛ');
	});

	// Rewritten by D-W64-5A · D-W64-58 (card w64-w5, the end of D-W64-2F): «Διόρθωση» ⇒ 134 with the server's CORRECT, and
	// the row «ΑΑΔΕ» says «Δεν τη δέχτηκε η ΑΑΔΕ» (130's line; here none of the five categories: 115's word under it).
	it('🔴 D-W64-23 (`d31=125`) · D-W64-2F · D-W64-5A: the AADE refused it — ONE warm note with our reason and «διορθώνεται χωρίς νέα πληρωμή», «Διόρθωση» (134) with the server’s CORRECT; no button among the actions; no QR', () => {
		const page = pageOf(
			{ actions: ['correct'] },
			{
				transmission: {
					state: 'rejected',
					mark: null,
					qrUrl: null,
					rejection: 'card-payment-missing'
				}
			}
		);
		expect(page.note).toEqual({
			id: 'rejected',
			tone: 'warn',
			title: 'Η ΑΑΔΕ δεν τη δέχτηκε',
			body: 'Ο πάροχος δεν βρίσκει ολοκληρωμένη πληρωμή με κάρτα για την απόδειξη. Η απόδειξη μετρά στο ταμείο· διορθώνεται χωρίς νέα πληρωμή.',
			action: {
				label: 'Διόρθωση',
				link: { to: 'fix', documentId: sampleIssued().id },
				strong: true
			}
		});
		expect(page.qr).toBeNull();
		expect(rowOf(page, 'aade')).toMatchObject({
			title: 'Δεν τη δέχτηκε η ΑΑΔΕ',
			line: 'Ο πάροχος δεν βρίσκει ολοκληρωμένη πληρωμή με κάρτα για την απόδειξη.'
		});
		// «Διόρθωση» is the note's way on, never a button of the page.
		expect(page.buttons).toEqual([]);
	});

	it('🔴 D-W64-23 · D-W64-2H (`d31=129`): a card still running — «Στο {συσκευή}, από τις {ώρα}» and «Δείτε την πληρωμή» to 113 (its receipt and payment); no button without the receipt; not transmitted', () => {
		const card = {
			stage: 'card' as const,
			sourceCartId: doneId(0xa4),
			cardInProgress: {
				attemptId: doneId(0xa3),
				startedAt: at('15:07'),
				place: { kind: 'target-device' as const, name: 'iPhone 15', provider: 'viva' as const }
			}
		};
		const page = pageOf(card, {
			issuedAt: null,
			transmission: { state: 'not-issued', mark: null, qrUrl: null, rejection: null }
		});
		expect(page.note).toEqual({
			id: 'card',
			tone: 'plain',
			title: 'Πληρωμή με κάρτα σε εξέλιξη',
			body: 'Στο iPhone 15, από τις 15:07. Η απόδειξη εκδίδεται μόλις περάσει η κάρτα.',
			action: {
				label: 'Δείτε την πληρωμή',
				link: { to: 'payment', cartId: doneId(0xa4), attemptId: doneId(0xa3) }
			}
		});
		expect(rowOf(page, 'aade')).toMatchObject({
			title: 'Δεν διαβιβάστηκε',
			line: 'Φεύγει μόλις περάσει η κάρτα.'
		});
		expect(rowOf(page, 'patient')).toBeUndefined();
		expect(pageOf({ ...card, sourceCartId: null }).note?.action).toBeNull();
		expect(
			pageOf({ ...card, cardInProgress: { ...card.cardInProgress, place: null } }).note?.body
		).toBe('Από τις 15:07. Η απόδειξη εκδίδεται μόλις περάσει η κάρτα.');
	});

	it('🔴 w64-w4b D-W64-4F: a credit note whose card refund runs — «Επιστροφή με κάρτα σε εξέλιξη», «Στο {συσκευή}, από τις {ώρα}. Το πιστωτικό εκδίδεται μόλις γίνει η επιστροφή.» and «Δείτε την επιστροφή» to 133 (the original and the payment); no word of a payment', () => {
		const refund = {
			kind: 'credit' as const,
			myDataType: '11.4',
			stage: 'card' as const,
			sourceCartId: null,
			creditOf: { documentId: doneId(0x128), code: 'ΑΠΥ-Α', number: 128 },
			cardInProgress: {
				attemptId: doneId(0xa4),
				startedAt: at('15:07'),
				place: { kind: 'target-device' as const, name: 'Sunmi V3H', provider: 'viva' as const }
			},
			history: [
				{
					kind: 'payment-started' as const,
					at: at('15:07'),
					stationName: null,
					stationKind: null,
					printerName: null
				}
			]
		};
		const page = pageOf(refund, {
			issuedAt: null,
			transmission: { state: 'not-issued', mark: null, qrUrl: null, rejection: null }
		});
		expect(page.note).toEqual({
			id: 'card',
			tone: 'plain',
			title: 'Επιστροφή με κάρτα σε εξέλιξη',
			body: 'Στο Sunmi V3H, από τις 15:07. Το πιστωτικό εκδίδεται μόλις γίνει η επιστροφή.',
			action: {
				label: 'Δείτε την επιστροφή',
				link: { to: 'refund', documentId: doneId(0x128), attemptId: doneId(0xa4) }
			}
		});
		expect(rowOf(page, 'aade')).toMatchObject({
			title: 'Δεν διαβιβάστηκε',
			line: 'Φεύγει μόλις γίνει η επιστροφή.'
		});
		expect(page.history.map((entry) => entry.text)).toContain('Η επιστροφή με κάρτα ξεκίνησε');
		expect(JSON.stringify([page.note, rowOf(page, 'aade'), page.history])).not.toMatch(/πληρωμ/iu);
		// Without the original the server names, its own id (133 moves itself to the original); with no place, «Από τις …».
		expect(pageOf({ ...refund, creditOf: null }).note?.action?.link).toEqual({
			to: 'refund',
			documentId: sampleIssued().id,
			attemptId: doneId(0xa4)
		});
		expect(
			pageOf({ ...refund, cardInProgress: { ...refund.cardInProgress, place: null } }).note?.body
		).toBe('Από τις 15:07. Το πιστωτικό εκδίδεται μόλις γίνει η επιστροφή.');
		// Negative: a receipt's card keeps 113 and the payment's words.
		const sale = pageOf({
			...refund,
			kind: 'receipt',
			myDataType: '11.2',
			sourceCartId: doneId(0xd1)
		});
		expect([sale.note?.title, sale.note?.action?.label]).toEqual([
			'Πληρωμή με κάρτα σε εξέλιξη',
			'Δείτε την πληρωμή'
		]);
		expect(sale.note?.action?.link.to).toBe('payment');
	});

	it('🔴 w64-w4c D-W64-4F: 131’s note of a card that runs says the very words of 130’s row, from ONE place of the lib — a credit note «Επιστροφή με κάρτα σε εξέλιξη», a receipt «Πληρωμή με κάρτα σε εξέλιξη»', () => {
		const running = {
			stage: 'card' as const,
			sourceCartId: doneId(0xd1),
			cardInProgress: { attemptId: doneId(0xa4), startedAt: at('15:07'), place: null }
		};
		const credit = pageOf({
			...running,
			kind: 'credit',
			myDataType: '11.4',
			creditOf: { documentId: doneId(0x128), code: 'ΑΠΥ-Α', number: 128 }
		});
		// Rewritten by w64-w7e (D-W64-7E): the ONE place is the map `tillCardStateName` (before: `tillDocumentsCardText`).
		expect(credit.note?.title).toBe(tillCardStateName('running', true, 'el'));
		expect(credit.note?.title).toBe('Επιστροφή με κάρτα σε εξέλιξη');
		expect(pageOf(running).note?.title).toBe(tillCardStateName('running', false, 'el'));
	});

	it('🔴 w64-w7d · D-W64-7D: the note follows where the payment stands — nobody knows «Δεν ξέρουμε αν πέρασε η κάρτα» with 113’s line; with support (`MANUAL_REVIEW`) «Η πληρωμή πέρασε στην υποστήριξη» with 113’s approved sentence and no «once the card passes» at the AADE; a credit note the refund’s', () => {
		const card = {
			stage: 'card' as const,
			sourceCartId: null,
			cardInProgress: {
				attemptId: doneId(0xa3),
				startedAt: at('15:07'),
				place: { kind: 'target-device' as const, name: 'iPhone 15', provider: 'viva' as const }
			}
		};
		const open = {
			issuedAt: null,
			transmission: { state: 'not-issued' as const, mark: null, qrUrl: null, rejection: null }
		};
		const review = pageOf({ ...card, cardState: 'review' }, open);
		expect(review.note).toMatchObject({
			id: 'card',
			title: 'Η πληρωμή πέρασε στην υποστήριξη',
			body: 'Ο πάροχος έδειξε έγκριση χωρίς κωδικό συναλλαγής, άρα η κάρτα μάλλον χρεώθηκε. Η υποστήριξη την ολοκληρώνει· εσείς δεν χρειάζεται να κάνετε τίποτα.'
		});
		expect(rowOf(review, 'aade')).toMatchObject({ title: 'Δεν διαβιβάστηκε', line: null });
		expect(JSON.stringify([review.note, rowOf(review, 'aade')])).not.toMatch(
			/σε εξέλιξη|Δεν ξέρουμε|μόλις περάσει/u
		);
		const uncertain = pageOf({ ...card, cardState: 'uncertain' }, open);
		expect([uncertain.note?.title, uncertain.note?.body]).toEqual([
			'Δεν ξέρουμε αν πέρασε η κάρτα',
			'Το τερματικό δεν απάντησε εγκαίρως και ο πάροχος δεν έχει πει ακόμη. Η κάρτα μπορεί να χρεώθηκε.'
		]);
		expect(rowOf(uncertain, 'aade')?.line).toBe('Φεύγει μόλις περάσει η κάρτα.');
		const running = pageOf({ ...card, cardState: 'running' }, open);
		expect([running.note?.title, running.note?.body, rowOf(running, 'aade')?.line]).toEqual([
			'Πληρωμή με κάρτα σε εξέλιξη',
			'Στο iPhone 15, από τις 15:07. Η απόδειξη εκδίδεται μόλις περάσει η κάρτα.',
			'Φεύγει μόλις περάσει η κάρτα.'
		]);
		// With its receipt the way on stays «Δείτε την πληρωμή» (113 says the same).
		expect(
			pageOf({ ...card, cardState: 'review', sourceCartId: doneId(0xa4) }, open).note?.action?.label
		).toBe('Δείτε την πληρωμή');
		// A credit note: money going back, the refund's words and its 133.
		const credit = {
			...card,
			kind: 'credit' as const,
			myDataType: '11.4',
			creditOf: { documentId: doneId(0x128), code: 'ΑΠΥ-Α', number: 128 }
		};
		expect(pageOf({ ...credit, cardState: 'review' }, open).note).toMatchObject({
			title: 'Η επιστροφή πέρασε στην υποστήριξη',
			body: 'Ο πάροχος έδειξε έγκριση χωρίς κωδικό συναλλαγής. Η υποστήριξη την ολοκληρώνει· εσείς δεν χρειάζεται να κάνετε τίποτα.',
			action: { link: { to: 'refund', documentId: doneId(0x128) } }
		});
		expect(rowOf(pageOf({ ...credit, cardState: 'review' }, open), 'aade')?.line).toBeNull();
		expect(pageOf({ ...credit, cardState: 'uncertain' }, open).note).toMatchObject({
			title: 'Δεν ξέρουμε αν έγινε η επιστροφή',
			body: 'Το τερματικό δεν απάντησε εγκαίρως και ο πάροχος δεν έχει πει ακόμη. Τα χρήματα μπορεί να επιστράφηκαν.'
		});
		expect(pageOf({ ...card, cardState: 'review' }, open, BOTH, 'en').note?.title).toBe(
			'The payment went to support'
		);
	});

	it('🔴 D-W64-23 (`d31=119`): cancelled by a credit note — «Ακυρώθηκε με το πιστωτικό ΠΣΛ-Α 3», when, the refund, and the credit note’s page', () => {
		const page = pageOf({
			creditedBy: {
				documentId: doneId(0xc3),
				code: 'ΠΣΛ-Α',
				number: 3,
				issuedAt: at('17:30', '2026-12-05'),
				amountInCents: 6000,
				refundMethod: 'cash'
			}
		});
		expect(page.note).toEqual({
			id: 'credited',
			tone: 'plain',
			title: 'Ακυρώθηκε με το πιστωτικό ΠΣΛ-Α 3',
			body: eur(
				'Χθες 17:30 · επιστροφή 60,00 € σε μετρητά. Η απόδειξη μένει στα βιβλία· μαζί με το πιστωτικό μηδενίζει.'
			),
			action: {
				label: 'Το πιστωτικό ΠΣΛ-Α 3',
				link: { to: 'document', documentId: doneId(0xc3) }
			}
		});
	});

	it('🔴 D-W64-23 · D-W64-1E (`d31=118`, `mcanc`): not issued — the card did not pass, or cancelled by the doctor; the amount struck, nothing sent', () => {
		const declined = pageOf(
			{ stage: 'canceled' },
			{ transmission: { state: 'not-issued', mark: null, qrUrl: null, rejection: null } }
		);
		expect(declined.note).toMatchObject({
			id: 'not-issued',
			title: 'Δεν εκδόθηκε',
			body: 'Η πληρωμή με κάρτα δεν έγινε. Ο αριθμός ΑΠΥ-Α 129 κρατήθηκε για αυτήν· δεν διαβιβάστηκε και δεν μετρά πουθενά.'
		});
		expect(declined.struck).toBe(true);
		expect(rowOf(declined, 'aade')?.line).toBe('Η απόδειξη δεν εκδόθηκε.');
		expect(rowOf(declined, 'patient')).toBeUndefined();
		const mine = pageOf({ stage: 'canceled', canceledByYou: true, canceledAt: at('12:50') });
		expect(mine.note).toMatchObject({
			id: 'canceled',
			title: 'Ακυρώθηκε από εσάς',
			body: 'Σήμερα 12:50. Δεν διαβιβάστηκε και δεν μετρά πουθενά. Ο αριθμός ΑΠΥ-Α 129 μένει κενός στη σειρά, με την ακύρωση γραμμένη.'
		});
		expect(rowOf(mine, 'aade')?.line).toBe('Ακυρώθηκε πριν τη δεχτεί η ΑΑΔΕ.');
	});

	// Rewritten by w64-w2b F1 · F2 (`docs.js` `del`): the sends come from the server newest first and are written oldest
	// first; a device's print «Τυπώθηκε στο {συσκευή}».
	it('🔴 D-W64-25 · U-169 (`d31=128`): «Στον ασθενή» — EVERY send with its time (a reprint «Αντίγραφο · {ώρα}», another day its date), 115’s words; «Δεν στάλθηκε» with none', () => {
		const page = pageOf({
			deliveries: [
				send({ printerName: 'Ρεσεψιόν', copy: true, at: at('10:00', '2026-12-07') }),
				send({
					method: 'EMAIL',
					status: 'failed',
					recipientMasked: 'f•••@example.test',
					at: at('15:12')
				}),
				send({ status: 'failed', stationName: 'Sunmi V3H', at: at('15:11') }),
				send({ method: 'SMS', recipientMasked: DONE_MOBILE, at: at('15:09') }),
				// Widened by D-W64-2S: the server names the station's kind.
				send({ stationName: 'Sunmi V3H', stationKind: 'device' })
			]
		});
		expect(rowOf(page, 'patient')).toMatchObject({ label: 'Στον ασθενή', title: null });
		expect(rowOf(page, 'patient')?.sends).toEqual([
			{ title: 'Τυπώθηκε στο Sunmi V3H', line: '15:08' },
			{ title: `SMS στο ${DONE_MOBILE}`, line: '15:09' },
			{ title: 'Η Sunmi V3H δεν τύπωσε', line: '15:11' },
			{ title: 'Το email στο f•••@example.test δεν στάλθηκε', line: '15:12' },
			{ title: 'Τυπώθηκε στον εκτυπωτή «Ρεσεψιόν»', line: 'Αντίγραφο · 7 Δεκεμβρίου, 10:00' }
		]);
		expect(rowOf(pageOf({}), 'patient')).toMatchObject({ title: 'Δεν στάλθηκε', sends: [] });
		expect(rowOf(pageOf({ kind: 'invoice', myDataType: '2.1' }), 'patient')?.label).toBe(
			'Στον πελάτη'
		);
	});

	it('🔴 D-W64-AA (card w64-w10, screen 139; the prototype aligned): an invoice speaks to the customer — «Στον πελάτη», «Σκανάρετε για το τιμολόγιο», «Ο πελάτης το βλέπει στο myDATA της ΑΑΔΕ.»; a receipt to the patient', () => {
		const invoice = pageOf(
			{ kind: 'invoice', myDataType: '2.1' },
			{ series: { name: 'Τιμολόγια', code: 'ΤΠΥ-Α', number: 9 } }
		);
		expect(rowOf(invoice, 'patient')?.label).toBe('Στον πελάτη');
		expect(invoice.qr?.title).toBe('Σκανάρετε για το τιμολόγιο');
		expect(invoice.qr?.body).toBe('Ο πελάτης το βλέπει στο myDATA της ΑΑΔΕ.');
		const receipt = pageOf({});
		expect(rowOf(receipt, 'patient')?.label).toBe('Στον ασθενή');
		expect(receipt.qr?.title).toBe('Σκανάρετε για την απόδειξη');
		expect(JSON.stringify({ label: rowOf(invoice, 'patient')?.label, qr: invoice.qr })).not.toMatch(
			/ασθεν/u
		);
	});

	it('🔴 D-W64-27 · D-W64-2H · D-W62-40: the customer — a patient with her card (73), a business with its WHOLE tax number, tax office and address and «Ο πελάτης» (119), else «Ιδιώτης»; «Ραντεβού» with the appointment (68); «Εκδόθηκε» the device, the office, the series', () => {
		const patient = { patientId: doneId(0xa1), kind: 'account' as const, relativeId: null };
		const page = pageOf({
			customer: { kind: 'patient', name: 'Σοφία Ρήγα', patient, traderId: null },
			appointment: { id: doneId(0xa2), startsAt: null, serviceName: null },
			issuedFrom: { stationName: 'Sunmi V3H' }
		});
		expect(rowOf(page, 'customer')).toEqual({
			id: 'customer',
			label: 'Ασθενής',
			title: 'Σοφία Ρήγα',
			line: null,
			sends: [],
			link: { label: 'Η καρτέλα του ασθενή', link: { to: 'patient', patient } }
		});
		expect(rowOf(page, 'appointment')?.link).toEqual({
			label: 'Το ραντεβού',
			link: { to: 'appointment', appointmentId: doneId(0xa2) }
		});
		expect(rowOf(page, 'issued')).toMatchObject({
			label: 'Εκδόθηκε',
			title: 'Sunmi V3H · Κηφισίας 120',
			line: 'Σειρά «Απόδειξη παροχής υπηρεσιών»'
		});
		expect(page.rows.map((row) => row.id)).toEqual([
			'aade',
			'patient',
			'customer',
			'appointment',
			'issued'
		]);
		const business = pageOf({
			kind: 'invoice',
			myDataType: '2.1',
			customer: {
				kind: 'trader',
				name: 'Φαρμακευτική Αττικής Α.Ε.',
				patient: null,
				traderId: doneId(0xf1)
			},
			trader: {
				name: 'Φαρμακευτική Αττικής Α.Ε.',
				taxNumber: '094010152',
				taxOffice: 'ΦΑΕ Αθηνών',
				address: 'Λεωφ. Κηφισίας 12',
				postalCode: '115 26',
				city: 'Αθήνα'
			}
		});
		expect(rowOf(business, 'customer')).toEqual({
			id: 'customer',
			label: 'Πελάτης',
			title: 'Φαρμακευτική Αττικής Α.Ε.',
			line: 'ΑΦΜ 094010152 · ΔΟΥ ΦΑΕ Αθηνών · Λεωφ. Κηφισίας 12, 115 26 Αθήνα',
			sends: [],
			link: { label: 'Ο πελάτης', link: { to: 'customer', traderId: doneId(0xf1) } }
		});
		expect(rowOf(pageOf({}), 'customer')).toMatchObject({
			label: 'Πελάτης',
			title: 'Ιδιώτης',
			line: 'Η απόδειξη δεν συνδέθηκε με ασθενή.',
			link: null
		});
	});

	it('🔴 D-W64-23 (`d31=c3`): the credit note — «Πιστωτικό της ΑΠΥ-Α 119», «Επιστροφή: Μετρητά 60,00 €», «Η απόδειξη» (an invoice’s «Το τιμολόγιο»)', () => {
		const credit = {
			kind: 'credit' as const,
			myDataType: '11.4',
			creditOf: { documentId: doneId(0x119), code: 'ΑΠΥ-Α', number: 119 },
			refund: { method: 'cash' as const, amountInCents: 6000 }
		};
		expect(rowOf(pageOf(credit), 'credit-of')).toEqual({
			id: 'credit-of',
			label: 'Πιστωτικό της',
			title: 'ΑΠΥ-Α 119',
			line: eur('Επιστροφή: Μετρητά 60,00 €'),
			sends: [],
			link: { label: 'Η απόδειξη', link: { to: 'document', documentId: doneId(0x119) } }
		});
		expect(rowOf(pageOf({ ...credit, myDataType: '5.2' }), 'credit-of')?.link?.label).toBe(
			'Το τιμολόγιο'
		);
	});

	it('🔴 D-W64-2L: «Τι γράφει» — each line «{π} × {τιμή} · Χωρίς ΦΠΑ (άρθρο 22)» (another exemption «Χωρίς ΦΠΑ», a rate «ΦΠΑ 24 %»), «Καθαρή αξία», «ΦΠΑ», «Σύνολο»', () => {
		const page = pageOf({
			lines: [
				{
					description: 'Επίσκεψη',
					quantity: 1,
					unitInCents: 6000,
					vatRate: 0,
					exemption: 7,
					totalInCents: 6000
				},
				{
					description: 'Βεβαίωση',
					quantity: 1,
					unitInCents: 1000,
					vatRate: 0,
					exemption: 3,
					totalInCents: 1000
				},
				{
					description: 'Υλικά',
					quantity: 1.5,
					unitInCents: 1000,
					vatRate: 24,
					exemption: null,
					totalInCents: 1860
				}
			],
			totals: { netInCents: 8500, vatInCents: 360, totalInCents: 8860 }
		});
		expect(page.lines).toEqual([
			{
				description: 'Επίσκεψη',
				line: eur('1 × 60,00 € · Χωρίς ΦΠΑ (άρθρο 22)'),
				amount: eur('60,00 €')
			},
			{ description: 'Βεβαίωση', line: eur('1 × 10,00 € · Χωρίς ΦΠΑ'), amount: eur('10,00 €') },
			{ description: 'Υλικά', line: eur('1,5 × 10,00 € · ΦΠΑ 24 %'), amount: eur('18,60 €') }
		]);
		expect(page.sums).toEqual({
			net: eur('85,00 €'),
			vat: eur('3,60 €'),
			totalLabel: 'Σύνολο',
			total: eur('88,60 €')
		});
	});

	it('🔴 D-W64-26 (`d31=128`): «Ιστορικό» oldest first — an issue and its transmission in the same minute one line, a deferral the same; the payment’s way; a credit; another day its date', () => {
		const page = pageOf(
			{
				history: [
					line('paid', at('15:08')),
					line('issued', at('15:08')),
					line('transmitted', at('15:08')),
					line('printed', at('15:08')),
					line('sent-by-sms', at('15:09')),
					line('credited', at('17:30', '2026-12-07'))
				],
				creditedBy: {
					documentId: doneId(0xc3),
					code: 'ΠΣΛ-Α',
					number: 3,
					issuedAt: at('17:30', '2026-12-07'),
					amountInCents: 9000,
					refundMethod: 'cash'
				}
			},
			{
				paidWith: {
					method: 'pos',
					place: { kind: 'target-device', name: 'Sunmi V3H', provider: 'viva' }
				}
			}
		);
		expect(page.history).toEqual([
			{ time: '15:08', text: 'Πληρώθηκε με κάρτα · Viva' },
			{ time: '15:08', text: 'Εκδόθηκε και διαβιβάστηκε' },
			{ time: '15:08', text: 'Τυπώθηκε' },
			{ time: '15:09', text: 'Στάλθηκε με SMS' },
			{ time: '7 Δεκεμβρίου, 17:30', text: 'Ακυρώθηκε με το πιστωτικό ΠΣΛ-Α 3' }
		]);
		expect(
			pageOf({
				history: [
					line('issued', at('09:50')),
					line('deferred', at('09:50')),
					line('transmitted', at('11:00'))
				]
			}).history.map((line) => line.text)
		).toEqual(['Εκδόθηκε σε ετεροχρονισμό', 'Διαβιβάστηκε']);
		expect(
			pageOf({
				stage: 'canceled',
				history: [line('payment-started', at('09:30')), line('canceled', at('09:34'))]
			}).history.map((line) => line.text)
		).toEqual(['Η πληρωμή με κάρτα ξεκίνησε', 'Η κάρτα δεν πέρασε · η απόδειξη δεν εκδόθηκε']);
		expect(
			pageOf({
				kind: 'credit',
				refund: { method: 'cash', amountInCents: 6000 },
				history: [line('paid', at('17:30'))]
			}).history[0].text
		).toBe(eur('Επιστροφή 60,00 € σε μετρητά'));
	});

	it('🔴 D-W64-2J · D-W64-2C (`d31=127`): «Δόθηκαν 50,00 € · Ρέστα 10,00 €» from the payment the server keeps, only for cash', () => {
		const cash = pageOf({ cashGivenInCents: 5000 }, { amountInCents: 4000 });
		expect(cash.change).toEqual({
			given: eur('Δόθηκαν 50,00 €'),
			change: eur('Ρέστα 10,00 €')
		});
		expect(pageOf({ cashGivenInCents: null }).change).toBeNull();
	});

	// Rewritten by D-W64-38 (card w64-w3, screen 132): «Έκδοση πιστωτικού» opens 132 now — the quiet link under the buttons
	// (`credit`), never one of them; «Διόρθωση» still draws nothing until 134.
	it('🔴 D-W64-22 · D-W64-2F · D-W64-38 (D-118): the buttons ONLY from the server’s list, in its order — «Έκδοση πιστωτικού» is the quiet link under them (132), «Διόρθωση» draws nothing until 134', () => {
		const all = pageOf({ actions: ['send-again', 'download-pdf', 'issue-credit', 'correct'] });
		expect(all.buttons).toEqual(['send-again', 'download-pdf']);
		expect(all.credit?.label).toBe('Έκδοση πιστωτικού');
		expect(pageOf({ actions: ['print', 'download-pdf'] }).buttons).toEqual([
			'print',
			'download-pdf'
		]);
		expect(pageOf({ actions: [] }).buttons).toEqual([]);
		expect(pageOf({ actions: ['issue-credit'] }).buttons).toEqual([]);
		expect(pageOf({ actions: ['correct'] }).credit).toBeNull();
	});

	it('🔴 D-W64-29: the PDF’s name when the browser cannot read the server’s — its own rule «{σειρά}-{αριθμός}.pdf»', () => {
		expect(tillDocumentPdfName(sampleIssued())).toBe('ΑΠΥ-Α-129.pdf');
	});
});

/*
 * 🔴 w64-w2b (the orchestrator's live check of 131 on the web against `review/wave6/docs.js:236-256`): what the page said
 * otherwise than the prototype — each guard fails without its fix (U-309).
 */
describe('🔴 w64-w2b · 131 as the prototype writes it (wave 6.4, screen 131)', () => {
	const CARD = {
		paidWith: {
			method: 'pos' as const,
			place: { kind: 'target-device' as const, name: 'Sunmi V3H', provider: 'viva' as const }
		}
	};

	it('🔴 w64-w2b F1 · F2 (`docs.js` `del` of 128): «Στον ασθενή» oldest first — «Τυπώθηκε στο Sunmi V3H» 15:08, then the email 15:09 (the server lists them newest first)', () => {
		const page = pageOf({
			deliveries: [
				send({ method: 'EMAIL', recipientMasked: 'v•••@example.test', at: at('15:09') }),
				send({ stationName: 'Sunmi V3H', stationKind: 'device', at: at('15:08') })
			]
		});
		expect(rowOf(page, 'patient')?.sends).toEqual([
			{ title: 'Τυπώθηκε στο Sunmi V3H', line: '15:08' },
			{ title: 'Email στο v•••@example.test', line: '15:09' }
		]);
	});

	// Rewritten by D-W64-2R (card w64-w2d): a print with a printer AND a station names the printer (was the station).
	it('🔴 w64-w2b F3 · D-W64-2R (`docs.js` `hist`): «Ιστορικό» says where it printed — «Τυπώθηκε στον εκτυπωτή «{όνομα}»», else «Τυπώθηκε στο {σταθμός}», else «Τυπώθηκε»', () => {
		const page = pageOf({
			history: [
				line('printed', at('15:08'), { stationName: 'Sunmi V3H', stationKind: 'device' }),
				line('printed', at('15:09'), { printerName: 'ρεσεψιόν' }),
				line('printed', at('15:10'))
			]
		});
		expect(page.history.map((entry) => entry.text)).toEqual([
			'Τυπώθηκε στο Sunmi V3H',
			'Τυπώθηκε στον εκτυπωτή «ρεσεψιόν»',
			'Τυπώθηκε'
		]);
	});

	it('🔴 w64-w2d D-W64-2R: a print that names its printer AND its station says the printer — «Τυπώθηκε στον εκτυπωτή «Θερμικός»», never the station', () => {
		const page = pageOf({
			history: [
				line('printed', at('15:08'), { stationName: 'Ταμείο ιατρείου', printerName: 'Θερμικός' })
			]
		});
		expect(page.history.map((entry) => entry.text)).toEqual(['Τυπώθηκε στον εκτυπωτή «Θερμικός»']);
	});

	it('🔴 w64-w2b F4 (`docs.js` `appt`): «Ραντεβού» — «Σάββατο 14 Νοεμβρίου, 12:00 · Επίσκεψη», without a service its day and time, without a time the link alone; never for the till alone', () => {
		const appointment = (startsAt: number | null, serviceName: string | null) =>
			rowOf(pageOf({ appointment: { id: doneId(0xa2), startsAt, serviceName } }), 'appointment');
		const noon = at('12:00', '2026-11-14');
		expect(appointment(noon, 'Επίσκεψη')).toMatchObject({
			label: 'Ραντεβού',
			title: 'Σάββατο 14 Νοεμβρίου, 12:00 · Επίσκεψη',
			link: { label: 'Το ραντεβού', link: { to: 'appointment', appointmentId: doneId(0xa2) } }
		});
		expect(appointment(noon, null)?.title).toBe('Σάββατο 14 Νοεμβρίου, 12:00');
		expect(appointment(null, 'Επίσκεψη')?.title).toBeNull();
		expect(
			rowOf(
				pageOf(
					{ appointment: { id: doneId(0xa2), startsAt: noon, serviceName: 'Επίσκεψη' } },
					{},
					{ offices: OFFICES, readOnly: false, marketplace: false }
				),
				'appointment'
			)
		).toBeUndefined();
	});

	it('🔴 w64-w2b F5 (`docs.js` `hist` of `c3`): a credit note’s issue names what it credits — «Εκδόθηκε και διαβιβάστηκε, συνδεδεμένο με την ΑΠΥ-Α 119», then «Επιστροφή 60,00 € σε μετρητά»; an invoice’s «με το»; a receipt’s issue as it is', () => {
		const credit = (myDataType: string, code: string, number: number) =>
			pageOf({
				kind: 'credit',
				myDataType,
				creditOf: { documentId: doneId(0x119), code, number },
				refund: { method: 'cash', amountInCents: 6000 },
				history: [
					line('issued', at('17:30')),
					line('transmitted', at('17:30')),
					line('paid', at('17:30')),
					line('printed', at('17:30'), { printerName: 'ρεσεψιόν' })
				]
			}).history.map((entry) => entry.text);
		expect(credit('11.4', 'ΑΠΥ-Α', 119)).toEqual([
			'Εκδόθηκε και διαβιβάστηκε, συνδεδεμένο με την ΑΠΥ-Α 119',
			eur('Επιστροφή 60,00 € σε μετρητά'),
			'Τυπώθηκε στον εκτυπωτή «ρεσεψιόν»'
		]);
		expect(credit('5.2', 'ΤΠΥ-Α', 14)[0]).toBe(
			'Εκδόθηκε και διαβιβάστηκε, συνδεδεμένο με το ΤΠΥ-Α 14'
		);
		expect(
			pageOf({
				history: [line('issued', at('15:08')), line('transmitted', at('15:08'))]
			}).history.map((entry) => entry.text)
		).toEqual(['Εκδόθηκε και διαβιβάστηκε']);
	});

	it('🔴 w64-w2b F6 (`docs.js` `place` «Viva · Sunmi V3H»): the card’s way — «Κάρτα · Viva · Sunmi V3H», the provider before the device; IRIS the same', () => {
		expect(pageOf({}, CARD).way).toBe('Κάρτα · Viva · Sunmi V3H');
		expect(pageOf({}, { paidWith: { ...CARD.paidWith, method: 'iris' } }).way).toBe(
			'IRIS · Viva · Sunmi V3H'
		);
	});

	it.each([
		[
			'the printer by its name, whatever the station',
			{ printerName: 'Θερμικός', stationName: 'Ταμείο ιατρείου', stationKind: 'device' as const },
			'Τυπώθηκε στον εκτυπωτή «Θερμικός»'
		],
		[
			'a web station',
			{ stationName: 'edoctor web', stationKind: 'browser' as const },
			'Τυπώθηκε από τον browser'
		],
		[
			'a device',
			{ stationName: 'Ταμείο ιατρείου', stationKind: 'device' as const },
			'Τυπώθηκε στο Ταμείο ιατρείου'
		],
		['a station gone (no kind)', { stationName: 'Ταμείο ιατρείου' }, 'Τυπώθηκε'],
		['nothing named', {}, 'Τυπώθηκε']
	])(
		'🔴 w64-w2e D-W64-2S (`sale.js:499`, `docs.js:245, 331`): ONE «Τυπώθηκε» in «Στον ασθενή» and «Ιστορικό» — %s',
		(_case, place, words) => {
			const page = pageOf({
				deliveries: [send({ ...place })],
				history: [line('printed', at('15:08'), place)]
			});
			expect(rowOf(page, 'patient')?.sends.map((entry) => entry.title)).toEqual([words]);
			expect(page.history.map((entry) => entry.text)).toEqual([words]);
		}
	);

	it('🔴 w64-w2c D-W64-2Q (ΑΠΥ 7 of `demo-doctor-active`): a card paid in the application itself — «Κάρτα · Viva · Ταμείο ιατρείου», the device that issued it; none named «Στην εφαρμογή»', () => {
		const own = {
			paidWith: {
				method: 'pos' as const,
				place: { kind: 'this-device' as const, name: null, provider: 'viva' as const }
			}
		};
		expect(pageOf({ issuedFrom: { stationName: 'Ταμείο ιατρείου' } }, own).way).toBe(
			'Κάρτα · Viva · Ταμείο ιατρείου'
		);
		expect(pageOf({ issuedFrom: null }, own).way).toBe('Κάρτα · Viva · Στην εφαρμογή');
	});

	it('🔴 w64-w2b F7 (D-W63-4A): a tax office stored with its own «ΔΟΥ» says it once — «ΔΟΥ Α ΑΘΗΝΩΝ», not «ΔΟΥ ΔΟΥ Α ΑΘΗΝΩΝ»; a name that starts so stays', () => {
		const office = (taxOffice: string) =>
			rowOf(
				pageOf({
					kind: 'invoice',
					myDataType: '2.1',
					customer: {
						kind: 'trader',
						name: 'Φαρμακευτική Αττικής Α.Ε.',
						patient: null,
						traderId: null
					},
					trader: {
						name: 'Φαρμακευτική Αττικής Α.Ε.',
						taxNumber: '094010152',
						taxOffice,
						address: null,
						postalCode: null,
						city: null
					}
				}),
				'customer'
			)?.line;
		expect(office('ΔΟΥ Α ΑΘΗΝΩΝ')).toBe('ΑΦΜ 094010152 · ΔΟΥ Α ΑΘΗΝΩΝ');
		expect(office('Δ.Ο.Υ. ΦΑΕ Αθηνών')).toBe('ΑΦΜ 094010152 · ΔΟΥ ΦΑΕ Αθηνών');
		expect(office('ΔΟΥΚΑΣ')).toBe('ΑΦΜ 094010152 · ΔΟΥ ΔΟΥΚΑΣ');
	});
});

/*
 * 🔴 D-W64-2K · U-324 (`96-three-doctor-kinds-audit.md`): the four kinds of doctor on 131 — Α (the marketplace alone) never
 * reaches it (the frame sends him home, D-W61-B5, the guard of `paths` / `till-only`); Β the till alone: no «Ασθενής», no
 * «Ραντεβού» (the server tells neither, and the page draws neither without the marketplace); Γ both: everything; Δ an
 * ended licence: «Εκτύπωση» and «Λήψη PDF» with its sentence.
 */
describe('🔴 D-W64-2K · the kinds of doctor on 131 (table, wave 6.4, card w64-w2)', () => {
	const patient = { patientId: doneId(0xa1), kind: 'account' as const, relativeId: null };
	const told = {
		customer: { kind: 'patient' as const, name: 'Σοφία Ρήγα', patient, traderId: null },
		appointment: { id: doneId(0xa2), startsAt: null, serviceName: null }
	};
	const EXPIRED =
		'Με άδεια που έληξε, τα παραστατικά φαίνονται, τυπώνονται και κατεβαίνουν· πιστωτικά και διορθώσεις δεν γίνονται.';
	it.each([
		{
			kind: 'Β (the till alone)',
			facts: {
				customer: { kind: 'private' as const, name: null, patient: null, traderId: null },
				appointment: null,
				actions: ['send-again', 'download-pdf', 'issue-credit'] as TillDocumentFacts['actions']
			},
			context: { offices: OFFICES, readOnly: false, marketplace: false },
			customer: 'Ιδιώτης',
			appointment: false,
			buttons: ['send-again', 'download-pdf'],
			licenceNote: null
		},
		{
			kind: 'Β (the till alone) — a server of before that named the patient',
			facts: { ...told, actions: ['send-again', 'download-pdf'] as TillDocumentFacts['actions'] },
			context: { offices: OFFICES, readOnly: false, marketplace: false },
			customer: 'Ιδιώτης',
			appointment: false,
			buttons: ['send-again', 'download-pdf'],
			licenceNote: null
		},
		{
			kind: 'Γ (both licences)',
			facts: { ...told, actions: ['send-again', 'download-pdf'] as TillDocumentFacts['actions'] },
			context: BOTH,
			customer: 'Σοφία Ρήγα',
			appointment: true,
			buttons: ['send-again', 'download-pdf'],
			licenceNote: null
		},
		{
			kind: 'Δ (an ended licence of the till)',
			facts: { ...told, actions: ['print', 'download-pdf'] as TillDocumentFacts['actions'] },
			context: { offices: OFFICES, readOnly: true, marketplace: true },
			customer: 'Σοφία Ρήγα',
			appointment: true,
			buttons: ['print', 'download-pdf'],
			licenceNote: EXPIRED
		}
	])(
		'🔴 D-W64-2K (table) · $kind',
		({ facts, context, customer, appointment, buttons, licenceNote }) => {
			const page = pageOf(facts, {}, context);
			const row = rowOf(page, 'customer');
			expect(row?.title).toBe(customer);
			expect(row?.label).toBe(customer === 'Ιδιώτης' ? 'Πελάτης' : 'Ασθενής');
			expect(row?.link?.link.to === 'patient').toBe(customer !== 'Ιδιώτης');
			expect(Boolean(rowOf(page, 'appointment'))).toBe(appointment);
			expect(page.buttons).toEqual(buttons);
			expect(page.licenceNote).toBe(licenceNote);
			expect(JSON.stringify(page).includes('Σοφία')).toBe(customer !== 'Ιδιώτης');
		}
	);

	it('🔴 D-W64-2K · U-245.7: an ended licence’s sentence only on an issued document', () => {
		const context = { offices: OFFICES, readOnly: true, marketplace: true };
		expect(pageOf({ stage: 'canceled' }, {}, context).licenceNote).toBeNull();
		expect(pageOf({}, {}, context).licenceNote).toBe(
			'Με άδεια που έληξε, τα παραστατικά φαίνονται, τυπώνονται και κατεβαίνουν· πιστωτικά και διορθώσεις δεν γίνονται.'
		);
	});
});

/*
 * 🔴 Wave 6.4 · screen 132 «Πιστωτικό» on 131 (card w64-w3; D-W64-34, D-W64-36, D-W64-38): the way in («Έκδοση
 * πιστωτικού») and the way out (the green «Εκδόθηκε το πιστωτικό …» on the credit note's 131).
 */
describe('🔴 D-W64-38 · D-W64-34 · 132 on 131 (wave 6.4, card w64-w3)', () => {
	const CREDIT_OF = { documentId: doneId(0x81), code: 'ΑΠΥ-Α', number: 127 };

	it('🔴 D-W64-38 (`docs.js` `credit`): «Έκδοση πιστωτικού» with «Ακυρώνει ολόκληρη την απόδειξη (ολόκληρο το τιμολόγιο) και επιστρέφει τα χρήματα.», to 132 of THIS document — only with the server’s ISSUE_CREDIT', () => {
		expect(pageOf({ actions: ['send-again', 'issue-credit'] }).credit).toEqual({
			label: 'Έκδοση πιστωτικού',
			line: 'Ακυρώνει ολόκληρη την απόδειξη και επιστρέφει τα χρήματα.',
			link: { to: 'credit', documentId: sampleIssued().id }
		});
		expect(
			pageOf({ kind: 'invoice', myDataType: '2.1', actions: ['issue-credit'] }).credit?.line
		).toBe('Ακυρώνει ολόκληρο το τιμολόγιο και επιστρέφει τα χρήματα.');
		expect(pageOf({ actions: ['send-again', 'download-pdf'] }).credit).toBeNull();
	});

	// 🔴 D-W64-36 (table) · U-324 · U-245.7: Β and Γ see it when the server offers it; Δ never — not even from a server
	// that offered it (D-118: the server's word, and an ended licence's own rule beside it).
	it.each([
		['Β (the till alone)', { offices: OFFICES, readOnly: false, marketplace: false }, true],
		['Γ (both)', BOTH, true],
		['Δ (an ended licence)', { offices: OFFICES, readOnly: true, marketplace: true }, false]
	] as const)('🔴 D-W64-36 (table) · %s', (_name, context, shown) => {
		const page = pageOf({ actions: ['issue-credit'] }, {}, context);
		expect(page.credit !== null).toBe(shown);
	});

	it('🔴 D-W64-34 (`docs.js` `crIssue`, `w-1440-done.png`): the credit note 132 just issued — the green «Εκδόθηκε το πιστωτικό ΠΣΛ-Α 4» · «Δώστε 90,00 € στον ασθενή σε μετρητά. Η ΑΠΥ-Α 127 ακυρώθηκε και μένει στα βιβλία.»', () => {
		const credit = { kind: 'credit' as const, myDataType: '11.4', creditOf: CREDIT_OF };
		const change = { series: { name: 'Πιστωτικά', code: 'ΠΣΛ-Α', number: 4 } };
		const page = pageOf(credit, change, { ...BOTH, creditIssued: true });
		expect(page.note).toEqual({
			id: 'credit-issued',
			tone: 'done',
			title: 'Εκδόθηκε το πιστωτικό ΠΣΛ-Α 4',
			body: eur(
				'Δώστε 90,00 € στον ασθενή σε μετρητά. Η ΑΠΥ-Α 127 ακυρώθηκε και μένει στα βιβλία.'
			),
			action: null
		});
		// An invoice's credit note («Το ΤΠΥ-Α 14 ακυρώθηκε»).
		expect(
			pageOf(
				{ ...credit, myDataType: '5.2', creditOf: { ...CREDIT_OF, code: 'ΤΠΥ-Α', number: 14 } },
				change,
				{ ...BOTH, creditIssued: true }
			).note?.body
		).toBe(
			eur('Δώστε 90,00 € στον ασθενή σε μετρητά. Το ΤΠΥ-Α 14 ακυρώθηκε και μένει στα βιβλία.')
		);
	});

	it('🔴 D-W64-46 (card w64-w4, `133-refund/shots/w-1440-done.png`): a credit note 133 saw paid back to the card — «Τα 60,00 € επιστράφηκαν στην κάρτα του ασθενή (Viva · Sunmi V3H). Η ΑΠΥ-Α 127 ακυρώθηκε…», «Επιστροφή: Κάρτα · Viva · Sunmi V3H 60,00 €»', () => {
		const credit = {
			kind: 'credit' as const,
			myDataType: '11.4',
			creditOf: CREDIT_OF,
			refund: { method: 'pos' as const, amountInCents: 6000 }
		};
		const change = {
			series: { name: 'Πιστωτικά', code: 'ΠΣΛ-Α', number: 4 },
			amountInCents: -6000,
			paidWith: {
				method: 'pos' as const,
				place: { kind: 'target-device' as const, name: 'Sunmi V3H', provider: 'viva' as const }
			}
		};
		const page = pageOf(credit, change, { ...BOTH, creditIssued: true });
		expect(page.note?.body).toBe(
			eur(
				'Τα 60,00 € επιστράφηκαν στην κάρτα του ασθενή (Viva · Sunmi V3H). Η ΑΠΥ-Α 127 ακυρώθηκε και μένει στα βιβλία.'
			)
		);
		expect(rowOf(page, 'credit-of')?.line).toBe(eur('Επιστροφή: Κάρτα · Viva · Sunmi V3H 60,00 €'));
		// The device of the application by the one that issued it (D-W64-2Q); an invoice's «Το … ακυρώθηκε».
		const here = pageOf(
			{ ...credit, myDataType: '5.2', issuedFrom: { stationName: 'iPhone 15 ιατρείου' } },
			{
				...change,
				paidWith: {
					method: 'pos' as const,
					place: { kind: 'this-device' as const, name: null, provider: 'viva' as const }
				}
			},
			{ ...BOTH, creditIssued: true }
		);
		expect(here.note?.body).toBe(
			eur(
				'Τα 60,00 € επιστράφηκαν στην κάρτα του ασθενή (Viva · iPhone 15 ιατρείου). Το ΑΠΥ-Α 127 ακυρώθηκε και μένει στα βιβλία.'
			)
		);
		// Negative: a credit note in cash keeps 132's words and «Επιστροφή: Μετρητά».
		const cash = pageOf(
			{ ...credit, refund: { method: 'cash' as const, amountInCents: 6000 } },
			{ ...change, paidWith: { method: 'cash' as const, place: null } },
			{ ...BOTH, creditIssued: true }
		);
		expect(cash.note?.body).toMatch(/^Δώστε 60,00\u00a0€ στον ασθενή σε μετρητά\./u);
		expect(rowOf(cash, 'credit-of')?.line).toBe(eur('Επιστροφή: Μετρητά 60,00 €'));
	});

	it('D-W64-34 (negative): no green note without the navigation’s memory (a reload, a link), on a document that is no credit note, or when something is not done (the AADE refused it: that note first)', () => {
		const credit = { kind: 'credit' as const, myDataType: '11.4', creditOf: CREDIT_OF };
		expect(pageOf(credit).note).toBeNull();
		expect(pageOf({}, {}, { ...BOTH, creditIssued: true }).note).toBeNull();
		expect(
			pageOf(
				credit,
				{ transmission: { state: 'rejected', mark: null, qrUrl: null, rejection: 'invalid-data' } },
				{ ...BOTH, creditIssued: true }
			).note?.id
		).toBe('rejected');
	});
});

/*
 * 🔴 w64-w3b · D-W64-3B (the orchestrator's decision on finding Α-1 of w64-w3): the credit note 132 just issued with
 * «Εκτύπωση» prints as a sale's receipt — its 131 takes 115's row «μόλις εκδόθηκε» for «Στον ασθενή» (its words and its
 * buttons), with the green «Εκδόθηκε»; any later opening is 131 as always.
 */
describe('🔴 w64-w3b D-W64-3B · the credit note’s send right after 132 (wave 6.4, card w64-w3b)', () => {
	const CREDIT_OF = { documentId: doneId(0x81), code: 'ΑΠΥ-Α', number: 127 };
	const credit = { kind: 'credit' as const, myDataType: '11.4', creditOf: CREDIT_OF };
	/** The issuance's browser print on this browser's station, waiting for «Εκτύπωση» (115's `browserPrint`). */
	const waiting = {
		series: { name: 'Πιστωτικά', code: 'ΠΣΛ-Α', number: 4 },
		delivery: {
			method: 'PRINT' as const,
			status: 'pending' as const,
			doneAt: null,
			recipientMasked: null,
			printerName: null,
			stationName: 'edoctor web',
			jobId: DONE_JOB,
			failure: null,
			copy: false,
			takenAt: null,
			stationId: DONE_BROWSER_STATION,
			createdAt: at('15:08'),
			printKind: 'browser' as const
		}
	};
	const fresh: TillDocumentContext = {
		...BOTH,
		creditIssued: true,
		send: { ownStationId: DONE_BROWSER_STATION, printedHereFor: null }
	};

	it('🔴 w64-w3b D-W64-3B: right after 132 — «Στον ασθενή» is 115’s «Εκτύπωση από τον browser» with «Εκτύπωση», beside the green «Εκδόθηκε»', () => {
		const page = pageOf(
			{ ...credit, deliveries: [send({ status: 'pending', stationKind: 'browser' })] },
			waiting,
			fresh
		);
		expect(page.note?.id).toBe('credit-issued');
		expect(page.issuedSend).toMatchObject({
			id: 'patient',
			title: 'Εκτύπωση από τον browser',
			line: 'Ανοίγει το παράθυρο εκτύπωσης του υπολογιστή.',
			action: 'print'
		});
		expect(rowOf(page, 'patient')).toEqual({
			id: 'patient',
			label: 'Στον ασθενή',
			title: 'Εκτύπωση από τον browser',
			line: 'Ανοίγει το παράθυρο εκτύπωσης του υπολογιστή.',
			sends: [],
			link: null
		});
		// An SMS of the issuance: 115's words, no button while it goes.
		const sms = pageOf(
			credit,
			{
				...waiting,
				delivery: {
					...waiting.delivery,
					method: 'SMS' as const,
					status: 'done' as const,
					doneAt: at('15:09'),
					recipientMasked: DONE_MOBILE,
					stationName: null,
					jobId: null,
					printKind: null
				}
			},
			fresh
		);
		expect(sms.issuedSend).toMatchObject({ title: `SMS στο ${DONE_MOBILE}`, action: null });
	});

	it('D-W64-3B (negative): any other opening of 131 — no memory (a reload, a link), a document that is no credit note — keeps 131’s sends, no 115 row', () => {
		const later = pageOf(
			{ ...credit, deliveries: [send({ status: 'pending', stationKind: 'browser' })] },
			waiting,
			{ ...BOTH, send: fresh.send }
		);
		expect(later.issuedSend).toBeNull();
		expect(rowOf(later, 'patient')?.sends.length).toBe(1);
		expect(pageOf({}, waiting, fresh).issuedSend).toBeNull();
	});
});

describe('🔴 screen 131 with 134 «Διόρθωση απορριφθέντος» (wave 6.4, card w64-w5; D-W64-54 · 58 · 5A · 5B)', () => {
	const rejected = {
		state: 'rejected' as const,
		mark: null,
		qrUrl: null,
		rejection: 'card-payment-missing' as const
	};
	const refusal = {
		reason: 'card-not-found' as const,
		suggested: 'restore' as const,
		corrections: ['restore' as const, 'issue-date' as const],
		cancel: { cardPaidInCents: 9000 },
		// Widened by w64-w5c (D-W64-5D): no MARK on record.
		mark: null
	};

	it('D-W64-58: the reason by its category — the note «Δεν βρήκε την πληρωμή με κάρτα. Η απόδειξη μετρά στο ταμείο· …», the row «ΑΑΔΕ» «Δεν τη δέχτηκε η ΑΑΔΕ · δεν βρήκε την πληρωμή με κάρτα» (130’s words), never the provider’s', () => {
		const page = pageOf({ actions: ['correct'], rejection: refusal }, { transmission: rejected });
		expect(page.note?.body).toBe(
			'Δεν βρήκε την πληρωμή με κάρτα. Η απόδειξη μετρά στο ταμείο· διορθώνεται χωρίς νέα πληρωμή.'
		);
		expect(rowOf(page, 'aade')).toMatchObject({
			title: 'Δεν τη δέχτηκε η ΑΑΔΕ · δεν βρήκε την πληρωμή με κάρτα',
			line: null
		});
	});

	it('D-W64-5A · D-W64-5B (U-324): «Διόρθωση» ⇒ 134 only with the server’s CORRECT and a licence that did not end (Δ: none); with a MARK (D-W64-56) the server offers none — none drawn', () => {
		const strong = pageOf({ actions: ['correct'], rejection: refusal }, { transmission: rejected });
		expect(strong.note?.action).toEqual({
			label: 'Διόρθωση',
			link: { to: 'fix', documentId: sampleIssued().id },
			strong: true
		});
		const ended = pageOf(
			{ actions: ['correct'], rejection: refusal },
			{ transmission: rejected },
			{ ...BOTH, readOnly: true }
		);
		expect(ended.note?.action).toBeNull();
		const marked = pageOf(
			{ actions: [], rejection: { ...refusal, suggested: null, corrections: [], cancel: null } },
			{ transmission: rejected }
		);
		expect(marked.note?.action).toBeNull();
		// The till's licence alone (Β) corrects as Γ: the marketplace has no say in it.
		const till = pageOf(
			{ actions: ['correct'], rejection: refusal },
			{ transmission: rejected },
			{ ...BOTH, marketplace: false }
		);
		expect(till.note?.action?.link).toEqual({ to: 'fix', documentId: sampleIssued().id });
	});

	it('🔴 w64-w5c · D-W64-5D: refused WITH a MARK — the note keeps the reason’s sentence and says the MARK stops any correction or send from here (never «διορθώνεται χωρίς νέα πληρωμή»), no «Διόρθωση»; an invoice’s own words', () => {
		const marked = {
			...refusal,
			suggested: null,
			corrections: [],
			cancel: null,
			mark: '400000000134505'
		};
		const page = pageOf({ actions: [], rejection: marked }, { transmission: rejected });
		expect(page.note).toMatchObject({
			id: 'rejected',
			body: "Δεν βρήκε την πληρωμή με κάρτα. Η απόδειξη έχει ήδη MARK, γι' αυτό δεν διορθώνεται ούτε ξαναστέλνεται από εδώ.",
			action: null
		});
		expect(page.note?.body).not.toContain('χωρίς νέα πληρωμή');
		const invoiced = pageOf(
			{ actions: [], rejection: marked, kind: 'invoice' },
			{ transmission: rejected }
		);
		expect(invoiced.note?.body).toBe(
			"Δεν βρήκε την πληρωμή με κάρτα. Το τιμολόγιο έχει ήδη MARK, γι' αυτό δεν διορθώνεται ούτε ξαναστέλνεται από εδώ."
		);
	});

	it('🔴 w64-w5e · D-W64-5E (live: Δ ΑΠΥ-Δ 1): refused with an ended licence — the note keeps the reason’s sentence, its second «Με άδεια που έληξε δεν διορθώνεται· μετά την ανανέωση, διορθώνεται από εδώ.» (never «διορθώνεται χωρίς νέα πληρωμή»), the same for an invoice, no «Διόρθωση»; a MARK’s words come first', () => {
		const ENDED = { ...BOTH, readOnly: true };
		const SENTENCE =
			'Δεν βρήκε την πληρωμή με κάρτα. Με άδεια που έληξε δεν διορθώνεται· μετά την ανανέωση, διορθώνεται από εδώ.';
		const page = pageOf({ actions: [], rejection: refusal }, { transmission: rejected }, ENDED);
		expect(page.note).toMatchObject({ id: 'rejected', body: SENTENCE, action: null });
		expect(page.note?.body).not.toContain('χωρίς νέα πληρωμή');
		expect(
			pageOf(
				{ actions: [], rejection: refusal, kind: 'invoice' },
				{ transmission: rejected },
				ENDED
			).note?.body
		).toBe(SENTENCE);
		expect(
			pageOf({ actions: [], rejection: refusal }, { transmission: rejected }, ENDED, 'en').note
				?.body
		).toContain(
			'With a licence that expired it is not corrected; after the renewal, it is corrected from here.'
		);
		const marked = pageOf(
			{ actions: [], rejection: { ...refusal, mark: '400000000134505' } },
			{ transmission: rejected },
			ENDED
		);
		expect(marked.note?.body).toContain('Η απόδειξη έχει ήδη MARK');
		expect(marked.note?.body).not.toContain('Με άδεια που έληξε');
		// An active licence: as before.
		expect(
			pageOf({ actions: ['correct'], rejection: refusal }, { transmission: rejected }).note?.body
		).toContain('Η απόδειξη μετρά στο ταμείο· διορθώνεται χωρίς νέα πληρωμή.');
	});

	it('D-W64-54: after 134 — green «Διορθώθηκε και ξαναστάλθηκε» with what changed and what the server does once the AADE takes it; ΑΑΔΕ «Διαβιβάζεται…» «Διορθώθηκε σήμερα 15:09 και ξαναστάλθηκε. …»', () => {
		const sending = {
			transmission: {
				state: 'transmitting' as const,
				mark: null,
				qrUrl: null,
				rejection: null
			},
			pollMs: 2000
		};
		const facts = {
			corrections: [{ correction: 'issue-date' as const, at: at('15:09') }],
			history: [
				line('issued', at('15:08')),
				line('rejected', at('15:08')),
				line('corrected', at('15:09'))
			],
			deliveries: [send({ stationName: 'Sunmi V3H' })]
		};
		const page = pageOf(
			facts,
			{ ...sending, issuedAt: Date.parse('2026-11-13T13:08:00.000Z') },
			{
				...BOTH,
				fixed: { correction: 'issue-date' }
			}
		);
		expect(page.note).toEqual({
			id: 'fixed',
			tone: 'done',
			title: 'Διορθώθηκε και ξαναστάλθηκε',
			body: 'Η ημερομηνία έγινε Παρασκευή 13 Νοεμβρίου. Θα δείτε εδώ όταν τη δεχτεί η ΑΑΔΕ. Η διορθωμένη απόδειξη τυπώνεται ξανά στη συσκευή «Sunmi V3H» μόλις τη δεχτεί.',
			action: null
		});
		expect(rowOf(page, 'aade')).toMatchObject({
			title: 'Διαβιβάζεται…',
			line: 'Διορθώθηκε σήμερα 15:09 και ξαναστάλθηκε. Συνήθως σε λίγα δευτερόλεπτα.'
		});
		expect(page.history.map((entry) => entry.text)).toContain('Διορθώθηκε: ημερομηνία 13/11/2026');
		const restored = pageOf(facts, sending, { ...BOTH, fixed: { correction: 'restore' } });
		expect(restored.note?.body).toBe(
			'Ξαναστάλθηκε όπως είναι. Θα δείτε εδώ όταν τη δεχτεί η ΑΑΔΕ.'
		);
		const numbered = pageOf(facts, sending, {
			...BOTH,
			fixed: { correction: 'series-number', from: 'ΑΠΥ-Α 125' }
		});
		expect(numbered.note?.body).toMatch(
			/^Πήρε τον αριθμό ΑΠΥ-Α 129 \(ο ΑΠΥ-Α 125 δεν ξαναχρησιμοποιείται\)\. /u
		);
	});

	it('D-W64-54 (negative): no memory, no green note; refused again, the refusal wins over the memory; a correction before the latest refusal is no «Διορθώθηκε … ξαναστάλθηκε» in the row', () => {
		expect(pageOf({}).note).toBeNull();
		const again = pageOf(
			{ actions: ['correct'], rejection: refusal },
			{ transmission: rejected },
			{ ...BOTH, fixed: { correction: 'restore' } }
		);
		expect(again.note?.id).toBe('rejected');
		const old = pageOf(
			{
				corrections: [{ correction: 'restore', at: at('15:08') }],
				history: [line('corrected', at('15:08')), line('rejected', at('15:09'))]
			},
			{ transmission: { state: 'transmitting', mark: null, qrUrl: null, rejection: null } }
		);
		expect(rowOf(old, 'aade')?.line).toBe('Συνήθως σε λίγα δευτερόλεπτα.');
	});

	it('D-W64-54: «Ιστορικό» names each correction by the server’s `corrections` at the same instant — the value only on the latest of its kind; «Ξαναστάλθηκε όπως είναι»; none named «Διορθώθηκε»', () => {
		const page = pageOf(
			{
				corrections: [
					{ correction: 'restore', at: at('15:09') },
					{ correction: 'series-number', at: at('15:10') },
					{ correction: 'series-number', at: at('15:11') },
					{ correction: 'counterpart', at: at('15:12') }
				],
				history: [
					line('corrected', at('15:09')),
					line('corrected', at('15:10')),
					line('corrected', at('15:11')),
					line('corrected', at('15:12')),
					line('corrected', at('15:13'))
				]
			},
			{ customerName: 'Γυμναστήριο Κίνηση Ο.Ε.' }
		);
		expect(page.history.map((entry) => entry.text)).toEqual([
			'Ξαναστάλθηκε όπως είναι',
			'Διορθώθηκε: αριθμός',
			'Διορθώθηκε: αριθμός ΑΠΥ-Α 129',
			'Διορθώθηκε: πελάτης Γυμναστήριο Κίνηση Ο.Ε.',
			'Διορθώθηκε'
		]);
	});
});
