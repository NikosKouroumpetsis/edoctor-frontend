import { describe, expect, it } from 'vitest';
import type { TillCreditPreview } from '$modules/till/api/credit';
import type { TillDocumentFacts, TillSaleIssued } from '$modules/till/api/issued';
import { tillDocumentPage } from '$modules/till/lib/document';
import {
	DONE_EMAIL,
	DONE_MOBILE,
	doneId,
	sampleDocument,
	sampleIssued
} from '$modules/till/lib/sale-done/done.sample';
import {
	TILL_CREDIT_EMPTY_DRAFT,
	tillCreditCardWay,
	tillCreditKey,
	tillCreditMoney,
	tillCreditLeaves,
	tillCreditPage,
	tillCreditPlan,
	type TillCreditDraft,
	type TillCreditWays
} from './index';

/*
 * Wave 6.4 · screen 132 «Πιστωτικό» in words (card w64-w3; D-W64-31 … 3A; `docs.js` `crBody`, `?c32=…`): 115's samples
 * (ΑΠΥ-Α 129 of 90,00 €, 15:08 Athens on Sunday 6 December 2026) and the preview as `w64-b3` §7 answers it — synthetic
 * names, ids tied to nobody, masked recipients.
 */

// An amount as the locale writes it: the space before «€» is a no-break one.
const eur = (words: string) => words.replace(/ €/gu, ' €');
const STATION = doneId(0xe9);

/** The preview of a receipt in cash (`w64-b3` §7 «Γ, ΑΠΥ 4»): allowed, ΠΣΛ-Α 4, cash, printed, no notice. */
function preview(change: Partial<TillCreditPreview> = {}): TillCreditPreview {
	return {
		allowed: true,
		reason: null,
		kind: 'retail',
		series: { code: 'ΠΣΛ-Α', nextNumber: 4 },
		ways: [{ method: 'cash', provider: null, place: null, available: true, unavailable: null }],
		delivery: { method: 'PRINT', recipientMasked: null },
		notices: { notTransmitted: false, busy: null },
		...change
	};
}
const issuedOf = (change: Partial<TillSaleIssued> = {}, facts: Partial<TillDocumentFacts> = {}) =>
	sampleIssued({ ...change, document: sampleDocument(facts) });
const draftOf = (change: Partial<TillCreditDraft> = {}): TillCreditDraft => ({
	...TILL_CREDIT_EMPTY_DRAFT,
	...change
});
/**
 * 🔴 D-W64-3C: the doctor keeps SMS and Email open (screen 128), unless a test says otherwise; 🔴 w64-w3d F4: eDoctor sends
 * the SMS from 239 units (`receiptSms`).
 */
const OPEN: TillCreditWays = { sms: true, email: true, smsUnitsLeft: 239 };
const pageOf = (
	issued: TillSaleIssued = issuedOf(),
	view: TillCreditPreview = preview(),
	draft: TillCreditDraft = draftOf(),
	locale: 'el' | 'en' = 'el',
	open: TillCreditWays = OPEN
) => tillCreditPage(issued, view, open, draft, locale);
const rows = (
	list: { id: string; name: string; line: string | null; chosen: boolean; off: boolean }[]
) => list.map(({ id, line, chosen, off }) => [id, line, chosen, off]);

