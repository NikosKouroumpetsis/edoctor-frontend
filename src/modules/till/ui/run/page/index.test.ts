import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { focusManager, QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import Harness from './run.harness.svelte';

const id = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const CART = id(0xd1);
const ATTEMPT = id(0xa1);
const RUN_PATH = `/erp-financial-document/payment-attempts/${ATTEMPT}`;
const NOW = Date.parse('2026-12-06T10:00:00.000Z');

type Reply = { status: number; body: unknown };
type Call = { method: string; path: string; body: unknown };
type Server = {
	/** The page's fields as the server answers them now (D-W62-C0), synthetic. */
	attempt: Record<string, unknown>;
	/** The server's own clock (the device's may be wrong): by default the test's. */
	serverNow?: () => number;
	/** What the next reads answer instead (a status, `0` no network), one each. */
	reads?: number[];
	cancels?: Reply[];
};

const ok = (data: unknown, status = 200): Reply => ({
	status,
	body: { status: 'success', message: '', data }
});
const refused = (status: number, errorMessage: string): Reply => ({
	status,
	body: { errorCode: 'EC409', errorMessage }
});

/** At a WebECR terminal, the terminal's 180″ running with 161″ left (`q13=wait`). */
function atTerminal(change: Record<string, unknown> = {}) {
	return {
		id: ATTEMPT,
		phase: 'AT_PROVIDER',
		place: { kind: 'WEBECR', name: 'Τερματικό ρεσεψιόν', provider: 'webecr' },
		method: 'pos',
		amountInCents: 9000,
		series: { name: 'Απόδειξη παροχής υπηρεσιών', abbreviation: 'ΑΠΥ-Α', number: 129 },
		itemCount: 2,
		customerName: 'Σοφία Ρήγα',
		delivery: { method: 'SMS', recipientMasked: '+30 69•• ••• 001', printsOnTarget: false },
		expiresAt: new Date(NOW + 161_000).toISOString(),
		pollIntervalMs: 2000,
		cancellable: false,
		documentId: null,
		cartId: CART,
		status: 'SENT_TO_NSP',
		errorMessage: 'Λόγια του παρόχου',
		...change
	};
}

/** Paid at the terminal and its receipt issued (`q13=answer`): 113 says «Πληρώθηκε» for two ticks, then 115 (`runTick`). */
function issued() {
	return atTerminal({ phase: 'APPROVED', documentId: id(0xdd), expiresAt: null });
}
const DONE = `/doctor/till-sale/done/${id(0xdd)}`;

/** Sent to «Sunmi V3H ρεσεψιόν», not accepted yet, `left` before its 60″ end (`q13=pick`). */
function toSunmi(left = 55_000, change: Record<string, unknown> = {}) {
	return atTerminal({
		phase: 'AWAITING_TARGET',
		place: { kind: 'TARGET_DEVICE', name: 'Sunmi V3H ρεσεψιόν', provider: 'viva' },
		customerName: null,
		delivery: { method: 'PRINT', recipientMasked: null, printsOnTarget: true },
		expiresAt: new Date(NOW + left).toISOString(),
		cancellable: true,
		...change
	});
}

function serve(server: Server) {
	const calls: Call[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(String(input));
			const method = init?.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined });
			let reply: Reply = refused(404, 'EC404');
			if (path === RUN_PATH && method === 'GET') {
				const status = server.reads?.shift() ?? 200;
				if (status === 0) throw new TypeError('Failed to fetch');
				reply =
					status === 200
						? ok({
								...server.attempt,
								serverNow: new Date(server.serverNow?.() ?? Date.now()).toISOString()
							})
						: refused(status, `EC${status}`);
			} else if (path === `${RUN_PATH}/cancel` && method === 'POST') {
				reply = server.cancels?.shift() ?? ok({ attempt: { id: ATTEMPT }, next: 'canceled' });
			}
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
	return calls;
}

