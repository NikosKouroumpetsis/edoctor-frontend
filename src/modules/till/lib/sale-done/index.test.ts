import { describe, expect, it } from 'vitest';
import {
	DONE_AGAIN_SAMPLES,
	DONE_BROWSER_STATION,
	DONE_EMAIL,
	DONE_ISSUED_AT,
	DONE_JOB,
	DONE_MOBILE,
	DONE_NO_PRINT,
	DONE_OTHER_BROWSER_STATION,
	DONE_QR,
	DONE_SAMPLES,
	DONE_SERVER_AT,
	sampleBrowserPrint,
	sampleDevicePrint,
	sampleFollowUp,
	sampleDocument,
	sampleIssued,
	type DoneSample
} from './done.sample';
import {
	TILL_SALE_DONE_AGAIN_EMPTY,
	tillSaleDoneAgain,
	tillSaleDoneAgainPlan,
	tillSaleDoneMethod,
	tillSaleDonePage,
	tillSaleDoneWaitingPrint
} from './index';

const pageOf = (sample: DoneSample, locale: 'el' | 'en' = 'el') =>
	tillSaleDonePage(DONE_SAMPLES[sample].issued, {}, locale);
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
		// Widened by D-W63-6A (card w63-w6, screen 129): a row names a second button and a device — none here.
		expect(page.rows).toEqual([
			{
				id: 'aade',
				label: 'ΑΑΔΕ',
				title: 'Διαβιβάστηκε',
				line: 'MARK 400001924190841',
				action: null,
				alternative: null,
				device: null
			},
			{
				id: 'patient',
				label: 'Στον ασθενή',
				title: 'Εκτύπωση από τον browser',
				line: 'Ανοίγει το παράθυρο εκτύπωσης του υπολογιστή.',
				action: 'print',
				alternative: null,
				device: null
			}
		]);
	});

	// Rewritten by D-W64-2J (U-318 over D-W62-B9 / E5, card w64-w2): «only from the page’s memory» ⇒ only from the payment
	// the server keeps (`document.cashGivenInCents`); the rest of the rule (cash only, covering the amount) stays.
	it('🔴 D-W62-B9 · E5 · D-W64-2J (`q15=cashgiven`): «Δόθηκαν 100,00 € · Ρέστα 10,00 €» only for cash, only from the payment the server keeps, only when it covers the amount', () => {
		expect(pageOf('cashgiven').change).toEqual({
			given: eur('Δόθηκαν 100,00 €'),
			change: eur('Ρέστα 10,00 €')
		});
		const given = (cashGivenInCents: number | null, change = {}) =>
			sampleIssued({ ...change, document: sampleDocument({ cashGivenInCents }) });
		expect(tillSaleDonePage(given(null), {}, 'el').change).toBeNull();
		expect(tillSaleDonePage(given(8999), {}, 'el').change).toBeNull();
		expect(tillSaleDonePage(given(9000), {}, 'el').change).toEqual({
			given: eur('Δόθηκαν 90,00 €'),
			change: eur('Ρέστα 0,00 €')
		});
		const card = given(10_000, { paidWith: DONE_SAMPLES.card.issued.paidWith });
		expect(tillSaleDonePage(card, {}, 'el').change).toBeNull();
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
		const none = tillSaleDonePage({ ...DONE_SAMPLES.card.issued, smsUnits: 0 }, {}, 'el');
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

	// Rewritten by w64-w5b (D-W64-5A, the end of D-W61-08 for 115): «Διόρθωση» exists with 134 — only with the server’s CORRECT
	// (none in this sample; before: «6.4 does not exist»).
	it('🔴 D-W62-E5 · D-W64-5A · U-65.6 (`q15=rejected`): «Η απόδειξη θέλει διόρθωση» with its sentence, our reason, NO «Στείλτε ξανά»; NO «Διόρθωση» without the server’s CORRECT', () => {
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
			{},
			'el'
		);
		expect(unknown.rows[0].line).toBeNull();
		expect(JSON.stringify(page)).not.toContain('Διόρθωση');
	});

	it('🔴 w64-w5b · D-W64-5A (`sale.js:519` `fix`): refused with the server’s CORRECT — «Διόρθωση» (`fix`) under «ΑΑΔΕ»; never on a transmitted one, never on «Στον ασθενή»', () => {
		const refused = DONE_SAMPLES.rejected.issued;
		const page = tillSaleDonePage(
			{ ...refused, document: { ...refused.document, actions: ['correct'] } },
			{},
			'el'
		);
		expect(page.rows.map((row) => [row.id, row.action])).toEqual([
			['aade', 'fix'],
			['patient', page.rows[1].action]
		]);
		expect(page.rows[1].action).not.toBe('fix');
		const sent = tillSaleDonePage(
			{
				...refused,
				transmission: { state: 'transmitted', mark: '1', qrUrl: null, rejection: null },
				document: { ...refused.document, actions: ['correct'] }
			},
			{},
			'el'
		);
		expect(sent.rows.some((row) => row.action === 'fix')).toBe(false);
	});

	it('🔴 w64-w5d · D-W64-5D: refused WITH a MARK — the lead’s second sentence is 131’s «… έχει ήδη MARK, … δεν διορθώνεται ούτε ξαναστέλνεται από εδώ.» (never «διορθώνεται χωρίς νέα πληρωμή»), an invoice’s own words; no «Διόρθωση»; without a MARK as before', () => {
		const refused = DONE_SAMPLES.rejected.issued;
		const marked = (kind: 'receipt' | 'invoice') =>
			tillSaleDonePage(
				{
					...refused,
					document: {
						...refused.document,
						kind,
						actions: [],
						rejection: {
							reason: 'customer',
							suggested: null,
							corrections: [],
							cancel: null,
							mark: '400000000134505'
						}
					}
				},
				{},
				'el'
			);
		expect(marked('receipt').lead).toBe(
			"Η ΤΠΥ-Α 15 κόπηκε, αλλά ο πάροχος δεν τη δέχτηκε. Η απόδειξη έχει ήδη MARK, γι' αυτό δεν διορθώνεται ούτε ξαναστέλνεται από εδώ."
		);
		expect(marked('invoice').lead).toBe(
			"Η ΤΠΥ-Α 15 κόπηκε, αλλά ο πάροχος δεν τη δέχτηκε. Το τιμολόγιο έχει ήδη MARK, γι' αυτό δεν διορθώνεται ούτε ξαναστέλνεται από εδώ."
		);
		expect(marked('receipt').lead).not.toContain('χωρίς νέα πληρωμή');
		expect(marked('receipt').rows.some((row) => row.action === 'fix')).toBe(false);
		expect(marked('receipt')).toMatchObject({ rejected: true, sendAgain: false });
		expect(tillSaleDonePage(refused, {}, 'el').lead).toBe(
			'Η ΤΠΥ-Α 15 κόπηκε, αλλά ο πάροχος δεν τη δέχτηκε. Μετρά στο ταμείο· διορθώνεται χωρίς νέα πληρωμή.'
		);
	});

	it('D-W62-E7 (`q15=smsfail` · `sunmi` · `invoice` · `irisr`): «Ξανά» on a send that failed; a device by its name in «»; the email; «IRIS από απόσταση»', () => {
		expect(rowsOf('smsfail').patient).toMatchObject({
			title: `Το SMS στο ${DONE_MOBILE} δεν στάλθηκε`,
			line: 'Στείλτε το ξανά ή με άλλον τρόπο.',
			action: 'again'
		});
		// Rewritten by w64-w2b F6 (`docs.js` `place` «Viva · Sunmi V3H»): the provider before the device, 115 as 131.
		expect(pageOf('sunmi').lead).toBe('Σήμερα 15:08 · Κάρτα · Viva · Sunmi V3H ρεσεψιόν');
		// Rewritten by D-W63-6A (card w63-w6, screen 129; D-W62-00 «αυτολεξεί»): «Τυπώθηκε στη {συσκευή}», as the page writes it.
		// Rewritten by w64-w2b F1 (`docs.js` `del` «Τυπώθηκε στο Sunmi V3H»): «στο», 115 as 131.
		expect(rowsOf('sunmi').patient).toMatchObject({
			title: 'Τυπώθηκε στο Sunmi V3H ρεσεψιόν',
			line: null,
			action: null
		});
		expect(rowsOf('invoice').patient).toMatchObject({
			title: `Email στο ${DONE_EMAIL}`,
			line: 'Στάλθηκε 15:08'
		});
		expect(pageOf('irisr').lead).toBe('Σήμερα 15:08 · IRIS από απόσταση');
	});

	// Rewritten by D-W63-6A (card w63-w6, screen 129): a print done names its DEVICE («Τυπώθηκε στη {συσκευή}», «στο» since
	// w64-w2b F1), the printer
	// only when no device is named; a print waiting without a device named stays «Τυπώνεται…»; one of nobody named is the
	// browser's. The device's states are below.
	it('D-W62-E7 · D-W63-6A: the device that printed, else the printer by its name in «», the deferred note under a print, «Τυπώνεται…»; a send waiting, retried', () => {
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
						...DONE_NO_PRINT,
						...change
					}
				}),
				{},
				'el'
			).rows.at(-1);
		// Rewritten by D-W64-2S (card w64-w2e; rewrites D-W63-6A «the device first»): the printer by its name when the job
		// names one, else the device.
		expect(print({ printerName: 'Θερμικός ρεσεψιόν', stationName: 'Ρεσεψιόν' })).toMatchObject({
			title: 'Τυπώθηκε στον εκτυπωτή «Θερμικός ρεσεψιόν»',
			line: null
		});
		expect(print({ stationName: 'Ρεσεψιόν' })).toMatchObject({
			title: 'Τυπώθηκε στο Ρεσεψιόν',
			line: null
		});
		expect(print({ printerName: 'Θερμικός ρεσεψιόν' })).toMatchObject({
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
				{},
				'el'
			).rows.at(-1)?.line;
		expect(sms('pending')).toBe('Φεύγει σε λίγο.');
		expect(sms('retrying')).toBe('Δεν στάλθηκε ακόμη · ξαναδοκιμάζουμε μόνοι μας.');
	});

	it('🔴 D-W62-EH (negative): `NOT_ISSUED` / `NOT_TRANSMITTED` hide the row «ΑΑΔΕ»; a QR no symbol holds is never drawn', () => {
		for (const state of ['not-issued', 'not-transmitted'] as const) {
			const page = tillSaleDonePage(
				sampleIssued({ transmission: { state, mark: null, qrUrl: null, rejection: null } }),
				{},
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
		expect(tillSaleDonePage(tooLong, {}, 'el').qr).toBeNull();
	});

	it('D-W62-E5: an earlier day says its date — «16 Νοε 15:08 · Μετρητά»; English the English words', () => {
		const older = sampleIssued({ issuedAt: Date.parse('2026-11-16T13:08:00.000Z') });
		expect(tillSaleDonePage(older, {}, 'el').lead).toMatch(/^16 Νοε 15:08 · Μετρητά$/u);
		const english = pageOf('card', 'en');
		expect(english).toMatchObject({ title: 'Issued', lead: 'Today 15:08 · Card · WebECR' });
	});

	// Rewritten by D-W64-2Q (card w64-w2c): the application’s own payment «Κάρτα · Viva · Στην εφαρμογή» — the provider
	// once, before where (was «Κάρτα · Στην εφαρμογή · Viva»); the device that issued it is in the guard below.
	it('🔴 D-W62-CF · E5 · D-W64-2Q: the way’s words — the application’s own payment «Κάρτα · Viva · Στην εφαρμογή», a nameless place its provider, a way with no place alone', () => {
		const card = (place: object | null) =>
			tillSaleDoneMethod({ method: 'pos', place: place as never }, 'el');
		expect(card({ kind: 'this-device', name: null, provider: 'viva' })).toBe(
			'Κάρτα · Viva · Στην εφαρμογή'
		);
		expect(card({ kind: 'target-device', name: null, provider: 'viva' })).toBe('Κάρτα · Viva');
		expect(card(null)).toBe('Κάρτα');
		expect(tillSaleDoneMethod({ method: 'deposit', place: null }, 'el')).toBe(
			'Κατάθεση σε λογαριασμό'
		);
		expect(tillSaleDoneMethod(null, 'el')).toBeNull();
	});
});

