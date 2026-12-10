import { describe, expect, it } from 'vitest';
import {
	DONE_AGAIN_SAMPLES,
	DONE_EMAIL,
	DONE_ISSUED_AT,
	DONE_MOBILE,
	DONE_QR,
	DONE_SAMPLES,
	sampleFollowUp,
	sampleIssued,
	type DoneSample
} from './done.sample';
import {
	TILL_SALE_DONE_AGAIN_EMPTY,
	tillSaleDoneAgain,
	tillSaleDoneAgainPlan,
	tillSaleDoneMethod,
	tillSaleDonePage
} from './index';

const pageOf = (sample: DoneSample, locale: 'el' | 'en' = 'el') =>
	tillSaleDonePage(
		DONE_SAMPLES[sample].issued,
		{ givenInCents: DONE_SAMPLES[sample].givenInCents },
		locale
	);
// An amount as the locale writes it: the space before «€» is a no-break one.
const eur = (words: string) => words.replace(/ €/gu, ' €');
const rowsOf = (sample: DoneSample) =>
	Object.fromEntries(pageOf(sample).rows.map((row) => [row.id, row]));

describe('🔴 screen 115 «Εκδόθηκε» in words (wave 6.2, card w62-w14; D-W62-E5 … E8, EH)', () => {
	it('D-W62-E5 (`q15=cash`): the series, «Εκδόθηκε», «Σήμερα 15:08 · Μετρητά», the card, the QR, «ΑΑΔΕ» with its MARK and the browser’s print', () => {
		const page = pageOf('cash');
		expect(page).toMatchObject({
			rejected: false,
			eyebrow: 'Απόδειξη παροχής υπηρεσιών',
			title: 'Εκδόθηκε',
			lead: 'Σήμερα 15:08 · Μετρητά',
			amount: eur('90,00 €'),
			number: 'ΑΠΥ-Α 129',
			summary: '2 είδη · Ιδιώτης',
			change: null,
			qr: DONE_QR,
			sendAgain: true,
			moving: false
		});
		expect(page.rows).toEqual([
			{
				id: 'aade',
				label: 'ΑΑΔΕ',
				title: 'Διαβιβάστηκε',
				line: 'MARK 400001924190841',
				action: null
			},
			{
				id: 'patient',
				label: 'Στον ασθενή',
				title: 'Εκτύπωση από τον browser',
				line: 'Ανοίγει το παράθυρο εκτύπωσης του υπολογιστή.',
				action: 'print'
			}
		]);
	});

	it('🔴 D-W62-B9 · E5 (`q15=cashgiven`): «Δόθηκαν 100,00 € · Ρέστα 10,00 €» only for cash, only from the page’s memory, only when it covers the amount', () => {
		expect(pageOf('cashgiven').change).toEqual({
			given: eur('Δόθηκαν 100,00 €'),
			change: eur('Ρέστα 10,00 €')
		});
		const issued = DONE_SAMPLES.cashgiven.issued;
		expect(tillSaleDonePage(issued, { givenInCents: null }, 'el').change).toBeNull();
		expect(tillSaleDonePage(issued, { givenInCents: 8999 }, 'el').change).toBeNull();
		expect(tillSaleDonePage(issued, { givenInCents: 9000 }, 'el').change).toEqual({
			given: eur('Δόθηκαν 90,00 €'),
			change: eur('Ρέστα 0,00 €')
		});
		const card = DONE_SAMPLES.card.issued;
		expect(tillSaleDonePage(card, { givenInCents: 10000 }, 'el').change).toBeNull();
	});

	it('D-W62-E5 · E7 (`q15=card`): «Κάρτα · WebECR», the patient, «SMS στο {κρυμμένο}» «Στάλθηκε 15:08 · μένουν 239 SMS»', () => {
		const page = pageOf('card');
		expect(page.lead).toBe('Σήμερα 15:08 · Κάρτα · WebECR');
		expect(page.summary).toBe('2 είδη · Σοφία Ρήγα');
		expect(rowsOf('card').patient).toMatchObject({
			title: `SMS στο ${DONE_MOBILE}`,
			line: 'Στάλθηκε 15:08 · μένουν 239 SMS',
			action: null
		});
		// D-W62-BJ (precedent): «μένουν {ν} SMS» only for a count above 0.
		const none = tillSaleDonePage(
			{ ...DONE_SAMPLES.card.issued, smsUnits: 0 },
			{ givenInCents: null },
			'el'
		);
		expect(none.rows.at(-1)?.line).toBe('Στάλθηκε 15:08');
	});

	it('🔴 D-W62-E5 · EH (`q15=sending`): «Διαβιβάζεται…», NO QR before the transmission, the SMS waits for it — and the page reads again', () => {
		const page = pageOf('sending');
		expect(page.qr).toBeNull();
		expect(page.moving).toBe(true);
		expect(rowsOf('sending').aade).toMatchObject({
			title: 'Διαβιβάζεται…',
			line: 'Συνήθως σε λίγα δευτερόλεπτα.'
		});
		expect(rowsOf('sending').patient).toMatchObject({
			title: `SMS στο ${DONE_MOBILE}`,
			line: 'Φεύγει μόλις διαβιβαστεί, γιατί έχει τον σύνδεσμο της απόδειξης.'
		});
	});

	it('D-W62-E5 (`q15=deferred` · `claimed`): deferred and held for the card, each with its sentence, no QR', () => {
		expect(pageOf('deferred').qr).toBeNull();
		expect(rowsOf('deferred').aade).toMatchObject({
			title: 'Σε ετεροχρονισμό',
			line: 'Ο πάροχος δεν απαντά. Η απόδειξη ισχύει και φεύγει μόνη της μόλις απαντήσει.'
		});
		expect(rowsOf('claimed').aade).toMatchObject({
			title: 'Περιμένει την επιβεβαίωση της κάρτας',
			line: 'Φεύγει στην ΑΑΔΕ μόλις ο πάροχος επιβεβαιώσει ότι πέρασε (δήλωση «Πληρώθηκε»).'
		});
		expect(pageOf('claimed').qr).toBeNull();
	});

	it('🔴 D-W62-E5 · U-65.6 (`q15=rejected`): «Η απόδειξη θέλει διόρθωση» with its sentence, our reason, NO «Στείλτε ξανά» and NO «Διόρθωση» (6.4 does not exist)', () => {
		const page = pageOf('rejected');
		expect(page).toMatchObject({
			rejected: true,
			eyebrow: 'Τιμολόγιο παροχής υπηρεσιών',
			title: 'Η απόδειξη θέλει διόρθωση',
			lead: 'Η ΤΠΥ-Α 15 κόπηκε, αλλά ο πάροχος δεν τη δέχτηκε. Μετρά στο ταμείο· διορθώνεται χωρίς νέα πληρωμή.',
			number: 'ΤΠΥ-Α 15',
			summary: '2 είδη · Φαρμακευτική Αττικής Α.Ε.',
			qr: null,
			sendAgain: false
		});
		expect(rowsOf('rejected').aade).toMatchObject({
			title: 'Ο πάροχος δεν τη δέχτηκε',
			line: 'Κάποιο στοιχείο της απόδειξης ή του πελάτη δεν είναι αποδεκτό.',
			action: null
		});
		const unknown = tillSaleDonePage(
			{
				...DONE_SAMPLES.rejected.issued,
				transmission: { state: 'rejected', mark: null, qrUrl: null, rejection: null }
			},
			{ givenInCents: null },
			'el'
		);
		expect(unknown.rows[0].line).toBeNull();
		expect(JSON.stringify(page)).not.toContain('Διόρθωση');
	});

	it('D-W62-E7 (`q15=smsfail` · `sunmi` · `invoice` · `irisr`): «Ξανά» on a send that failed; a device by its name in «»; the email; «IRIS από απόσταση»', () => {
		expect(rowsOf('smsfail').patient).toMatchObject({
			title: `Το SMS στο ${DONE_MOBILE} δεν στάλθηκε`,
			line: 'Στείλτε το ξανά ή με άλλον τρόπο.',
			action: 'again'
		});
		expect(pageOf('sunmi').lead).toBe('Σήμερα 15:08 · Κάρτα · Sunmi V3H ρεσεψιόν · Viva');
		expect(rowsOf('sunmi').patient).toMatchObject({
			title: 'Τυπώθηκε στη συσκευή «Sunmi V3H ρεσεψιόν»',
			line: null,
			action: null
		});
		expect(rowsOf('invoice').patient).toMatchObject({
			title: `Email στο ${DONE_EMAIL}`,
			line: 'Στάλθηκε 15:08'
		});
		expect(pageOf('irisr').lead).toBe('Σήμερα 15:08 · IRIS από απόσταση');
	});

	it('D-W62-E7: a printer by its name in «», the deferred note under a print, «Τυπώνεται…»; a send waiting, retried', () => {
		const print = (change: object, state: 'transmitted' | 'deferred' = 'transmitted') =>
			tillSaleDonePage(
				sampleIssued({
					transmission: { state, mark: null, qrUrl: null, rejection: null },
					delivery: {
						method: 'PRINT',
						status: 'done',
						doneAt: DONE_ISSUED_AT,
						recipientMasked: null,
						printerName: null,
						stationName: null,
						jobId: null,
						...change
					}
				}),
				{ givenInCents: null },
				'el'
			).rows.at(-1);
		expect(print({ printerName: 'Θερμικός ρεσεψιόν', stationName: 'Ρεσεψιόν' })).toMatchObject({
			title: 'Τυπώθηκε στον εκτυπωτή «Θερμικός ρεσεψιόν»',
			line: null
		});
		expect(print({ printerName: 'Θερμικός ρεσεψιόν' }, 'deferred')).toMatchObject({
			line: 'Με τη σημείωση ετεροχρονισμού, όπως ορίζει ο νόμος.'
		});
		expect(print({ status: 'pending', printerName: 'Θερμικός' })).toMatchObject({
			title: 'Τυπώνεται…',
			action: null
		});
		expect(print({ status: 'failed' })).toMatchObject({ action: 'print' });
		const sms = (status: 'pending' | 'retrying') =>
			tillSaleDonePage(
				sampleIssued({ delivery: { ...DONE_SAMPLES.card.issued.delivery!, status } }),
				{ givenInCents: null },
				'el'
			).rows.at(-1)?.line;
		expect(sms('pending')).toBe('Φεύγει σε λίγο.');
		expect(sms('retrying')).toBe('Δεν στάλθηκε ακόμη · ξαναδοκιμάζουμε μόνοι μας.');
	});

	it('🔴 D-W62-EH (negative): `NOT_ISSUED` / `NOT_TRANSMITTED` hide the row «ΑΑΔΕ»; a QR no symbol holds is never drawn', () => {
		for (const state of ['not-issued', 'not-transmitted'] as const) {
			const page = tillSaleDonePage(
				sampleIssued({ transmission: { state, mark: null, qrUrl: null, rejection: null } }),
				{ givenInCents: null },
				'el'
			);
			expect(page.rows.map((row) => row.id)).toEqual(['patient']);
		}
		const tooLong = sampleIssued({
			transmission: {
				state: 'transmitted',
				mark: null,
				qrUrl: `https://example.test/${'q'.repeat(2400)}`,
				rejection: null
			}
		});
		expect(tillSaleDonePage(tooLong, { givenInCents: null }, 'el').qr).toBeNull();
	});

	it('D-W62-E5: an earlier day says its date — «16 Νοε 15:08 · Μετρητά»; English the English words', () => {
		const older = sampleIssued({ issuedAt: Date.parse('2026-11-16T13:08:00.000Z') });
		expect(tillSaleDonePage(older, { givenInCents: null }, 'el').lead).toMatch(
			/^16 Νοε 15:08 · Μετρητά$/u
		);
		const english = pageOf('card', 'en');
		expect(english).toMatchObject({ title: 'Issued', lead: 'Today 15:08 · Card · WebECR' });
	});

	it('🔴 D-W62-CF · E5: the way’s words — the application’s own device «Στην εφαρμογή · Viva», a nameless place its provider, a way with no place alone', () => {
		const card = (place: object | null) =>
			tillSaleDoneMethod({ method: 'pos', place: place as never }, 'el');
		expect(card({ kind: 'this-device', name: null, provider: 'viva' })).toBe(
			'Κάρτα · Στην εφαρμογή · Viva'
		);
		expect(card({ kind: 'target-device', name: null, provider: 'viva' })).toBe('Κάρτα · Viva');
		expect(card(null)).toBe('Κάρτα');
		expect(tillSaleDoneMethod({ method: 'deposit', place: null }, 'el')).toBe(
			'Κατάθεση σε λογαριασμό'
		);
		expect(tillSaleDoneMethod(null, 'el')).toBeNull();
	});
});