function open(
	server: Server,
	options: { till?: 'ACTIVE' | 'EXPIRED'; locale?: 'el' | 'en'; from?: string } = {}
) {
	const calls = serve(server);
	const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
	const toasts = new ToastState();
	const show = vi.spyOn(toasts, 'show');
	const expire = vi.fn();
	const session = new Session({
		status: () => 'member',
		member: () => ({ firstName: 'Ελένη' }),
		signOut: async () => undefined,
		expire
	});
	const standing = new DoctorStanding({
		facts: () => ({
			kind: 'payments',
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status: options.till ?? 'ACTIVE', endsAt: '2027-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	render(Harness, {
		props: {
			client,
			session,
			standing,
			toasts,
			locale: options.locale ?? 'el',
			cartId: CART,
			attemptId: ATTEMPT,
			from: options.from ?? null
		}
	});
	return {
		calls,
		reads: () => calls.filter((call) => call.method === 'GET'),
		writes: () => calls.filter((call) => call.method !== 'GET'),
		messages: () => show.mock.calls.map(([entry]) => entry.message),
		expire
	};
}

const card = () => screen.findByTestId('till-sale-run-card');
const title = () => screen.getByTestId('till-sale-run-title').textContent?.trim();
const left = () => screen.getByTestId('till-sale-run-left').textContent?.trim();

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
	focusManager.setFocused(undefined);
	vi.useRealTimers();
	vi.unstubAllGlobals();
	window.localStorage.clear();
	window.sessionStorage.clear();
});