/*
 * 🔴 D-W64-2Q (card w64-w2c, the orchestrator's 2nd live round of 131): a card paid in the application itself names the
 * device that issued the receipt — «Κάρτα · Viva · Ταμείο ιατρείου» (ΑΠΥ 7 of `demo-doctor-active`), 115 and 131 alike.
 */
describe('🔴 w64-w2c D-W64-2Q · «{τρόπος} · {πάροχος} · {συσκευή}» (wave 6.4, screen 131 and 115)', () => {
	const own = { kind: 'this-device' as const, name: null, provider: 'viva' as const };
	const issuedOn = (stationName: string | null) =>
		sampleIssued({
			paidWith: { method: 'pos', place: own },
			document: sampleDocument({ issuedFrom: stationName === null ? null : { stationName } })
		});

	it('🔴 w64-w2c D-W64-2Q: the application’s own card — the device that issued it, else «Στην εφαρμογή», the provider once; a named device stays its own; IRIS the same', () => {
		expect(tillSaleDoneMethod({ method: 'pos', place: own }, 'el', 'Ταμείο ιατρείου')).toBe(
			'Κάρτα · Viva · Ταμείο ιατρείου'
		);
		expect(tillSaleDoneMethod({ method: 'iris', place: own }, 'el', 'Ταμείο ιατρείου')).toBe(
			'IRIS · Viva · Ταμείο ιατρείου'
		);
		expect(tillSaleDoneMethod({ method: 'pos', place: own }, 'el', null)).toBe(
			'Κάρτα · Viva · Στην εφαρμογή'
		);
		expect(
			tillSaleDoneMethod(
				{ method: 'pos', place: { kind: 'target-device', name: 'Sunmi V3H', provider: 'viva' } },
				'el',
				'Ταμείο ιατρείου'
			)
		).toBe('Κάρτα · Viva · Sunmi V3H');
		expect(tillSaleDoneMethod({ method: 'pos', place: own }, 'en', 'Ταμείο ιατρείου')).toBe(
			'Card · Viva · Ταμείο ιατρείου'
		);
		expect(tillSaleDoneMethod({ method: 'pos', place: own }, 'en', null)).toBe(
			'Card · Viva · In the app'
		);
	});

	it('🔴 w64-w2c D-W64-2Q: 115’s lead reads the device that issued the receipt — «Σήμερα 15:08 · Κάρτα · Viva · Ταμείο ιατρείου»', () => {
		expect(tillSaleDonePage(issuedOn('Ταμείο ιατρείου'), {}, 'el').lead).toBe(
			'Σήμερα 15:08 · Κάρτα · Viva · Ταμείο ιατρείου'
		);
		expect(tillSaleDonePage(issuedOn(null), {}, 'el').lead).toBe(
			'Σήμερα 15:08 · Κάρτα · Viva · Στην εφαρμογή'
		);
	});
});

