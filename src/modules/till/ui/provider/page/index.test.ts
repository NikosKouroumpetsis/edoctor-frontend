import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding, type DoctorStandingKind } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import type { TillProviderForm } from '$modules/till/ui/provider';
import Harness from '$modules/till/ui/settings/page/till-settings.harness.svelte';

/*
 * Wave 6.1 · screen 101 «Σύνδεση με τον πάροχο» (U-257, U-255; D-W61-40, 42, 4D … 4M): the third section of «Ρυθμίσεις
 * ταμείου» inside its page. The server stubbed at `fetch` (the contract's envelopes, `w61-b4` «Σχήματα»); every name masked
 * as the server masks it, every secret made up. A pinned clock (S-22's lesson): only `Date` is faked, the timers run.
 */

const NOW = Date.parse('2026-11-28T10:00:00.000Z');
const PROVIDER_PATH = '/erp-financial-settings/doctor/esp-settings';
const REGISTRY_PATH = '/erp-financial-settings/doctor/gsis-settings';
const SECRET = 'typed-secret-91';
const KEY = 'typed-key-37';

const ESP_OK = {
	id: '0199c000-0000-7000-8000-000000000101',
	username: 'e***a@example.gr',
	apiUserName: null,
	hasPassword: true,
	hasSubscriptionKey: true,
	hasApiLoginCode: false,
	espVerified: true,
	lastVerifiedAt: '2026-11-28T07:12:00.000Z',
	lastVerificationError: null,
	lastVerificationFailedAt: null,
	createdAt: '2026-11-20T09:00:00.000Z',
	updatedAt: '2026-11-28T07:12:00.000Z'
};
const ESP_DROPPED = {
	...ESP_OK,
	apiUserName: 'a***i',
	hasApiLoginCode: true,
	espVerified: false,
	lastVerifiedAt: null,
	lastVerificationError: 'ESP_CREDENTIALS_INVALID: status 401',
	lastVerificationFailedAt: '2026-11-14T06:40:00.000Z'
};
const GSIS = {
	id: '0199c000-0000-7000-8000-000000000201',
	username: 'r***r',
	hasPassword: true,
	createdAt: '2026-11-20T09:00:00.000Z',
	updatedAt: '2026-11-20T09:00:00.000Z'
};

type Reply = { status: number; body: unknown };
type Answer = Reply | (() => Promise<Reply>);
type Server = {
	esp?: unknown;
	/** Answers of the provider's read, one per read, before `esp` answers. */
	espReads?: Reply[];
	gsis?: unknown;
	blockers?: string[];
	espWrite?: Answer;
	verify?: Answer;
	espDelete?: Answer;
	gsisWrite?: Answer;
	gsisDelete?: Answer;
	/** 🔴 w64-w6c (D-W64-6H): the bundle's `account` (its block with the reason); none ⇒ the bundle is not served. */
	account?: { blocked: boolean; reason: string | null; since: string | null };
};
type Call = { method: string; path: string; body: unknown };

const ok = (data: unknown, status = 200): Reply => ({
	status,
	body: { status: 'success', message: '', data }
});
const refusal = (status: number, errorMessage: string, errorCode = 'EC422'): Reply => ({
	status,
	body: { errorCode, errorMessage }
});
const REFUSED = refusal(422, 'Validation Error: ESP_CREDENTIALS_INVALID: status 401');
const DOWN = refusal(502, 'Upstream provider error: PROVIDER_UNAVAILABLE: TIMEOUT', 'EC502');

const dataOf = (reply: Reply) => (reply.body as { data?: unknown }).data;
const answerOf = async (answer: Answer | undefined, fallback: Reply) =>
	typeof answer === 'function' ? answer() : (answer ?? fallback);

/** The server of the section: its two reads, the issuer and the readiness, and its writes — each write changes the reads. */
function serve(start: Server) {
	const server = { esp: null, gsis: null, ...start } as Server;
	const calls: Call[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const method = init?.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined });
			let reply: Reply = { status: 404, body: {} };
			if (path === PROVIDER_PATH && method === 'GET')
				reply = server.espReads?.shift() ?? ok(server.esp);
			if (path === PROVIDER_PATH && (method === 'POST' || method === 'PATCH')) {
				reply = await answerOf(server.espWrite, ok(ESP_OK, method === 'POST' ? 201 : 200));
				if (reply.status < 300) server.esp = dataOf(reply);
			}
			if (path === `${PROVIDER_PATH}/verify`) {
				reply = await answerOf(server.verify, ok(ESP_OK));
				if (reply.status < 300) server.esp = dataOf(reply);
				if (reply.status === 422) server.esp = { ...ESP_DROPPED, apiUserName: null };
			}
			if (path === PROVIDER_PATH && method === 'DELETE') {
				reply = await answerOf(server.espDelete, ok(server.esp));
				if (reply.status < 300) server.esp = null;
			}
			if (path === REGISTRY_PATH && method === 'GET') reply = ok(server.gsis);
			if (path === REGISTRY_PATH && (method === 'POST' || method === 'PATCH')) {
				reply = await answerOf(server.gsisWrite, ok(GSIS, method === 'POST' ? 201 : 200));
				if (reply.status < 300) server.gsis = dataOf(reply);
			}
			if (path === REGISTRY_PATH && method === 'DELETE') {
				reply = await answerOf(server.gsisDelete, ok(server.gsis));
				if (reply.status < 300) server.gsis = null;
			}
			if (path === '/doctor/activation/readiness') {
				reply = ok({ blockers: (server.blockers ?? []).map((code) => ({ code })) });
			}
			if (path === '/erp-financial-settings/bundle' && server.account) {
				reply = ok({ doctor: {}, office: null, health: null, account: server.account });
			}
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
	return calls;
}