describe('🔴 screen 132 «Πιστωτικό» in words (wave 6.4, card w64-w3; D-W64-31 … 3A)', () => {
	it('🔴 D-W64-39 (`c32=127`, `w-1440-cash.png`): «Πιστωτικά λιανικής · ΠΣΛ-Α 4», «Πιστωτικό», the amount below 0, «Τι ακυρώνει», «Μετρητά», 112’s ways, the number it takes, «Επιστροφή» with «Έκδοση πιστωτικού»', () => {
		const page = pageOf();
		expect(page.eyebrow).toBe('Πιστωτικά λιανικής · ΠΣΛ-Α');
		expect(page.number).toBe('4');
		expect(page.title).toBe('Πιστωτικό');
		// Rewritten by D-W64-8C · Ε4 (w64-w8c): one minus, U+2212, as the app and the prototype (before: `Intl`'s hyphen).
		expect(page.amount).toBe(eur('−90,00 €'));
		expect(page.lead).toBe('Ακυρώνει ολόκληρη την ΑΠΥ-Α 129 · Ιδιώτης');
		expect(page.notice).toBeNull();
		// Rewritten by w64-w3c F1: a line says its VAT as 131 writes it (one rule).
		expect(page.lines).toEqual([
			{
				description: 'Επίσκεψη',
				line: eur('1 × 90,00 € · Χωρίς ΦΠΑ (άρθρο 22)'),
				amount: eur('90,00 €')
			}
		]);
		expect(page.linesFoot).toBe(
			'Ολόκληρη η ΑΠΥ-Α 129 της Κυριακή 6 Δεκεμβρίου, 15:08. Μένει στα βιβλία· μαζί με το πιστωτικό μηδενίζει.'
		);
		expect(page.ways.map(({ name, line, chosen }) => [name, line, chosen])).toEqual([
			['Μετρητά', 'Πληρώθηκε με μετρητά· τα δίνετε εσείς από το ταμείο.', true]
		]);
		expect(rows(page.deliveries)).toEqual([
			['PRINT', 'Από τον browser, στον εκτυπωτή του υπολογιστή.', true, false],
			['SMS', 'Σε κινητό που γράφετε · μένουν 239 SMS', false, false],
			['EMAIL', 'Σε email που γράφετε.', false, false]
		]);
		expect(page.field).toBeNull();
		expect(page.foot).toBe(
			'Το πιστωτικό παίρνει τον αριθμό ΠΣΛ-Α 4 μόλις εκδοθεί και διαβιβάζεται συνδεδεμένο με την ΑΠΥ-Α 129.'
		);
		expect(page.total).toBe(eur('90,00 €'));
		expect(page.way).toBe('Μετρητά');
		expect(page.action).toEqual({ label: 'Έκδοση πιστωτικού', short: 'Έκδοση', disabled: false });
		expect(page.reason).toBeNull();
		expect(page.barReason).toBeNull();
		// The customer by its name when the server names one (Γ); English its own words.
		expect(pageOf(issuedOf({ customerName: 'Σοφία Ρήγα' })).lead).toBe(
			'Ακυρώνει ολόκληρη την ΑΠΥ-Α 129 · Σοφία Ρήγα'
		);
		const english = pageOf(issuedOf(), preview(), draftOf(), 'en');
		expect([english.eyebrow, english.title, english.action.label]).toEqual([
			'Retail credit notes · ΠΣΛ-Α',
			'Credit note',
			'Issue credit note'
		]);
	});

	// Rewritten by D-W64-47 (card w64-w4, screen 133): «132 pays back in cash alone; the card and IRIS read, never drawn
	// (they come with 133)» — 133 is here: the card / IRIS are drawn first and chosen, «Μετρητά» one below.
	// Rewritten by w64-w4e W-F2 (D-W62-CD): a device / terminal inside a sentence is «στη συσκευή «…»» / «του τερματικού «…»».
	it('🔴 D-W64-31 · D-W64-47 (`c32=128`, the card of Viva): «Στην κάρτα» first and chosen — «Viva · ανοίγει στη συσκευή «Sunmi V3H», όπου πληρώθηκε. Ο ασθενής ακουμπά την ίδια κάρτα.»; «Μετρητά» one below «Τα δίνετε εσείς από το ταμείο.»; any other way «Μετρητά» alone', () => {
		const card = issuedOf({
			paidWith: {
				method: 'pos',
				place: { kind: 'target-device', name: 'Sunmi V3H', provider: 'viva' }
			}
		});
		const ways: TillCreditPreview['ways'] = [
			{
				method: 'pos',
				provider: 'viva',
				place: { kind: 'target-device', id: STATION, name: 'Sunmi V3H', provider: 'viva' },
				available: true,
				unavailable: null
			},
			{ method: 'cash', provider: null, place: null, available: true, unavailable: null }
		];
		const page = pageOf(card, preview({ ways }));
		expect(page.ways.map(({ id, name, line, chosen }) => [id, name, line, chosen])).toEqual([
			[
				'card',
				'Στην κάρτα',
				'Viva · ανοίγει στη συσκευή «Sunmi V3H», όπου πληρώθηκε. Ο ασθενής ακουμπά την ίδια κάρτα.',
				true
			],
			['cash', 'Μετρητά', 'Τα δίνετε εσείς από το ταμείο.', false]
		]);
		expect(page.way).toBe('Κάρτα · Viva');
		expect(page.barWay).toBe('Στην κάρτα');
		expect(page.action.label).toBe(eur('Επιστροφή 90,00 € στην κάρτα'));
		expect(page.action.short).toBe('Επιστροφή');
		expect(page.waysFoot).toBeNull();
		// IRIS (no card way of the server) and another way name only «Μετρητά» («Πληρώθηκε με κατάθεση σε λογαριασμό· …»).
		expect(pageOf(issuedOf({ paidWith: { method: 'iris', place: null } })).ways[0].line).toBe(
			'Τα δίνετε εσείς από το ταμείο.'
		);
		expect(pageOf(issuedOf({ paidWith: { method: 'deposit', place: null } })).ways[0].line).toBe(
			'Πληρώθηκε με κατάθεση σε λογαριασμό· τα δίνετε εσείς από το ταμείο.'
		);
	});

	it('🔴 D-W64-39 (`c32=c14`, the invoice): «Πιστωτικά τιμολογίων · ΠΤΥ-Α 3», «Πιστωτικό τιμολόγιο», «ολόκληρο το ΤΠΥ-Α 14», the email of the customer by default (masked, nothing to type)', () => {
		const invoice = issuedOf(
			{
				series: { name: 'Τιμολόγια', code: 'ΤΠΥ-Α', number: 14 },
				customerName: 'Φαρμακευτική Αττικής Α.Ε.',
				business: true
			},
			{ kind: 'invoice', myDataType: '2.1' }
		);
		const page = pageOf(
			invoice,
			preview({
				kind: 'invoice',
				series: { code: 'ΠΤΥ-Α', nextNumber: 3 },
				delivery: { method: 'EMAIL', recipientMasked: DONE_EMAIL }
			})
		);
		expect([page.eyebrow, page.number, page.title]).toEqual([
			'Πιστωτικά τιμολογίων · ΠΤΥ-Α',
			'3',
			'Πιστωτικό τιμολόγιο'
		]);
		expect(page.lead).toBe('Ακυρώνει ολόκληρο το ΤΠΥ-Α 14 · Φαρμακευτική Αττικής Α.Ε.');
		expect(page.linesFoot).toMatch(/^Ολόκληρο το ΤΠΥ-Α 14 της /u);
		expect(page.foot).toBe(
			'Το πιστωτικό παίρνει τον αριθμό ΠΤΥ-Α 3 μόλις εκδοθεί και διαβιβάζεται συνδεδεμένο με το ΤΠΥ-Α 14.'
		);
		expect(rows(page.deliveries)[2]).toEqual([
			'EMAIL',
			`Στο email του πελάτη: ${DONE_EMAIL}`,
			true,
			false
		]);
		expect(page.field).toBeNull();
	});

	// Rewritten by D-W64-47 (card w64-w4, screen 133): «no «Δείτε την επιστροφή» until 133» — 133 is here: the busy series'
	// notice opens it (its payment's id); the deferred one has no button.
	it('🔴 D-W64-39 · D-W64-47 (`c32=124` · `q32=busy`): ONE notice — the deferred original (the band, no button), the busy series first (warm, the button locked, «Δείτε την επιστροφή» ⇒ 133 of its payment)', () => {
		const deferred = pageOf(issuedOf(), preview({ notices: { notTransmitted: true, busy: null } }));
		expect(deferred.notice).toEqual({
			id: 'deferred',
			tone: 'neutral',
			title: 'Η ΑΠΥ-Α 129 δεν έχει διαβιβαστεί ακόμη',
			body: 'Το πιστωτικό εκδίδεται τώρα και διαβιβάζεται αμέσως μετά από αυτήν.',
			action: null
		});
		expect(deferred.action.disabled).toBe(false);
		const busy = pageOf(
			issuedOf(),
			preview({ notices: { notTransmitted: true, busy: { attemptId: doneId(0xa3) } } })
		);
		expect(busy.notice).toEqual({
			id: 'busy',
			tone: 'warm',
			title: 'Η σειρά πιστωτικών είναι πιασμένη',
			body: 'Μια επιστροφή με κάρτα σε αυτή τη σειρά δεν έχει τελειώσει. Μόλις τελειώσει, το πιστωτικό εκδίδεται κανονικά.',
			action: { label: 'Δείτε την επιστροφή', attemptId: doneId(0xa3) }
		});
		expect(busy.action.disabled).toBe(true);
		expect(busy.barReason).toBeNull();
		// A busy series without the server's payment: the notice alone, no button towards nothing (D-W61-08).
		expect(
			pageOf(issuedOf(), preview({ notices: { notTransmitted: false, busy: { attemptId: null } } }))
				.notice?.action
		).toBeNull();
	});

	it('🔴 D-W64-32 (`NO_CREDIT_SERIES`): an office without a credit series of the kind — the page stays, «Έκδοση πιστωτικού» locked with why', () => {
		const page = pageOf(
			issuedOf(),
			preview({ allowed: false, reason: 'no-credit-series', series: null })
		);
		expect(page.action.disabled).toBe(true);
		expect(page.reason).toBe(
			'Το ιατρείο δεν έχει σειρά πιστωτικών. Προσθέστε μία στις «Σειρές παραστατικών».'
		);
		expect(page.barReason).toBe('Λείπει η σειρά');
		expect(page.number).toBe('');
		expect(page.foot).toBe('');
	});

	it('🔴 D-W64-39 · U-169: the server’s default way — SMS to the mobile it masked with the SMS left (none counted: the mobile alone); none left ⇒ «Εκτύπωση», SMS unavailable', () => {
		const sms = preview({ delivery: { method: 'SMS', recipientMasked: DONE_MOBILE } });
		expect(rows(pageOf(issuedOf(), sms).deliveries)[1]).toEqual([
			'SMS',
			`Στο κινητό του ασθενή: ${DONE_MOBILE} · μένουν 239 SMS`,
			true,
			false
		]);
		expect(pageOf(issuedOf(), sms).field).toBeNull();
		// Rewritten by w64-w3d F4: the units are `receiptSms`'s (112's source), never the issued receipt's.
		expect(
			rows(
				pageOf(issuedOf(), sms, draftOf(), 'el', { ...OPEN, smsUnitsLeft: null }).deliveries
			)[1][1]
		).toBe(`Στο κινητό του ασθενή: ${DONE_MOBILE}`);
		const none = pageOf(issuedOf(), sms, draftOf(), 'el', { ...OPEN, smsUnitsLeft: 0 });
		expect(rows(none.deliveries).map(([id, , chosen, off]) => [id, chosen, off])).toEqual([
			['PRINT', true, false],
			['SMS', false, true],
			['EMAIL', false, false]
		]);
		// A retail receipt emailed: the patient's email (an invoice's says «του πελάτη»).
		const mail = preview({ delivery: { method: 'EMAIL', recipientMasked: DONE_EMAIL } });
		expect(rows(pageOf(issuedOf(), mail).deliveries)[2][1]).toBe(
			`Στο email του ασθενή: ${DONE_EMAIL}`
		);
	});

	it('🔴 D-W62-BB · BC (112’s fields): a way to a recipient the server keeps none of asks for one — its error only once the issue was tried', () => {
		expect(pageOf(issuedOf(), preview(), draftOf({ delivery: 'SMS' })).field).toEqual({
			kind: 'sms',
			error: null
		});
		expect(
			pageOf(issuedOf(), preview(), draftOf({ delivery: 'SMS', sms: '210', tried: true })).field
		).toEqual({ kind: 'sms', error: 'Γράψτε ένα ελληνικό κινητό, π.χ. 69…' });
		expect(
			pageOf(issuedOf(), preview(), draftOf({ delivery: 'SMS', sms: '69 1234 5678', tried: true }))
				.field
		).toEqual({ kind: 'sms', error: null });
		expect(
			pageOf(issuedOf(), preview(), draftOf({ delivery: 'EMAIL', email: 'x@', tried: true })).field
		).toEqual({ kind: 'email', error: 'Γράψτε ένα σωστό email.' });
	});

	it('🔴 D-W64-3A · D-W64-35 · D-W64-32: the ONE refund of a press — cash (the body’s), the way with a recipient typed now, this browser’s station, never a series; nothing while a recipient is wrong or nothing may be issued', () => {
		expect(tillCreditPlan(issuedOf(), preview(), OPEN, draftOf(), STATION)).toEqual({
			delivery: 'PRINT',
			printStationId: STATION
		});
		expect(tillCreditPlan(issuedOf(), preview(), OPEN, draftOf(), null)).toEqual({
			delivery: 'PRINT'
		});
		expect(
			tillCreditPlan(
				issuedOf(),
				preview(),
				OPEN,
				draftOf({ delivery: 'SMS', sms: '69 1234 5678' }),
				null
			)
		).toEqual({ delivery: 'SMS', phone: '6912345678' });
		expect(
			tillCreditPlan(
				issuedOf(),
				preview(),
				OPEN,
				draftOf({ delivery: 'EMAIL', email: ' Eleni@Example.Test ' }),
				null
			)
		).toEqual({ delivery: 'EMAIL', email: 'Eleni@Example.Test' });
		// The recipient the server keeps is never typed again.
		expect(
			tillCreditPlan(
				issuedOf(),
				preview({ delivery: { method: 'SMS', recipientMasked: DONE_MOBILE } }),
				OPEN,
				draftOf({ sms: '6900000000' }),
				null
			)
		).toEqual({ delivery: 'SMS' });
		// Negative: a wrong recipient, a busy series, a document that takes none.
		expect(
			tillCreditPlan(issuedOf(), preview(), OPEN, draftOf({ delivery: 'SMS', sms: '210' }), null)
		).toBeNull();
		expect(
			tillCreditPlan(issuedOf(), preview(), OPEN, draftOf({ delivery: 'EMAIL', email: 'x' }), null)
		).toBeNull();
		expect(
			tillCreditPlan(
				issuedOf(),
				preview({ notices: { notTransmitted: false, busy: { attemptId: null } } }),
				OPEN,
				draftOf(),
				null
			)
		).toBeNull();
		expect(
			tillCreditPlan(
				issuedOf(),
				preview({ allowed: false, reason: 'already-credited' }),
				OPEN,
				draftOf(),
				null
			)
		).toBeNull();
	});

	it('🔴 D-W64-3A: the reservation key of ONE credit note — the document’s id and a random one, the shape `http` takes', () => {
		const key = tillCreditKey(doneId(0xdd), doneId(0x99));
		expect(key).toBe(`till-credit:${doneId(0xdd)}:${doneId(0x99)}`);
		expect(key).toMatch(/^[A-Za-z0-9:._-]{8,128}$/u);
	});

	// 🔴 D-W64-36 (table) · U-245.7: Δ (an ended licence) never stays on 132; a document that takes no credit note leaves
	// for its 131 (which says why); a series missing stays (its reason under the button).
	it.each([
		['Γ / Β, allowed', false, preview(), false],
		['Δ, an ended licence', true, preview(), true],
		[
			'Δ, the server’s LICENCE_NOT_ACTIVE',
			false,
			preview({ allowed: false, reason: 'licence-not-active' }),
			true
		],
		['not completed', false, preview({ allowed: false, reason: 'not-completed' }), true],
		['a credit note', false, preview({ allowed: false, reason: 'credit-note' }), true],
		['credited already', false, preview({ allowed: false, reason: 'already-credited' }), true],
		['no credit series', false, preview({ allowed: false, reason: 'no-credit-series' }), false]
	] as const)('🔴 D-W64-36 (table) · %s', (_name, readOnly, view, leaves) => {
		expect(tillCreditLeaves(view, readOnly)).toBe(leaves);
	});
});

