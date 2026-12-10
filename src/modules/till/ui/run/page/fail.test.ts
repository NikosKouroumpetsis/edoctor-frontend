import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/svelte';
import { goto } from '$app/navigation';
import { tillWriteFailureText } from '$modules/till/lib/business';
import {
	ATTEMPT,
	CART,
	FROM,
	NOW,
	RUN_PATH,
	at,
	ended,
	id,
	ok,
	openFail,
	refused,
	uncertain
} from './fail.sample';

const page = () => screen.findByTestId('till-sale-fail');
const title = () => screen.getByTestId('till-sale-fail-title').textContent?.trim();
const lead = () => screen.getByTestId('till-sale-fail-lead').textContent?.trim();
const status = () => screen.getByTestId('till-sale-fail-status').textContent?.trim();
const press = (testId: string) => fireEvent.click(screen.getByTestId(testId));
const pick = (label: 'Πληρώθηκε' | 'Δεν πληρώθηκε') =>
	fireEvent.click(screen.getByRole('radio', { name: new RegExp(`^${label}`, 'u') }));
const KEY = new RegExp(`^till-decision:${ATTEMPT}:[0-9a-f-]{36}$`, 'u');
const RED = /(?:^|\s)(?:text|bg|border)-(?:danger|destructive|red)/u;