/** From 950 (`wide`) or below it: the one width the page reads in JS. */
const media = (matches: boolean) =>
	vi.stubGlobal(
		'matchMedia',
		vi.fn(() => ({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
	);

function standingOf(kind: DoctorStandingKind, till: 'ACTIVE' | 'EXPIRED') {
	return new DoctorStanding({
		facts: () => ({
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: { firstName: 'Ελένη', lastName: 'Παππά', specialtyName: 'Καρδιολόγος' },
			till: { status: till, endsAt: '2026-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
}

function open({
	server = {},
	form = null,
	wide = false,
	kind = 'doctor',
	till = 'ACTIVE'
}: {
	server?: Server;
	form?: TillProviderForm | null;
	wide?: boolean;
	kind?: DoctorStandingKind;
	till?: 'ACTIVE' | 'EXPIRED';
} = {}) {
	media(wide);
	const calls = serve(server);
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	const toasts = new ToastState();
	const expire = vi.fn();
	const session = new Session({
		status: () => 'member',
		member: () => ({ firstName: 'Ελένη' }),
		signOut: async () => undefined,
		expire
	});
	const onWrite = vi.fn();
	render(Harness, {
		props: {
			client,
			session,
			standing: standingOf(kind, till),
			toasts,
			section: 'provider',
			providerForm: form,
			onWrite
		}
	});
	return { calls, toasts, onWrite, client, expire };
}

const writes = (calls: Call[]) => calls.filter((call) => call.method !== 'GET');
const reads = (calls: Call[], path: string) =>
	calls.filter((call) => call.method === 'GET' && call.path === path).length;
const field = (testId: string) => screen.getByTestId(testId) as HTMLInputElement;
const hub = () => screen.findByTestId('till-provider');
const connection = () => screen.findByTestId('till-connection');
const registry = () => screen.findByTestId('till-registry');

/** A reply held until the spec lets it go (a check on its way). */
function held() {
	let release: (reply: Reply) => void = () => {};
	const answer = () => new Promise<Reply>((done) => (release = done));
	return { answer, release: (reply: Reply) => release(reply) };
}

beforeEach(() => {
	vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('the page of the provider’s state (wave 6.1 · screen 101, D-W61-42, D-W61-4E)', () => {
	it('🔴 D-W61-42 (`m-ok.png`): connected — the title, the lead, the green card «Ο πάροχος είναι συνδεδεμένος» with «Τελευταίος έλεγχος: σήμερα, 09:12.» and «Έλεγχος σύνδεσης»; the two rows with what they hold (masked); «Αποσύνδεση παρόχου» underlined', async () => {
		open({ server: { esp: ESP_OK, gsis: GSIS } });
		const page = await hub();
		await waitFor(() => expect(screen.getByTestId('till-provider-state')).toBeInTheDocument());
		expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Σύνδεση με τον πάροχο'
		);
		expect(page).toHaveTextContent(
			'Ο πάροχος ηλεκτρονικής τιμολόγησης στέλνει κάθε απόδειξή σας στην ΑΑΔΕ.'
		);
		expect(screen.getByTestId('till-provider-back')).toHaveAttribute(
			'href',
			'/doctor/till-settings'
		);
		const state = screen.getByTestId('till-provider-state');
		expect(state).toHaveAttribute('data-state', 'connected');
		const card = screen.getByTestId('till-provider-status');
		expect(card).toHaveAttribute('data-tone', 'done');
		expect(card).toHaveTextContent('Ο πάροχος είναι συνδεδεμένος');
		expect(card).toHaveTextContent('Τελευταίος έλεγχος: σήμερα, 09:12.');
		expect(card.querySelector('[data-icon="checkmark-circle-outline"]')).toHaveClass(
			'text-success-text'
		);
		expect(screen.getByTestId('till-provider-check')).toHaveTextContent('Έλεγχος σύνδεσης');
		const rows = screen.getByTestId('till-provider-rows');
		const connectionRow = within(rows).getByTestId('till-provider-connection-row');
		expect(within(connectionRow).getByRole('link')).toHaveAttribute(
			'href',
			'/doctor/till-settings/provider/connection'
		);
		expect(connectionRow).toHaveTextContent('Στοιχεία σύνδεσης');
		expect(connectionRow).toHaveTextContent('e***a@example.gr');
		expect(connectionRow.querySelector('[data-icon="key-outline"]')).not.toBeNull();
		expect(connectionRow).not.toHaveAttribute('data-missing');
		const registryRow = within(rows).getByTestId('till-provider-registry-row');
		expect(within(registryRow).getByRole('link')).toHaveAttribute(
			'href',
			'/doctor/till-settings/provider/registry'
		);
		expect(registryRow).toHaveTextContent(
			'r***r · βρίσκουν τα στοιχεία μιας επιχείρησης από το ΑΦΜ της'
		);
		expect(registryRow.querySelector('[data-icon="search-outline"]')).not.toBeNull();
		const disconnect = screen.getByTestId('till-provider-disconnect');
		expect(disconnect).toHaveTextContent('Αποσύνδεση παρόχου');
		expect(disconnect.querySelector('span')).toHaveClass('underline', 'text-accent');
		// 🔴 U-65.6: the server's words of a refusal never show; no secret is ever drawn.
		expect(page).not.toHaveTextContent(/ESP_|status 401|Αποθηκευμένο/u);
	});

	it('🔴 D-W61-42 · D-W61-4M (`m-dropped.png`): dropped — «Η σύνδεση με τον πάροχο έπεσε», the refusal’s time, «Αλλαγή στοιχείων» (the form) and «Έλεγχος ξανά»; the row with its API user', async () => {
		open({ server: { esp: ESP_DROPPED } });
		await hub();
		await waitFor(() =>
			expect(screen.getByTestId('till-provider-state')).toHaveAttribute('data-state', 'dropped')
		);
		const card = screen.getByTestId('till-provider-status');
		expect(card).toHaveAttribute('data-tone', 'warm');
		expect(card).toHaveTextContent('Η σύνδεση με τον πάροχο έπεσε');
		expect(card).toHaveTextContent(
			'Στον έλεγχο της 14 Νοεμβρίου, 08:40 ο πάροχος δεν δέχτηκε τα αποθηκευμένα στοιχεία. Συνήθως άλλαξε ο κωδικός. Μέχρι να διορθωθεί, οι αποδείξεις δεν διαβιβάζονται.'
		);
		expect(screen.getByTestId('till-provider-change')).toHaveAttribute(
			'href',
			'/doctor/till-settings/provider/connection'
		);
		expect(screen.getByTestId('till-provider-check')).toHaveTextContent('Έλεγχος ξανά');
		expect(screen.getByTestId('till-provider-connection-row')).toHaveTextContent(
			'e***a@example.gr · χρήστης API a***i'
		);
		expect(screen.getByTestId('till-provider-registry-row')).toHaveTextContent(
			'Δεν έχουν οριστεί · προαιρετικοί'
		);
	});

	it('🔴 D-W61-42 · D-W61-4D (`m-none.png`): no provider — «Δεν έχετε συνδέσει πάροχο», «Σύνδεση παρόχου»; «Δεν έχουν οριστεί» in the strong colour with the dot; no «Αποσύνδεση»', async () => {
		open({ server: { esp: null, gsis: null } });
		await hub();
		await waitFor(() =>
			expect(screen.getByTestId('till-provider-state')).toHaveAttribute('data-state', 'none')
		);
		const card = screen.getByTestId('till-provider-status');
		expect(card).toHaveTextContent('Δεν έχετε συνδέσει πάροχο');
		expect(card).toHaveTextContent(
			'Χωρίς πάροχο δεν κόβονται αποδείξεις: κάθε απόδειξη διαβιβάζεται στην ΑΑΔΕ μέσα από αυτόν.'
		);
		expect(screen.getByTestId('till-provider-connect')).toHaveAttribute(
			'href',
			'/doctor/till-settings/provider/connection'
		);
		const row = screen.getByTestId('till-provider-connection-row');
		expect(row).toHaveAttribute('data-missing');
		expect(row.querySelector('[data-slot="till-provider-row-missing"]')).toHaveTextContent(
			'Δεν έχουν οριστεί'
		);
		expect(row.querySelector('[data-slot="till-provider-row-dot"]')).toHaveClass('bg-accent');
		// The registry's row always opens; without codes its line is muted, no dot.
		const registryRow = screen.getByTestId('till-provider-registry-row');
		expect(registryRow).not.toHaveAttribute('data-missing');
		expect(registryRow.querySelector('[data-slot="till-provider-row-dot"]')).toBeNull();
		expect(screen.queryByTestId('till-provider-disconnect')).toBeNull();
		expect(screen.queryByTestId('till-provider-check')).toBeNull();
	});

	it('🔴 D-W61-4J (`m-expired.png`): an ended licence — the note on top, the card without a button, no «Αποσύνδεση»; the rows still open the forms (to read)', async () => {
		open({ till: 'EXPIRED', server: { esp: ESP_OK, gsis: GSIS } });
		await hub();
		await waitFor(() => expect(screen.getByTestId('till-provider-state')).toBeInTheDocument());
		expect(screen.getByTestId('till-section-note')).toHaveTextContent(
			'Η άδεια ταμείου έληξε στις 31 Οκτωβρίου 2026'
		);
		expect(screen.getByTestId('till-provider-status')).toHaveTextContent(
			'Ο πάροχος είναι συνδεδεμένος'
		);
		expect(screen.queryByTestId('till-provider-check')).toBeNull();
		expect(screen.queryByTestId('till-provider-disconnect')).toBeNull();
		expect(
			within(screen.getByTestId('till-provider-connection-row')).getByRole('link')
		).toHaveAttribute('href', '/doctor/till-settings/provider/connection');
	});

	it('U-65.6 (negative): a masked name with markup is text — no element is made of it', async () => {
		open({ server: { esp: { ...ESP_OK, username: '<img src=x onerror=alert(1)>' }, gsis: null } });
		await hub();
		const row = await screen.findByTestId('till-provider-connection-row');
		await waitFor(() => expect(row).toHaveTextContent('<img src=x onerror=alert(1)>'));
		expect(row.querySelector('img')).toBeNull();
	});

	it('a read without an answer (after its one more try) — «Δοκιμάστε ξανά» reads again and the page opens', async () => {
		const user = userEvent.setup();
		const down = { status: 503, body: {} };
		const { calls } = open({ server: { esp: ESP_OK, espReads: [down, down] } });
		await user.click(await screen.findByTestId('till-provider-retry'));
		await hub();
		expect(reads(calls, PROVIDER_PATH)).toBe(3);
	});
});

describe('«Έλεγχος σύνδεσης» (D-W61-4H)', () => {
	it('🔴 D-W61-4H: accepted — `POST …/verify` with `{}`, «Η σύνδεση δουλεύει», the card read again; the button takes no second press while it checks', async () => {
		const user = userEvent.setup();
		const hold = held();
		const { calls, toasts, onWrite } = open({
			server: { esp: ESP_DROPPED, verify: hold.answer }
		});
		const check = await screen.findByTestId('till-provider-check');
		await user.click(check);
		await user.click(check);
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0]).toEqual({ method: 'POST', path: `${PROVIDER_PATH}/verify`, body: {} });
		hold.release(ok({ ...ESP_OK, lastVerifiedAt: '2026-11-28T09:59:00.000Z' }));
		await waitFor(() => expect(toasts.current?.message).toBe('Η σύνδεση δουλεύει'));
		await waitFor(() =>
			expect(screen.getByTestId('till-provider-state')).toHaveAttribute('data-state', 'connected')
		);
		expect(screen.getByTestId('till-provider-status')).toHaveTextContent(
			'Τελευταίος έλεγχος: σήμερα, 11:59.'
		);
		expect(onWrite).toHaveBeenCalledTimes(1);
		expect(reads(calls, '/doctor/activation/readiness')).toBeGreaterThan(1);
	});

	it('🔴 D-W61-4H: refused — the card turns «έπεσε» (read again), no other word, no toast', async () => {
		const user = userEvent.setup();
		const { toasts } = open({ server: { esp: ESP_OK, verify: REFUSED } });
		await user.click(await screen.findByTestId('till-provider-check'));
		await waitFor(() =>
			expect(screen.getByTestId('till-provider-state')).toHaveAttribute('data-state', 'dropped')
		);
		expect(screen.queryByTestId('till-provider-failure')).toBeNull();
		expect(toasts.current).toBeNull();
	});

	it('🔴 D-W61-4H · D-W61-43 · D-W61-4U: the provider does not answer — «Ο πάροχος δεν απαντά αυτή τη στιγμή. Δεν άλλαξε τίποτα· δοκιμάστε σε λίγο.» in a toast, as the app; the state stays, no line under the card', async () => {
		const user = userEvent.setup();
		const { toasts } = open({ server: { esp: ESP_OK, verify: DOWN } });
		await user.click(await screen.findByTestId('till-provider-check'));
		await waitFor(() =>
			expect(toasts.current?.message).toBe(
				'Ο πάροχος δεν απαντά αυτή τη στιγμή. Δεν άλλαξε τίποτα· δοκιμάστε σε λίγο.'
			)
		);
		expect(screen.getByTestId('till-provider-state')).toHaveAttribute('data-state', 'connected');
		expect(screen.queryByRole('alert')).toBeNull();
	});
});

describe('«Αποσύνδεση παρόχου» (D-W61-4I, U-255)', () => {
	it('🔴 U-255 · D-W61-4I (`m-off.png`): the window first — what stops and what stays; nothing sent before its first button; «Άκυρο» sends nothing', async () => {
		const user = userEvent.setup();
		const { calls } = open({ server: { esp: ESP_OK } });
		await user.click(await screen.findByTestId('till-provider-disconnect'));
		const dialog = await screen.findByTestId('till-provider-dialog');
		expect(dialog).toHaveTextContent('Αποσύνδεση παρόχου;');
		expect(screen.getByTestId('till-provider-dialog-body')).toHaveTextContent(
			'Τα στοιχεία σύνδεσης σβήνονται και δεν θα κόβονται αποδείξεις μέχρι να συνδέσετε ξανά πάροχο. Όσες έχετε κόψει μένουν στα «Παραστατικά».'
		);
		expect(screen.getByTestId('till-provider-dialog-confirm')).toHaveTextContent(
			'Αποσύνδεση παρόχου'
		);
		expect(writes(calls)).toEqual([]);
		await user.click(screen.getByTestId('till-provider-dialog-cancel'));
		await waitFor(() => expect(screen.queryByTestId('till-provider-dialog-body')).toBeNull());
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W61-4I: the first button — `DELETE` with `{}`, «Ο πάροχος αποσυνδέθηκε», the state «Χωρίς πάροχο»', async () => {
		const user = userEvent.setup();
		const { calls, toasts, onWrite } = open({ server: { esp: ESP_OK } });
		await user.click(await screen.findByTestId('till-provider-disconnect'));
		await user.click(await screen.findByTestId('till-provider-dialog-confirm'));
		await waitFor(() => expect(toasts.current?.message).toBe('Ο πάροχος αποσυνδέθηκε'));
		expect(writes(calls)).toEqual([{ method: 'DELETE', path: PROVIDER_PATH, body: {} }]);
		await waitFor(() =>
			expect(screen.getByTestId('till-provider-state')).toHaveAttribute('data-state', 'none')
		);
		expect(onWrite).toHaveBeenCalledTimes(1);
	});

	it('🔴 D-W61-4U: a removal that did not go through — the window closes, the words in a toast, as the app; the state stays', async () => {
		const user = userEvent.setup();
		const { toasts } = open({ server: { esp: ESP_OK, espDelete: DOWN } });
		await user.click(await screen.findByTestId('till-provider-disconnect'));
		await user.click(await screen.findByTestId('till-provider-dialog-confirm'));
		await waitFor(() =>
			expect(toasts.current?.message).toBe(
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			)
		);
		await waitFor(() => expect(screen.queryByTestId('till-provider-dialog-body')).toBeNull());
		expect(screen.getByTestId('till-provider-state')).toHaveAttribute('data-state', 'connected');
		expect(screen.queryByRole('alert')).toBeNull();
	});
});

describe('«Στοιχεία σύνδεσης» (D-W61-40, D-W61-4F, D-W61-4G)', () => {
	it('🔴 D-W61-4F (`m-formnew.png`): the first connection — every field empty, no placeholder; hidden passwords, never the browser’s own; the names never corrected; the button lights with a valid email, the password and the key', async () => {
		const user = userEvent.setup();
		open({ form: 'connection', server: { esp: null } });
		const page = await connection();
		expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent('Στοιχεία σύνδεσης');
		expect(page).toHaveTextContent('Σας τα έστειλε ο πάροχος όταν ενεργοποιήθηκε η συνδρομή σας.');
		expect(screen.getByTestId('till-connection-back')).toHaveAttribute(
			'href',
			'/doctor/till-settings/provider'
		);
		const email = field('till-connection-email');
		const password = field('till-connection-password');
		const key = field('till-connection-key');
		for (const input of [email, password, key]) {
			expect(input.value).toBe('');
			expect(input).toHaveAttribute('placeholder', ' ');
			expect(input).toHaveAttribute('maxlength', '255');
		}
		expect(email).toHaveAttribute('autocomplete', 'off');
		expect(email).toHaveAttribute('spellcheck', 'false');
		expect(email).toHaveAttribute('autocapitalize', 'off');
		expect(email).toHaveAttribute('inputmode', 'email');
		for (const input of [password, key]) {
			expect(input).toHaveAttribute('type', 'password');
			expect(input).toHaveAttribute('autocomplete', 'new-password');
			expect(input).toHaveAttribute('spellcheck', 'false');
		}
		expect(screen.getByTestId('till-connection-help')).toHaveTextContent(
			'Με το «Έλεγχος και αποθήκευση» δοκιμάζουμε τη σύνδεση. Αποθηκεύονται μόνο αν ο πάροχος τα δεχτεί, και κρυπτογραφημένα.'
		);
		expect(screen.getByTestId('till-connection-help')).not.toHaveTextContent(
			'μένουν τα προηγούμενα'
		);
		const save = screen.getByTestId('till-connection-save');
		expect(save).toHaveTextContent('Έλεγχος και αποθήκευση');
		expect(save).toBeDisabled();
		expect(screen.getByTestId('till-connection-cancel')).toBeEnabled();
		await user.type(email, 'not-an-email');
		await user.type(password, SECRET);
		await user.type(key, KEY);
		expect(save).toBeDisabled();
		await user.clear(email);
		await user.type(email, 'new@example.gr');
		expect(save).toBeEnabled();
		// The switch: open, both of the API's are wanted.
		await user.click(screen.getByTestId('till-connection-api-switch'));
		expect(save).toBeDisabled();
		await user.type(field('till-connection-api-account'), 'api-user');
		expect(save).toBeDisabled();
		await user.type(field('till-connection-api-code'), 'api-code');
		expect(save).toBeEnabled();
	});

	it('🔴 D-W61-4F · D-W61-4G: «Έλεγχος και αποθήκευση» the first time — ONE `POST` with what was typed; «Έλεγχος…» and the fields locked while it checks; then «Ο πάροχος συνδέθηκε» and the page of the state', async () => {
		const user = userEvent.setup();
		const hold = held();
		const { calls, toasts, onWrite } = open({
			form: 'connection',
			server: { esp: null, espWrite: hold.answer }
		});
		await connection();
		await user.type(field('till-connection-email'), ' new@example.gr ');
		await user.type(field('till-connection-password'), SECRET);
		await user.type(field('till-connection-key'), KEY);
		await user.click(screen.getByTestId('till-connection-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0]).toEqual({
			method: 'POST',
			path: PROVIDER_PATH,
			body: { username: 'new@example.gr', password: SECRET, subscriptionKey: KEY }
		});
		expect(screen.getByTestId('till-connection-save')).toHaveTextContent('Έλεγχος…');
		expect(screen.getByTestId('till-connection-save')).toBeDisabled();
		expect(field('till-connection-password')).toHaveAttribute('readonly');
		expect(screen.getByTestId('till-connection-api-switch')).toBeDisabled();
		hold.release(ok(ESP_OK, 201));
		await waitFor(() => expect(toasts.current?.message).toBe('Ο πάροχος συνδέθηκε'));
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings/provider', {
			replaceState: true
		});
		expect(onWrite).toHaveBeenCalledTimes(1);
	});

	it('🔴 D-W61-40 · D-W61-4F (`m-form.png`): a change — the masked email and «Αποθηκευμένο · γράψτε μόνο για να αλλάξει» are PLACEHOLDERS, the fields empty; only what was typed is sent, never the mask', async () => {
		const user = userEvent.setup();
		const { calls } = open({ form: 'connection', server: { esp: ESP_OK } });
		await connection();
		const email = field('till-connection-email');
		expect(email.value).toBe('');
		expect(email).toHaveAttribute('placeholder', 'e***a@example.gr');
		for (const id of ['till-connection-password', 'till-connection-key']) {
			expect(field(id).value).toBe('');
			expect(field(id)).toHaveAttribute('placeholder', 'Αποθηκευμένο · γράψτε μόνο για να αλλάξει');
		}
		expect(screen.getByTestId('till-connection-api')).not.toHaveAttribute('data-on');
		expect(screen.getByTestId('till-connection-help')).toHaveTextContent(
			'Αν δεν τα δεχτεί, μένουν τα προηγούμενα.'
		);
		const save = screen.getByTestId('till-connection-save');
		expect(save).toBeDisabled();
		// The mask typed back is nothing typed.
		await user.type(email, 'e***a@example.gr');
		expect(save).toBeDisabled();
		await user.type(field('till-connection-key'), KEY);
		expect(save).toBeEnabled();
		await user.click(save);
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0]).toEqual({
			method: 'PATCH',
			path: PROVIDER_PATH,
			body: { subscriptionKey: KEY }
		});
	});

	it('🔴 D-W61-4F (`m-api.png`): a stored API user — the switch open, its two placeholders; turned off ⇒ `apiUserName: null` + `apiLoginCode: null`', async () => {
		const user = userEvent.setup();
		const { calls } = open({ form: 'connection', server: { esp: ESP_DROPPED } });
		await connection();
		expect(screen.getByTestId('till-connection-api')).toHaveAttribute('data-on');
		expect(field('till-connection-api-account')).toHaveAttribute('placeholder', 'a***i');
		expect(field('till-connection-api-account').value).toBe('');
		expect(field('till-connection-api-code')).toHaveAttribute(
			'placeholder',
			'Αποθηκευμένο · γράψτε μόνο για να αλλάξει'
		);
		expect(screen.getByTestId('till-connection-api-both')).toHaveTextContent(
			'Χρειάζονται και τα δύο. Αν δεν έχετε χρήστη API, κλείστε τον διακόπτη.'
		);
		expect(screen.getByTestId('till-connection-save')).toBeDisabled();
		await user.click(screen.getByTestId('till-connection-api-switch'));
		expect(screen.queryByTestId('till-connection-api-fields')).toBeNull();
		await user.click(screen.getByTestId('till-connection-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0]).toEqual({
			method: 'PATCH',
			path: PROVIDER_PATH,
			body: { apiUserName: null, apiLoginCode: null }
		});
	});

	it.each([
		[
			'refused, details stored',
			ESP_OK,
			REFUSED,
			'Ο πάροχος δεν δέχεται αυτά τα στοιχεία. Τα προηγούμενα μένουν όπως ήταν.',
			true
		],
		[
			'refused, the first time',
			null,
			REFUSED,
			'Ο πάροχος δεν δέχεται αυτά τα στοιχεία. Ελέγξτε τα και δοκιμάστε ξανά.',
			true
		],
		[
			'does not answer',
			ESP_OK,
			DOWN,
			'Ο πάροχος δεν απαντά αυτή τη στιγμή. Δεν άλλαξε τίποτα· δοκιμάστε σε λίγο.',
			false
		],
		[
			'too many (429)',
			ESP_OK,
			refusal(429, 'Too many requests', 'EC429'),
			'Πολλές προσπάθειες',
			false
		],
		[
			'an ended licence meanwhile (403)',
			ESP_OK,
			refusal(403, 'Doctor PAYMENTS license must be active before ERP module access.', 'EC403'),
			'Η αλλαγή δεν αποθηκεύτηκε',
			false
		]
	] as const)(
		'🔴 D-W61-4G: %s — its words under the fields (the fields in their error look only when refused); typing takes the words away; nothing of what was typed is kept anywhere',
		async (_label, esp, reply, words, invalid) => {
			const user = userEvent.setup();
			const { client, toasts } = open({
				form: 'connection',
				server: { esp, espWrite: reply }
			});
			await connection();
			if (!esp) await user.type(field('till-connection-email'), 'new@example.gr');
			await user.type(field('till-connection-password'), SECRET);
			await user.type(field('till-connection-key'), KEY);
			await user.click(screen.getByTestId('till-connection-save'));
			const failure = await screen.findByTestId('till-connection-failure');
			expect(failure).toHaveTextContent(words);
			expect(failure).toHaveAttribute('role', 'alert');
			expect(field('till-connection-password').getAttribute('aria-invalid') === 'true').toBe(
				invalid
			);
			expect(toasts.current).toBeNull();
			expect(vi.mocked(goto)).not.toHaveBeenCalled();
			// 🔴 U-168 · D-W61-4F: no secret in the query cache, the mutation cache, a storage or the history.
			const cached = JSON.stringify([
				client
					.getQueryCache()
					.getAll()
					.map((query) => query.state.data),
				client
					.getMutationCache()
					.getAll()
					.map((mutation) => mutation.state)
			]);
			expect(cached).not.toContain(SECRET);
			expect(cached).not.toContain(KEY);
			expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toMatch(
				new RegExp(`${SECRET}|${KEY}`, 'u')
			);
			expect(JSON.stringify(history.state ?? null)).not.toContain(SECRET);
			await user.type(field('till-connection-key'), 'x');
			expect(screen.queryByTestId('till-connection-failure')).toBeNull();
		}
	);

	it('🔴 D-W61-4G: half an API user (the server’s 422) — «Χρειάζονται και τα δύο…» in its error look', async () => {
		const user = userEvent.setup();
		open({
			form: 'connection',
			server: {
				esp: ESP_DROPPED,
				espWrite: refusal(
					422,
					'Parochos login failed: the API user requires both apiUserName and apiLoginCode.'
				)
			}
		});
		await connection();
		await user.type(field('till-connection-api-account'), 'api-user');
		await user.click(screen.getByTestId('till-connection-save'));
		await waitFor(() =>
			expect(screen.getByTestId('till-connection-api-both')).toHaveAttribute('data-error', 'true')
		);
		expect(screen.getByTestId('till-connection-api-both')).toHaveClass('text-danger-text');
		expect(screen.queryByTestId('till-connection-failure')).toBeNull();
	});

	it('🔴 D-W61-4F: «Άκυρο» keeps nothing and goes back to the page of the state, sending nothing', async () => {
		const user = userEvent.setup();
		const { calls } = open({ form: 'connection', server: { esp: ESP_OK } });
		await connection();
		await user.type(field('till-connection-password'), SECRET);
		await user.click(screen.getByTestId('till-connection-cancel'));
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings/provider', {
			replaceState: true
		});
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W61-4J: an ended licence — the form to read: fields locked, the switch locked, no bar, no help', async () => {
		open({ form: 'connection', till: 'EXPIRED', server: { esp: ESP_DROPPED } });
		await connection();
		for (const id of [
			'till-connection-email',
			'till-connection-password',
			'till-connection-key',
			'till-connection-api-account',
			'till-connection-api-code'
		]) {
			expect(field(id), id).toHaveAttribute('readonly');
			expect(field(id), id).toHaveClass('read-only:text-muted-foreground');
		}
		expect(screen.getByTestId('till-connection-api-switch')).toBeDisabled();
		expect(screen.queryByTestId('till-connection-save')).toBeNull();
		expect(screen.queryByTestId('till-connection-help')).toBeNull();
		expect(screen.getByTestId('till-section-note')).toBeInTheDocument();
	});
});

describe('«Κωδικοί μητρώου ΑΑΔΕ» (D-W61-44, D-W61-4F, D-W61-4G, D-W61-4I)', () => {
	it('🔴 D-W61-4F (`m-gsisnew.png`): the first time — both empty, both wanted; «Δεν είναι οι κωδικοί Taxisnet»; ONE `POST` with both; «Οι κωδικοί μητρώου αποθηκεύτηκαν» and the page of the state', async () => {
		const user = userEvent.setup();
		const { calls, toasts } = open({ form: 'registry', server: { esp: ESP_OK, gsis: null } });
		const page = await registry();
		expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Κωδικοί μητρώου ΑΑΔΕ'
		);
		expect(page).toHaveTextContent(
			'Με αυτούς το ταμείο βρίσκει επωνυμία, διεύθυνση και Δ.Ο.Υ. μιας επιχείρησης από το ΑΦΜ της, όταν κόβετε τιμολόγιο. Είναι προαιρετικοί.'
		);
		const box = screen.getByTestId('till-registry-not-taxisnet');
		expect(box).toHaveTextContent('Δεν είναι οι κωδικοί Taxisnet');
		expect(box).toHaveTextContent(
			'Είναι οι «ειδικοί κωδικοί» της υπηρεσίας «Αναζήτηση Βασικών Στοιχείων Μητρώου Επιχειρήσεων». Τους φτιάχνετε στο myAADE, μία φορά.'
		);
		expect(screen.getByTestId('till-registry-help')).toHaveTextContent(
			'Με το «Έλεγχος και αποθήκευση» τους δοκιμάζουμε στο μητρώο. Αποθηκεύονται μόνο αν γίνουν δεκτοί, και κρυπτογραφημένοι.'
		);
		expect(field('till-registry-account').value).toBe('');
		expect(field('till-registry-password')).toHaveAttribute('autocomplete', 'new-password');
		expect(screen.queryByTestId('till-registry-delete')).toBeNull();
		const save = screen.getByTestId('till-registry-save');
		expect(save).toBeDisabled();
		await user.type(field('till-registry-account'), 'registry-user');
		expect(save).toBeDisabled();
		await user.type(field('till-registry-password'), SECRET);
		expect(save).toBeEnabled();
		await user.click(save);
		await waitFor(() => expect(toasts.current?.message).toBe('Οι κωδικοί μητρώου αποθηκεύτηκαν'));
		expect(writes(calls)).toEqual([
			{
				method: 'POST',
				path: REGISTRY_PATH,
				body: { username: 'registry-user', password: SECRET }
			}
		]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings/provider', {
			replaceState: true
		});
	});

	it.each([
		[
			'refused, codes stored',
			GSIS,
			refusal(
				422,
				'Validation Error: GSIS_CREDENTIALS_INVALID: RG_WS_PUBLIC_TOKEN_USERNAME_NOT_AUTHENTICATED'
			),
			'Το μητρώο της ΑΑΔΕ δεν δέχτηκε αυτούς τους κωδικούς. Τα προηγούμενα μένουν όπως ήταν.'
		],
		[
			'refused, the first time',
			null,
			refusal(422, 'Validation Error: GSIS_CREDENTIALS_INVALID: RG_WS_PUBLIC_TOKEN_AFM_NOT_FOUND'),
			'Το μητρώο της ΑΑΔΕ δεν δέχτηκε αυτούς τους κωδικούς. Ελέγξτε τα και δοκιμάστε ξανά.'
		],
		[
			'does not answer',
			GSIS,
			refusal(502, 'Upstream provider error: REGISTRY_UNAVAILABLE: no verdict', 'EC502'),
			'Το μητρώο της ΑΑΔΕ δεν απαντά αυτή τη στιγμή. Δεν άλλαξε τίποτα· δοκιμάστε σε λίγο.'
		]
	] as const)(
		'🔴 D-W61-44 · D-W61-4G (`m-gsisbad.png`): %s — its words, nothing written',
		async (_label, gsis, reply, words) => {
			const user = userEvent.setup();
			const { toasts } = open({ form: 'registry', server: { gsis, gsisWrite: reply } });
			await registry();
			if (!gsis) await user.type(field('till-registry-account'), 'registry-user');
			await user.type(field('till-registry-password'), SECRET);
			await user.click(screen.getByTestId('till-registry-save'));
			expect(await screen.findByTestId('till-registry-failure')).toHaveTextContent(words);
			expect(toasts.current).toBeNull();
			expect(vi.mocked(goto)).not.toHaveBeenCalled();
		}
	);

	it('🔴 D-W61-40 · D-W61-4F (`m-gsis.png`): codes stored — the masked user name and «Αποθηκευμένο…» as placeholders; only the password typed ⇒ `PATCH { password }`', async () => {
		const user = userEvent.setup();
		const { calls } = open({ form: 'registry', server: { gsis: GSIS } });
		await registry();
		expect(field('till-registry-account').value).toBe('');
		expect(field('till-registry-account')).toHaveAttribute('placeholder', 'r***r');
		expect(field('till-registry-password')).toHaveAttribute(
			'placeholder',
			'Αποθηκευμένο · γράψτε μόνο για να αλλάξει'
		);
		await user.type(field('till-registry-password'), SECRET);
		await user.click(screen.getByTestId('till-registry-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0]).toEqual({
			method: 'PATCH',
			path: REGISTRY_PATH,
			body: { password: SECRET }
		});
	});

	it('🔴 U-255 · D-W61-4I (`m-gsisdel.png`): «Διαγραφή κωδικών» underlined — the window first (nothing sent; «Άκυρο» sends nothing); its first button `DELETE` `{}`, «Οι κωδικοί μητρώου διαγράφηκαν», the page of the state', async () => {
		const user = userEvent.setup();
		const { calls, toasts } = open({ form: 'registry', server: { gsis: GSIS } });
		await registry();
		const remove = screen.getByTestId('till-registry-delete');
		expect(remove).toHaveTextContent('Διαγραφή κωδικών');
		expect(remove.querySelector('span')).toHaveClass('underline', 'text-accent');
		await user.click(remove);
		expect(await screen.findByTestId('till-provider-dialog')).toHaveTextContent(
			'Διαγραφή κωδικών μητρώου;'
		);
		expect(screen.getByTestId('till-provider-dialog-body')).toHaveTextContent(
			'Το ταμείο δεν θα βρίσκει πια τα στοιχεία από το ΑΦΜ· θα τα γράφετε με το χέρι. Οι αποδείξεις κόβονται κανονικά.'
		);
		await user.click(screen.getByTestId('till-provider-dialog-cancel'));
		expect(writes(calls)).toEqual([]);
		await user.click(remove);
		await user.click(await screen.findByTestId('till-provider-dialog-confirm'));
		await waitFor(() => expect(toasts.current?.message).toBe('Οι κωδικοί μητρώου διαγράφηκαν'));
		expect(writes(calls)).toEqual([{ method: 'DELETE', path: REGISTRY_PATH, body: {} }]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings/provider', {
			replaceState: true
		});
	});

	it('🔴 D-W61-4J: an ended licence — the codes to read: locked, no bar, no «Διαγραφή κωδικών»', async () => {
		open({ form: 'registry', till: 'EXPIRED', server: { gsis: GSIS } });
		await registry();
		expect(field('till-registry-account')).toHaveAttribute('readonly');
		expect(field('till-registry-password')).toHaveAttribute('readonly');
		expect(screen.queryByTestId('till-registry-save')).toBeNull();
		expect(screen.queryByTestId('till-registry-delete')).toBeNull();
	});
});

