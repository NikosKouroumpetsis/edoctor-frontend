import { tick } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { tillStationStorageKey } from '$shared/config/env';
import { writeTillStation } from '$shared/storage/till-station-storage';
import { tillQueryKeys } from '$modules/till/api/keys';
import { tillWriteFailureText } from '$modules/till/lib/business';
import {
	ACTIONS_PATH,
	BROWSER,
	CARTS_PATH,
	DOCUMENT,
	DOCUMENT_PATH,
	FOLLOW_UP_PATH,
	JOB,
	JOB_PATH,
	JOBS_PATH,
	MOBILE,
	NEW_CART,
	NOW,
	OFFICE,
	OTHER_BROWSER,
	PREFERENCES_PATH,
	PRINT_JOB,
	PRINT_MODEL_PATH,
	QR,
	STATIONS_PATH,
	SUNMI_STATION,
	TEMPLATE_PATH,
	ackPath,
	at,
	browserPrint,
	cardSms,
	devicePrint,
	followUpView,
	issuedView,
	ok,
	openDone,
	printModelView,
	refused,
	type DoneCall
} from './done.sample';

const page = () => screen.findByTestId('till-sale-done-card');
const text = (testId: string) =>
	screen.getByTestId(testId).textContent?.replace(/\s+/gu, ' ').trim();
const press = (testId: string) => fireEvent.click(screen.getByTestId(testId));
const dialog = () => screen.findByTestId('till-sale-done-again-ways');
const way = (name: 'PRINT' | 'SMS' | 'EMAIL') =>
	screen.getByTestId(`till-sale-done-again-way-${name}`);
const KEY = new RegExp(`^till-sale-again:${DOCUMENT}:[0-9a-f-]{36}$`, 'u');

beforeEach(() => {
	vi.useFakeTimers({
		now: NOW,
		shouldAdvanceTime: true,
		toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date']
	});
	vi.mocked(goto).mockClear();
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.unstubAllGlobals();
	window.localStorage.clear();
	window.sessionStorage.clear();
});