/*
 * 🔴 w64-w3b · D-W64-3C (D-W63-52, the orchestrator's decision on finding Α-2 of w64-w3): the ways of 132 are the ones the
 * doctor keeps open (112's source); the server's default only when it is among them, else the first open one.
 */
describe('🔴 w64-w3b D-W64-3C · the doctor’s open ways on 132 (wave 6.4, card w64-w3b)', () => {
	const ids = (open: TillCreditWays, view = preview(), draft = draftOf()) =>
		pageOf(issuedOf(), view, draft, 'el', open).deliveries.map(({ id, chosen }) => [id, chosen]);

	it('🔴 w64-w3b D-W64-3C: SMS and Email only while open — «Εκτύπωση» always there', () => {
		expect(ids({ sms: true, email: true, smsUnitsLeft: 239 })).toEqual([
			['PRINT', true],
			['SMS', false],
			['EMAIL', false]
		]);
		expect(ids({ sms: false, email: true, smsUnitsLeft: 239 })).toEqual([
			['PRINT', true],
			['EMAIL', false]
		]);
		expect(ids({ sms: true, email: false, smsUnitsLeft: 239 })).toEqual([
			['PRINT', true],
			['SMS', false]
		]);
		expect(ids({ sms: false, email: false, smsUnitsLeft: 239 })).toEqual([['PRINT', true]]);
	});

	it('🔴 w64-w3b D-W64-3C: the server’s default only when open — a closed one gives the first open way; a way picked and then closed too', () => {
		const email = preview({ delivery: { method: 'EMAIL', recipientMasked: DONE_EMAIL } });
		expect(ids({ sms: true, email: true, smsUnitsLeft: 239 }, email)).toEqual([
			['PRINT', false],
			['SMS', false],
			['EMAIL', true]
		]);
		expect(ids({ sms: true, email: false, smsUnitsLeft: 239 }, email)).toEqual([
			['PRINT', true],
			['SMS', false]
		]);
		const sms = preview({ delivery: { method: 'SMS', recipientMasked: DONE_MOBILE } });
		expect(ids({ sms: false, email: true, smsUnitsLeft: 239 }, sms)).toEqual([
			['PRINT', true],
			['EMAIL', false]
		]);
		expect(
			ids({ sms: false, email: true, smsUnitsLeft: 239 }, preview(), draftOf({ delivery: 'SMS' }))
		).toEqual([
			['PRINT', true],
			['EMAIL', false]
		]);
		// What is sent follows: a closed default is never sent.
		expect(
			tillCreditPlan(
				issuedOf(),
				email,
				{ sms: true, email: false, smsUnitsLeft: 239 },
				draftOf(),
				null
			)
		).toEqual({
			delivery: 'PRINT'
		});
		expect(tillCreditPlan(issuedOf(), email, OPEN, draftOf(), null)).toEqual({ delivery: 'EMAIL' });
	});
});