describe('from 950 (D-W61-4E, U-217)', () => {
	it('🔴 D-W61-4E · U-217 (`w-1440-form.png`): a form in the right column — «Σύνδεση με τον πάροχο» over its title, no «‹»; the row of the section the current one', async () => {
		open({ wide: true, form: 'connection', server: { esp: ESP_OK } });
		await connection();
		expect(screen.getByTestId('till-settings')).toHaveAttribute('data-section', 'provider');
		expect(screen.getByTestId('till-settings-provider')).toHaveAttribute('aria-current', 'page');
		expect(screen.getByTestId('till-connection-back').parentElement).toHaveClass('split:hidden');
		expect(screen.getByTestId('till-connection')).toHaveTextContent('Σύνδεση με τον πάροχο');
	});
});

describe('🔴 w64-w6c · D-W64-6H · 101’s notice of a blocked account (wave 6.4, screen 135’s finding)', () => {
	it('🔴 w64-w6c · D-W64-6H (U-309): `NO_CREDITS` — «Ο πάροχος δεν δέχεται αποδείξεις» and the reason’s sentence alone, since when; the card of the connection stays as it is', async () => {
		const calls = open({
			server: {
				esp: ESP_OK,
				gsis: GSIS,
				account: { blocked: true, reason: 'NO_CREDITS', since: '2026-11-28T08:05:00.000Z' }
			}
		}).calls;
		await hub();
		const notice = await screen.findByTestId('till-provider-blocked');
		expect(notice).toHaveTextContent('Ο πάροχος δεν δέχεται αποδείξεις');
		expect(notice).toHaveTextContent(
			'Τελείωσαν οι μονάδες στον πάροχο, από σήμερα 10:05. Μέχρι να ανανεωθούν, δεν εκδίδεται καμία απόδειξη.'
		);
		expect(notice).not.toHaveTextContent('Η απόδειξη μένει ανοιχτή');
		expect(notice).not.toHaveTextContent('στοιχεία σύνδεσης');
		expect(screen.getByTestId('till-provider-status')).toHaveTextContent(
			'Ο πάροχος είναι συνδεδεμένος'
		);
		const bundle = calls.filter((call) => call.path === '/erp-financial-settings/bundle');
		expect(bundle.map((call) => call.method)).toEqual(['GET']);
	});

	it('🔴 w64-w6c · D-W64-6H (negative): nothing blocks the account (or no answer) — no notice; the page as it was', async () => {
		open({
			server: { esp: ESP_OK, gsis: GSIS, account: { blocked: false, reason: null, since: null } }
		});
		await hub();
		await waitFor(() => expect(screen.getByTestId('till-provider-state')).toBeInTheDocument());
		expect(screen.queryByTestId('till-provider-blocked')).toBeNull();
		cleanup();
		open({ server: { esp: ESP_DROPPED, gsis: GSIS } });
		await hub();
		await waitFor(() => expect(screen.getByTestId('till-provider-state')).toBeInTheDocument());
		expect(screen.queryByTestId('till-provider-blocked')).toBeNull();
	});
});
