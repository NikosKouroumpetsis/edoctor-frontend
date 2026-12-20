import { describe, expect, it } from 'vitest';
import type { TillRefundRun, TillSaleRun } from '$modules/till/api/attempts';
import type { TillCreditPreview } from '$modules/till/api/credit';
import { tillSaleRunPage } from '$modules/till/lib/sale-run';
import { runId, sampleRun } from '$modules/till/lib/sale-run/run.sample';
import {
	tillRefundAgainPlan,
	tillRefundCashKey,
	tillRefundFailPage,
	tillRefundRoute,
	tillRefundRunPage,
	type TillRefundContext,
	type TillRefundFailContext
} from './index';

/*
 * Wave 6.4 · screen 133 «Επιστροφή σε εξέλιξη» in words (card w64-w4; D-W64-41 … 4E; `docs.js` `rfBody`, `?r33=128&q33=…`,
 * `133-refund.html` «Νέα κείμενα»): ΠΣΛ-Α 4 of 60,00 € cancelling ΑΠΥ-Α 128 of «Βασιλική Θεοδώρου», back to the card on
 * «Sunmi V3H», at «Τερματικό ρεσεψιόν» or in the application — synthetic names, ids tied to nobody, a masked mobile.
 */

const eur = (words: string) => words.replace(/ €/gu, '\u00a0€');
const SUNMI = {
	kind: 'target-device',
	id: runId(0xe1),
	name: 'Sunmi V3H',
	provider: 'viva'
} as const;
const ECR = {
	kind: 'webecr',
	id: runId(0xf1),
	name: 'Τερματικό ρεσεψιόν',
	provider: 'webecr'
} as const;
const HERE = { kind: 'this-device', id: null, name: null, provider: 'viva' } as const;
const CREDIT = { id: runId(0xc4), code: 'ΠΣΛ-Α', number: 4 };
const ORIGINAL = { id: runId(0xdd), code: 'ΑΠΥ-Α', number: 128 };

/** One card refund's facts: sent to «Sunmi V3H», printed there — change what a state needs. */
function refundRun(change: Partial<TillRefundRun> = {}): TillRefundRun {
	return {
		...sampleRun({
			phase: 'awaiting-target',
			place: SUNMI,
			amountInCents: 6000,
			series: { name: null, code: 'ΠΣΛ-Α', number: 4 },
			itemCount: 1,
			customerName: 'Βασιλική Θεοδώρου',
			delivery: { method: 'PRINT', recipientMasked: null, printsOnTarget: true },
			leftMs: 55_000,
			cancellable: true,
			cartId: null
		}),
		refund: { creditNote: CREDIT, original: ORIGINAL },
		...change
	};
}
const CONTEXT: TillRefundContext = {
	invoice: false,
	original: 'ΑΠΥ-Α 128',
	leftMs: 55_000,
	keepWaiting: false,
	misses: 0,
	readOnly: false
};
const FAIL: TillRefundFailContext = { ...CONTEXT, pick: null, tried: false, asking: false };
const run = (change: Partial<TillRefundRun> = {}, context: Partial<TillRefundContext> = {}) =>
	tillRefundRunPage(refundRun(change), { ...CONTEXT, ...context }, 'el');
const fail = (change: Partial<TillRefundRun> = {}, context: Partial<TillRefundFailContext> = {}) =>
	tillRefundFailPage(refundRun({ phase: 'declined', ...change }), { ...FAIL, ...context }, 'el');
const steps = (page: ReturnType<typeof run>) =>
	page.steps.map((step) => [step.label, step.status, step.aside]);