describe('🔴 screen 115 «Εκδόθηκε» (wave 6.2, card w62-w14; D-W62-E4 … E8, EA, EH)', () => {
	it('🔴 D-W62-E4 (negative): opening it only READS the receipt — no write, nothing kept by the browser, no provider’s words, no whole phone or email; no «‹», no «×»', async () => {
		const { calls, writes } = openDone({ reads: [issuedView()] });
		await page();
		expect(writes()).toEqual([]);
		expect(new Set(calls.map((call) => call.path))).toEqual(new Set([DOCUMENT_PATH]));
		expect(window.localStorage.length).toBe(0);
		expect(window.sessionStorage.length).toBe(0);
		const body = document.body.textContent ?? '';
		for (const word of ['Λόγια του παρόχου', '6971000001', 'eleni@example.test']) {
			expect(body).not.toContain(word);
		}
		expect(screen.queryByRole('link', { name: /Κλείσιμο|‹/u })).toBeNull();
	});

	it('D-W62-E5 · E9 (`q15=cash`): the series, «Εκδόθηκε» «Σήμερα 15:08 · Μετρητά», the card with the number bold, the QR, «ΑΑΔΕ» with its MARK, the browser’s print ON, the three buttons', async () => {
		openDone({ reads: [issuedView()] });
		await page();
		expect(text('till-sale-done-eyebrow')).toBe('Απόδειξη παροχής υπηρεσιών');
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Εκδόθηκε');
		expect(text('till-sale-done-lead')).toBe('Σήμερα 15:08 · Μετρητά');
		expect(text('till-sale-done-amount')).toBe('90,00 €');
		expect(screen.getByTestId('till-sale-done-number').tagName).toBe('B');
		expect(text('till-sale-done-number')).toBe('ΑΠΥ-Α 129');
		expect(text('till-sale-done-summary')).toBe('2 είδη · Ιδιώτης');
		expect(screen.getByRole('img', { name: 'QR της απόδειξης' })).toBeInTheDocument();
		expect(text('till-sale-done-qr')).toContain('Σκανάρετε για την απόδειξη');
		expect(text('till-sale-done-row-aade')).toBe('ΑΑΔΕ Διαβιβάστηκε MARK 400001924190841');
		expect(text('till-sale-done-row-patient')).toContain('Εκτύπωση από τον browser');
		// Rewritten by D-W62-E9 (card w62-w14p): «Εκτύπωση» was drawn off in round A's page; it prints now.
		expect(screen.getByTestId('till-sale-done-print')).toBeEnabled();
		expect(screen.queryByTestId('till-sale-done-print-sheet')).toBeNull();
		expect(screen.queryByTestId('till-sale-done-change')).toBeNull();
		expect(text('till-sale-done-new')).toBe('Νέα απόδειξη');
		expect(text('till-sale-done-again')).toBe('Στείλτε ξανά');
		expect(screen.getByTestId('till-sale-done-to-till')).toHaveAttribute('href', '/doctor/till');
		expect(document.body.innerHTML).not.toMatch(/hover:(?:bg|text|border)-/u);
	});

	it('🔴 D-W63-6N (owner 12/12): the actions read «Πίσω στο ταμείο» ⇒ «Νέα απόδειξη» ⇒ «Στείλτε ξανά», and «Νέα απόδειξη» stays the filled one', async () => {
		openDone({ reads: [issuedView()] });
		await page();
		const order = [...screen.getByTestId('till-sale-done-actions').children].map((child) =>
			child.getAttribute('data-testid')
		);

		expect(order).toEqual(['till-sale-done-to-till', 'till-sale-done-new', 'till-sale-done-again']);
		expect(screen.getByTestId('till-sale-done-new').className).toContain('bg-secondary');
		expect(screen.getByTestId('till-sale-done-to-till').className).not.toContain('bg-secondary');
		expect(screen.getByTestId('till-sale-done-again').className).not.toContain('bg-secondary');
	});

	// Rewritten by D-W64-2J (U-318 over D-W62-B9 / E5, card w64-w2): «ONLY from the page’s memory of 112 — gone without it (a
	// refresh)» ⇒ from the payment the server keeps (`payments[].cashGivenInCents`): there after a refresh too; none without it.
	it('🔴 D-W62-B9 · E5 · D-W64-2J (`q15=cashgiven`): «Δόθηκαν · Ρέστα» from the cash payment the server keeps — after a refresh too; none without it, none stored', async () => {
		const cash = (cashGivenInCents: number | null) =>
			issuedView({
				payments: [{ paymentMethod: 'cash', amountInCents: 9000, cashGivenInCents }]
			});
		openDone({ reads: [cash(10_000)] });
		await page();
		expect(text('till-sale-done-change')).toBe('Δόθηκαν 100,00 € · Ρέστα 10,00 €');
		expect(screen.getByTestId('till-sale-done-change-amount').tagName).toBe('B');
		expect(window.localStorage.length).toBe(0);
		cleanup();
		openDone({ reads: [cash(null)] });
		await page();
		expect(screen.queryByTestId('till-sale-done-change')).toBeNull();
	});

	it('D-W62-E5 · E7 (`q15=card`): «Σήμερα 15:08 · Κάρτα · WebECR», the patient, the SMS sent with what is left', async () => {
		openDone({ reads: [cardSms()] });
		await page();
		expect(text('till-sale-done-lead')).toBe('Σήμερα 15:08 · Κάρτα · WebECR');
		expect(text('till-sale-done-summary')).toBe('2 είδη · Σοφία Ρήγα');
		expect(text('till-sale-done-row-patient')).toBe(
			`Στον ασθενή SMS στο ${MOBILE} Στάλθηκε 15:08 · μένουν 239 SMS`
		);
	});

	it('🔴 D-W62-E5 · EH (`q15=sending` ⇒ sent): NO QR before the transmission; the page reads again by itself, changes, and STOPS once settled', async () => {
		const sending = cardSms({
			transmission: { state: 'TRANSMITTING', mark: null, qrUrl: null, rejectionReason: null },
			delivery: { method: 'SMS', status: 'AWAITING_TRANSMISSION', recipientMasked: MOBILE },
			pollIntervalMs: 2000
		});
		const { reads } = openDone({ reads: [sending, cardSms()] });
		await page();
		expect(screen.queryByTestId('till-sale-done-qr')).toBeNull();
		expect(text('till-sale-done-row-aade')).toContain('Διαβιβάζεται…');
		expect(screen.getByTestId('till-sale-done-card')).toHaveAttribute('aria-busy', 'true');
		await vi.advanceTimersByTimeAsync(2100);
		await waitFor(() => expect(text('till-sale-done-row-aade')).toContain('Διαβιβάστηκε'));
		expect(screen.getByTestId('till-sale-done-qr')).toBeInTheDocument();
		const read = reads().length;
		await vi.advanceTimersByTimeAsync(10_000);
		expect(reads().length).toBe(read);
	});

	// Rewritten by w64-w5b (D-W64-5A, the end of D-W61-08 for 115): «Διόρθωση» comes with 134 — only with the server’s CORRECT
	// (none here; before: never).
	it('🔴 D-W62-E5 · D-W64-5A (`q15=rejected`): «Η απόδειξη θέλει διόρθωση», our reason, NO «Στείλτε ξανά»; NO «Διόρθωση» without the server’s CORRECT', async () => {
		openDone({
			reads: [
				issuedView({
					series: { name: 'Τιμολόγιο παροχής υπηρεσιών', abbreviation: 'ΤΠΥ-Α', number: 15 },
					customerName: 'Φαρμακευτική Αττικής Α.Ε.',
					trader: { taxNumber: '094014201' },
					transmission: {
						state: 'REJECTED',
						mark: null,
						qrUrl: null,
						rejectionReason: 'INVALID_DATA'
					}
				})
			]
		});
		await page();
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
			'Η απόδειξη θέλει διόρθωση'
		);
		expect(text('till-sale-done-lead')).toBe(
			'Η ΤΠΥ-Α 15 κόπηκε, αλλά ο πάροχος δεν τη δέχτηκε. Μετρά στο ταμείο· διορθώνεται χωρίς νέα πληρωμή.'
		);
		expect(text('till-sale-done-row-aade')).toBe(
			'ΑΑΔΕ Ο πάροχος δεν τη δέχτηκε Κάποιο στοιχείο της απόδειξης ή του πελάτη δεν είναι αποδεκτό.'
		);
		expect(screen.queryByTestId('till-sale-done-again')).toBeNull();
		expect(screen.queryByText('Διόρθωση')).toBeNull();
		expect(document.body.textContent).not.toContain('094014201');
	});

	it('🔴 w64-w5d · D-W64-5D: refused at issue WITH a MARK — «Η ΑΠΥ-Α 129 κόπηκε, …» then «Η απόδειξη έχει ήδη MARK, …» (never «διορθώνεται χωρίς νέα πληρωμή»); no «Διόρθωση», no «Στείλτε ξανά»', async () => {
		openDone({
			reads: [
				issuedView({
					pageActions: [],
					transmission: {
						state: 'REJECTED',
						mark: null,
						qrUrl: null,
						rejectionReason: 'CARD_PAYMENT_MISSING'
					},
					rejection: {
						reason: 'CARD_PAYMENT_NOT_FOUND',
						suggestedAction: null,
						actions: [],
						cancel: null
					},
					signing: { uid: 'u-1', mark: '400000000134505' }
				})
			]
		});
		await page();
		expect(text('till-sale-done-lead')).toBe(
			"Η ΑΠΥ-Α 129 κόπηκε, αλλά ο πάροχος δεν τη δέχτηκε. Η απόδειξη έχει ήδη MARK, γι' αυτό δεν διορθώνεται ούτε ξαναστέλνεται από εδώ."
		);
		expect(screen.queryByTestId('till-sale-done-fix')).toBeNull();
		expect(screen.queryByTestId('till-sale-done-again')).toBeNull();
	});

	it('🔴 w64-w5b · D-W64-5A (`sale.js:519` `fix`): refused with the server’s CORRECT — «Διόρθωση» under «ΑΑΔΕ» ⇒ 134 of the receipt, one step on (its «‹» comes back to 115)', async () => {
		openDone({
			reads: [
				issuedView({
					pageActions: ['CORRECT'],
					transmission: {
						state: 'REJECTED',
						mark: null,
						qrUrl: null,
						rejectionReason: 'CARD_PAYMENT_MISSING'
					}
				})
			]
		});
		await page();
		const fix = within(screen.getByTestId('till-sale-done-row-aade')).getByTestId(
			'till-sale-done-fix'
		);
		expect(fix).toHaveTextContent('Διόρθωση');
		expect(fix).toHaveAttribute('href', `/doctor/till-documents/${DOCUMENT}/fix`);
		vi.mocked(goto).mockClear();
		await fireEvent.click(fix);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-documents/${DOCUMENT}/fix`, {
			state: { tillFix: { depth: 1 } },
			persistState: true
		});
		expect(screen.queryByTestId('till-sale-done-again')).toBeNull();
	});

	it('🔴 D-W62-EH (negative): a QR link that is not `https:` is never drawn', async () => {
		openDone({
			reads: [
				issuedView({
					transmission: {
						state: 'TRANSMITTED',
						mark: '400001924190841',
						qrUrl: 'http://example.test/receipt',
						rejectionReason: null
					}
				})
			]
		});
		await page();
		expect(screen.queryByTestId('till-sale-done-qr')).toBeNull();
		expect(screen.queryByRole('img')).toBeNull();
	});

	it('🔴 D-W62-E4 · CE (negative): a receipt not the doctor’s (404) or an ended licence ⇒ «Ταμείο» in place of the page', async () => {
		openDone({ reads: [null] });
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/doctor/till', { replace: true }));
		cleanup();
		vi.mocked(goto).mockClear();
		openDone({ reads: [issuedView()] }, { ended: true });
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/doctor/till', { replace: true }));
	});
});

describe('🔴 «Στείλτε ξανά» and «Ξανά» of screen 115 (wave 6.2, card w62-w14; D-W62-E1 · E7 · E8)', () => {
	it('🔴 D-W62-E8 (negative): the window opens on what may be sent (a read); «Αποστολή» with no way says «Διαλέξτε πώς.» and calls NOTHING', async () => {
		const { calls, writes } = openDone({ reads: [cardSms()] });
		await page();
		await press('till-sale-done-again');
		await dialog();
		expect(calls.some((call) => call.path === FOLLOW_UP_PATH && call.method === 'GET')).toBe(true);
		// Rewritten by D-W62-E9 (card w62-w14p): «Εκτύπωση» is the browser's print, on.
		expect(way('PRINT')).toBeEnabled();
		expect(text(`till-sale-done-again-way-PRINT`)).toBe('Εκτύπωση Από τον browser.');
		await press('till-sale-done-again-send');
		expect(await screen.findByTestId('till-sale-done-again-choose')).toHaveTextContent(
			'Διαλέξτε πώς.'
		);
		expect(writes()).toEqual([]);
	});

	it('🔴 D-W62-E8 · E1: the kept mobile with NO field — ONE send with its key (a double press is one), from this browser’s new station, «Το SMS φεύγει»', async () => {
		const { writes, messages } = openDone({ reads: [cardSms()] });
		await page();
		await press('till-sale-done-again');
		await dialog();
		expect(text('till-sale-done-again-way-SMS')).toBe(
			`SMS Στο κινητό της/του Σοφία Ρήγα: ${MOBILE}`
		);
		await fireEvent.click(way('SMS'));
		expect(screen.queryByTestId('till-sale-done-again-mobile')).toBeNull();
		await press('till-sale-done-again-send');
		await press('till-sale-done-again-send');
		await waitFor(() => expect(messages()).toContain('Το SMS φεύγει'));
		const sends = writes().filter((call) => call.path === JOBS_PATH);
		expect(sends).toHaveLength(1);
		expect(sends[0].headers.get('Idempotency-Key')).toMatch(KEY);
		expect(sends[0].body).toEqual({
			officeId: OFFICE,
			stationId: BROWSER,
			documentId: DOCUMENT,
			method: 'SMS'
		});
		expect(writes().filter((call) => call.path === STATIONS_PATH)).toHaveLength(1);
		await waitFor(() => expect(screen.queryByTestId('till-sale-done-again-ways')).toBeNull());
	});

	it('🔴 D-W62-EI (negative): SMS / email with no station of this browser (no name free, or the station refused) is NEVER silent — the till’s words, NOTHING sent, the window stays', async () => {
		const taken = refused(422, 'Validation Error: stationName must be unique per office.');
		for (const stations of [[taken, taken, taken, taken, taken], [refused(500, 'down')]]) {
			cleanup();
			const { writes, messages } = openDone({ reads: [cardSms()], stations: [...stations] });
			await page();
			await press('till-sale-done-again');
			await dialog();
			await fireEvent.click(way('SMS'));
			await press('till-sale-done-again-send');
			await waitFor(() => expect(messages()).toEqual([tillWriteFailureText('unknown', 'el')]));
			expect(writes().filter((call) => call.path === JOBS_PATH)).toEqual([]);
			expect(screen.getByTestId('till-sale-done-again-ways')).toBeInTheDocument();
		}
	});

	it('🔴 D-W62-E8 (negative): a mobile or an email typed wrong says it in its field and sends nothing; the email typed right is ONE send to it, «Το email φεύγει»', async () => {
		const { writes, messages } = openDone({
			reads: [issuedView()],
			followUp: followUpView({
				// D-W62-EF (`w62-b14b`): the follow-up's recipient is masked alone.
				recipient: { phoneMasked: null, emailMasked: null }
			})
		});
		await page();
		await press('till-sale-done-again');
		await dialog();
		expect(text('till-sale-done-again-way-SMS')).toBe('SMS Σε κινητό που γράφετε.');
		await fireEvent.click(way('SMS'));
		const mobile = within(screen.getByTestId('till-sale-done-again-dialog')).getByRole('textbox');
		await fireEvent.input(mobile, { target: { value: '6944' } });
		await press('till-sale-done-again-send');
		expect(await screen.findByText('Γράψτε ένα ελληνικό κινητό, π.χ. 69…')).toBeInTheDocument();
		expect(writes()).toEqual([]);
		await fireEvent.click(way('EMAIL'));
		const email = within(screen.getByTestId('till-sale-done-again-dialog')).getByRole('textbox');
		await fireEvent.input(email, { target: { value: 'patient@' } });
		await press('till-sale-done-again-send');
		expect(await screen.findByText('Γράψτε ένα σωστό email.')).toBeInTheDocument();
		expect(writes()).toEqual([]);
		await fireEvent.input(email, { target: { value: 'patient@example.test' } });
		await press('till-sale-done-again-send');
		await waitFor(() => expect(messages()).toContain('Το email φεύγει'));
		const sends = writes().filter((call) => call.path === JOBS_PATH);
		expect(sends.map((call) => call.body)).toEqual([
			{
				officeId: OFFICE,
				stationId: BROWSER,
				documentId: DOCUMENT,
				method: 'EMAIL',
				email: 'patient@example.test'
			}
		]);
	});

	it('🔴 D-W62-E8 · EH (`q15=sending`): before the transmission the SMS row is OFF with «Μόλις διαβιβαστεί η απόδειξη.»', async () => {
		openDone({
			reads: [
				cardSms({
					transmission: { state: 'TRANSMITTING', mark: null, qrUrl: null, rejectionReason: null },
					pollIntervalMs: 2000
				})
			],
			followUp: followUpView({
				actions: [
					{ method: 'SMS', allowed: false, reason: 'RECEIPT_NOT_TRANSMITTED' },
					{ method: 'EMAIL', allowed: true, reason: null }
				]
			})
		});
		await page();
		await press('till-sale-done-again');
		await dialog();
		expect(way('SMS')).toBeDisabled();
		expect(text('till-sale-done-again-way-SMS')).toBe('SMS Μόλις διαβιβαστεί η απόδειξη.');
	});

	it('🔴 D-W62-E1 · E8: a send whose answer never came keeps its key (the same press again is the same send); the server’s reason is said in its words', async () => {
		const { writes, messages } = openDone({
			reads: [cardSms()],
			sends: [
				{ status: 503, body: {} },
				refused(409, 'Already exist: NO_SMS_UNITS'),
				ok({ job: { id: JOB } }, 201)
			]
		});
		await page();
		await press('till-sale-done-again');
		await dialog();
		await fireEvent.click(way('SMS'));
		await press('till-sale-done-again-send');
		await waitFor(() => expect(writes().filter((call) => call.path === JOBS_PATH)).toHaveLength(1));
		await press('till-sale-done-again-send');
		await waitFor(() => expect(writes().filter((call) => call.path === JOBS_PATH)).toHaveLength(2));
		await waitFor(() =>
			expect(messages()).toContain('Δεν έχετε διαθέσιμα SMS. Μπορείτε να τη στείλετε με email.')
		);
		const keys = writes()
			.filter((call) => call.path === JOBS_PATH)
			.map((call) => call.headers.get('Idempotency-Key'));
		expect(keys[0]).toBe(keys[1]);
	});

	it('🔴 D-W62-E7 (`q15=smsfail`): «Ξανά» is ONE action on the failed send’s job with its key — «Το SMS φεύγει»; the issuance’s SMS (no job) ONE send to the kept recipient', async () => {
		const failed = (jobId: string | null) =>
			cardSms({
				delivery: { method: 'SMS', status: 'FAILED', doneAt: null, recipientMasked: MOBILE, jobId }
			});
		const first = openDone({ reads: [failed(JOB)] });
		await page();
		expect(text('till-sale-done-row-patient')).toBe(
			`Στον ασθενή Το SMS στο ${MOBILE} δεν στάλθηκε Στείλτε το ξανά ή με άλλον τρόπο. Ξανά`
		);
		await press('till-sale-done-retry');
		await press('till-sale-done-retry');
		await waitFor(() => expect(first.messages()).toContain('Το SMS φεύγει'));
		const actions = first.writes().filter((call) => call.path === ACTIONS_PATH);
		expect(actions).toHaveLength(1);
		expect(actions[0].body).toEqual({ officeId: OFFICE, action: 'SMS' });
		expect(actions[0].headers.get('Idempotency-Key')).toMatch(KEY);
		cleanup();
		window.localStorage.clear();
		const second = openDone({ reads: [failed(null)] });
		await page();
		await press('till-sale-done-retry');
		await waitFor(() => expect(second.messages()).toContain('Το SMS φεύγει'));
		expect(
			second
				.writes()
				.filter((call) => call.path === JOBS_PATH)
				.map((call) => call.body)
		).toEqual([{ officeId: OFFICE, stationId: BROWSER, documentId: DOCUMENT, method: 'SMS' }]);
	});
});

describe('🔴 «Νέα απόδειξη» of screen 115 (wave 6.2, cards w62-w14, w62-w14b; D-W62-EA · ED · EI)', () => {
	it('D-W62-EA · ED: the office’s open receipt read fresh — none ⇒ ONE new receipt of the same office (only its office in the body: the start series is the server’s) ⇒ its 107, «Νέα απόδειξη»', async () => {
		const { calls, writes, messages } = openDone({ reads: [issuedView()] });
		await page();
		await press('till-sale-done-new');
		await press('till-sale-done-new');
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${NEW_CART}`, { replace: false })
		);
		expect(calls.some((call) => call.path === `${CARTS_PATH}/active`)).toBe(true);
		const creates = writes().filter((call) => call.path === CARTS_PATH);
		expect(creates.map((call) => call.body)).toEqual([{ officeId: OFFICE }]);
		expect(messages()).toContain('Νέα απόδειξη');
	});

	// Rewritten by D-W62-EI (card w62-w14b, round B of 115, as the task doc orders): «another receipt already open (409) ⇒
	// «Ταμείο»» — 115's «Νέα απόδειξη» is 96's ONE action: the question «Υπάρχει ανοιχτή απόδειξη».
	it('🔴 D-W62-EA · EI: another receipt open in the office ⇒ «Υπάρχει ανοιχτή απόδειξη» — nothing written; «Συνέχεια αυτής» ⇒ its 107', async () => {
		const OPEN = '0199a0d0-0000-7000-8000-000000000320';
		const { writes } = openDone({
			reads: [issuedView()],
			active: {
				id: OPEN,
				status: 'ACTIVE',
				counterpart: null,
				lines: [{ description: 'Ιατρική επίσκεψη' }],
				totals: { totalAmountInCents: 5000 }
			}
		});
		await page();
		await press('till-sale-done-new');
		expect(await screen.findByTestId('till-new-receipt-ask')).toBeInTheDocument();
		expect(writes().filter((call) => call.path === CARTS_PATH)).toEqual([]);
		await press('till-new-receipt-ask-keep');
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${OPEN}`, { replace: false })
		);
		expect(writes().filter((call) => call.path === CARTS_PATH)).toEqual([]);
	});
});

describe('the issued receipt’s time (D-W62-E5)', () => {
	it('D-W62-E5: an earlier day says its date', async () => {
		openDone({ reads: [issuedView({ issuedAt: at('15:08').replace('12-06', '11-16') })] });
		await page();
		expect(text('till-sale-done-lead')).toBe('16 Νοε 15:08 · Μετρητά');
		expect(QR).toContain('example.test');
	});
});

describe('🔴 the browser’s print of screen 115 (wave 6.2, card w62-w14p; D-W62-E9)', () => {
	let restore: (() => void) | null = null;
	afterEach(() => {
		restore?.();
		restore = null;
	});
	const sheet = () => screen.queryByTestId('till-sale-done-print-sheet');
	/** The browser's print window, stubbed: jsdom has none, and no test ever prints. */
	const printer = () => {
		const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
		restore = () => print.mockRestore();
		return print;
	};
	const printReads = (calls: { method: string; path: string }[]) =>
		calls.filter((call) => call.method === 'GET' && call.path === PRINT_MODEL_PATH);
	/** Every answer of a print the cache still holds (none once it printed). */
	const kept = (client: QueryClient) =>
		client
			.getQueryCache()
			.findAll({ queryKey: [...tillQueryKeys.sale(), 'print'] })
			.filter((query) => query.state.data !== undefined);

	// D-W63-6A (card w63-w6): on a desktop browser the print window's `afterprint` still ends it — iPhone / iPad below.
	// Rewritten by D-W63-6S (card w63-w6c, as the card orders): «nothing written» — the print writes its job on this browser's
	// station before it prints and records it ONCE after it (its own guards below).
	it('🔴 D-W62-E9: «Εκτύπωση» — ONE new read of the print model, the receipt drawn for the printer alone (never on the screen), ONE `window.print()`; after it the sheet is gone and the cache holds no answer', async () => {
		const print = printer();
		const { calls, client, writes } = openDone({ reads: [issuedView()] });
		await page();
		await press('till-sale-done-print');
		await press('till-sale-done-print');
		await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
		expect(printReads(calls)).toHaveLength(1);
		expect(calls.some((call) => call.path === PREFERENCES_PATH)).toBe(true);
		expect(calls.some((call) => call.path === TEMPLATE_PATH)).toBe(true);
		expect(writes().map((call) => call.path)).toEqual([STATIONS_PATH, JOBS_PATH]);
		const area = sheet();
		expect(area?.parentElement).toBe(document.body);
		expect(area).toHaveAttribute('data-print-sheet');
		expect(area).toHaveClass('hidden', 'print:block');
		expect(within(area as HTMLElement).getByTestId('till-sale-receipt')).toHaveAttribute(
			'data-style',
			'modern'
		);
		expect(area?.textContent).toContain('ΑΠΥ-Α 129');
		expect(area?.textContent).not.toContain('6971000001');
		expect(screen.getByTestId('till-sale-done-print')).toHaveAttribute('aria-busy', 'true');
		window.dispatchEvent(new Event('afterprint'));
		await waitFor(() => expect(sheet()).toBeNull());
		expect(kept(client)).toEqual([]);
		expect(screen.getByTestId('till-sale-done-print')).not.toHaveAttribute('aria-busy');
		// Rewritten by D-W63-6S (card w63-w6c): the print made this browser's station in the office — its ONE memory
		// (D-W62-EI: the office's id ⇒ the station's id, and the device key), nothing of the receipt.
		expect(window.localStorage.length).toBe(1);
		const memory = JSON.parse(window.localStorage.getItem(tillStationStorageKey) ?? '{}');
		expect(Object.keys(memory).sort()).toEqual(['key', 'stations', 'v']);
		expect(memory.stations).toEqual({ [OFFICE]: BROWSER });
		expect(window.sessionStorage.length).toBe(0);
	});

	it('D-W62-E9: each press reads anew — a second print after the first is a second read and a second `print()`', async () => {
		const print = printer();
		const { calls } = openDone({ reads: [issuedView()] });
		await page();
		await press('till-sale-done-print');
		await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
		window.dispatchEvent(new Event('afterprint'));
		await waitFor(() => expect(sheet()).toBeNull());
		await press('till-sale-done-print');
		await waitFor(() => expect(print).toHaveBeenCalledTimes(2));
		expect(printReads(calls)).toHaveLength(2);
	});

	it('🔴 D-W62-E9 (negative): a read that fails — the page’s common error, NO `print()`, no sheet, nothing kept', async () => {
		const print = printer();
		const { calls, client, messages } = openDone({
			reads: [issuedView()],
			prints: [{ status: 503, body: {} }, null]
		});
		await page();
		await press('till-sale-done-print');
		await waitFor(() =>
			expect(messages()).toContain(
				'Δεν μπορέσαμε να φορτώσουμε τη σελίδα. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			)
		);
		expect(print).not.toHaveBeenCalled();
		expect(sheet()).toBeNull();
		expect(kept(client)).toEqual([]);
		await press('till-sale-done-print');
		await waitFor(() => expect(printReads(calls)).toHaveLength(2));
		await waitFor(() => expect(messages()).toHaveLength(2));
		expect(print).not.toHaveBeenCalled();
	});

	it('D-W62-E9: a template that is not read prints the default layout — never a failed print', async () => {
		const print = printer();
		openDone({
			reads: [issuedView()],
			preferences: refused(500, 'EC500'),
			prints: [printModelView({ transmissionState: 'deferred', signing: null, qr: null })]
		});
		await page();
		await press('till-sale-done-print');
		await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
		const area = sheet() as HTMLElement;
		expect(within(area).getByTestId('till-sale-receipt')).toHaveAttribute('data-style', 'classic');
		expect(within(area).getByTestId('till-sale-receipt-deferred')).toHaveTextContent(
			'Απώλεια Διασύνδεσης'
		);
	});

	// Rewritten by D-W63-6S (card w63-w6c, as the card orders: «Το ίδιο για «Στείλτε ξανά ⇒ Εκτύπωση»»): «nothing written, no
	// station» — the print is the 115's «Εκτύπωση»: a job on this browser's station, recorded ONCE after it.
	it('🔴 D-W62-E8 · E9 · D-W63-6S: «Στείλτε ξανά» ⇒ «Εκτύπωση» closes the window and prints in the browser — ONE job on this browser’s station (PRINT, no recipient), ONE record after it', async () => {
		const print = printer();
		const { writes } = openDone({ reads: [cardSms()] });
		await page();
		await press('till-sale-done-again');
		await dialog();
		await fireEvent.click(way('PRINT'));
		expect(text('till-sale-done-again-send')).toBe('Εκτύπωση');
		await press('till-sale-done-again-send');
		await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
		await waitFor(() => expect(screen.queryByTestId('till-sale-done-again-ways')).toBeNull());
		expect(writes().map((call) => [call.path, call.body])).toEqual([
			[STATIONS_PATH, expect.objectContaining({ officeId: OFFICE })],
			[JOBS_PATH, { officeId: OFFICE, stationId: BROWSER, documentId: DOCUMENT, method: 'PRINT' }]
		]);
		window.dispatchEvent(new Event('afterprint'));
		await waitFor(() => expect(writes()).toHaveLength(3));
		expect(writes()[2]).toMatchObject({
			path: ackPath(PRINT_JOB),
			body: { officeId: OFFICE, outcome: 'PRINTED' }
		});
	});
});

describe('🔴 the browser’s print of screen 115, its four fixes (wave 6.3, card w63-w6, screen 129; D-W63-6A)', () => {
	const IPHONE =
		'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
	const IPAD =
		'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15';
	const restores: (() => void)[] = [];
	afterEach(() => {
		while (restores.length) restores.pop()?.();
	});
	const sheet = () => screen.queryByTestId('till-sale-done-print-sheet');
	const printer = () => {
		const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
		restores.push(() => print.mockRestore());
		return print;
	};
	/** This browser as an iPhone / iPad says it is (its user agent, its touch points) — read when the page opens. */
	const asDevice = (userAgent: string, touchPoints: number) => {
		const agent = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
		restores.push(() => agent.mockRestore());
		// jsdom has no touch points of its own: one for this test, gone after it.
		Object.defineProperty(navigator, 'maxTouchPoints', {
			configurable: true,
			get: () => touchPoints
		});
		restores.push(() => Reflect.deleteProperty(navigator, 'maxTouchPoints'));
	};

	it('🔴 D-W63-6A: while it prints the page’s title is the receipt’s — «Απόδειξη ΑΠΥ-Α 129» (the PDF’s name) — and after it the page’s own again', async () => {
		const print = printer();
		let titled = '';
		print.mockImplementation(() => {
			titled = document.title;
		});
		openDone({ reads: [issuedView()] });
		await page();
		expect(document.title).toBe('Εκδόθηκε | eDoctor');
		await press('till-sale-done-print');
		await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
		expect(titled).toBe('Απόδειξη ΑΠΥ-Α 129');
		window.dispatchEvent(new Event('afterprint'));
		await waitFor(() => expect(sheet()).toBeNull());
		expect(document.title).toBe('Εκδόθηκε | eDoctor');
	});

	it('🔴 D-W63-6A (iPhone, WebKit 245171): an early `afterprint` does NOT take the sheet away — the next press anywhere does', async () => {
		asDevice(IPHONE, 5);
		const print = printer();
		openDone({ reads: [issuedView()] });
		await page();
		await press('till-sale-done-print');
		await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
		window.dispatchEvent(new Event('afterprint'));
		await tick();
		expect(sheet()).not.toBeNull();
		await fireEvent.pointerDown(screen.getByTestId('till-sale-done-card'));
		await waitFor(() => expect(sheet()).toBeNull());
		// A second print after it is a new one.
		await press('till-sale-done-print');
		await waitFor(() => expect(print).toHaveBeenCalledTimes(2));
	});

	it('D-W63-6A (iPad says «Macintosh» with touch): the page that lost its focus to the print window takes the sheet away when it gets it back — a focus without a blur does not', async () => {
		asDevice(IPAD, 5);
		const print = printer();
		openDone({ reads: [issuedView()] });
		await page();
		await press('till-sale-done-print');
		await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
		window.dispatchEvent(new Event('focus'));
		await tick();
		expect(sheet()).not.toBeNull();
		window.dispatchEvent(new Event('blur'));
		window.dispatchEvent(new Event('focus'));
		await waitFor(() => expect(sheet()).toBeNull());
	});

	it('D-W63-6A (iPhone): leaving the page takes the sheet away', async () => {
		asDevice(IPHONE, 5);
		const print = printer();
		openDone({ reads: [issuedView()] });
		await page();
		await press('till-sale-done-print');
		await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
		window.dispatchEvent(new Event('pagehide'));
		await waitFor(() => expect(sheet()).toBeNull());
	});

	it('D-W63-6A (negative): a Mac without touch is a desktop — `afterprint` ends it, a press alone does not', async () => {
		asDevice(IPAD, 0);
		const print = printer();
		openDone({ reads: [issuedView()] });
		await page();
		await press('till-sale-done-print');
		await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
		await fireEvent.pointerDown(screen.getByTestId('till-sale-done-card'));
		await tick();
		expect(sheet()).not.toBeNull();
		window.dispatchEvent(new Event('afterprint'));
		await waitFor(() => expect(sheet()).toBeNull());
	});
});

describe('🔴 a device’s print on the web’s 115 (wave 6.3, card w63-w6, screen 129; D-W63-65 · D-W63-6A)', () => {
	const failed = (failureReason = 'NO_RESPONSE') =>
		devicePrint(60, { status: 'FAILED', failureReason, takenAt: at('15:09') });

	// Rewritten by w64-w2b F1 (`docs.js` `del` «Τυπώθηκε στο Sunmi V3H»): the print done says «στο» (was «στη»).
	// Rewritten by D-W64-2S (card w64-w2e): the device's job names its printer — the print done says the printer.
	it('D-W63-6A · D-W64-2S (`wwait` ⇒ `wdone`): «Τυπώνεται στη Sunmi V3H ρεσεψιόν…» read again at the server’s pace until «Τυπώθηκε στον εκτυπωτή «…»» — no button, nothing written', async () => {
		const { writes } = openDone({
			reads: [
				devicePrint(5),
				devicePrint(5, { status: 'DONE', doneAt: at('15:10'), takenAt: at('15:09') })
			]
		});
		await page();
		expect(text('till-sale-done-row-patient-title')).toBe('Τυπώνεται στη Sunmi V3H ρεσεψιόν…');
		expect(text('till-sale-done-row-patient-line')).toBe(
			'Η συσκευή τυπώνει μόλις πάρει την απόδειξη.'
		);
		expect(screen.queryByTestId('till-sale-done-row-patient-buttons')).toBeNull();
		await waitFor(
			() =>
				expect(text('till-sale-done-row-patient-title')).toBe(
					'Τυπώθηκε στον εκτυπωτή «Ενσωματωμένος εκτυπωτής»'
				),
			{ timeout: 4000 }
		);
		expect(writes()).toEqual([]);
	});

	it('🔴 D-W63-65 (`woff`): untaken 20″ after it was written ⇒ «Η Sunmi V3H ρεσεψιόν δεν απαντά» with «Εκτύπωση από τον browser» alone, standing out', async () => {
		const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
		try {
			const { writes } = openDone({ reads: [devicePrint(60)] });
			await page();
			expect(text('till-sale-done-row-patient-title')).toBe('Η Sunmi V3H ρεσεψιόν δεν απαντά');
			const buttons = within(screen.getByTestId('till-sale-done-row-patient-buttons'));
			expect(buttons.getAllByRole('button').map((button) => button.textContent?.trim())).toEqual([
				'Εκτύπωση από τον browser'
			]);
			expect(screen.queryByTestId('till-sale-done-print-device')).toBeNull();
			await press('till-sale-done-print-browser');
			await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
			// Rewritten by D-W63-6S (card w63-w6c, R1: every print of the web is recorded): «nothing written» — the browser's
			// print is a job of this browser's station, never the device's job.
			expect(writes().map((call) => call.path)).toEqual([STATIONS_PATH, JOBS_PATH]);
		} finally {
			print.mockRestore();
		}
	});

	it('🔴 D-W63-6A (`wfail`): «Η Sunmi V3H ρεσεψιόν δεν τύπωσε», the reason, «Ξανά στη Sunmi V3H ρεσεψιόν» then «Εκτύπωση από τον browser» — no red, never silently the browser’s', async () => {
		openDone({ reads: [failed('PAPER_OUT')] });
		await page();
		expect(text('till-sale-done-row-patient-title')).toBe('Η Sunmi V3H ρεσεψιόν δεν τύπωσε');
		expect(text('till-sale-done-row-patient-line')).toBe(
			'Τελείωσε το χαρτί στον εκτυπωτή της. Βάλτε νέο ρολό και δοκιμάστε ξανά εκεί ή τυπώστε από εδώ.'
		);
		const buttons = within(screen.getByTestId('till-sale-done-row-patient-buttons'));
		expect(buttons.getAllByRole('button').map((button) => button.textContent?.trim())).toEqual([
			'Ξανά στη Sunmi V3H ρεσεψιόν',
			'Εκτύπωση από τον browser'
		]);
		expect(screen.queryByTestId('till-sale-done-print')).toBeNull();
		const row = screen.getByTestId('till-sale-done-row-patient');
		expect(row.innerHTML).not.toMatch(/destructive|danger|text-red|bg-red/u);
	});

	// Rewritten by D-W63-6F (card w63-w6b): the station comes with the receipt's read (`delivery.stationId`) — NO read of the
	// job before the print (Κ-3 of w63-w6).
	it('🔴 D-W63-65 · D-W63-6F: «Ξανά στη …» — ONE new print on the failed job’s station as the receipt names it (PRINT, its station, the key of the press), no read of the job, the receipt read again: «Τυπώνεται στη …»', async () => {
		const { calls, writes } = openDone({ reads: [failed(), devicePrint(1)] });
		await page();
		await press('till-sale-done-print-device');
		await press('till-sale-done-print-device');
		await waitFor(() =>
			expect(text('till-sale-done-row-patient-title')).toBe('Τυπώνεται στη Sunmi V3H ρεσεψιόν…')
		);
		const jobReads = calls.filter((call) => call.method === 'GET' && call.path === JOB_PATH);
		expect(jobReads).toEqual([]);
		const sends = writes();
		expect(sends).toHaveLength(1);
		expect(sends[0]).toMatchObject({
			method: 'POST',
			path: JOBS_PATH,
			body: { officeId: OFFICE, stationId: SUNMI_STATION, documentId: DOCUMENT, method: 'PRINT' }
		});
		expect(Object.keys(sends[0].body as object).sort()).toEqual([
			'documentId',
			'method',
			'officeId',
			'stationId'
		]);
		expect(sends[0].headers.get('Idempotency-Key')).toMatch(KEY);
	});

	// Rewritten by D-W63-6F (card w63-w6b): no job is read any more — a print whose station the server does not name says the
	// till's words and sends nothing.
	it('🔴 D-W63-65 · D-W63-6F (negative): too many (429) ⇒ the till’s words, nothing more sent; a failed print without its station ⇒ the till’s words, nothing sent, the page stays', async () => {
		const first = openDone({
			reads: [failed()],
			sends: [refused(429, 'EC429')]
		});
		await page();
		await press('till-sale-done-print-device');
		await waitFor(() =>
			expect(first.messages()).toEqual([tillWriteFailureText('rate-limited', 'el')])
		);
		expect(first.writes()).toHaveLength(1);
		cleanup();
		const second = openDone({
			reads: [devicePrint(60, { status: 'FAILED', failureReason: 'NO_RESPONSE', stationId: null })]
		});
		await page();
		await press('till-sale-done-print-device');
		await waitFor(() => expect(second.messages()).toEqual([tillWriteFailureText('unknown', 'el')]));
		expect(second.writes()).toEqual([]);
		expect(second.reads().some((call) => call.path === JOB_PATH)).toBe(false);
		expect(goto).not.toHaveBeenCalled();
	});

	it('🔴 D-W63-6F (card w63-w6b, Κ-1): a print on THIS browser’s own station (remembered for the office) is the browser’s — «Εκτύπωση από τον browser», never «δεν απαντά», whatever its job names', async () => {
		writeTillStation(OFFICE, BROWSER);
		const { writes } = openDone({
			reads: [devicePrint(60, { stationId: BROWSER, stationName: 'edoctor web' })]
		});
		await page();
		expect(text('till-sale-done-row-patient-title')).toBe('Εκτύπωση από τον browser');
		expect(screen.getByTestId('till-sale-done-print')).toBeInTheDocument();
		expect(screen.queryByTestId('till-sale-done-print-device')).toBeNull();
		expect(writes()).toEqual([]);
	});

	it('D-W63-6A (`sale.js` `q-pbrowser`): «Εκτύπωση από τον browser» on `wfail` prints here and the row is the browser’s from then on — nothing written', async () => {
		const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
		try {
			const { writes } = openDone({ reads: [failed()] });
			await page();
			await press('till-sale-done-print-browser');
			await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
			expect(text('till-sale-done-row-patient-title')).toBe('Εκτύπωση από τον browser');
			expect(screen.getByTestId('till-sale-done-print')).toBeInTheDocument();
			expect(screen.queryByTestId('till-sale-done-print-device')).toBeNull();
			// Rewritten by D-W63-6S (card w63-w6c, R1): «nothing written» — a new job of this browser, never the device's.
			expect(writes().map((call) => call.path)).toEqual([STATIONS_PATH, JOBS_PATH]);
		} finally {
			print.mockRestore();
		}
	});
});

describe('🔴 the browser’s print is recorded once (wave 6.3, card w63-w6c, screen 129; D-W63-6S · D-W63-64)', () => {
	const IPHONE =
		'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
	const restores: (() => void)[] = [];
	afterEach(() => {
		while (restores.length) restores.pop()?.();
	});
	const sheet = () => screen.queryByTestId('till-sale-done-print-sheet');
	/** The browser's print window, stubbed (jsdom has none; no test ever prints): what the sheet said at the press. */
	const printer = () => {
		const printed: string[] = [];
		const print = vi.spyOn(window, 'print').mockImplementation(() => {
			printed.push(sheet()?.textContent?.replace(/\s+/gu, ' ') ?? '');
		});
		restores.push(() => print.mockRestore());
		return { print, printed };
	};
	const acks = (calls: DoneCall[]) =>
		calls.filter((call) => call.method === 'POST' && call.path.endsWith('/actions/ack'));
	const jobs = (calls: DoneCall[]) =>
		calls.filter((call) => call.method === 'POST' && call.path === JOBS_PATH);
	const printedOnce = browserPrint({ status: 'DONE', doneAt: at('15:11') });

	it('🔴 D-W63-6S (R1): «Εκτύπωση» with no print waiting ⇒ ONE new job on this browser’s station, the sheet without «Αντίγραφο», ONE `window.print()`, and only after it ONE record of THAT job — its office and «printed», no printer', async () => {
		const { print, printed } = printer();
		const { calls, messages } = openDone({ reads: [issuedView()] });
		await page();
		await press('till-sale-done-print');
		await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
		expect(jobs(calls).map((call) => call.body)).toEqual([
			{ officeId: OFFICE, stationId: BROWSER, documentId: DOCUMENT, method: 'PRINT' }
		]);
		expect(jobs(calls)[0].headers.get('Idempotency-Key')).toMatch(
			new RegExp(`^till-sale-print:${DOCUMENT}:[0-9a-f-]{36}$`, 'u')
		);
		expect(printed[0]).toContain('ΑΠΥ-Α 129');
		expect(printed[0]).not.toContain('Αντίγραφο');
		expect(acks(calls)).toEqual([]);
		window.dispatchEvent(new Event('afterprint'));
		await waitFor(() => expect(acks(calls)).toHaveLength(1));
		expect(acks(calls)[0]).toMatchObject({
			path: ackPath(PRINT_JOB),
			body: { officeId: OFFICE, outcome: 'PRINTED' }
		});
		expect(Object.keys(acks(calls)[0].body as object).sort()).toEqual(['officeId', 'outcome']);
		expect(messages()).toEqual([]);
	});

	it('🔴 D-W63-6S (R1, Α-6S of `w63-b6d`): the 115 with its OWN browser print waiting prints and records THAT job — no new job, no station written; then «Τυπώθηκε από τον browser»', async () => {
		writeTillStation(OFFICE, BROWSER);
		const { print, printed } = printer();
		const { calls } = openDone({ reads: [browserPrint()], afterAck: printedOnce });
		await page();
		expect(text('till-sale-done-row-patient-title')).toBe('Εκτύπωση από τον browser');
		await press('till-sale-done-print');
		await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
		expect(printed[0]).not.toContain('Αντίγραφο');
		expect(calls.filter((call) => call.method === 'POST')).toEqual([]);
		window.dispatchEvent(new Event('afterprint'));
		await waitFor(() => expect(acks(calls)).toHaveLength(1));
		expect(acks(calls)[0].path).toBe(ackPath(JOB));
		expect(jobs(calls)).toEqual([]);
		await waitFor(() =>
			expect(text('till-sale-done-row-patient-title')).toBe('Τυπώθηκε από τον browser')
		);
		expect(screen.getByTestId('till-sale-done-print')).toBeInTheDocument();
	});

	it('🔴 D-W63-6S (R4) · D-W63-64: the second «Εκτύπωση» ⇒ a NEW job, its «Αντίγραφο · {ώρα}» on the sheet BEFORE `print()`, ONE record of the new job — never the first one again', async () => {
		writeTillStation(OFFICE, BROWSER);
		const { print, printed } = printer();
		const { calls } = openDone({
			reads: [browserPrint()],
			afterAck: printedOnce,
			sends: [ok({ job: { id: PRINT_JOB, isCopy: true, createdAt: at('15:12') } }, 201)]
		});
		await page();
		await press('till-sale-done-print');
		await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
		window.dispatchEvent(new Event('afterprint'));
		await waitFor(() =>
			expect(text('till-sale-done-row-patient-title')).toBe('Τυπώθηκε από τον browser')
		);
		await press('till-sale-done-print');
		await waitFor(() => expect(print).toHaveBeenCalledTimes(2));
		expect(jobs(calls).map((call) => call.body)).toEqual([
			{ officeId: OFFICE, stationId: BROWSER, documentId: DOCUMENT, method: 'PRINT' }
		]);
		expect(printed[1]).toContain('Αντίγραφο · 6 Δεκ 2026 15:12');
		expect(within(sheet() as HTMLElement).getByTestId('till-sale-receipt-copy')).toHaveTextContent(
			'Αντίγραφο · 6 Δεκ 2026 15:12'
		);
		window.dispatchEvent(new Event('afterprint'));
		await waitFor(() => expect(acks(calls)).toHaveLength(2));
		expect(acks(calls).map((call) => call.path)).toEqual([ackPath(JOB), ackPath(PRINT_JOB)]);
	});

	it('🔴 D-W63-6S · D-W63-6A (iPhone, an early `afterprint`): the record waits for the print to end — the next press — and the next «Εκτύπωση» never prints the recorded job again, whatever the receipt still says', async () => {
		const agent = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(IPHONE);
		restores.push(() => agent.mockRestore());
		Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, get: () => 5 });
		restores.push(() => Reflect.deleteProperty(navigator, 'maxTouchPoints'));
		writeTillStation(OFFICE, BROWSER);
		const { print } = printer();
		const { calls } = openDone({ reads: [browserPrint()] });
		await page();
		await press('till-sale-done-print');
		await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
		window.dispatchEvent(new Event('afterprint'));
		await tick();
		expect(acks(calls)).toEqual([]);
		await fireEvent.pointerDown(screen.getByTestId('till-sale-done-card'));
		await waitFor(() => expect(acks(calls)).toHaveLength(1));
		expect(acks(calls)[0].path).toBe(ackPath(JOB));
		// The receipt is read again as still waiting (the record's answer not yet seen): the press asks for a new job.
		await press('till-sale-done-print');
		await waitFor(() => expect(print).toHaveBeenCalledTimes(2));
		expect(jobs(calls)).toHaveLength(1);
		await fireEvent.pointerDown(screen.getByTestId('till-sale-done-card'));
		await waitFor(() => expect(acks(calls)).toHaveLength(2));
		expect(acks(calls).map((call) => call.path)).toEqual([ackPath(JOB), ackPath(PRINT_JOB)]);
	});

	it('🔴 D-W63-6S (negative): a record that fails — no answer, 500, 409 «recorded already» — says NOTHING to the doctor and is never sent again; a second `afterprint` records nothing', async () => {
		for (const failure of [{ status: 503, body: {} }, refused(409, 'PRINT_JOB_NOT_PENDING')]) {
			cleanup();
			window.localStorage.clear();
			writeTillStation(OFFICE, BROWSER);
			const { print } = printer();
			const { calls, messages } = openDone({ reads: [browserPrint()], acks: [failure] });
			await page();
			await press('till-sale-done-print');
			await waitFor(() => expect(print).toHaveBeenCalled());
			window.dispatchEvent(new Event('afterprint'));
			window.dispatchEvent(new Event('afterprint'));
			await waitFor(() => expect(acks(calls)).toHaveLength(1));
			await vi.advanceTimersByTimeAsync(3_000);
			expect(acks(calls)).toHaveLength(1);
			expect(messages()).toEqual([]);
			expect(goto).not.toHaveBeenCalled();
			restores.pop()?.();
		}
	});

	it('🔴 D-W63-6S (negative): a new job refused (429) or an answer that is no job ⇒ the till’s words, NO `print()`, nothing recorded; a browser that cannot print records nothing', async () => {
		const { print } = printer();
		const first = openDone({ reads: [issuedView()], sends: [refused(429, 'EC429')] });
		await page();
		await press('till-sale-done-print');
		await waitFor(() =>
			expect(first.messages()).toEqual([tillWriteFailureText('rate-limited', 'el')])
		);
		expect(print).not.toHaveBeenCalled();
		expect(sheet()).toBeNull();
		expect(acks(first.calls)).toEqual([]);
		cleanup();
		window.localStorage.clear();
		const second = openDone({ reads: [issuedView()], sends: [ok({ job: { id: 'job' } }, 201)] });
		await page();
		await press('till-sale-done-print');
		await waitFor(() => expect(second.messages()).toEqual([tillWriteFailureText('unknown', 'el')]));
		expect(print).not.toHaveBeenCalled();
		cleanup();
		window.localStorage.clear();
		print.mockImplementation(() => {
			throw new Error('no printing here');
		});
		const third = openDone({ reads: [issuedView()] });
		await page();
		await press('till-sale-done-print');
		await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
		await waitFor(() => expect(sheet()).toBeNull());
		window.dispatchEvent(new Event('afterprint'));
		await tick();
		expect(acks(third.calls)).toEqual([]);
	});

	it('🔴 D-W63-6S (R3): another computer’s browser print — «Εκτύπωση από τον browser στη {συσκευή}» with its line, no button, never «δεν απαντά» however long it waits; then «Τυπώθηκε από τον browser στη {συσκευή}»', async () => {
		writeTillStation(OFFICE, BROWSER);
		const elsewhere = { stationId: OTHER_BROWSER, stationName: 'edoctor web (2)' };
		const { writes } = openDone({
			reads: [
				browserPrint({ ...elsewhere, createdAt: at('14:50') }),
				browserPrint({ ...elsewhere, status: 'DONE', doneAt: at('15:10') })
			]
		});
		await page();
		expect(text('till-sale-done-row-patient-title')).toBe(
			'Εκτύπωση από τον browser στη edoctor web (2)'
		);
		expect(text('till-sale-done-row-patient-line')).toBe(
			'Τυπώνει όταν πατηθεί «Εκτύπωση» στον υπολογιστή.'
		);
		expect(screen.queryByTestId('till-sale-done-row-patient-buttons')).toBeNull();
		expect(document.body.textContent).not.toMatch(/δεν απαντά|Ξανά στη|μόνη της/u);
		await waitFor(
			() =>
				expect(text('till-sale-done-row-patient-title')).toBe(
					'Τυπώθηκε από τον browser στη edoctor web (2)'
				),
			{ timeout: 4000 }
		);
		expect(screen.queryByTestId('till-sale-done-row-patient-buttons')).toBeNull();
		expect(writes()).toEqual([]);
	});
});