/*
 * 🔴 w64-w3c F1 (the orchestrator's live check of 132, `w3-c-busy-402.png`): a line with VAT read «Ιατρική επίσκεψη 49,60 €»
 * under «1 × 40,00 €» — the 49,60 unexplained. «Τι ακυρώνει» writes each line by 131's ONE rule of «Τι γράφει».
 */
describe('🔴 w64-w3c F1 · «Τι ακυρώνει» says each line’s VAT as 131 (wave 6.4, card w64-w3c)', () => {
	it('🔴 w64-w3c F1: «1 × 40,00 € · ΦΠΑ 24 %» beside 49,60 €, «… · Χωρίς ΦΠΑ (άρθρο 22)», «… · Χωρίς ΦΠΑ» — word for word 131’s lines', () => {
		const lines: TillDocumentFacts['lines'] = [
			{
				description: 'Ιατρική επίσκεψη',
				quantity: 1,
				unitInCents: 4000,
				vatRate: 24,
				exemption: null,
				totalInCents: 4960
			},
			{
				description: 'Επίσκεψη',
				quantity: 2,
				unitInCents: 3000,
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
			}
		];
		const issued = issuedOf({ amountInCents: 11_960 }, { lines });
		const page = pageOf(issued);
		expect(page.lines).toEqual([
			{
				description: 'Ιατρική επίσκεψη',
				line: eur('1 × 40,00 € · ΦΠΑ 24 %'),
				amount: eur('49,60 €')
			},
			{
				description: 'Επίσκεψη',
				line: eur('2 × 30,00 € · Χωρίς ΦΠΑ (άρθρο 22)'),
				amount: eur('60,00 €')
			},
			{ description: 'Βεβαίωση', line: eur('1 × 10,00 € · Χωρίς ΦΠΑ'), amount: eur('10,00 €') }
		]);
		const of131 = tillDocumentPage(
			issued,
			{ offices: [], readOnly: false, marketplace: true },
			'el'
		).lines.map((line) => line.line);
		expect(page.lines.map((line) => line.line)).toEqual(of131);
	});
});