describe('🔴 screen 133 «Επιστροφή σε εξέλιξη» in words (wave 6.4, card w64-w4; D-W64-48)', () => {
	// Rewritten by w64-w4e W-F2 (D-W62-CD): a device / terminal inside a sentence is «στη συσκευή «…»» / «του τερματικού «…»».
	it('D-W64-48 (`q33=pick`, `133-refund.html`): sent to the device it was paid on — «Πιστωτικά λιανικής · ΠΣΛ-Α 4», «Στάλθηκε στη συσκευή «Sunmi V3H»», the card, the four steps, «Ακύρωση», the print there', () => {
		const page = run();
		expect([page.state, page.eyebrow, page.number, page.title, page.lead]).toEqual([
			'pick',
			'Πιστωτικά λιανικής · ΠΣΛ-Α',
			'4',
			'Στάλθηκε στη συσκευή «Sunmi V3H»',
			'Εκεί πληρώθηκε η απόδειξη. Μόλις η συσκευή ανοίξει την επιστροφή, ο ασθενής ακουμπά την ίδια κάρτα.'
		]);
		expect([page.amount, page.where, page.summary]).toEqual([
			eur('60,00 €'),
			'Επιστροφή στην κάρτα · Sunmi V3H · Viva',
			'Ακυρώνει την ΑΠΥ-Α 128 · Βασιλική Θεοδώρου'
		]);
		expect(steps(page)).toEqual([
			['Αποστολή στη συσκευή «Sunmi V3H»', 'done', null],
			['Η συσκευή ανοίγει τη Viva', 'current', null],
			['Ο ασθενής ακουμπά την ίδια κάρτα', 'next', null],
			['Έκδοση πιστωτικού', 'next', null]
		]);
		expect(page.stepsLabel).toBe('Βήματα της επιστροφής');
		expect(page.stop).toBeNull();
		expect(page.delivery).toBe(
			'Το πιστωτικό τυπώνεται στη συσκευή «Sunmi V3H», μόλις γίνει η επιστροφή.'
		);
		expect(page.actions).toEqual(['cancel']);
	});

	// Rewritten by w64-w4e W-F2 (D-W62-CD): a device / terminal inside a sentence is «στη συσκευή «…»» / «του τερματικού «…»».
	it('D-W64-48 (`q33=open`): the patient gets the money back on the device — «έως 4:00», «Για ακύρωση, πατήστε «Άκυρο» στη συσκευή «Sunmi V3H».», no button', () => {
		const page = run({ phase: 'at-provider', cancellable: false }, { leftMs: 240_000 });
		expect([page.state, page.title, page.lead]).toEqual([
			'open',
			'Ο ασθενής παίρνει πίσω τα χρήματα στη συσκευή «Sunmi V3H»',
			'Η Viva άνοιξε στη συσκευή. Το αποτέλεσμα έρχεται εδώ μόλις τελειώσει.'
		]);
		expect(steps(page)[2]).toEqual(['Ο ασθενής ακουμπά την ίδια κάρτα', 'current', 'έως 4:00']);
		expect(page.stop).toEqual({
			title: 'Για ακύρωση, πατήστε «Άκυρο» στη συσκευή «Sunmi V3H».',
			after: 'Μετά από εδώ η επιστροφή δεν ακυρώνεται από αυτή την οθόνη.'
		});
		expect(page.actions).toEqual([]);
	});

	// Rewritten by w64-w4e W-F2 (D-W62-CD): a device / terminal inside a sentence is «στη συσκευή «…»» / «του τερματικού «…»».
	it('D-W64-48 · D-W64-44 (`q33=nopick`): the device has not opened it — «Η συσκευή «Sunmi V3H» δεν την άνοιξε ακόμη», «Μετρητά αντί για κάρτα» and «Συνέχεια αναμονής»', () => {
		const page = run({}, { leftMs: 20_000 });
		expect([page.state, page.title, page.lead, page.line]).toEqual([
			'nopick',
			'Η συσκευή «Sunmi V3H» δεν την άνοιξε ακόμη',
			'Ίσως είναι κλειστή ή χωρίς σύνδεση. Δεν επιστράφηκε τίποτα.',
			'still'
		]);
		expect(page.actions).toEqual(['cash', 'keep-waiting']);
		expect(run({}, { leftMs: 20_000, keepWaiting: true }).state).toBe('pick');
	});

	// Rewritten by w64-w4e W-F2 (D-W62-CD): a device / terminal inside a sentence is «στη συσκευή «…»» / «του τερματικού «…»».
	it('D-W64-48 (`w33=ecr`): the WebECR terminal — «Στέλνεται στο τερματικό», then «Ο ασθενής ακουμπά την κάρτα στο τερματικό» with its sentence; IRIS approves in the bank', () => {
		const send = run({ phase: 'started', place: ECR, cancellable: false });
		expect([send.state, send.title, send.lead, send.where]).toEqual([
			'send',
			'Στέλνεται στο τερματικό',
			'Τερματικό ρεσεψιόν · WebECR',
			'Επιστροφή στην κάρτα · Τερματικό ρεσεψιόν · WebECR'
		]);
		const wait = run({ phase: 'at-provider', place: ECR }, { leftMs: 180_000 });
		expect([wait.title, wait.lead, wait.stop?.title]).toEqual([
			'Ο ασθενής ακουμπά την κάρτα στο τερματικό',
			'Το ποσό της επιστροφής φαίνεται στην οθόνη του τερματικού «Τερματικό ρεσεψιόν».',
			'Για ακύρωση, πατήστε «Άκυρο» στο τερματικό.'
		]);
		expect(steps(wait).map(([label]) => label)).toEqual([
			'Αποστολή στο τερματικό',
			'Ο ασθενής ακουμπά την ίδια κάρτα',
			'Έκδοση πιστωτικού'
		]);
		expect(run({ method: 'iris', phase: 'at-provider' }).steps[2].label).toBe(
			'Ο ασθενής εγκρίνει στην τράπεζά του'
		);
	});

	it('D-W64-48 (`q33=away`, the web reads it): a refund this device of the application holds — «Η επιστροφή περιμένει στη Viva», «Άκυρο» inside Viva, no button', () => {
		const page = run({ phase: 'at-provider', place: HERE, cancellable: true }, { leftMs: 240_000 });
		expect([page.state, page.title, page.lead, page.stop?.title, page.where]).toEqual([
			'away',
			'Η επιστροφή περιμένει στη Viva',
			'Η επιστροφή τρέχει στην εφαρμογή eDoctor. Το αποτέλεσμα έρχεται εδώ μόλις τελειώσει.',
			'Για ακύρωση, πατήστε «Άκυρο» μέσα στη Viva.',
			'Επιστροφή στην κάρτα · Στην εφαρμογή · Viva'
		]);
		expect(page.actions).toEqual([]);
	});

	it('D-W64-46 (`q33=done`): paid back — «Επιστράφηκε», «Εκδίδεται το πιστωτικό ΠΣΛ-Α 4…», every step done; the route is the credit note’s 131', () => {
		const done = refundRun({ phase: 'approved', documentId: CREDIT.id });
		const page = tillRefundRunPage(done, CONTEXT, 'el');
		expect([page.state, page.title, page.lead, page.line]).toEqual([
			'answer',
			'Επιστράφηκε',
			'Εκδίδεται το πιστωτικό ΠΣΛ-Α 4…',
			'done'
		]);
		expect(page.actions).toEqual([]);
		expect(tillRefundRoute(done)).toBe('done');
	});

	it('D-W64-48: the credit note’s line — by SMS to the masked mobile, by email, from the browser when the device does not print; an invoice’s words', () => {
		const sms = { method: 'SMS', recipientMasked: '69•••••342', printsOnTarget: false } as const;
		expect(run({ delivery: sms }).delivery).toBe(
			'Το πιστωτικό φεύγει με SMS στο 69•••••342, μόλις γίνει η επιστροφή.'
		);
		expect(
			run({
				delivery: { method: 'EMAIL', recipientMasked: 'v•••@gmail.•••.com', printsOnTarget: false }
			}).delivery
		).toBe('Το πιστωτικό φεύγει με email, μόλις γίνει η επιστροφή.');
		expect(
			run({ delivery: { method: 'PRINT', recipientMasked: null, printsOnTarget: false } }).delivery
		).toBe('Το πιστωτικό τυπώνεται από τον browser, μόλις γίνει η επιστροφή.');
		const invoice = run({}, { invoice: true, original: 'ΤΠΥ-Α 14' });
		expect([invoice.eyebrow, invoice.summary]).toEqual([
			'Πιστωτικά τιμολογίων · ΠΣΛ-Α',
			'Ακυρώνει το ΤΠΥ-Α 14 · Βασιλική Θεοδώρου'
		]);
	});

	it('D-W64-43 · D-W64-4C: ONE rule of where it goes — the doctor’s cancel ⇒ 132, «Δεν επιστράφηκε» ⇒ the original’s 131, any other «no» ⇒ «Δεν έγινε», running ⇒ stays', () => {
		expect(
			tillRefundRoute(refundRun({ phase: 'cancelled', outcome: 'cancelled-before-start' }))
		).toBe('credit');
		expect(tillRefundRoute(refundRun({ phase: 'declined', outcome: 'declared-not-paid' }))).toBe(
			'document'
		);
		for (const outcome of ['declined', 'cancelled-on-device', 'timed-out', 'uncertain'] as const) {
			expect(tillRefundRoute(refundRun({ phase: 'declined', outcome })), outcome).toBe('fail');
		}
		expect(tillRefundRoute(refundRun())).toBe('run');
	});
});