/*
 * 🔴 D-W64-2S (card w64-w2e; `sale.js:499`, `docs.js:245, 331`): ONE «Τυπώθηκε» for 115 and 131 — the printer by its
 * name, else «από τον browser» on a web station, else «στο {συσκευή}», else «Τυπώθηκε». 115's waits («Τυπώνεται…») and
 * «Ξανά …» stay.
 */
describe('🔴 w64-w2e D-W64-2S · «Τυπώθηκε» on the web’s 115 (wave 6.4)', () => {
	const done = (
		change: Parameters<typeof sampleDevicePrint>[1],
		context: Parameters<typeof tillSaleDonePage>[1] = {}
	) =>
		tillSaleDonePage(
			sampleDevicePrint(60_000, { status: 'done', doneAt: DONE_SERVER_AT, ...change }),
			context,
			'el'
		).rows.at(-1)?.title;

	it('🔴 w64-w2e D-W64-2S: a device’s job that names its printer says the printer — never the device first', () => {
		expect(done({})).toBe('Τυπώθηκε στον εκτυπωτή «Ενσωματωμένος εκτυπωτής»');
	});

	it('🔴 w64-w2e D-W64-2S: a device’s job without a printer says the device — «Τυπώθηκε στο {συσκευή}»', () => {
		expect(done({ printerName: null })).toBe('Τυπώθηκε στο Sunmi V3H ρεσεψιόν');
	});

	it('🔴 w64-w2e D-W64-2S: this browser’s print says the browser — «Τυπώθηκε από τον browser»; a wait still «Τυπώνεται στη …»', () => {
		expect(
			done(
				{
					printerName: null,
					stationName: 'edoctor web',
					printKind: 'browser',
					stationId: DONE_BROWSER_STATION
				},
				{ ownStationId: DONE_BROWSER_STATION }
			)
		).toBe('Τυπώθηκε από τον browser');
		expect(tillSaleDonePage(sampleDevicePrint(5_000), {}, 'el').rows.at(-1)?.title).toBe(
			'Τυπώνεται στη Sunmi V3H ρεσεψιόν…'
		);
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

describe('🔴 a device’s print on the web’s 115 (wave 6.3, card w63-w6, screen 129; D-W63-65 · D-W63-6A)', () => {
	const patientOf = (issued: ReturnType<typeof sampleDevicePrint>, printedHereFor?: string) =>
		tillSaleDonePage(issued, { printedHereFor }, 'el').rows.at(-1);

	it('D-W63-6A (`wwait`): «Τυπώνεται στη {συσκευή}…» while its device has not taken it for under 20″ — no button', () => {
		expect(rowsOf('wwait').patient).toEqual({
			id: 'patient',
			label: 'Στον ασθενή',
			title: 'Τυπώνεται στη Sunmi V3H ρεσεψιόν…',
			line: 'Η συσκευή τυπώνει μόλις πάρει την απόδειξη.',
			action: null,
			alternative: null,
			device: 'Sunmi V3H ρεσεψιόν'
		});
		expect(pageOf('wwait').moving).toBe(true);
		// Taken by the device: printing there, however long it has waited.
		expect(
			patientOf(sampleDevicePrint(120_000, { takenAt: DONE_SERVER_AT - 100_000 }))?.title
		).toBe('Τυπώνεται στη Sunmi V3H ρεσεψιόν…');
	});

	it('🔴 D-W63-65 (`woff`): untaken 20″ after it was written (by the server’s clock) ⇒ «Η {συσκευή} δεν απαντά» with «Εκτύπωση από τον browser» alone', () => {
		expect(rowsOf('woff').patient).toEqual({
			id: 'patient',
			label: 'Στον ασθενή',
			title: 'Η Sunmi V3H ρεσεψιόν δεν απαντά',
			line: 'Η εφαρμογή εκεί είναι κλειστή ή χωρίς σύνδεση. Τυπώνει μόνη της αν ανοίξει μέσα σε 10 λεπτά· αλλιώς τυπώστε από εδώ.',
			action: 'browser',
			alternative: null,
			device: 'Sunmi V3H ρεσεψιόν'
		});
		// The edge: 19 999 ms is still printing there, 20 000 ms is not answering.
		expect(patientOf(sampleDevicePrint(19_999))?.action).toBeNull();
		expect(patientOf(sampleDevicePrint(20_000))?.action).toBe('browser');
		// Rewritten by D-W63-6F (card w63-w6b): the 20″ count from the job's `createdAt`, not the offer's end less 10′.
		// Without the server's now or the job's writing there is no clock to tell: printing there.
		expect(
			tillSaleDonePage({ ...sampleDevicePrint(60_000), serverAt: null }, {}, 'el').rows.at(-1)
				?.title
		).toBe('Τυπώνεται στη Sunmi V3H ρεσεψιόν…');
		expect(patientOf(sampleDevicePrint(60_000, { createdAt: null }))?.action).toBeNull();
	});

	it('🔴 D-W63-6A (`wfail` · `wexpired`): «Η {συσκευή} δεν τύπωσε», the reason in our words, «Ξανά στη {συσκευή}» then «Εκτύπωση από τον browser» — never silently the browser’s', () => {
		expect(rowsOf('wfail').patient).toEqual({
			id: 'patient',
			label: 'Στον ασθενή',
			title: 'Η Sunmi V3H ρεσεψιόν δεν τύπωσε',
			line: 'Ο εκτυπωτής της δεν απάντησε. Δοκιμάστε ξανά εκεί ή τυπώστε από εδώ.',
			action: 'device',
			alternative: 'browser',
			device: 'Sunmi V3H ρεσεψιόν'
		});
		expect(rowsOf('wexpired').patient).toMatchObject({
			title: 'Η Sunmi V3H ρεσεψιόν δεν τύπωσε',
			line: 'Ο εκτυπωτής της δεν απάντησε. Δοκιμάστε ξανά εκεί ή τυπώστε από εδώ.',
			action: 'device',
			alternative: 'browser'
		});
		const failed = (failure: 'paper-out' | 'bluetooth-off' | 'no-permission' | null) =>
			patientOf(sampleDevicePrint(60_000, { status: 'failed', failure }))?.line;
		expect(failed('paper-out')).toBe(
			'Τελείωσε το χαρτί στον εκτυπωτή της. Βάλτε νέο ρολό και δοκιμάστε ξανά εκεί ή τυπώστε από εδώ.'
		);
		expect(failed('bluetooth-off')).toBe(
			'Το Bluetooth της συσκευής είναι κλειστό. Ανοίξτε το και δοκιμάστε ξανά εκεί ή τυπώστε από εδώ.'
		);
		expect(failed('no-permission')).toBe(failed('bluetooth-off'));
		expect(failed(null)).toBe(
			'Ο εκτυπωτής της δεν απάντησε. Δοκιμάστε ξανά εκεί ή τυπώστε από εδώ.'
		);
		expect(JSON.stringify(pageOf('wfail'))).not.toMatch(/αποτυχ|error|κόκκιν/iu);
	});

	// Rewritten by w64-w2b F1 (`docs.js` `del`): «Τυπώθηκε στο {συσκευή}» (was «στη»).
	// Rewritten by D-W64-2S (card w64-w2e): the device's job names its printer — «Τυπώθηκε στον εκτυπωτή «…»» (was the device).
	it('D-W63-6A · D-W64-2S (`wdone`): «Τυπώθηκε στον εκτυπωτή «{εκτυπωτής}»», no button — a reprint («Αντίγραφο») is the same words', () => {
		expect(rowsOf('wdone').patient).toMatchObject({
			title: 'Τυπώθηκε στον εκτυπωτή «Ενσωματωμένος εκτυπωτής»',
			line: null,
			action: null,
			alternative: null
		});
		expect(
			patientOf(sampleDevicePrint(60_000, { status: 'done', doneAt: DONE_SERVER_AT, copy: true }))
				?.title
		).toBe('Τυπώθηκε στον εκτυπωτή «Ενσωματωμένος εκτυπωτής»');
	});

	it('🔴 D-W63-6F (card w63-w6b): this browser’s own station, by its id, is the browser’s to print — whatever its job names; a device’s station stays the device’s', () => {
		const own = { ownStationId: DONE_BROWSER_STATION };
		for (const change of [{}, { status: 'failed', failure: 'expired' }] as const) {
			const issued = sampleDevicePrint(60_000, {
				stationId: DONE_BROWSER_STATION,
				stationName: 'edoctor web',
				...change
			});
			expect(tillSaleDonePage(issued, own, 'el').rows.at(-1)).toMatchObject({
				title: 'Εκτύπωση από τον browser',
				action: 'print',
				device: null
			});
		}
		expect(tillSaleDonePage(DONE_SAMPLES.wfail.issued, own, 'el').rows.at(-1)).toMatchObject({
			title: 'Η Sunmi V3H ρεσεψιόν δεν τύπωσε',
			action: 'device'
		});
	});

	// D-W63-6F (card w63-w6b): where the page knows no station of its own (or for another computer's print), the rule stays —
	// a job that names no printer is a browser's.
	it('🔴 D-W62-E9 · D-W63-6A: the browser’s own colour print (its job names no printer) is the browser’s — waiting, failed or out of time, never «δεν απαντά»', () => {
		for (const change of [
			{},
			{ status: 'failed', failure: 'expired' },
			{ status: 'retrying' }
		] as const) {
			expect(
				patientOf(
					sampleDevicePrint(60_000, { printerName: null, stationName: 'edoctor web', ...change })
				)
			).toMatchObject({
				title: 'Εκτύπωση από τον browser',
				line: 'Ανοίγει το παράθυρο εκτύπωσης του υπολογιστή.',
				action: 'print',
				alternative: null,
				device: null
			});
		}
	});

	it('D-W63-6A (`sale.js` `q-pbrowser`): printed here instead ⇒ the row is the browser’s, for THAT job alone; a device that printed it after all says so', () => {
		const failed = sampleDevicePrint(60_000, { status: 'failed', failure: 'paper-out' });
		expect(patientOf(failed, DONE_JOB)).toMatchObject({
			title: 'Εκτύπωση από τον browser',
			action: 'print',
			device: null
		});
		expect(patientOf(sampleDevicePrint(60_000), DONE_JOB)?.action).toBe('print');
		expect(patientOf(failed, '0199a0d0-0000-7000-8000-0000000000ff')?.action).toBe('device');
		expect(
			patientOf(sampleDevicePrint(60_000, { status: 'done', doneAt: DONE_SERVER_AT }), DONE_JOB)
				?.title
		).toBe('Τυπώθηκε στον εκτυπωτή «Ενσωματωμένος εκτυπωτής»');
	});

	it('D-W63-6A · U-140: the English words of the device’s states', () => {
		const english = (issued: ReturnType<typeof sampleDevicePrint>) =>
			tillSaleDonePage(issued, {}, 'en').rows.at(-1);
		expect(english(DONE_SAMPLES.wwait.issued)?.title).toBe('Printing on Sunmi V3H ρεσεψιόν…');
		expect(english(DONE_SAMPLES.woff.issued)?.title).toBe('Sunmi V3H ρεσεψιόν is not answering');
		expect(english(DONE_SAMPLES.wfail.issued)?.title).toBe('Sunmi V3H ρεσεψιόν did not print');
		// Rewritten by D-W64-2S (card w64-w2e): the printer by its name.
		expect(english(DONE_SAMPLES.wdone.issued)?.title).toBe(
			'Printed on the printer “Ενσωματωμένος εκτυπωτής”'
		);
	});
});

describe('🔴 a browser’s print on the web’s 115 (wave 6.3, card w63-w6c, screen 129; D-W63-6S)', () => {
	const own = { ownStationId: DONE_BROWSER_STATION };
	const patientOf = (
		issued: ReturnType<typeof sampleBrowserPrint>,
		context: Parameters<typeof tillSaleDonePage>[1] = own,
		locale: 'el' | 'en' = 'el'
	) => tillSaleDonePage(issued, context, locale).rows.at(-1);
	const elsewhere = { stationId: DONE_OTHER_BROWSER_STATION, stationName: 'edoctor web (2)' };

	it('🔴 D-W63-6S (R1): this browser’s own browser print waiting ⇒ «Εκτύπωση από τον browser» with «Εκτύπωση» — however long it waits, never «δεν απαντά»', () => {
		for (const ago of [5_000, 60_000, 3_600_000]) {
			expect(patientOf(sampleBrowserPrint(ago))).toEqual({
				id: 'patient',
				label: 'Στον ασθενή',
				title: 'Εκτύπωση από τον browser',
				line: 'Ανοίγει το παράθυρο εκτύπωσης του υπολογιστή.',
				action: 'print',
				alternative: null,
				device: null
			});
		}
	});

	it('🔴 D-W63-6S (R1): recorded ⇒ «Τυπώθηκε από τον browser» with «Εκτύπωση» again (a copy); the deferred note under it', () => {
		const done = { status: 'done', doneAt: DONE_SERVER_AT } as const;
		expect(patientOf(sampleBrowserPrint(60_000, done))).toEqual({
			id: 'patient',
			label: 'Στον ασθενή',
			title: 'Τυπώθηκε από τον browser',
			line: null,
			action: 'print',
			alternative: null,
			device: null
		});
		const deferred = {
			...sampleBrowserPrint(60_000, done),
			transmission: { state: 'deferred', mark: null, qrUrl: null, rejection: null }
		} as const;
		expect(patientOf(deferred)?.line).toBe('Με τη σημείωση ετεροχρονισμού, όπως ορίζει ο νόμος.');
	});

	it('🔴 D-W63-6S (R3): another computer’s ⇒ «Εκτύπωση από τον browser στη {συσκευή}» with its line, then «Τυπώθηκε από τον browser στη {συσκευή}» — no button, never «δεν απαντά» / «Ξανά στη»', () => {
		for (const ago of [5_000, 60_000, 660_000]) {
			expect(patientOf(sampleBrowserPrint(ago, elsewhere))).toEqual({
				id: 'patient',
				label: 'Στον ασθενή',
				title: 'Εκτύπωση από τον browser στη edoctor web (2)',
				line: 'Τυπώνει όταν πατηθεί «Εκτύπωση» στον υπολογιστή.',
				action: null,
				alternative: null,
				device: null
			});
		}
		// Where the page knows no station of its own, the server's station is another computer's.
		expect(patientOf(sampleBrowserPrint(60_000), {})?.title).toBe(
			'Εκτύπωση από τον browser στη edoctor web'
		);
		expect(
			patientOf(
				sampleBrowserPrint(60_000, { ...elsewhere, status: 'done', doneAt: DONE_SERVER_AT })
			)
		).toMatchObject({
			title: 'Τυπώθηκε από τον browser στη edoctor web (2)',
			line: null,
			action: null
		});
	});

	it('D-W63-6S (negative): another computer’s print that did not come out (a browser print of before 6.3, out of its time) is the browser’s here — never «δεν τύπωσε»', () => {
		expect(
			patientOf(sampleBrowserPrint(660_000, { ...elsewhere, status: 'failed', failure: 'expired' }))
		).toMatchObject({ title: 'Εκτύπωση από τον browser', action: 'print', device: null });
	});

	it('D-W63-6S · U-140: the English words of a browser’s print', () => {
		const english = (issued: ReturnType<typeof sampleBrowserPrint>) => patientOf(issued, own, 'en');
		const done = { status: 'done', doneAt: DONE_SERVER_AT } as const;
		expect(english(sampleBrowserPrint(60_000, done))?.title).toBe('Printed from the browser');
		expect(english(sampleBrowserPrint(60_000, elsewhere))).toMatchObject({
			title: 'Printing from the browser on edoctor web (2)',
			line: 'It prints when “Print” is pressed on the computer.'
		});
		expect(english(sampleBrowserPrint(60_000, { ...elsewhere, ...done }))?.title).toBe(
			'Printed from the browser on edoctor web (2)'
		);
	});

	it('🔴 D-W63-6S (Α-6S of `w63-b6d`): «Εκτύπωση» prints THIS browser’s own waiting job — «Αντίγραφο» with its time for a reprint; none for anything else', () => {
		expect(tillSaleDoneWaitingPrint(sampleBrowserPrint(60_000), DONE_BROWSER_STATION)).toEqual({
			jobId: DONE_JOB,
			copyAt: null
		});
		const copy = sampleBrowserPrint(60_000, { copy: true });
		expect(tillSaleDoneWaitingPrint(copy, DONE_BROWSER_STATION)).toEqual({
			jobId: DONE_JOB,
			copyAt: copy.delivery?.createdAt
		});
		for (const [issued, station] of [
			[sampleBrowserPrint(60_000), null],
			[sampleBrowserPrint(60_000, elsewhere), DONE_BROWSER_STATION],
			[
				sampleBrowserPrint(60_000, { status: 'done', doneAt: DONE_SERVER_AT }),
				DONE_BROWSER_STATION
			],
			[sampleBrowserPrint(60_000, { status: 'failed', failure: 'expired' }), DONE_BROWSER_STATION],
			[sampleBrowserPrint(60_000, { jobId: null }), DONE_BROWSER_STATION],
			[sampleBrowserPrint(60_000, { copy: true, createdAt: null }), DONE_BROWSER_STATION],
			[sampleDevicePrint(60_000, { stationId: DONE_BROWSER_STATION }), DONE_BROWSER_STATION],
			[DONE_SAMPLES.cash.issued, DONE_BROWSER_STATION],
			[DONE_SAMPLES.card.issued, DONE_BROWSER_STATION]
		] as const) {
			expect(tillSaleDoneWaitingPrint(issued, station)).toBeNull();
		}
	});
});