/*
 * 🔴 w64-w3d F4 (the orchestrator's comparison with the application): 132 judged the SMS by the units of 131's «Στείλτε
 * ξανά» (`issued.smsUnits`), which do not ask who sends it — for Γ `demo-doctor-active` «μένουν 0 SMS», an SMS the server
 * takes switched off (the provider sends it). The SMS is `receiptSms`'s, as 112's: units only when eDoctor counts them; none
 * left ⇒ off with 112's words and the default on the next open way.
 */
describe('🔴 w64-w3d F4 · the SMS of 132 by `receiptSms`, as 112 (wave 6.4, card w64-w3d)', () => {
	const sms = preview({ delivery: { method: 'SMS', recipientMasked: DONE_MOBILE } });
	const row = (issued: TillSaleIssued, open: TillCreditWays) =>
		rows(pageOf(issued, sms, draftOf(), 'el', open).deliveries).find(([id]) => id === 'SMS');

	it('🔴 w64-w3d F4: the provider sends it — the SMS goes and is chosen, no count, whatever units 131’s «Στείλτε ξανά» names (0 among them)', () => {
		const provider = { ...OPEN, smsUnitsLeft: null };
		expect(row(issuedOf({ smsUnits: 0 }), provider)).toEqual([
			'SMS',
			`Στο κινητό του ασθενή: ${DONE_MOBILE}`,
			true,
			false
		]);
		expect(tillCreditPlan(issuedOf({ smsUnits: 0 }), sms, provider, draftOf(), null)).toEqual({
			delivery: 'SMS'
		});
	});

	it('🔴 w64-w3d F4: eDoctor sends it and no unit is left — SMS off with 112’s words, the default on the next open way («Εκτύπωση»), never sent', () => {
		const none = { ...OPEN, smsUnitsLeft: 0 };
		expect(row(issuedOf({ smsUnits: 239 }), none)).toEqual([
			'SMS',
			'Δεν έχετε διαθέσιμα SMS. Μπορείτε να τη στείλετε με email.',
			false,
			true
		]);
		expect(
			rows(pageOf(issuedOf({ smsUnits: 239 }), sms, draftOf(), 'el', none).deliveries)[0]
		).toEqual(['PRINT', 'Από τον browser, στον εκτυπωτή του υπολογιστή.', true, false]);
		expect(tillCreditPlan(issuedOf({ smsUnits: 239 }), sms, none, draftOf(), null)).toEqual({
			delivery: 'PRINT'
		});
		// Units left: counted as 112 counts them.
		expect(row(issuedOf({ smsUnits: 0 }), { ...OPEN, smsUnitsLeft: 12 })?.[1]).toBe(
			`Στο κινητό του ασθενή: ${DONE_MOBILE} · μένουν 12 SMS`
		);
	});
});