describe('🔴 screen 133 «Δεν έγινε» in words (card w64-w4; D-W64-43 · 44 · 45 · 48)', () => {
	it('D-W64-48 · D-W64-44 (`q33=declined`, `w-1440-declined.png`): «Η επιστροφή δεν έγινε», the bank’s sentence, the card without steps; «Δοκιμάστε ξανά», «Μετρητά αντί για κάρτα · 60,00 €», «Πίσω στην απόδειξη»', () => {
		const page = fail({ outcome: 'declined' });
		expect([page.kind, page.eyebrow, page.number, page.title, page.lead]).toEqual([
			'declined',
			'Πιστωτικά λιανικής · ΠΣΛ-Α',
			'4',
			'Η επιστροφή δεν έγινε',
			'Η τράπεζα δεν τη δέχτηκε. Δεν επιστράφηκε τίποτα· το πιστωτικό δεν κόπηκε και η απόδειξη μένει όπως ήταν.'
		]);
		expect([page.amount, page.where, page.summary, page.line]).toEqual([
			eur('60,00 €'),
			'Επιστροφή στην κάρτα · Sunmi V3H · Viva',
			'Ακυρώνει την ΑΠΥ-Α 128 · Βασιλική Θεοδώρου',
			false
		]);
		expect(page.primary).toEqual([
			{ action: 'again', label: 'Δοκιμάστε ξανά', tone: 'contrast' },
			{ action: 'cash', label: eur('Μετρητά αντί για κάρτα · 60,00 €'), tone: 'outline' }
		]);
		expect(page.back).toEqual({ action: 'to-cart', label: 'Πίσω στην απόδειξη', tone: 'outline' });
		expect([page.choice, page.notice, page.status]).toEqual([null, null, null]);
	});

	// Rewritten by w64-w4e W-F2 (D-W62-CD): a device / terminal inside a sentence is «στη συσκευή «…»» / «του τερματικού «…»».
	it('D-W64-48 (`q33=cancelled` · `timeout`): «Άκυρο» on the device / at the terminal / in Viva; out of time on each — every one «Δεν επιστράφηκε τίποτα…»', () => {
		const none = 'Δεν επιστράφηκε τίποτα· το πιστωτικό δεν κόπηκε και η απόδειξη μένει όπως ήταν.';
		expect([
			fail({ outcome: 'cancelled-on-device' }).title,
			fail({ outcome: 'cancelled-on-device' }).lead
		]).toEqual(['Η επιστροφή ακυρώθηκε', `Πατήθηκε «Άκυρο» στη συσκευή «Sunmi V3H». ${none}`]);
		expect(fail({ outcome: 'cancelled-at-terminal', place: ECR }).lead).toBe(
			`Πατήθηκε «Άκυρο» στο τερματικό. ${none}`
		);
		expect(fail({ outcome: 'cancelled-in-provider-app', place: HERE }).lead).toBe(
			`Πατήθηκε «Άκυρο» στη Viva. ${none}`
		);
		expect([fail({ outcome: 'timed-out' }).title, fail({ outcome: 'timed-out' }).lead]).toEqual([
			'Ο χρόνος τελείωσε χωρίς επιστροφή',
			`Η συσκευή «Sunmi V3H» δεν ολοκλήρωσε την επιστροφή εγκαίρως. ${none}`
		]);
		expect(fail({ outcome: 'timed-out', place: ECR }).lead).toBe(
			`Το τερματικό δεν ολοκλήρωσε την επιστροφή εγκαίρως. ${none}`
		);
		expect(fail({ outcome: 'closed-without-answer', place: HERE }).lead).toBe(
			`Η Viva δεν ολοκλήρωσε την επιστροφή εγκαίρως. ${none}`
		);
		expect(fail({ outcome: 'failed' }).lead).toBe(none);
	});

	// Rewritten by w64-w4e W-F2 (D-W62-CD): a device / terminal inside a sentence is «στη συσκευή «…»» / «του τερματικού «…»».
	it('D-W64-45 (`q33=uncertain`): «Δεν ξέρουμε αν έγινε η επιστροφή» — «Τι έδειξε το τερματικό;» «Επιστράφηκε» / «Δεν επιστράφηκε», «Δήλωση: …», «Ρωτήστε ξανά τον πάροχο», «Μην επιστρέψετε ξανά.», «Δήλωση αργότερα»', () => {
		const at = Date.parse('2026-12-06T10:44:00.000Z');
		const uncertain = { outcome: 'uncertain' as const, place: ECR, providerCheckedAt: at };
		const page = fail(uncertain);
		expect([page.kind, page.title, page.lead]).toEqual([
			'uncertain',
			'Δεν ξέρουμε αν έγινε η επιστροφή',
			'Το τερματικό δεν απάντησε εγκαίρως και ο πάροχος δεν έχει πει ακόμη. Τα χρήματα μπορεί να επιστράφηκαν.'
		]);
		expect(page.choice?.title).toBe('Τι έδειξε το τερματικό;');
		expect(page.choice?.options).toEqual([
			{
				value: 'paid',
				label: 'Επιστράφηκε',
				note: 'Κόβεται το πιστωτικό ΠΣΛ-Α 4 με επιστροφή στην κάρτα.'
			},
			{
				value: 'not',
				label: 'Δεν επιστράφηκε',
				note: 'Το πιστωτικό δεν κόβεται· η απόδειξη μένει όπως ήταν.'
			}
		]);
		expect(page.primary.map((button) => [button.action, button.label])).toEqual([
			['declare', 'Δήλωση'],
			['ask', 'Ρωτήστε ξανά τον πάροχο']
		]);
		expect(page.notice).toEqual({
			title: 'Μην επιστρέψετε ξανά.',
			line: 'Το τερματικό «Τερματικό ρεσεψιόν» δεν δέχεται νέα χρέωση ή επιστροφή μέχρι τη δήλωση. Η δήλωση ελέγχεται μετά με τον πάροχο.',
			at: 'after'
		});
		expect(page.status).toBe('Τελευταίος έλεγχος 12:44 · ο πάροχος δεν απαντά ακόμη');
		expect(page.back).toEqual({ action: 'later', label: 'Δήλωση αργότερα', tone: 'outline' });
		expect(fail(uncertain, { pick: 'paid' }).primary[0].label).toBe('Δήλωση: επιστράφηκε');
		expect(fail(uncertain, { pick: 'not' }).primary[0].label).toBe('Δήλωση: δεν επιστράφηκε');
		expect(fail(uncertain, { tried: true }).choice?.error).toBe('Διαλέξτε τι έδειξε το τερματικό.');
		expect(fail({ ...uncertain, providerSays: 'approved' }).status).toBe(
			'Έλεγχος 12:44 · ο πάροχος λέει «Εγκρίθηκε». Η επιστροφή κλείνει με τη δήλωσή σας.'
		);
	});

	it('D-W64-48: the answer left on the device and support’s — their words, «Πίσω στην απόδειξη» alone, no new refund', () => {
		const left = fail({ outcome: 'awaiting-target-answer' });
		expect([left.kind, left.title, left.lead, left.line, left.primary]).toEqual([
			'devwait',
			'Η απάντηση έμεινε στη συσκευή',
			'Η απάντηση μένει στη συσκευή και ξαναστέλνεται μόνη της, ακόμη κι αν κλείσει η εφαρμογή. Μην επιστρέψετε ξανά.',
			true,
			[]
		]);
		expect(left.back?.label).toBe('Πίσω στην απόδειξη');
		const review = fail({ outcome: 'manual-review' });
		expect([review.title, review.primary, review.back?.action]).toEqual([
			'Η επιστροφή πέρασε στην υποστήριξη',
			[],
			'to-cart'
		]);
	});

	it('🔴 D-W64-4A · U-245.7 (Δ: the till ended): the page reads as it is, writes nothing — no «Ακύρωση», no «Μετρητά αντί για κάρτα», no «Δοκιμάστε ξανά», no «Δήλωση»; the ways back stay', () => {
		expect(run({}, { readOnly: true }).actions).toEqual([]);
		expect(run({}, { readOnly: true, leftMs: 20_000 }).actions).toEqual(['keep-waiting']);
		const declined = fail({ outcome: 'declined' }, { readOnly: true });
		expect([declined.primary, declined.back?.action]).toEqual([[], 'to-cart']);
		const uncertain = fail({ outcome: 'uncertain', place: ECR }, { readOnly: true });
		expect([uncertain.primary, uncertain.back?.action]).toEqual([[], 'later']);
	});
});

