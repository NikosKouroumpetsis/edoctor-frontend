import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { tillQueryKeys } from '$modules/till/api/keys';
import { tillWriteFailureText } from '$modules/till/lib/business';
import { rememberTillSaleGiven } from '../hooks';
import {
	ACTIONS_PATH,
	BROWSER,
	CARTS_PATH,
	DOCUMENT,
	DOCUMENT_PATH,
	FOLLOW_UP_PATH,
	JOB,
	JOBS_PATH,
	MOBILE,
	NEW_CART,
	NOW,
	OFFICE,
	PREFERENCES_PATH,
	PRINT_MODEL_PATH,
	QR,
	STATIONS_PATH,
	TEMPLATE_PATH,
	at,
	cardSms,
	followUpView,
	issuedView,
	ok,
	openDone,
	printModelView,
	refused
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

	it('🔴 D-W62-B9 · E5 (`q15=cashgiven`): «Δόθηκαν · Ρέστα» ONLY from the page’s memory of 112 — gone without it (a refresh)', async () => {
		const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
		rememberTillSaleGiven(client, DOCUMENT, 10000);
		openDone({ reads: [issuedView()] }, { client });
		await page();
		expect(text('till-sale-done-change')).toBe('Δόθηκαν 100,00 € · Ρέστα 10,00 €');
		expect(screen.getByTestId('till-sale-done-change-amount').tagName).toBe('B');
		expect(window.localStorage.length).toBe(0);
		cleanup();
		openDone({ reads: [issuedView()] });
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

	it('🔴 D-W62-E5 (`q15=rejected`): «Η απόδειξη θέλει διόρθωση», our reason, NO «Στείλτε ξανά», NO «Διόρθωση»', async () => {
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
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/doctor/till', { replaceState: true }));
		cleanup();
		vi.mocked(goto).mockClear();
		openDone({ reads: [issuedView()] }, { ended: true });
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/doctor/till', { replaceState: true }));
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
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${NEW_CART}`, { replaceState: false })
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
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${OPEN}`, { replaceState: false })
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
		expect(writes()).toEqual([]);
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
		expect(window.localStorage.length).toBe(0);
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

	it('🔴 D-W62-E8 · E9: «Στείλτε ξανά» ⇒ «Εκτύπωση» closes the window and prints in the browser — nothing written, no station', async () => {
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
		expect(writes()).toEqual([]);
	});
});