beforeEach(() => {
	vi.useFakeTimers({
		now: NOW,
		shouldAdvanceTime: true,
		toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance']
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

// Rewritten by D-W62-EC (card w62-w14b, round B of 115): «the gate closed» — the gate is gone (its presses: fail-open.test.ts).
describe('🔴 screen 114 «Η πληρωμή δεν ολοκληρώθηκε» (wave 6.2, card w62-w13; D-W62-D4 … DD, EC)', () => {
	it('🔴 D-W62-D4 · DD · C8 (negative): the SAME address as 113 — the outcome draws 114; opening it only reads, keeps nothing, says no provider’s words; no «‹», no «×»', async () => {
		const { calls, writes } = openFail({ attempt: ended() });
		await page();
		expect(screen.queryByTestId('till-sale-run')).toBeNull();
		expect(writes()).toEqual([]);
		expect(new Set(calls.map((call) => call.path))).toEqual(new Set([RUN_PATH]));
		expect(window.localStorage.length).toBe(0);
		expect(window.sessionStorage.length).toBe(0);
		expect(document.body.textContent).not.toContain('Λόγια του παρόχου');
		expect(screen.queryByRole('link', { name: /Κλείσιμο|‹/u })).toBeNull();
	});

	// Rewritten by D-W62-EC (card w62-w14b): ««Δοκιμάστε ξανά» = 112 while the gate is closed» — a button that calls now.
	it('🔴 D-W62-D5 · D6 · EC (`q14=declined`): the series with its number in bold, the title and its sentence, the card with 15:08 and NO line; «Δοκιμάστε ξανά» a button (no address), «Άλλος τρόπος πληρωμής» 112, «Πίσω στην απόδειξη» 107 — framed', async () => {
		openFail({ attempt: ended() });
		await page();
		expect(screen.getByTestId('till-sale-fail')).toHaveAttribute('data-kind', 'declined');
		expect(screen.getByTestId('till-sale-fail-eyebrow')).toHaveTextContent(
			'Απόδειξη παροχής υπηρεσιών · ΑΠΥ-Α 129'
		);
		expect(screen.getByTestId('till-sale-fail-number').tagName).toBe('B');
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Η κάρτα δεν πέρασε');
		expect(lead()).toBe(
			'Η τράπεζα του ασθενή την απέρριψε. Δεν χρεώθηκε τίποτα και η απόδειξη δεν κόπηκε.'
		);
		expect(screen.getByTestId('till-sale-fail-where')).toHaveTextContent(
			'Sunmi V3H ρεσεψιόν · Viva'
		);
		expect(screen.getByTestId('till-sale-fail-summary')).toHaveTextContent(
			'2 είδη · Ιδιώτης · 15:08'
		);
		expect(screen.queryByTestId('till-sale-fail-line')).toBeNull();
		expect(screen.getByTestId('till-sale-fail-again').tagName).toBe('BUTTON');
		expect(screen.getByTestId('till-sale-fail-again')).not.toHaveAttribute('href');
		expect(screen.getByTestId('till-sale-fail-other')).toHaveAttribute(
			'href',
			`/doctor/till-sale/${CART}/pay`
		);
		expect(screen.getByTestId('till-sale-fail-to-cart')).toHaveAttribute(
			'href',
			`/doctor/till-sale/${CART}`
		);
		expect(document.body.innerHTML).not.toMatch(/hover:(?:bg|text|border)-/u);
	});

	it('🔴 D-W62-D5 (negative): NO red in any case — the title says it', async () => {
		for (const attempt of [
			ended(),
			ended({ outcome: 'FAILED', phase: 'FAILED' }),
			ended({ outcome: 'CANCELLED_AT_TERMINAL', phase: 'CANCELLED' }),
			ended({ outcome: 'TIMED_OUT', phase: 'FAILED' }),
			ended({ outcome: 'CLOSED_WITHOUT_ANSWER', phase: 'FAILED' }),
			uncertain(),
			ended({ outcome: 'MANUAL_REVIEW', phase: 'MANUAL_REVIEW' }),
			ended({ outcome: 'AWAITING_TARGET_ANSWER', phase: 'AT_PROVIDER', closesAt: at('15:18') })
		]) {
			cleanup();
			openFail({ attempt });
			await page();
			const classes = [...document.querySelectorAll('[class]')].map((node) =>
				node.getAttribute('class')
			);
			expect(
				classes.filter((name) => RED.test(name ?? '')),
				String(attempt.outcome)
			).toEqual([]);
		}
	});

	it('D-W62-D6 · 🔴 D-W62-CD (`q14=cancelled` · `timeout` · `noanswer`): each case’s title; a device in a sentence «η συσκευή «{όνομα}»»; with no answer, «Αν η συσκευή έδειξε έγκριση, μη χρεώσετε ξανά.» above the buttons', async () => {
		openFail({ attempt: ended({ outcome: 'CANCELLED_AT_TERMINAL', phase: 'CANCELLED' }) });
		await page();
		expect(title()).toBe('Η πληρωμή ακυρώθηκε στο τερματικό');
		cleanup();
		openFail({ attempt: ended({ outcome: 'TIMED_OUT', phase: 'FAILED' }) });
		await page();
		expect(title()).toBe('Ο χρόνος τελείωσε χωρίς πληρωμή');
		expect(lead()).toBe(
			'Η συσκευή «Sunmi V3H ρεσεψιόν» δεν ολοκλήρωσε την πληρωμή εγκαίρως. Δεν χρεώθηκε τίποτα και η απόδειξη δεν κόπηκε.'
		);
		cleanup();
		openFail({ attempt: ended({ outcome: 'CLOSED_WITHOUT_ANSWER', phase: 'FAILED' }) });
		await page();
		expect(title()).toBe('Η πληρωμή έκλεισε χωρίς απάντηση');
		const notice = screen.getByTestId('till-sale-fail-notice');
		expect(notice).toHaveTextContent('Αν η συσκευή έδειξε έγκριση, μη χρεώσετε ξανά.');
		expect(
			notice.compareDocumentPosition(screen.getByTestId('till-sale-fail-actions')) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
	});

	it('🔴 D-W62-D7 (`q14=uncertain`): «Τι έδειξε το τερματικό;» as two rows, «Δήλωση», «Ρωτήστε ξανά τον πάροχο», «Τελευταίος έλεγχος 15:12…», «Μη χρεώσετε ξανά.» and «Δήλωση αργότερα»', async () => {
		openFail({ attempt: uncertain() });
		await page();
		expect(title()).toBe('Δεν ξέρουμε αν πέρασε η κάρτα');
		const group = screen.getByRole('radiogroup', { name: 'Τι έδειξε το τερματικό;' });
		expect(group.querySelectorAll('[role="radio"]')).toHaveLength(2);
		expect(screen.getByTestId('till-sale-fail-declare')).toHaveTextContent('Δήλωση');
		expect(screen.getByTestId('till-sale-fail-ask')).toHaveTextContent('Ρωτήστε ξανά τον πάροχο');
		expect(status()).toBe('Τελευταίος έλεγχος 15:12 · ο πάροχος δεν απαντά ακόμη');
		expect(screen.getByTestId('till-sale-fail-status')).toHaveAttribute('aria-live', 'polite');
		expect(screen.getByTestId('till-sale-fail-notice')).toHaveTextContent(
			'Το τερματικό «Τερματικό ρεσεψιόν» δεν δέχεται νέα χρέωση μέχρι τη δήλωση.'
		);
		expect(screen.getByTestId('till-sale-fail-later')).toHaveTextContent('Δήλωση αργότερα');
		await pick('Πληρώθηκε');
		expect(screen.getByTestId('till-sale-fail-declare')).toHaveTextContent('Δήλωση: πληρώθηκε');
		expect(group).toHaveTextContent(
			'Κόβεται η απόδειξη ΑΠΥ-Α 129· φεύγει στην ΑΑΔΕ μόλις το επιβεβαιώσει ο πάροχος.'
		);
	});

	it('🔴 D-W62-D7 (negative): «Δήλωση» with no pick — «Διαλέξτε τι έδειξε το τερματικό.» and NO call', async () => {
		const { writes } = openFail({ attempt: uncertain() });
		await page();
		await press('till-sale-fail-declare');
		expect(screen.getByTestId('till-sale-fail-choose')).toHaveTextContent(
			'Διαλέξτε τι έδειξε το τερματικό.'
		);
		await vi.advanceTimersByTimeAsync(50);
		expect(writes()).toEqual([]);
		await pick('Δεν πληρώθηκε');
		expect(screen.queryByTestId('till-sale-fail-choose')).toBeNull();
	});

	// Rewritten by D-W62-EC (card w62-w14b): «⇒ «Ταμείο» until 115» — 115 of the issued receipt.
	it('🔴 D-W62-D7 · DB · EC: «Δήλωση: πληρώθηκε» is ONE `decision` `approve` with its key — a double press is one; ⇒ 115', async () => {
		const { writes } = openFail({
			attempt: uncertain(),
			decisions: [ok(uncertain({ outcome: null, awaitsDecision: false, documentId: id(0xdd) }))]
		});
		await page();
		await pick('Πληρώθηκε');
		const declare = screen.getByTestId('till-sale-fail-declare');
		void fireEvent.click(declare);
		void fireEvent.click(declare);
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/done/${id(0xdd)}`, {
				replaceState: true
			})
		);
		expect(writes()).toHaveLength(1);
		expect(writes()[0].path).toBe(`${RUN_PATH}/decision`);
		expect(writes()[0].body).toEqual({ decision: 'approve' });
		expect(writes()[0].headers.get('Idempotency-Key')).toMatch(KEY);
	});

	it('🔴 D-W62-D7 · DD: «Δήλωση: δεν πληρώθηκε» ⇒ the receipt’s 112 with «Το τερματικό ελευθερώθηκε · πατήστε ξανά «Χρέωση»»', async () => {
		const { writes, messages } = openFail({
			attempt: uncertain(),
			decisions: [ok(uncertain({ outcome: 'DECLARED_NOT_PAID', awaitsDecision: false }))]
		});
		await page();
		await pick('Δεν πληρώθηκε');
		await press('till-sale-fail-declare');
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${CART}/pay`, { replaceState: true })
		);
		expect(writes()[0].body).toEqual({ decision: 'decline' });
		expect(messages()).toEqual(['Το τερματικό ελευθερώθηκε · πατήστε ξανά «Χρέωση»']);
	});

	it('D-W62-D7 · DD (negative): the server refuses a statement that no longer fits (409) — read again with no word; an answer that never came keeps the key for the same pick', async () => {
		const server = {
			attempt: uncertain(),
			decisions: [refused(503, 'down'), refused(409, 'ATTEMPT_TERMINAL_MISMATCH')]
		};
		const { writes, reads, messages } = openFail(server);
		await page();
		await pick('Πληρώθηκε');
		await press('till-sale-fail-declare');
		await waitFor(() => expect(messages()).toEqual([tillWriteFailureText('unknown', 'el')]));
		const before = reads().length;
		await press('till-sale-fail-declare');
		await waitFor(() => expect(reads().length).toBeGreaterThan(before));
		expect(messages()).toHaveLength(1);
		const [first, second] = writes();
		expect(second.headers.get('Idempotency-Key')).toBe(first.headers.get('Idempotency-Key'));
		expect(goto).not.toHaveBeenCalled();
	});

	it('🔴 D-W62-D7 · D-130: «Ρωτήστε ξανά τον πάροχο» = ONE `verify` — «Ρωτάμε τον πάροχο…», then the line with the provider’s word; nothing closes', async () => {
		let answer: (value: Response) => void = () => undefined;
		const { writes } = openFail({ attempt: uncertain() });
		await page();
		const fetcher = vi.mocked(fetch);
		const original = fetcher.getMockImplementation();
		fetcher.mockImplementationOnce(
			(input, init) =>
				new Promise<Response>((resolve) => {
					answer = resolve;
					void original?.(input, init);
				})
		);
		await press('till-sale-fail-ask');
		await waitFor(() => expect(status()).toBe('Ρωτάμε τον πάροχο…'));
		answer(
			new Response(
				JSON.stringify({
					status: 'success',
					message: '',
					data: uncertain({ providerSays: 'APPROVED', providerCheckedAt: at('15:14') })
				}),
				{ status: 200 }
			)
		);
		await waitFor(() =>
			expect(status()).toBe(
				'Έλεγχος 15:14 · ο πάροχος λέει «Εγκρίθηκε». Η πληρωμή κλείνει με τη δήλωσή σας.'
			)
		);
		expect(lead()).toBe(
			'Το τερματικό δεν απάντησε εγκαίρως. Ο πάροχος λέει τώρα «Εγκρίθηκε»· δηλώστε τι έδειξε το τερματικό.'
		);
		expect(title()).toBe('Δεν ξέρουμε αν πέρασε η κάρτα');
		expect(writes().map((call) => call.path)).toEqual([`${RUN_PATH}/verify`]);
		expect(goto).not.toHaveBeenCalled();
	});

	it('🔴 D-W62-D7: «Δήλωση αργότερα» ⇒ «Ταμείο» with «Η πληρωμή περιμένει δήλωση · στο Ταμείο, «Θέλουν προσοχή»» — nothing written', async () => {
		const { writes, messages } = openFail({ attempt: uncertain() });
		await page();
		await press('till-sale-fail-later');
		expect(goto).toHaveBeenCalledWith('/doctor/till', { replaceState: true });
		expect(messages()).toEqual(['Η πληρωμή περιμένει δήλωση · στο Ταμείο, «Θέλουν προσοχή»']);
		expect(writes()).toEqual([]);
	});

	it('🔴 D-W62-D4 · D7 (`q14=held`, `?from` a uuid): «Πρώτα μια προηγούμενη πληρωμή» with the waiting receipt’s amount (a read of it, nothing written), «Πίσω στην πληρωμή» to its 112; the statement ⇒ its 112, the terminal released', async () => {
		const HELD = id(0xa0);
		const HELD_CART = id(0xc0);
		const attempt = uncertain({
			id: HELD,
			cartId: HELD_CART,
			amountInCents: 4000,
			itemCount: 1,
			customerName: 'Νίκος Αλεξίου',
			startedAt: at('12:40'),
			series: { name: 'Απόδειξη παροχής υπηρεσιών', abbreviation: 'ΑΠΥ-Α', number: 128 }
		});
		const { writes, reads, messages } = openFail(
			{
				attempt,
				decisions: [ok({ ...attempt, outcome: 'DECLARED_NOT_PAID', awaitsDecision: false })]
			},
			{ from: FROM }
		);
		await page();
		await waitFor(() => expect(title()).toBe('Πρώτα μια προηγούμενη πληρωμή'));
		expect(lead()?.replace(/\u00a0/gu, ' ')).toBe(
			'Το τερματικό «Τερματικό ρεσεψιόν» δεν δέχεται νέα χρέωση μέχρι να δηλώσετε τι έδειξε για αυτή την πληρωμή. Η απόδειξη των 90,00 € περιμένει ανοιχτή.'
		);
		expect(screen.getByTestId('till-sale-fail-summary')).toHaveTextContent(
			'1 είδος · Νίκος Αλεξίου · σήμερα 12:40'
		);
		expect(reads().map((call) => call.path)).toContain(`/erp-cart/carts/${FROM}`);
		expect(writes()).toEqual([]);
		expect(screen.getByTestId('till-sale-fail-to-pay')).toHaveAttribute(
			'href',
			`/doctor/till-sale/${FROM}/pay`
		);
		expect(screen.queryByTestId('till-sale-fail-later')).toBeNull();
		await pick('Δεν πληρώθηκε');
		expect(screen.getByRole('radiogroup')).toHaveTextContent(
			'Η απόδειξη ακυρώνεται και το τερματικό ελευθερώνεται.'
		);
		await press('till-sale-fail-declare');
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${FROM}/pay`, { replaceState: true })
		);
		expect(messages()).toEqual(['Το τερματικό ελευθερώθηκε · πατήστε ξανά «Χρέωση»']);
	});

	it('🔴 D-W62-D4 (negative): a `?from` that is no uuid, this payment’s own receipt or one no longer open — the plain «Δεν ξέρουμε…» with «Δήλωση αργότερα»', async () => {
		for (const [from, open] of [
			['../x', true],
			[CART, true],
			[FROM, false]
		] as const) {
			cleanup();
			openFail({ attempt: uncertain(), from: open ? undefined : null }, { from });
			await page();
			await waitFor(() => expect(title()).toBe('Δεν ξέρουμε αν πέρασε η κάρτα'));
			expect(screen.getByTestId('till-sale-fail-later')).toBeInTheDocument();
		}
	});

	it('D-W62-D9 (`q14=devwait`, web): the device has not answered yet — the line runs, «… έως 15:18…»; the page reads on and changes by itself when the server closes it', async () => {
		const server = {
			attempt: ended({
				phase: 'AT_PROVIDER',
				outcome: 'AWAITING_TARGET_ANSWER',
				closesAt: at('15:18')
			}) as Record<string, unknown>
		};
		const { reads } = openFail(server);
		await page();
		expect(title()).toBe('Η συσκευή «Sunmi V3H ρεσεψιόν» δεν απάντησε ακόμη');
		expect(screen.getByTestId('till-sale-fail-line')).toHaveAttribute('data-state', 'running');
		expect(status()).toBe('Περιμένουμε την απάντηση έως 15:18· μετά ο server κλείνει την πληρωμή.');
		expect(screen.getByTestId('till-sale-fail-to-till')).toHaveAttribute('href', '/doctor/till');
		server.attempt = ended({ phase: 'FAILED', outcome: 'CLOSED_WITHOUT_ANSWER' });
		await vi.advanceTimersByTimeAsync(2_000);
		await waitFor(() => expect(title()).toBe('Η πληρωμή έκλεισε χωρίς απάντηση'));
		expect(reads().length).toBeGreaterThan(1);
	});

	it('D-W62-D9 (`q14=review`): support’s — «Μη χρεώσετε ξανά.» with the number it keeps and «Πίσω στο ταμείο»', async () => {
		openFail({ attempt: ended({ outcome: 'MANUAL_REVIEW', phase: 'MANUAL_REVIEW' }) });
		await page();
		expect(title()).toBe('Η πληρωμή πέρασε στην υποστήριξη');
		expect(screen.getByTestId('till-sale-fail-notice')).toHaveTextContent(
			'Η απόδειξη κρατά τον αριθμό ΑΠΥ-Α 129. Θα δείτε εδώ και στο Ταμείο όταν κλείσει.'
		);
		expect(screen.getByTestId('till-sale-fail-to-till')).toHaveAttribute('href', '/doctor/till');
	});

	it('🔴 D-W62-DD: the doctor’s own cancel ⇒ 112 with «Η χρέωση ακυρώθηκε · δεν χρεώθηκε τίποτα»; stated «Δεν πληρώθηκε» ⇒ 112 with «Το τερματικό ελευθερώθηκε…» — on a refresh too', async () => {
		const first = openFail({
			attempt: ended({ outcome: 'CANCELLED_BEFORE_START', phase: 'CANCELLED' })
		});
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${CART}/pay`, { replaceState: true })
		);
		expect(first.messages()).toEqual(['Η χρέωση ακυρώθηκε · δεν χρεώθηκε τίποτα']);
		cleanup();
		vi.mocked(goto).mockClear();
		const second = openFail({ attempt: uncertain({ outcome: 'DECLARED_NOT_PAID' }) });
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${CART}/pay`, { replaceState: true })
		);
		expect(second.messages()).toEqual(['Το τερματικό ελευθερώθηκε · πατήστε ξανά «Χρέωση»']);
		expect(screen.queryByTestId('till-sale-fail')).toBeNull();
	});

	it('U-140 · en-parity: in English — the table’s words', async () => {
		openFail({ attempt: uncertain() }, { locale: 'en' });
		await page();
		expect(title()).toBe('We do not know whether the card went through');
		expect(screen.getByTestId('till-sale-fail-later')).toHaveTextContent('State it later');
	});
});