describe('🔴 screen 133 «Δοκιμάστε ξανά» and «Μετρητά αντί για κάρτα» (card w64-w4; D-W64-44 · 48)', () => {
	const preview = (change: Partial<TillCreditPreview> = {}): TillCreditPreview => ({
		allowed: true,
		reason: null,
		kind: 'retail',
		series: { code: 'ΠΣΛ-Α', nextNumber: 4 },
		ways: [
			{ method: 'pos', provider: 'viva', place: SUNMI, available: true, unavailable: null },
			{ method: 'cash', provider: null, place: null, available: true, unavailable: null }
		],
		delivery: { method: 'PRINT', recipientMasked: null },
		notices: { notTransmitted: false, busy: null },
		...change
	});
	const failed = refundRun({ phase: 'declined', outcome: 'declined' });
	const BROWSER = runId(0xb1);

	it('D-W64-48 · D-W62-D6: «Δοκιμάστε ξανά» — the same card, provider, device and way to the patient, this browser’s station', () => {
		expect(tillRefundAgainPlan(failed, preview(), BROWSER)).toEqual({
			method: 'pos',
			provider: 'viva',
			targetStationId: SUNMI.id,
			delivery: 'PRINT',
			printStationId: BROWSER
		});
		const ecr = refundRun({ place: ECR, outcome: 'timed-out' });
		expect(
			tillRefundAgainPlan(
				ecr,
				preview({
					ways: [
						{ method: 'pos', provider: 'webecr', place: ECR, available: true, unavailable: null }
					]
				}),
				null
			)
		).toEqual({ method: 'pos', provider: 'webecr', delivery: 'PRINT' });
		const sms = refundRun({
			delivery: { method: 'SMS', recipientMasked: '69•••••342', printsOnTarget: false }
		});
		expect(
			tillRefundAgainPlan(
				sms,
				preview({ delivery: { method: 'SMS', recipientMasked: '69•••••342' } }),
				null
			)
		).toEqual({ method: 'pos', provider: 'viva', targetStationId: SUNMI.id, delivery: 'SMS' });
	});

	it('D-W64-48 (negative): anything missing or changed ⇒ none (132 opens) — no credit note now, a busy series, a provider that no longer takes it, another provider, a mobile typed and not kept', () => {
		expect(
			tillRefundAgainPlan(failed, preview({ allowed: false, reason: 'already-credited' }), null)
		).toBeNull();
		expect(
			tillRefundAgainPlan(
				failed,
				preview({ notices: { notTransmitted: false, busy: { attemptId: null } } }),
				null
			)
		).toBeNull();
		expect(
			tillRefundAgainPlan(
				failed,
				preview({
					ways: [
						{
							method: 'pos',
							provider: 'viva',
							place: SUNMI,
							available: false,
							unavailable: 'provider-unsupported'
						}
					]
				}),
				null
			)
		).toBeNull();
		expect(
			tillRefundAgainPlan(
				failed,
				preview({
					ways: [
						{ method: 'pos', provider: 'epay', place: SUNMI, available: true, unavailable: null }
					]
				}),
				null
			)
		).toBeNull();
		const sms = refundRun({
			delivery: { method: 'SMS', recipientMasked: '69•••••342', printsOnTarget: false }
		});
		expect(tillRefundAgainPlan(sms, preview(), null)).toBeNull();
	});

	it('D-W64-44: the key of ONE «Μετρητά αντί για κάρτα» — the payment’s id and a random one, never a word of a person', () => {
		expect(tillRefundCashKey(failed.id, runId(0x9))).toBe(
			`till-refund-cash:${failed.id}:${runId(0x9)}`
		);
	});
});