describe('🔴 screen 113 «Κάρτα σε εξέλιξη» (wave 6.2, card w62-w12; D-W62-C5 … CC)', () => {
	it('🔴 D-W62-C8 · CB (negative): opening 113 only reads — ONE payment, nothing written, nothing of it stored, no «‹», no «×»', async () => {
		const { calls, writes } = open({ attempt: atTerminal() });
		await card();
		expect(writes()).toEqual([]);
		expect(new Set(calls.map((call) => call.path))).toEqual(new Set([RUN_PATH]));
		expect(window.localStorage.length).toBe(0);
		expect(window.sessionStorage.length).toBe(0);
		expect(document.querySelector('a[href="/doctor/till"]')).toBeNull();
		expect(screen.queryByRole('link', { name: /Πίσω|Κλείσιμο/u })).toBeNull();
		expect(document.body.textContent).not.toContain('Λόγια του παρόχου');
	});

	it('D-W62-C6 (`q13=wait`): the series with its number in bold, the title and its sentence, the card, the line that runs, the steps with «έως 2:41», «Άκυρο» at the terminal, the receipt’s line — and no button', async () => {
		open({ attempt: atTerminal() });
		await card();
		expect(screen.getByTestId('till-sale-run')).toHaveAttribute('data-state', 'wait');
		expect(screen.getByTestId('till-sale-run-eyebrow')).toHaveTextContent(
			'Απόδειξη παροχής υπηρεσιών · ΑΠΥ-Α 129'
		);
		expect(screen.getByTestId('till-sale-run-number').tagName).toBe('B');
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
			'Ο ασθενής πληρώνει στο τερματικό'
		);
		expect(screen.getByTestId('till-sale-run-where')).toHaveTextContent(
			'Τερματικό ρεσεψιόν · WebECR'
		);
		expect(screen.getByTestId('till-sale-run-summary')).toHaveTextContent('2 είδη · Σοφία Ρήγα');
		expect(screen.getByTestId('till-sale-run-line')).toHaveAttribute('data-state', 'running');
		expect(screen.getByTestId('till-sale-run-step-1')).toHaveAttribute('aria-current', 'step');
		expect(left()).toBe('έως 2:41');
		expect(screen.getByTestId('till-sale-run-stop')).toHaveTextContent(
			'Για ακύρωση, πατήστε «Άκυρο» στο τερματικό.'
		);
		expect(screen.getByTestId('till-sale-run-delivery')).toHaveTextContent(
			'Η απόδειξη φεύγει με SMS στο +30 69•• ••• 001.'
		);
		expect(screen.queryByTestId('till-sale-run-actions')).toBeNull();
		expect(screen.getByTestId('till-sale-run-card')).toHaveAttribute('aria-busy', 'true');
		expect(screen.getByRole('list', { name: 'Βήματα της πληρωμής' })).toBeInTheDocument();
		expect(document.body.innerHTML).not.toMatch(/hover:(?:bg|text|border)-/u);
	});

	it('🔴 D-W62-C6: the phase is said politely when it changes — the count, every second, is not', async () => {
		open({ attempt: atTerminal() });
		await card();
		const announce = screen.getByTestId('till-sale-run-announce');
		expect(announce).toHaveAttribute('aria-live', 'polite');
		expect(announce).toHaveTextContent('Ο ασθενής πληρώνει στο τερματικό');
		expect(announce.textContent).not.toMatch(/έως/u);
		expect(screen.getByTestId('till-sale-run-steps').closest('[aria-live]')).toBeNull();
	});

	it('🔴 D-W62-C7: the count runs from the server’s `expiresAt − serverNow` on the page’s monotonic clock — never the device’s date', async () => {
		vi.setSystemTime(NOW + 86_400_000);
		open({ attempt: atTerminal(), serverNow: () => NOW });
		await card();
		expect(left()).toBe('έως 2:41');
		await vi.advanceTimersByTimeAsync(1_000);
		await waitFor(() => expect(left()).toBe('έως 2:40'));
	});

	it('🔴 D-W62-C8: read again at the server’s pace — and with the page in the background too — until it is settled; then never', async () => {
		const server: Server = { attempt: atTerminal() };
		const { reads } = open(server);
		await card();
		expect(reads()).toHaveLength(1);
		focusManager.setFocused(false);
		await vi.advanceTimersByTimeAsync(2_000);
		await waitFor(() => expect(reads()).toHaveLength(2));
		await vi.advanceTimersByTimeAsync(2_000);
		await waitFor(() => expect(reads()).toHaveLength(3));
		server.attempt = atTerminal({ phase: 'APPROVED', documentId: id(0xdd), expiresAt: null });
		await vi.advanceTimersByTimeAsync(2_000);
		await waitFor(() => expect(title()).toBe('Πληρώθηκε'));
		const settled = reads().length;
		await vi.advanceTimersByTimeAsync(20_000);
		expect(reads()).toHaveLength(settled);
	});

	// Rewritten by D-W62-EC (card w62-w14b, round B of 115): «it stays here (115 comes with its screen)» — while the receipt
	// is issued it stays; once it is, 115 of it in place of 113.
	// Rewritten by D-W62-EM (card w62-w14c, round B of 115): «issued ⇒ 115 at once» — «Πληρώθηκε · Εκδίδεται η απόδειξη…»
	// stays 2″ first (`sale.js` `runTick`, the application's `PAYMENTS_SALE_RUN_DONE_AFTER_MS`), then 115 once.
	it('🔴 D-W62-CA · EC · EM: paid — «Πληρώθηκε · Εκδίδεται η απόδειξη ΑΠΥ-Α 129…», the line full, «Πίσω στο ταμείο» while the receipt is issued; issued ⇒ 115 of it after 2″, ONCE, in place of 113', async () => {
		const server: Server = { attempt: atTerminal({ phase: 'APPROVED', expiresAt: null }) };
		open(server);
		await card();
		expect(title()).toBe('Πληρώθηκε');
		expect(screen.getByTestId('till-sale-run-lead')).toHaveTextContent(
			'Εκδίδεται η απόδειξη ΑΠΥ-Α 129…'
		);
		expect(screen.getByTestId('till-sale-run-line')).toHaveAttribute('data-state', 'done');
		const back = screen.getByTestId('till-sale-run-to-till');
		expect(back).toHaveAttribute('href', '/doctor/till');
		expect(back).toHaveTextContent('Πίσω στο ταμείο');
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
		cleanup();
		open({ attempt: issued() });
		await card();
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(2_000);
		expect(vi.mocked(goto).mock.calls).toEqual([[DONE, { replaceState: true }]]);
	});

	it('🔴 D-W62-EM: issued — before 2″ the page stays at 113 with «Πληρώθηκε · Εκδίδεται η απόδειξη…» (nothing written); at 2″ ⇒ 115 of the receipt, ONCE, in place of 113', async () => {
		const { writes } = open({ attempt: issued() });
		await card();
		await vi.advanceTimersByTimeAsync(1_500);
		expect(screen.getByTestId('till-sale-run')).toBeInTheDocument();
		expect(title()).toBe('Πληρώθηκε');
		expect(screen.getByTestId('till-sale-run-lead')).toHaveTextContent(
			'Εκδίδεται η απόδειξη ΑΠΥ-Α 129…'
		);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(500);
		expect(vi.mocked(goto).mock.calls).toEqual([[DONE, { replaceState: true }]]);
		await vi.advanceTimersByTimeAsync(10_000);
		expect(vi.mocked(goto)).toHaveBeenCalledTimes(1);
		expect(writes()).toEqual([]);
	});

	it('🔴 D-W62-EM: a read meanwhile (the page back in front: a new answer, the same receipt) never starts the 2″ again — 115 once, on time', async () => {
		const { reads } = open({ attempt: issued() });
		await card();
		await vi.advanceTimersByTimeAsync(1_000);
		focusManager.setFocused(true);
		await waitFor(() => expect(reads()).toHaveLength(2));
		await vi.advanceTimersByTimeAsync(50);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(900);
		expect(vi.mocked(goto).mock.calls).toEqual([[DONE, { replaceState: true }]]);
		await vi.advanceTimersByTimeAsync(5_000);
		expect(vi.mocked(goto)).toHaveBeenCalledTimes(1);
	});

	it('🔴 D-W62-EM (negative): the wait ends with the page — gone within the 2″ (a 404 read) ⇒ «Ταμείο» once, never 115; unmounted ⇒ no 115', async () => {
		open({ attempt: issued(), reads: [200, 404] });
		await card();
		await vi.advanceTimersByTimeAsync(500);
		focusManager.setFocused(true);
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
		await vi.advanceTimersByTimeAsync(5_000);
		expect(vi.mocked(goto).mock.calls).toEqual([['/doctor/till', { replaceState: true }]]);
		cleanup();
		vi.mocked(goto).mockClear();
		open({ attempt: issued() });
		await card();
		await vi.advanceTimersByTimeAsync(1_000);
		cleanup();
		await vi.advanceTimersByTimeAsync(5_000);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('D-W62-DD · EM: the earlier payment of `?from` issued ⇒ the waiting receipt’s 112 at once, with «Το τερματικό ελευθερώθηκε…» — no 2″, no 115', async () => {
		const FROM = id(0xd3);
		const { messages } = open({ attempt: issued() }, { from: FROM });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-sale/${FROM}/pay`, {
				replaceState: true
			})
		);
		expect(Date.now() - NOW).toBeLessThan(2_000);
		expect(messages()).toEqual(['Το τερματικό ελευθερώθηκε · πατήστε ξανά «Χρέωση»']);
		await vi.advanceTimersByTimeAsync(5_000);
		expect(vi.mocked(goto)).toHaveBeenCalledTimes(1);
	});

	// D-W62-DD (card w62-w13): 114 takes every end the server names an `outcome` of; this one names none (a fallback).
	it('D-W62-CA · DD: an end with no outcome — «Η πληρωμή δεν ολοκληρώθηκε» with «Πίσω στην απόδειξη»; it stays here', async () => {
		open({ attempt: atTerminal({ phase: 'DECLINED', expiresAt: null }) });
		await card();
		expect(title()).toBe('Η πληρωμή δεν ολοκληρώθηκε');
		expect(screen.queryByTestId('till-sale-run-steps')).toBeNull();
		expect(screen.queryByTestId('till-sale-run-delivery')).toBeNull();
		expect(screen.getByTestId('till-sale-run-to-cart')).toHaveAttribute(
			'href',
			`/doctor/till-sale/${CART}`
		);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 D-W62-C8: a miss reads again silently; three in a row say «Χωρίς σύνδεση· η πληρωμή συνεχίζει. Ξαναδοκιμάζουμε…» and the page stays; an answer takes it away', async () => {
		const server: Server = { attempt: atTerminal(), reads: [200, 0, 503, 0] };
		open(server);
		await card();
		await vi.advanceTimersByTimeAsync(2_000);
		await vi.advanceTimersByTimeAsync(2_000);
		expect(screen.queryByTestId('till-sale-run-offline')).toBeNull();
		await vi.advanceTimersByTimeAsync(2_000);
		const notice = await screen.findByTestId('till-sale-run-offline');
		expect(notice).toHaveTextContent('Χωρίς σύνδεση· η πληρωμή συνεχίζει. Ξαναδοκιμάζουμε…');
		expect(notice).toHaveAttribute('role', 'status');
		expect(title()).toBe('Ο ασθενής πληρώνει στο τερματικό');
		await vi.advanceTimersByTimeAsync(2_000);
		await waitFor(() => expect(screen.queryByTestId('till-sale-run-offline')).toBeNull());
	});

	it('D-W62-C2: a 429 slows the reading down (10″), it never breaks the page', async () => {
		const server: Server = { attempt: atTerminal(), reads: [200, 429] };
		const { reads } = open(server);
		await card();
		await vi.advanceTimersByTimeAsync(2_000);
		await waitFor(() => expect(reads()).toHaveLength(2));
		await vi.advanceTimersByTimeAsync(4_000);
		expect(reads()).toHaveLength(2);
		await vi.advanceTimersByTimeAsync(6_500);
		await waitFor(() => expect(reads()).toHaveLength(3));
		expect(screen.queryByTestId('till-sale-run-offline')).toBeNull();
		expect(screen.queryByTestId('till-sale-run-error')).toBeNull();
	});

	it('🔴 D-W62-CC (`q13=send`): at a WebECR terminal NO «Ακύρωση» — even before it reached it', async () => {
		open({ attempt: atTerminal({ phase: 'STARTED', expiresAt: null }) });
		await card();
		expect(title()).toBe('Στέλνεται στο τερματικό');
		expect(screen.queryByTestId('till-sale-run-cancel')).toBeNull();
	});

	it('🔴 D-W62-C9 (`q13=pick`): «Ακύρωση» = ONE cancel `user_cancelled_before_launch` ⇒ 112 in place of 113, with «Η χρέωση ακυρώθηκε · δεν χρεώθηκε τίποτα»; a double press is one', async () => {
		const { writes, messages } = open({ attempt: toSunmi() });
		await card();
		expect(title()).toBe('Στάλθηκε στη συσκευή «Sunmi V3H ρεσεψιόν»');
		const cancel = screen.getByTestId('till-sale-run-cancel');
		expect(cancel).toHaveTextContent('Ακύρωση');
		await fireEvent.click(cancel);
		await fireEvent.click(cancel);
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-sale/${CART}/pay`, {
				replaceState: true
			})
		);
		expect(writes()).toHaveLength(1);
		expect(writes()[0].path).toBe(`${RUN_PATH}/cancel`);
		expect(writes()[0].body).toEqual({
			reason: 'user_cancelled_before_launch',
			clientResultId: expect.stringMatching(/^[0-9a-f-]{36}$/u)
		});
		expect(messages()).toEqual(['Η χρέωση ακυρώθηκε · δεν χρεώθηκε τίποτα']);
	});

	it('🔴 D-W62-C9 (negative): the device took it meanwhile — the refusal (409 `USE_RESULT`) is read again and shows its new phase, with no word', async () => {
		const server: Server = { attempt: toSunmi(), cancels: [refused(409, 'Conflict: USE_RESULT')] };
		const { reads, messages } = open(server);
		await card();
		server.attempt = atTerminal({
			place: { kind: 'TARGET_DEVICE', name: 'Sunmi V3H ρεσεψιόν', provider: 'viva' },
			expiresAt: new Date(NOW + 212_000).toISOString()
		});
		await fireEvent.click(screen.getByTestId('till-sale-run-cancel'));
		await waitFor(() =>
			expect(title()).toBe('Ο ασθενής πληρώνει στη συσκευή «Sunmi V3H ρεσεψιόν»')
		);
		expect(reads().length).toBeGreaterThanOrEqual(2);
		expect(messages()).toEqual([]);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
		expect(screen.queryByTestId('till-sale-run-cancel')).toBeNull();
		expect(screen.getByTestId('till-sale-run-stop')).toHaveTextContent(
			'Για ακύρωση, πατήστε «Άκυρο» στη συσκευή «Sunmi V3H ρεσεψιόν».'
		);
	});

	it('D-W62-C9 (negative): an answer that never came keeps the press’s id — the same press again is the same cancel', async () => {
		const server: Server = { attempt: toSunmi(), cancels: [refused(503, 'EC503')] };
		const { writes, messages } = open(server);
		await card();
		await fireEvent.click(screen.getByTestId('till-sale-run-cancel'));
		await waitFor(() => expect(messages()).toHaveLength(1));
		await fireEvent.click(await screen.findByTestId('till-sale-run-cancel'));
		await waitFor(() => expect(writes()).toHaveLength(2));
		expect(writes()[1].body).toEqual(writes()[0].body);
		await waitFor(() => expect(vi.mocked(goto)).toHaveBeenCalled());
	});

	it('🔴 D-W62-CC (`q13=nopick`): 30″ before the device’s acceptance ends with no acceptance — «δεν την άνοιξε ακόμη», «Άλλος τρόπος πληρωμής» (the same cancel) and «Συνέχεια αναμονής» («Στάλθηκε» again)', async () => {
		const server: Server = { attempt: toSunmi(33_000) };
		const { writes } = open(server);
		await card();
		expect(title()).toBe('Στάλθηκε στη συσκευή «Sunmi V3H ρεσεψιόν»');
		await vi.advanceTimersByTimeAsync(3_500);
		await waitFor(() =>
			expect(title()).toBe('Η συσκευή «Sunmi V3H ρεσεψιόν» δεν την άνοιξε ακόμη')
		);
		expect(screen.getByTestId('till-sale-run-line')).toHaveAttribute('data-state', 'still');
		const actions = screen.getByTestId('till-sale-run-actions');
		expect(
			[...actions.querySelectorAll('[data-testid]')].map((button) => button.textContent?.trim())
		).toEqual(['Άλλος τρόπος πληρωμής', 'Συνέχεια αναμονής']);
		await fireEvent.click(screen.getByTestId('till-sale-run-keep-waiting'));
		await waitFor(() => expect(title()).toBe('Στάλθηκε στη συσκευή «Sunmi V3H ρεσεψιόν»'));
		expect(writes()).toEqual([]);
		await vi.advanceTimersByTimeAsync(10_000);
		expect(title()).toBe('Στάλθηκε στη συσκευή «Sunmi V3H ρεσεψιόν»');
		server.attempt = toSunmi(0, { phase: 'FAILED', expiresAt: null, cancellable: false });
		await vi.advanceTimersByTimeAsync(2_000);
		await waitFor(() => expect(title()).toBe('Η πληρωμή δεν ολοκληρώθηκε'));
	});

	it('D-W62-C9: «Άλλος τρόπος πληρωμής» is the same ONE cancel ⇒ 112 with its toast', async () => {
		const { writes, messages } = open({ attempt: toSunmi(20_000) });
		await card();
		await fireEvent.click(await screen.findByTestId('till-sale-run-other'));
		await waitFor(() => expect(vi.mocked(goto)).toHaveBeenCalled());
		expect(writes().map((call) => call.path)).toEqual([`${RUN_PATH}/cancel`]);
		expect(messages()).toEqual(['Η χρέωση ακυρώθηκε · δεν χρεώθηκε τίποτα']);
	});

	it('🔴 D-W62-CE · D-W62-01 (negative): with an ended licence of the till — «Ταμείο» in place of 113, as 107 / 112 and the application; no cancel is sent', async () => {
		const { writes } = open({ attempt: toSunmi(20_000) }, { till: 'EXPIRED' });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
		expect(writes()).toEqual([]);
	});

	it('🔴 D-W62-C3 · C5 (negative): a payment not there for the doctor (404), or of another receipt than the address’s — «Ταμείο» in place of 113', async () => {
		open({ attempt: atTerminal(), reads: [404] });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
		cleanup();
		vi.mocked(goto).mockClear();
		open({ attempt: atTerminal({ cartId: id(0xd2) }) });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
	});

	it('D-W62-C8 (negative): the session ended (401) — the session’s end, once', async () => {
		const { expire } = open({ attempt: atTerminal(), reads: [401] });
		await waitFor(() => expect(expire).toHaveBeenCalledTimes(1));
		await vi.advanceTimersByTimeAsync(10_000);
		expect(expire).toHaveBeenCalledTimes(1);
	});

	it('U-65.6 (negative): an answer that is no payment of the page — «Δοκιμάστε ξανά», never its words', async () => {
		open({ attempt: atTerminal({ phase: 'SENT_TO_NSP' }) });
		expect(await screen.findByTestId('till-sale-run-error')).toBeInTheDocument();
		expect(document.body.textContent).not.toContain('SENT_TO_NSP');
	});

	it('U-140 · en-parity: in English — the table’s words', async () => {
		open({ attempt: toSunmi() }, { locale: 'en' });
		await card();
		expect(title()).toBe('Sent to the device “Sunmi V3H ρεσεψιόν”');
		expect(screen.getByTestId('till-sale-run-cancel')).toHaveTextContent('Cancel');
		expect(screen.getByTestId('till-sale-run-delivery')).toHaveTextContent(
			'The receipt prints on the device “Sunmi V3H ρεσεψιόν” as soon as it is paid.'
		);
	});
});