/**
 * 🔴 D-W64-47 (card w64-w4, screen 133 · `132-credit.html` «Νέα κείμενα», `docs.js` `crBody`): 132 takes the card and the
 * IRIS — «Στην κάρτα» / «Με IRIS» by default where the server takes them back, Nexi off with its words, «Μετρητά» one
 * below; the button «Επιστροφή {ποσό} στην κάρτα»; the refund to the device it was paid on. Synthetic ids and names.
 */
describe('🔴 D-W64-47 · 132 takes the card and IRIS (card w64-w4)', () => {
	const SUNMI = doneId(0xe1);
	const card = (change: Partial<TillCreditPreview['ways'][number]> = {}) => ({
		method: 'pos' as const,
		provider: 'viva' as const,
		place: {
			kind: 'target-device' as const,
			id: SUNMI,
			name: 'Sunmi V3H',
			provider: 'viva' as const
		},
		available: true,
		unavailable: null,
		...change
	});
	const CASH = {
		method: 'cash' as const,
		provider: null,
		place: null,
		available: true,
		unavailable: null
	};
	const paidOn = (
		place: NonNullable<TillSaleIssued['paidWith']>['place'],
		method: 'pos' | 'iris' = 'pos'
	) => issuedOf({ paidWith: { method, place } });
	const SUNMI_PAID = paidOn({ kind: 'target-device', name: 'Sunmi V3H', provider: 'viva' });

	it('D-W64-47: IRIS of Viva — «Με IRIS» «Πίσω στον λογαριασμό του, με IRIS · Viva.», «IRIS · Viva», «Επιστροφή 90,00 € με IRIS»', () => {
		const page = pageOf(
			paidOn(null, 'iris'),
			preview({ ways: [card({ method: 'iris', place: null }), CASH] })
		);
		expect(page.ways.map(({ id, name, line }) => [id, name, line])).toEqual([
			['card', 'Με IRIS', 'Πίσω στον λογαριασμό του, με IRIS · Viva.'],
			['cash', 'Μετρητά', 'Τα δίνετε εσείς από το ταμείο.']
		]);
		expect([page.way, page.barWay, page.action.label, page.action.short]).toEqual([
			'IRIS · Viva',
			'Με IRIS',
			eur('Επιστροφή 90,00 € με IRIS'),
			'Επιστροφή'
		]);
	});

	it('D-W64-47: Nexi takes no refund — «Στην κάρτα» off «Η Nexi δεν κάνει επιστροφές από το eDoctor.» with the way to do it, «Μετρητά» chosen, «Έκδοση πιστωτικού»', () => {
		const page = pageOf(
			paidOn({ kind: 'target-device', name: 'Samsung Galaxy A54', provider: 'nexi' }),
			preview({
				ways: [
					CASH,
					card({
						provider: 'nexi',
						place: {
							kind: 'target-device',
							id: SUNMI,
							name: 'Samsung Galaxy A54',
							provider: 'nexi'
						},
						available: false,
						unavailable: 'provider-unsupported'
					})
				]
			})
		);
		expect(page.ways.map(({ id, line, chosen, off }) => [id, line, chosen, off])).toEqual([
			['card', 'Η Nexi δεν κάνει επιστροφές από το eDoctor.', false, true],
			['cash', 'Τα δίνετε εσείς από το ταμείο.', true, false]
		]);
		expect(page.waysFoot).toBe(
			'Αν θέλετε να γυρίσουν στην κάρτα, κάντε την επιστροφή από την εφαρμογή ή το τερματικό της Nexi και εδώ διαλέξτε «Μετρητά»· το πιστωτικό γράφει ότι επιστράφηκαν.'
		);
		expect([page.way, page.barWay, page.action.label]).toEqual([
			'Μετρητά',
			'Μετρητά',
			'Έκδοση πιστωτικού'
		]);
	});

	// Rewritten by w64-w4e W-F2 (D-W62-CD): a device / terminal inside a sentence is «στη συσκευή «…»» / «του τερματικού «…»».
	// Rewritten by w64-w4f (the coordinator's decision): with no name the SENTENCE says «ανοίγει στη συσκευή όπου πληρώθηκε» (the application's words); D-W64-2Q stays for the lines.
	it('D-W64-47 · D-W64-2Q: the device of the application it was paid on is named by the one that issued it; with no name «ανοίγει στη συσκευή όπου πληρώθηκε»', () => {
		const here = card({ place: { kind: 'this-device', id: null, name: null, provider: 'viva' } });
		const issued = issuedOf(
			{ paidWith: { method: 'pos', place: { kind: 'this-device', name: null, provider: 'viva' } } },
			{ issuedFrom: { stationName: 'iPhone 15 ιατρείου' } }
		);
		expect(pageOf(issued, preview({ ways: [here, CASH] })).ways[0].line).toBe(
			'Viva · ανοίγει στη συσκευή «iPhone 15 ιατρείου», όπου πληρώθηκε. Ο ασθενής ακουμπά την ίδια κάρτα.'
		);
		expect(pageOf(issuedOf(), preview({ ways: [here, CASH] })).ways[0].line).toBe(
			'Viva · ανοίγει στη συσκευή όπου πληρώθηκε. Ο ασθενής ακουμπά την ίδια κάρτα.'
		);
	});

	it('D-W64-47: «Μετρητά» chosen by the doctor — cash, «Έκδοση πιστωτικού»; a card the server does not take is never chosen', () => {
		const view = preview({ ways: [card(), CASH] });
		expect(tillCreditMoney(view, draftOf())).toBe('card');
		expect(tillCreditMoney(view, draftOf({ money: 'cash' }))).toBe('cash');
		expect(
			tillCreditMoney(
				preview({ ways: [CASH, card({ available: false })] }),
				draftOf({ money: 'card' })
			)
		).toBe('cash');
		expect(tillCreditMoney(preview(), draftOf({ money: 'card' }))).toBe('cash');
		expect(tillCreditCardWay(preview())).toBeNull();
		const cash = pageOf(SUNMI_PAID, view, draftOf({ money: 'cash' }));
		expect(cash.ways.map(({ id, chosen }) => [id, chosen])).toEqual([
			['card', false],
			['cash', true]
		]);
		expect([cash.way, cash.barWay, cash.action.label, cash.action.short]).toEqual([
			'Μετρητά',
			'Μετρητά',
			'Έκδοση πιστωτικού',
			'Έκδοση'
		]);
	});

	// Rewritten by w64-w4e W-F2 (D-W62-CD): a device / terminal inside a sentence is «στη συσκευή «…»» / «του τερματικού «…»».
	it('D-W64-47 · D-W64-46: «Εκτύπωση» to the card prints on the device it was paid on only when that device prints («Στη συσκευή «Sunmi V3H», μόλις γίνει η επιστροφή.»); else, and at a WebECR terminal, from the browser', () => {
		const view = preview({ ways: [card(), CASH] });
		const printing = { ...OPEN, printers: [{ id: SUNMI.toUpperCase(), name: 'Sunmi V3H' }] };
		expect(rows(pageOf(SUNMI_PAID, view, draftOf(), 'el', printing).deliveries)[0]).toEqual([
			'PRINT',
			'Στη συσκευή «Sunmi V3H», μόλις γίνει η επιστροφή.',
			true,
			false
		]);
		const browserLine = 'Από τον browser, στον εκτυπωτή του υπολογιστή.';
		expect(rows(pageOf(SUNMI_PAID, view).deliveries)[0][1]).toBe(browserLine);
		expect(
			rows(pageOf(SUNMI_PAID, view, draftOf({ money: 'cash' }), 'el', printing).deliveries)[0][1]
		).toBe(browserLine);
		const ecr = preview({
			ways: [
				card({
					provider: 'webecr',
					place: {
						kind: 'webecr',
						id: doneId(0xf1),
						name: 'Τερματικό ρεσεψιόν',
						provider: 'webecr'
					}
				}),
				CASH
			]
		});
		const ecrPrinting = { ...OPEN, printers: [{ id: doneId(0xf1), name: 'Τερματικό ρεσεψιόν' }] };
		expect(rows(pageOf(SUNMI_PAID, ecr, draftOf(), 'el', ecrPrinting).deliveries)[0][1]).toBe(
			browserLine
		);
		expect(pageOf(SUNMI_PAID, ecr).ways[0].line).toBe(
			'WebECR · στο τερματικό «Τερματικό ρεσεψιόν», όπου πληρώθηκε. Ο ασθενής ακουμπά την ίδια κάρτα.'
		);
	});

	it('D-W64-47 · D-W64-41: the refund of a press — the card with its provider and the station it was paid on; the device that asked for it and a WebECR terminal the server’s own; «Μετρητά» and Nexi in cash, as before', () => {
		expect(
			tillCreditPlan(SUNMI_PAID, preview({ ways: [card(), CASH] }), OPEN, draftOf(), STATION)
		).toEqual({
			method: 'pos',
			provider: 'viva',
			targetStationId: SUNMI,
			delivery: 'PRINT',
			printStationId: STATION
		});
		const here = card({ place: { kind: 'this-device', id: null, name: null, provider: 'viva' } });
		expect(
			tillCreditPlan(SUNMI_PAID, preview({ ways: [here, CASH] }), OPEN, draftOf(), null)
		).toEqual({
			method: 'pos',
			provider: 'viva',
			delivery: 'PRINT'
		});
		const ecr = card({
			provider: 'webecr',
			place: { kind: 'webecr', id: doneId(0xf1), name: 'Τερματικό ρεσεψιόν', provider: 'webecr' }
		});
		expect(
			tillCreditPlan(SUNMI_PAID, preview({ ways: [ecr, CASH] }), OPEN, draftOf(), null)
		).toEqual({
			method: 'pos',
			provider: 'webecr',
			delivery: 'PRINT'
		});
		expect(
			tillCreditPlan(
				SUNMI_PAID,
				preview({ ways: [card({ method: 'iris', place: null }), CASH] }),
				OPEN,
				draftOf(),
				null
			)
		).toEqual({ method: 'iris', provider: 'viva', delivery: 'PRINT' });
		// Negative: cash chosen, or a provider that takes no refund — the body of before, in cash.
		expect(
			tillCreditPlan(
				SUNMI_PAID,
				preview({ ways: [card(), CASH] }),
				OPEN,
				draftOf({ money: 'cash' }),
				null
			)
		).toEqual({ delivery: 'PRINT' });
		expect(
			tillCreditPlan(
				SUNMI_PAID,
				preview({ ways: [CASH, card({ available: false })] }),
				OPEN,
				draftOf(),
				null
			)
		).toEqual({ delivery: 'PRINT' });
		// The busy series locks it whatever the way.
		expect(
			tillCreditPlan(
				SUNMI_PAID,
				preview({
					ways: [card(), CASH],
					notices: { notTransmitted: false, busy: { attemptId: null } }
				}),
				OPEN,
				draftOf(),
				null
			)
		).toBeNull();
	});
});