describe('🔴 w64-w4d D-W64-4H · 133 names the application’s own device (card w64-w4d)', () => {
	it('🔴 w64-w4d D-W64-4H (the busy series’ refund, `w4-c-busy-open-402.png`): «Επιστροφή στην κάρτα · Ταμείο ιατρείου · Viva»; «Η επιστροφή περιμένει στη Viva» and its sentence stay', () => {
		const named = {
			kind: 'this-device',
			id: runId(0xe9),
			name: 'Ταμείο ιατρείου',
			provider: 'viva'
		} as const;
		const page = run(
			{ phase: 'at-provider', place: named, cancellable: false },
			{ leftMs: 240_000 }
		);
		expect([page.state, page.title, page.lead, page.where]).toEqual([
			'away',
			'Η επιστροφή περιμένει στη Viva',
			'Η επιστροφή τρέχει στην εφαρμογή eDoctor. Το αποτέλεσμα έρχεται εδώ μόλις τελειώσει.',
			'Επιστροφή στην κάρτα · Ταμείο ιατρείου · Viva'
		]);
		expect(fail({ outcome: 'timed-out', place: named }).where).toBe(
			'Επιστροφή στην κάρτα · Ταμείο ιατρείου · Viva'
		);
	});
});

/**
 * 🔴 w64-w4e W-F2 (D-W62-CD, `94-wave-6-2-task.md:1072-1078`): a device inside a sentence is «στη συσκευή «{συσκευή}»», a
 * terminal «του τερματικού «{τερματικό}»» — with a real name «Στάλθηκε στο Ταμείο ιατρείου» / «Το Ταμείο ιατρείου δεν την
 * άνοιξε» read wrong. The same words as the application and as 113 of the web (its keys where they are the same); the
 * lines «{συσκευή} · {πάροχος}» stay (no sentence).
 */