describe('🔴 «Στείλτε ξανά» in words (wave 6.2, cards w62-w14 / w62-w14p; D-W62-E8 · E9)', () => {
	const issued = DONE_SAMPLES.again.issued;

	it('D-W62-E8 · E9 (`q15=again`): three rows one under the other — «Εκτύπωση» on (the browser’s print), SMS to the kept mobile with NO field, Email typed', () => {
		const view = tillSaleDoneAgain(
			issued,
			DONE_AGAIN_SAMPLES.again.followUp,
			DONE_AGAIN_SAMPLES.again.draft,
			'el'
		);
		expect(view.rows).toEqual([
			{ id: 'PRINT', name: 'Εκτύπωση', line: 'Από τον browser.', chosen: false, off: false },
			{
				id: 'SMS',
				name: 'SMS',
				line: `Στο κινητό της/του Σοφία Ρήγα: ${DONE_MOBILE}`,
				chosen: true,
				off: false
			},
			{ id: 'EMAIL', name: 'Email', line: 'Σε email που γράφετε.', chosen: false, off: false }
		]);
		expect(view.field).toBeNull();
		expect(view.action).toBe('Αποστολή');
		expect(
			tillSaleDoneAgainPlan(
				issued,
				DONE_AGAIN_SAMPLES.again.followUp,
				DONE_AGAIN_SAMPLES.again.draft
			)
		).toEqual({ method: 'SMS' });
	});

	it('D-W62-E8 (`q15=againnew`): a mobile typed wrong says it in its field, and nothing is sent; a Greek one is sent as the server takes it', () => {
		const { followUp, draft } = DONE_AGAIN_SAMPLES.againnew;
		const plain = DONE_SAMPLES.againnew.issued;
		const view = tillSaleDoneAgain(plain, followUp, draft, 'el');
		expect(view.rows[1].line).toBe('Σε κινητό που γράφετε.');
		expect(view.field).toEqual({
			kind: 'sms',
			error: 'Γράψτε ένα ελληνικό κινητό, π.χ. 69…'
		});
		expect(tillSaleDoneAgainPlan(plain, followUp, draft)).toBeNull();
		expect(tillSaleDoneAgainPlan(plain, followUp, { ...draft, phone: '69 4400 0123' })).toEqual({
			method: 'SMS',
			phone: '6944000123'
		});
		expect(
			tillSaleDoneAgain(plain, followUp, { ...draft, phone: '6944000123', refused: true }, 'el')
				.field?.error
		).toBe('Γράψτε ένα ελληνικό κινητό, π.χ. 69…');
	});

	it('🔴 D-W62-E8 · EH: before the transmission the SMS is off with «Μόλις διαβιβαστεί η απόδειξη.»; no SMS left — off with the server’s words', () => {
		const sending = DONE_SAMPLES.sending.issued;
		const before = tillSaleDoneAgain(
			sending,
			sampleFollowUp({ sms: { allowed: false, refusal: 'RECEIPT_NOT_TRANSMITTED' } }),
			{ ...TILL_SALE_DONE_AGAIN_EMPTY, way: 'SMS' },
			'el'
		);
		expect(before.rows[1]).toMatchObject({
			line: 'Μόλις διαβιβαστεί η απόδειξη.',
			off: true,
			chosen: false
		});
		const empty = tillSaleDoneAgain(
			issued,
			sampleFollowUp({ sms: { allowed: false, refusal: 'NO_SMS_UNITS' } }),
			TILL_SALE_DONE_AGAIN_EMPTY,
			'el'
		);
		expect(empty.rows[1]).toMatchObject({
			line: 'Δεν έχετε διαθέσιμα SMS. Μπορείτε να τη στείλετε με email.',
			off: true
		});
	});

	it('D-W62-E8 · EH: «του» for a business, «της/του» for a patient; the kept email masked «Στο email του πελάτη: …»', () => {
		const business = DONE_SAMPLES.invoice.issued;
		const followUp = sampleFollowUp({ emailMasked: DONE_EMAIL });
		const draft = { ...TILL_SALE_DONE_AGAIN_EMPTY, way: 'EMAIL' as const };
		const view = tillSaleDoneAgain(business, followUp, draft, 'el');
		expect(view.rows[1].line).toBe(`Στο κινητό του Φαρμακευτική Αττικής Α.Ε.: ${DONE_MOBILE}`);
		expect(view.rows[2].line).toBe(`Στο email του πελάτη: ${DONE_EMAIL}`);
		expect(view.field).toBeNull();
		expect(tillSaleDoneAgainPlan(business, followUp, draft)).toEqual({ method: 'EMAIL' });
	});

	it('🔴 D-W62-E8 · E9 (negative): no way picked says «Διαλέξτε πώς.» and sends nothing; «Εκτύπωση» is the browser’s print (no server), its button «Εκτύπωση»', () => {
		const followUp = sampleFollowUp();
		const tried = { ...TILL_SALE_DONE_AGAIN_EMPTY, tried: true };
		expect(tillSaleDoneAgain(issued, followUp, tried, 'el').choose).toBe('Διαλέξτε πώς.');
		expect(tillSaleDoneAgainPlan(issued, followUp, tried)).toBeNull();
		const print = { ...TILL_SALE_DONE_AGAIN_EMPTY, way: 'PRINT' as const };
		expect(tillSaleDoneAgainPlan(issued, followUp, print)).toBe('print');
		expect(tillSaleDoneAgain(issued, followUp, print, 'el').action).toBe('Εκτύπωση');
		expect(tillSaleDoneAgain(issued, followUp, print, 'el').rows[0]).toMatchObject({
			chosen: true,
			off: false
		});
		const typed = {
			...TILL_SALE_DONE_AGAIN_EMPTY,
			way: 'EMAIL' as const,
			email: 'x@',
			tried: true
		};
		expect(tillSaleDoneAgain(issued, followUp, typed, 'el').field).toEqual({
			kind: 'email',
			error: 'Γράψτε ένα σωστό email.'
		});
		expect(tillSaleDoneAgainPlan(issued, followUp, typed)).toBeNull();
	});
});