/** 🔴 w64-w4e W-F2 (D-W62-CD): 132’s sentences with a device or a terminal — the application’s words, quoted names. */
describe('🔴 w64-w4e W-F2 · the device and the terminal inside 132’s sentences (card w64-w4e)', () => {
	it('🔴 w64-w4e W-F2: «Viva · ανοίγει στη συσκευή «Ταμείο ιατρείου», όπου πληρώθηκε. …», «WebECR · στο τερματικό «Ρεσεψιόν», όπου πληρώθηκε. …», «Στη συσκευή «Ταμείο ιατρείου», μόλις γίνει η επιστροφή.»', () => {
		const ID = doneId(0xe1);
		const onDevice = {
			method: 'pos' as const,
			provider: 'viva' as const,
			place: {
				kind: 'target-device' as const,
				id: ID,
				name: 'Ταμείο ιατρείου',
				provider: 'viva' as const
			},
			available: true,
			unavailable: null
		};
		const CASH = {
			method: 'cash' as const,
			provider: null,
			place: null,
			available: true,
			unavailable: null
		};
		const printing = { ...OPEN, printers: [{ id: ID, name: 'Ταμείο ιατρείου' }] };
		const page = pageOf(issuedOf(), preview({ ways: [onDevice, CASH] }), draftOf(), 'el', printing);
		expect(page.ways[0].line).toBe(
			'Viva · ανοίγει στη συσκευή «Ταμείο ιατρείου», όπου πληρώθηκε. Ο ασθενής ακουμπά την ίδια κάρτα.'
		);
		expect(page.deliveries[0].line).toBe('Στη συσκευή «Ταμείο ιατρείου», μόλις γίνει η επιστροφή.');
		const terminal = {
			...onDevice,
			provider: 'webecr' as const,
			place: {
				kind: 'webecr' as const,
				id: doneId(0xf1),
				name: 'Ρεσεψιόν',
				provider: 'webecr' as const
			}
		};
		expect(pageOf(issuedOf(), preview({ ways: [terminal, CASH] })).ways[0].line).toBe(
			'WebECR · στο τερματικό «Ρεσεψιόν», όπου πληρώθηκε. Ο ασθενής ακουμπά την ίδια κάρτα.'
		);
		expect(
			JSON.stringify(page) + JSON.stringify(pageOf(issuedOf(), preview({ ways: [terminal, CASH] })))
		).not.toMatch(/(?:στο|Στο) (?:Ταμείο ιατρείου|Ρεσεψιόν)/u);
	});
});