describe('🔴 w64-w4e W-F2 · the device and the terminal inside 133’s sentences (card w64-w4e)', () => {
	const DEVICE = {
		kind: 'target-device',
		id: runId(0xe1),
		name: 'Ταμείο ιατρείου',
		provider: 'viva'
	} as const;
	const TERMINAL = {
		kind: 'webecr',
		id: runId(0xf1),
		name: 'Ρεσεψιόν',
		provider: 'webecr'
	} as const;

	it('🔴 w64-w4e W-F2: every sentence names «στη συσκευή «Ταμείο ιατρείου»» / «του τερματικού «Ρεσεψιόν»», never «στο Ταμείο ιατρείου», «Το Ταμείο ιατρείου», «του Ρεσεψιόν», «Το Ρεσεψιόν»', () => {
		const pages = [
			run({ place: DEVICE }),
			run({ place: DEVICE }, { leftMs: 20_000 }),
			run({ place: DEVICE, phase: 'at-provider', cancellable: false }, { leftMs: 240_000 }),
			run({ place: TERMINAL, phase: 'at-provider' }, { leftMs: 180_000 }),
			fail({ place: DEVICE, outcome: 'cancelled-on-device' }),
			fail({ place: DEVICE, outcome: 'timed-out' }),
			fail({ place: TERMINAL, outcome: 'uncertain' })
		];
		const all = pages.map((page) => JSON.stringify(page)).join(' ');
		expect(all).not.toMatch(/(?:στο|Το|του) (?:Ταμείο ιατρείου|Ρεσεψιόν)/u);
		expect(run({ place: DEVICE }).title).toBe('Στάλθηκε στη συσκευή «Ταμείο ιατρείου»');
		expect(run({ place: DEVICE }).steps[0].label).toBe('Αποστολή στη συσκευή «Ταμείο ιατρείου»');
		expect(run({ place: DEVICE }).delivery).toBe(
			'Το πιστωτικό τυπώνεται στη συσκευή «Ταμείο ιατρείου», μόλις γίνει η επιστροφή.'
		);
		expect(run({ place: DEVICE }, { leftMs: 20_000 }).title).toBe(
			'Η συσκευή «Ταμείο ιατρείου» δεν την άνοιξε ακόμη'
		);
		expect(run({ place: DEVICE }, { leftMs: 20_000 }).lead).toBe(
			'Ίσως είναι κλειστή ή χωρίς σύνδεση. Δεν επιστράφηκε τίποτα.'
		);
		const open = run(
			{ place: DEVICE, phase: 'at-provider', cancellable: false },
			{ leftMs: 240_000 }
		);
		expect([open.title, open.stop?.title]).toEqual([
			'Ο ασθενής παίρνει πίσω τα χρήματα στη συσκευή «Ταμείο ιατρείου»',
			'Για ακύρωση, πατήστε «Άκυρο» στη συσκευή «Ταμείο ιατρείου».'
		]);
		expect(run({ place: TERMINAL, phase: 'at-provider' }, { leftMs: 180_000 }).lead).toBe(
			'Το ποσό της επιστροφής φαίνεται στην οθόνη του τερματικού «Ρεσεψιόν».'
		);
		expect(fail({ place: DEVICE, outcome: 'cancelled-on-device' }).lead).toMatch(
			/^Πατήθηκε «Άκυρο» στη συσκευή «Ταμείο ιατρείου»\. /u
		);
		expect(fail({ place: DEVICE, outcome: 'timed-out' }).lead).toMatch(
			/^Η συσκευή «Ταμείο ιατρείου» δεν ολοκλήρωσε την επιστροφή εγκαίρως\. /u
		);
		expect(fail({ place: TERMINAL, outcome: 'uncertain' }).notice?.line).toBe(
			'Το τερματικό «Ρεσεψιόν» δεν δέχεται νέα χρέωση ή επιστροφή μέχρι τη δήλωση. Η δήλωση ελέγχεται μετά με τον πάροχο.'
		);
		// The lines «{συσκευή} · {πάροχος}» stay.
		expect(run({ place: DEVICE }).where).toBe('Επιστροφή στην κάρτα · Ταμείο ιατρείου · Viva');
	});

	it('🔴 w64-w4e W-F2: ONE source — «Στάλθηκε …», «… δεν την άνοιξε ακόμη», «Αποστολή …» and «Άκυρο» are 113’s very words for the same device', () => {
		const sale = (change: Partial<TillSaleRun>, leftMs: number) =>
			tillSaleRunPage(
				sampleRun({ ...change, place: DEVICE, cancellable: true, leftMs }),
				{ leftMs, keepWaiting: false, misses: 0, readOnly: false },
				'el'
			);
		const pick = sale({ phase: 'awaiting-target' }, 55_000);
		const nopick = sale({ phase: 'awaiting-target' }, 20_000);
		const open = sale({ phase: 'at-provider' }, 240_000);
		expect(run({ place: DEVICE }).title).toBe(pick.title);
		expect(run({ place: DEVICE }).steps[0].label).toBe(pick.steps[0].label);
		expect(run({ place: DEVICE }, { leftMs: 20_000 }).title).toBe(nopick.title);
		expect(
			run({ place: DEVICE, phase: 'at-provider', cancellable: false }, { leftMs: 240_000 }).stop
				?.title
		).toBe(open.stop?.title);
	});
});