/**
 * 🔴 w64-w4f (the coordinator's decision after W-F2): a card paid on a device with no name — 132’s SENTENCE says «{πάροχος} ·
 * ανοίγει στη συσκευή όπου πληρώθηκε. Ο ασθενής ακουμπά την ίδια κάρτα.», the application's words (`cardPaid`); «ανοίγει στην
 * εφαρμογή» is gone. D-W64-2Q stays for the LINES («Κάρτα · Viva · Στην εφαρμογή»), which are no sentence.
 */
describe('🔴 w64-w4f · a card paid on a device with no name (card w64-w4f)', () => {
	it('🔴 w64-w4f: «Viva · ανοίγει στη συσκευή όπου πληρώθηκε. Ο ασθενής ακουμπά την ίδια κάρτα.» (el) / «… opens on the device where it was paid. …» (en), never «στην εφαρμογή»; 131’s line stays «Κάρτα · Viva · Στην εφαρμογή»', () => {
		const here = {
			method: 'pos' as const,
			provider: 'viva' as const,
			place: { kind: 'this-device' as const, id: null, name: null, provider: 'viva' as const },
			available: true,
			unavailable: null
		};
		const CASH = {
			method: 'cash' as const,
			provider: null,
			place: null,
			available: true,
			unavailable: null
		};
		const issued = issuedOf(
			{ paidWith: { method: 'pos', place: { kind: 'this-device', name: null, provider: 'viva' } } },
			{ issuedFrom: null }
		);
		const view = preview({ ways: [here, CASH] });
		const greek = pageOf(issued, view);
		expect(greek.ways[0].line).toBe(
			'Viva · ανοίγει στη συσκευή όπου πληρώθηκε. Ο ασθενής ακουμπά την ίδια κάρτα.'
		);
		expect(pageOf(issued, view, draftOf(), 'en').ways[0].line).toBe(
			'Viva · opens on the device where it was paid. The patient taps the same card.'
		);
		expect(JSON.stringify(greek)).not.toMatch(/ανοίγει στην εφαρμογή/u);
		// D-W64-2Q, the line (no sentence): 131 of the same receipt.
		expect(
			tillDocumentPage(issued, { offices: [], readOnly: false, marketplace: true }, 'el').way
		).toBe('Κάρτα · Viva · Στην εφαρμογή');
	});
});
