import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import {
	SAMPLE_CALENDAR_REFS as REFS,
	sampleCalendarSyncServer,
	sampleGoogleCalendars,
	sampleGoogleConnection,
	sampleOutlookConnection
} from '$modules/doctor-dashboard/api/calendar-sync/calendar-sync.sample';
import type {
	DoctorCalendarSyncChoice,
	DoctorCalendarSyncOutcome
} from '$modules/doctor-dashboard/lib/paths';
import Harness from './calendar-sync.harness.svelte';

/*
 * Wave 5.3 · screen 92 «Σύνδεση ημερολογίου» (U-238, U-241, D-W53-100): the hub and the two pages of each connection,
 * with the server stubbed at `fetch` (`w53-b7` §Β.7): the prototype's doctor — Google Calendar syncing, Outlook not
 * connected. The clock is the prototypes' day (D-W53-08: Saturday 14/11/2026, 12:40 in Athens). Made-up refs only.
 */
const NOW = new Date('2026-11-14T10:40:00.000Z');
type ServerInput = Parameters<typeof sampleCalendarSyncServer>[0];

function serve(input: ServerInput = {}) {
	const server = sampleCalendarSyncServer(input);
	vi.stubGlobal('fetch', vi.fn(server.fetch));
	return server;
}

const member = (expire = vi.fn()) =>
	new Session({
		status: () => 'member',
		member: () => ({ firstName: 'Ελένη' }),
		signOut: async () => undefined,
		expire
	});

function open(
	options: {
		choice?: DoctorCalendarSyncChoice | null;
		outcome?: DoctorCalendarSyncOutcome | null;
		session?: Session;
		locale?: 'el' | 'en';
	} = {}
) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	const toasts = new ToastState();
	const show = vi.spyOn(toasts, 'show');
	const onHub = vi.fn();
	const leave = vi.fn();
	const view = render(Harness, {
		props: { client, toasts, onHub, leave, session: options.session ?? member(), ...options }
	});
	return { client, show, onHub, leave, ...view };
}

const user = () => userEvent.setup({ delay: null, advanceTimers: vi.advanceTimersByTime });
const hub = () => screen.findByTestId('doctor-calendar-sync');
const card = (provider: 'google' | 'microsoft') =>
	screen.getByTestId(`doctor-calendar-sync-${provider}`);
const toastOf = (show: ReturnType<typeof vi.spyOn>) =>
	(show.mock.calls.at(-1)?.[0] as { message?: string } | undefined)?.message;
const rowValue = (provider: string, page: string) =>
	screen
		.getByTestId(`doctor-calendar-sync-${provider}-${page}`)
		.querySelector('[data-slot="doctor-calendar-sync-row-value"]')?.textContent;
/** The browser shows the page: put back from its back/forward cache as it was left (`persisted`), or loaded. */
function pageShown(persisted: boolean) {
	const event = new Event('pageshow');
	Object.defineProperty(event, 'persisted', { value: persisted });
	window.dispatchEvent(event);
}
const writes = (server: ReturnType<typeof sampleCalendarSyncServer>) =>
	server.calls.filter((call) => call.method !== 'GET').map((call) => `${call.method} ${call.path}`);

beforeEach(() => {
	vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('«Σύνδεση ημερολογίου» (wave 5.3 · screen 92), the hub in each state', () => {
	it('🔴 U-238.1 · D-W53-100.1 (`92-calsync/shots/m-none.png`, `w-none-1440.png`): no connection — the title and its line, a card for Google Calendar and one for Microsoft Outlook, each with «Σύνδεση»; at the end that no connection is needed', async () => {
		serve({ google: null });
		open();
		await hub();
		expect(
			screen.getByRole('heading', { level: 2, name: 'Σύνδεση ημερολογίου' })
		).toBeInTheDocument();
		expect(screen.getByTestId('doctor-calendar-sync-lead')).toHaveTextContent(
			'Συνδέστε το ημερολόγιο που ήδη χρησιμοποιείτε: δεν θα σας κλείνουν ραντεβού όταν έχετε κάτι άλλο, και θα βλέπετε τα ραντεβού του eDoctor εκεί.'
		);
		expect(screen.getByTestId('doctor-calendar-sync-back')).toHaveAttribute(
			'href',
			'/doctor/practice-settings'
		);
		expect(screen.getByTestId('doctor-calendar-sync-back')).toHaveClass('split:hidden');
		expect(card('google')).toHaveAttribute('data-state', 'none');
		expect(card('google')).toHaveTextContent('Google Calendar Με τον λογαριασμό σας Google.');
		expect(card('microsoft')).toHaveTextContent(
			'Microsoft Outlook Με τον λογαριασμό σας Microsoft.'
		);
		expect(within(card('google')).getByRole('button', { name: 'Σύνδεση' })).toBeEnabled();
		expect(within(card('microsoft')).getByRole('button', { name: 'Σύνδεση' })).toBeEnabled();
		expect(screen.queryByRole('switch')).toBeNull();
		expect(screen.getByTestId('doctor-calendar-sync-foot')).toHaveTextContent(
			'Αν δουλεύετε μόνο με το ημερολόγιο του eDoctor, δεν χρειάζεται σύνδεση. Το Apple Calendar δεν συνδέεται ακόμη.'
		);
		expect(screen.queryByTestId('doctor-calendar-sync-what-link')).toBeNull();
		expect(screen.queryByTestId('doctor-calendar-sync-banner')).toBeNull();
	});

	it('🔴 D-W53-100.4 · U-169 (`m-google.png`, `w-google-1440.png`): connected and syncing — the account as the server hides it, the switch on, «Συγχρονίζεται · τελευταία φορά σήμερα, 12:35», the two rows, «Συγχρονισμός τώρα», «Αποσύνδεση», and at the end what we write with «Τι ακριβώς»', async () => {
		serve();
		open();
		await hub();
		expect(card('google')).toHaveAttribute('data-state', 'on');
		expect(screen.getByTestId('doctor-calendar-sync-google-account')).toHaveTextContent(
			'e***a@gmail.com'
		);
		const toggle = screen.getByRole('switch', { name: 'Συγχρονισμός με Google Calendar' });
		expect(toggle).toHaveAttribute('aria-checked', 'true');
		expect(toggle).toBeEnabled();
		expect(screen.getByTestId('doctor-calendar-sync-google-line')).toHaveTextContent(
			'Συγχρονίζεται · τελευταία φορά σήμερα, 12:35'
		);
		expect(
			screen
				.getByTestId('doctor-calendar-sync-google-line')
				.querySelector('[data-slot="doctor-calendar-sync-dot"]')
		).not.toBeNull();
		expect(rowValue('google', 'read')).toBe('Κύριο ημερολόγιο, Οικογένεια');
		expect(rowValue('google', 'write')).toBe('Κύριο ημερολόγιο');
		expect(
			screen.getByTestId('doctor-calendar-sync-google-read').querySelector('a')
		).toHaveAttribute('href', '/doctor/practice-settings/calendar-sync/google/read');
		expect(
			screen.getByTestId('doctor-calendar-sync-google-write').querySelector('a')
		).toHaveAttribute('href', '/doctor/practice-settings/calendar-sync/google/write');
		expect(screen.getByTestId('doctor-calendar-sync-google-sync')).toBeEnabled();
		expect(screen.getByTestId('doctor-calendar-sync-google-disconnect')).toHaveTextContent(
			'Αποσύνδεση'
		);
		expect(screen.queryByTestId('doctor-calendar-sync-google-note')).toBeNull();
		expect(card('microsoft')).toHaveAttribute('data-state', 'none');
		expect(screen.getByTestId('doctor-calendar-sync-foot')).toHaveTextContent(
			'Σε κάθε ραντεβού γράφουμε το όνομα, το τηλέφωνο και τη σημείωση του ασθενή, την υπηρεσία και σύνδεσμο στο ραντεβού. Τι ακριβώς'
		);
		// U-169: never an address whole, never an id.
		expect(document.body.innerHTML).not.toMatch(/@gmail\.com"|calendarId|providerAccountId/u);
	});

	it('🔴 D-W53-100.4 (`m-paused.png`): paused — the switch off and free, «Σε παύση: …», «Συγχρονισμός τώρα» held', async () => {
		serve({ google: sampleGoogleConnection({ syncStatus: 'DISABLED' }) });
		open();
		await hub();
		expect(card('google')).toHaveAttribute('data-state', 'off');
		const toggle = screen.getByTestId('doctor-calendar-sync-google-switch');
		expect(toggle).toHaveAttribute('aria-checked', 'false');
		expect(toggle).toBeEnabled();
		expect(screen.getByTestId('doctor-calendar-sync-google-line')).toHaveTextContent(
			'Σε παύση: δεν ελέγχουμε τις ώρες σας και δεν γράφουμε νέα ραντεβού.'
		);
		expect(screen.getByTestId('doctor-calendar-sync-google-sync')).toBeDisabled();
	});

	it('🔴 D-W53-100.5 (`m-error.png`): stopped — «Σταμάτησε», the note «Ο συγχρονισμός σταμάτησε» with «Σύνδεση ξανά»; the switch and «Συγχρονισμός τώρα» held', async () => {
		serve({
			google: sampleGoogleConnection({
				connectionStatus: 'REAUTH_REQUIRED',
				syncStatus: 'INACTIVE',
				lastErrorCode: 'REAUTH_REQUIRED',
				lastSuccessfulSyncAt: null
			})
		});
		open();
		await hub();
		expect(card('google')).toHaveAttribute('data-state', 'stopped');
		expect(screen.getByTestId('doctor-calendar-sync-google-line')).toHaveTextContent('Σταμάτησε');
		const note = screen.getByTestId('doctor-calendar-sync-google-note');
		expect(note).toHaveTextContent('Ο συγχρονισμός σταμάτησε');
		expect(note).toHaveTextContent(
			'Η άδεια προς το Google έληξε ή ανακλήθηκε. Συνδεθείτε ξανά· οι ρυθμίσεις σας μένουν.'
		);
		expect(within(note).getByRole('button', { name: 'Σύνδεση ξανά' })).toBeEnabled();
		expect(screen.getByTestId('doctor-calendar-sync-google-switch')).toBeDisabled();
		expect(screen.getByTestId('doctor-calendar-sync-google-sync')).toBeDisabled();
		// The rows stay: the settings stay (D-W53-98.2α).
		expect(rowValue('google', 'read')).toBe('Κύριο ημερολόγιο, Οικογένεια');
	});

	it('🔴 D-W53-100.5: `CALENDAR_WRITE_FORBIDDEN` — «Δεν μπορούμε να γράψουμε τα ραντεβού» naming the calendar, with «Πού γράφουμε τα ραντεβού» to its page', async () => {
		const [, family] = sampleGoogleCalendars();
		serve({
			google: sampleGoogleConnection({
				lastErrorCode: 'CALENDAR_WRITE_FORBIDDEN',
				writeCalendar: { ref: family.ref, name: family.name, isPrimary: false }
			})
		});
		open();
		await hub();
		const note = screen.getByTestId('doctor-calendar-sync-google-note');
		expect(note).toHaveTextContent('Δεν μπορούμε να γράψουμε τα ραντεβού');
		expect(note).toHaveTextContent(
			'Το Google δεν μας αφήνει να γράψουμε στο «Οικογένεια». Διαλέξτε άλλο ημερολόγιο.'
		);
		expect(within(note).getByRole('link', { name: 'Πού γράφουμε τα ραντεβού' })).toHaveAttribute(
			'href',
			'/doctor/practice-settings/calendar-sync/google/write'
		);
	});

	it('🔴 D-W53-100.5: `CALENDAR_SYNC_REPEATED_FAILURE` — «Ο συγχρονισμός δυσκολεύεται», no button of its own; (negative) a conflict or an event moved outside shows nothing', async () => {
		serve({ google: sampleGoogleConnection({ lastErrorCode: 'CALENDAR_SYNC_REPEATED_FAILURE' }) });
		const first = open();
		await hub();
		const note = screen.getByTestId('doctor-calendar-sync-google-note');
		expect(note).toHaveTextContent('Ο συγχρονισμός δυσκολεύεται');
		expect(within(note).queryByRole('button')).toBeNull();
		expect(within(note).queryByRole('link')).toBeNull();
		first.unmount();
		for (const code of [
			'EXTERNAL_APPOINTMENT_CONFLICT',
			'CONFLICTS_THROTTLED',
			'MIRROR_EVENT_CHANGED_EXTERNALLY'
		]) {
			serve({ google: sampleGoogleConnection({ lastWarningCode: code }) });
			const view = open();
			await hub();
			expect(screen.queryByTestId('doctor-calendar-sync-google-note'), code).toBeNull();
			view.unmount();
		}
	});

	it('🔴 D-W53-97.5 (`m-both.png`): both connected and syncing, each with its own switch and account', async () => {
		serve({ microsoft: sampleOutlookConnection() });
		open();
		await hub();
		expect(card('google')).toHaveAttribute('data-state', 'on');
		expect(card('microsoft')).toHaveAttribute('data-state', 'on');
		expect(screen.getByTestId('doctor-calendar-sync-microsoft-account')).toHaveTextContent(
			'e***a@outlook.com'
		);
		expect(screen.getAllByRole('switch')).toHaveLength(2);
		expect(rowValue('microsoft', 'read')).toBe('Κύριο ημερολόγιο');
	});

	it('🔴 D-W53-100.4: no calendar written to yet — «Δεν έχει οριστεί», the switch off; pressed, the server asks for one: «Διαλέξτε πρώτα πού γράφουμε τα ραντεβού.»', async () => {
		const server = serve({
			google: sampleGoogleConnection({
				syncStatus: 'INACTIVE',
				readCalendars: [],
				writeCalendar: null,
				lastSuccessfulSyncAt: null
			})
		});
		const { show } = open();
		await hub();
		expect(rowValue('google', 'read')).toBe('Δεν έχει οριστεί');
		expect(rowValue('google', 'write')).toBe('Δεν έχει οριστεί');
		await user().click(screen.getByTestId('doctor-calendar-sync-google-switch'));
		await waitFor(() => expect(toastOf(show)).toBe('Διαλέξτε πρώτα πού γράφουμε τα ραντεβού.'));
		expect(writes(server)).toEqual(['POST /calendar-sync/connection/google/enable']);
	});

	it('U-65.6: what the server and the provider say stays text — an account and a calendar name with markup', async () => {
		serve({
			google: sampleGoogleConnection({
				providerAccountEmailMasked: '<img src=x onerror=alert(1)>',
				readCalendars: [{ ref: REFS.clinic, name: '<b>Κλινική</b>', isPrimary: false }]
			})
		});
		open();
		await hub();
		expect(screen.getByTestId('doctor-calendar-sync-google-account')).toHaveTextContent(
			'<img src=x onerror=alert(1)>'
		);
		expect(rowValue('google', 'read')).toBe('<b>Κλινική</b>');
		expect(document.querySelector('img[src="x"]')).toBeNull();
		expect(document.querySelector('b')).toBeNull();
	});

	it('the read with no answer — «Δοκιμάστε ξανά», which reads it again; a `401` ends the session once', async () => {
		const server = serve();
		// The read tries once more by itself (`PAGE_READ`): two answers without the state.
		server.refuse('GET', '/calendar-sync/connection', 503);
		server.refuse('GET', '/calendar-sync/connection', 503);
		open();
		await screen.findByTestId('doctor-calendar-sync-error');
		await user().click(screen.getByTestId('doctor-calendar-sync-retry'));
		await hub();
		const expire = vi.fn();
		server.refuse('GET', '/calendar-sync/connection', 401);
		open({ session: member(expire) });
		await waitFor(() => expect(expire).toHaveBeenCalledTimes(1));
	});
});

describe('the presses of the hub (D-W53-100.3, 100.4, 100.7)', () => {
	it('🔴 D-W53-100.4 (`sw.js:2438`): the switch writes at once — off: `disable` and «Σε παύση. …»; on: `enable` and «Ο συγχρονισμός ξεκίνησε.»; the state read again', async () => {
		const server = serve();
		const { show } = open();
		await hub();
		await user().click(screen.getByTestId('doctor-calendar-sync-google-switch'));
		await waitFor(() =>
			expect(toastOf(show)).toBe('Σε παύση. Τα ραντεβού που γράψαμε μένουν στο ημερολόγιό σας.')
		);
		await waitFor(() => expect(card('google')).toHaveAttribute('data-state', 'off'));
		await user().click(screen.getByTestId('doctor-calendar-sync-google-switch'));
		await waitFor(() => expect(toastOf(show)).toBe('Ο συγχρονισμός ξεκίνησε.'));
		await waitFor(() => expect(card('google')).toHaveAttribute('data-state', 'on'));
		expect(writes(server)).toEqual([
			'POST /calendar-sync/connection/google/disable',
			'POST /calendar-sync/connection/google/enable'
		]);
	});

	it('🔴 D-W53-100.4: «Συγχρονισμός τώρα» — `sync` (queued), «Ο συγχρονισμός ξεκίνησε.» (never «Συγχρονίστηκε.»), and the state read again a few seconds later', async () => {
		const server = serve();
		const { show } = open();
		await hub();
		await user().click(screen.getByTestId('doctor-calendar-sync-google-sync'));
		await waitFor(() => expect(toastOf(show)).toBe('Ο συγχρονισμός ξεκίνησε.'));
		expect(writes(server)).toEqual(['POST /calendar-sync/connection/google/sync']);
		const reads = () => server.callsOf('GET', '/calendar-sync/connection').length;
		await waitFor(() => expect(reads()).toBe(2));
		vi.advanceTimersByTime(5000);
		await waitFor(() => expect(reads()).toBe(3));
	});

	it('🔴 D-W53-100.7 (`m-disc.png`, `sw.js:2447`): «Αποσύνδεση» asks first — «Άκυρο» writes nothing; «Αποσύνδεση» — `DELETE`, «Το Google Calendar αποσυνδέθηκε.», the card back to «Σύνδεση»', async () => {
		const server = serve();
		const { show } = open();
		await hub();
		await user().click(screen.getByTestId('doctor-calendar-sync-google-disconnect'));
		const dialog = await screen.findByTestId('doctor-calendar-sync-disconnect-dialog');
		expect(dialog).toHaveTextContent('Αποσύνδεση Google Calendar;');
		expect(screen.getByTestId('doctor-calendar-sync-disconnect-text')).toHaveTextContent(
			'Σβήνουμε από το ημερολόγιό σας τα ραντεβού που γράψαμε εμείς, και σταματάμε να ελέγχουμε πότε είστε απασχολημένοι. Τα ραντεβού στο eDoctor μένουν.'
		);
		await user().click(screen.getByTestId('doctor-calendar-sync-disconnect-cancel'));
		await waitFor(() =>
			expect(screen.queryByTestId('doctor-calendar-sync-disconnect-dialog')).toBeNull()
		);
		expect(writes(server)).toEqual([]);
		await user().click(screen.getByTestId('doctor-calendar-sync-google-disconnect'));
		await user().click(await screen.findByTestId('doctor-calendar-sync-disconnect-confirm'));
		await waitFor(() => expect(toastOf(show)).toBe('Το Google Calendar αποσυνδέθηκε.'));
		await waitFor(() => expect(card('google')).toHaveAttribute('data-state', 'none'));
		expect(writes(server)).toEqual(['DELETE /calendar-sync/connection/google']);
	});

	it('D-W53-100.7 (negative): a refused «Αποσύνδεση» keeps the window with its words; a `429` the shared words of a bound', async () => {
		const server = serve();
		open();
		await hub();
		server.refuse('DELETE', '/connection/google', 429, 'TOO_MANY_REQUESTS');
		await user().click(screen.getByTestId('doctor-calendar-sync-google-disconnect'));
		await user().click(await screen.findByTestId('doctor-calendar-sync-disconnect-confirm'));
		expect(await screen.findByTestId('doctor-calendar-sync-disconnect-failure')).toHaveTextContent(
			'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'
		);
		expect(screen.getByTestId('doctor-calendar-sync-disconnect-dialog')).toBeInTheDocument();
	});

	it('🔴 D-W53-100.3: «Σύνδεση» — the server starts it with the hub’s absolute address on the web’s origin, and the whole page leaves for the provider’s consent page; nothing turns on by itself', async () => {
		const server = serve({ google: null });
		const { leave } = open();
		await hub();
		await user().click(within(card('microsoft')).getByRole('button', { name: 'Σύνδεση' }));
		await waitFor(() =>
			expect(leave).toHaveBeenCalledWith(
				'https://login.microsoftonline.com/common/oauth2/v2.0/authorize?client_id=sample&state=sample'
			)
		);
		expect(server.callsOf('POST')).toEqual([
			{
				method: 'POST',
				path: '/calendar-sync/connection/connect/microsoft/init',
				body: {
					redirectUrl: `${window.location.origin}/doctor/practice-settings/calendar-sync`
				}
			}
		]);
	});

	it('🔴 D-W53-100.3 (negative): a start the server refuses (`CALENDAR_PROVIDER_NOT_CONFIGURED`, the mock’s), an address that is not the provider’s or no answer — the message over the cards, the page stays; a `429` the shared words', async () => {
		const server = serve({ google: null, configured: false });
		const { leave, show } = open();
		await hub();
		await user().click(within(card('google')).getByRole('button', { name: 'Σύνδεση' }));
		const banner = await screen.findByTestId('doctor-calendar-sync-banner');
		expect(banner).toHaveTextContent('Η σύνδεση δεν έγινε');
		expect(banner).toHaveTextContent(
			'Η σύνδεση με το Google δεν είναι διαθέσιμη αυτή τη στιγμή. Δοκιμάστε ξανά αργότερα.'
		);
		expect(leave).not.toHaveBeenCalled();
		server.answer('POST', '/init', {
			status: 'success',
			message: 'ok',
			data: { authorizationUrl: 'https://evil.example/consent' }
		});
		await user().click(within(card('microsoft')).getByRole('button', { name: 'Σύνδεση' }));
		await waitFor(() =>
			expect(screen.getByTestId('doctor-calendar-sync-banner')).toHaveTextContent(
				'Η σύνδεση με το Microsoft δεν είναι διαθέσιμη αυτή τη στιγμή.'
			)
		);
		expect(leave).not.toHaveBeenCalled();
		server.refuse('POST', '/init', 429, 'TOO_MANY_REQUESTS');
		await user().click(within(card('google')).getByRole('button', { name: 'Σύνδεση' }));
		await waitFor(() => expect(toastOf(show)).toBe('Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'));
		expect(leave).not.toHaveBeenCalled();
	});

	it('D-W53-100.3: «Σύνδεση» holds its press while the page leaves; a page the browser brings back as it was left (`pageshow` `persisted`) frees it and reads the connections again', async () => {
		const server = serve({ google: null });
		const { leave } = open();
		await hub();
		const connect = within(card('google')).getByRole('button', { name: 'Σύνδεση' });
		await user().click(connect);
		await waitFor(() => expect(leave).toHaveBeenCalledTimes(1));
		expect(within(card('microsoft')).getByRole('button', { name: 'Σύνδεση' })).toBeDisabled();
		const reads = server.callsOf('GET', '/calendar-sync/connection').length;
		pageShown(false);
		expect(within(card('microsoft')).getByRole('button', { name: 'Σύνδεση' })).toBeDisabled();
		pageShown(true);
		await waitFor(() =>
			expect(within(card('microsoft')).getByRole('button', { name: 'Σύνδεση' })).toBeEnabled()
		);
		await waitFor(() =>
			expect(server.callsOf('GET', '/calendar-sync/connection').length).toBe(reads + 1)
		);
	});

	it('🔴 D-W53-100.5: «Σύνδεση ξανά» of a stopped card starts the connection again the same way', async () => {
		serve({
			google: sampleGoogleConnection({
				connectionStatus: 'REAUTH_REQUIRED',
				lastErrorCode: 'REAUTH_REQUIRED'
			})
		});
		const { leave } = open();
		await hub();
		await user().click(screen.getByTestId('doctor-calendar-sync-google-reconnect'));
		await waitFor(() =>
			expect(leave).toHaveBeenCalledWith(
				'https://accounts.google.com/o/oauth2/v2/auth?client_id=sample&state=sample'
			)
		);
	});

	it('🔴 D-W53-100.7 · D-33 (`m-what.png`): «Τι ακριβώς» opens the event as the calendar shows it, and how requests and moves are kept; «Εντάξει» closes it', async () => {
		serve();
		open();
		await hub();
		await user().click(screen.getByTestId('doctor-calendar-sync-what-link'));
		const dialog = await screen.findByTestId('doctor-calendar-sync-what-dialog');
		expect(dialog).toHaveTextContent('Τι γράφουμε σε κάθε ραντεβού');
		expect(screen.getByTestId('doctor-calendar-sync-what-event')).toHaveTextContent(
			'Ραντεβού eDoctor: Ιωάννα Καρρά · Επανέλεγχος'
		);
		expect(screen.getByTestId('doctor-calendar-sync-what-event')).toHaveTextContent(
			'Σημείωση ασθενή: «…»'
		);
		expect(screen.getByTestId('doctor-calendar-sync-what-text')).toHaveTextContent(
			'Αν μετακινήσετε το γεγονός μέσα στο Google, το ραντεβού δεν αλλάζει· η αλλαγή ώρας γίνεται στο eDoctor.'
		);
		await user().click(screen.getByTestId('doctor-calendar-sync-what-ok'));
		await waitFor(() =>
			expect(screen.queryByTestId('doctor-calendar-sync-what-dialog')).toBeNull()
		);
	});
});

describe('the return from the provider’s consent page (D-W53-100.3)', () => {
	it('🔴 D-W53-100.3 (`m-done.png`, `m-denied.png`): each code of the closed list over the cards in our words; (negative) none — nothing; never an `enable` of the page’s', async () => {
		const cases: [DoctorCalendarSyncOutcome, string, string][] = [
			[
				{ code: 'CONNECTED', provider: 'google' },
				'Το Google Calendar συνδέθηκε',
				'Από τώρα οι ώρες που είστε απασχολημένοι δεν φαίνονται ελεύθερες, και τα ραντεβού γράφονται στο ημερολόγιό σας.'
			],
			[
				{ code: 'CONSENT_DENIED', provider: 'google' },
				'Η σύνδεση δεν έγινε',
				'Δεν δώσατε άδεια στο Google. Δοκιμάστε ξανά όποτε θέλετε.'
			],
			[
				{ code: 'CALENDAR_PROVIDER_NOT_CONFIGURED', provider: 'microsoft' },
				'Η σύνδεση δεν έγινε',
				'Η σύνδεση με το Microsoft δεν είναι διαθέσιμη αυτή τη στιγμή. Δοκιμάστε ξανά αργότερα.'
			],
			[
				{ code: 'EXCHANGE_FAILED', provider: 'microsoft' },
				'Η σύνδεση δεν έγινε',
				'Το Microsoft δεν ολοκλήρωσε τη σύνδεση. Δοκιμάστε ξανά.'
			]
		];
		for (const [outcome, title, text] of cases) {
			const server = serve();
			const view = open({ outcome });
			await hub();
			const banner = screen.getByTestId('doctor-calendar-sync-banner');
			expect(banner, outcome.code).toHaveTextContent(title);
			expect(banner, outcome.code).toHaveTextContent(text);
			expect(banner).toHaveAttribute('data-tone', outcome.code === 'CONNECTED' ? 'done' : 'warm');
			expect(writes(server), outcome.code).toEqual([]);
			view.unmount();
		}
		serve();
		open({ outcome: null });
		await hub();
		expect(screen.queryByTestId('doctor-calendar-sync-banner')).toBeNull();
	});
});

describe('the pages of the choice (D-W53-100.6)', () => {
	it('🔴 D-W53-100.6 (`m-read.png`, `w-read-1440.png`): «Ποια ημερολόγια ελέγχουμε» — every calendar with its tick, the one written to ticked and locked with «Εδώ γράφουμε τα ραντεβού»; «Αποθήκευση» waits for a change, then sends ONLY refs, «Αποθηκεύτηκε.» and the hub', async () => {
		const server = serve();
		const { show, onHub } = open({ choice: { provider: 'google', page: 'read' } });
		const page = await screen.findByTestId('doctor-calendar-sync-google-read');
		expect(page).toHaveTextContent('Google Calendar');
		expect(
			within(page).getByRole('heading', { name: 'Ποια ημερολόγια ελέγχουμε' })
		).toBeInTheDocument();
		expect(page).toHaveTextContent(
			'Όταν έχετε κάτι σε αυτά, η ώρα δεν φαίνεται ελεύθερη στους ασθενείς. Βλέπουμε μόνο πότε είστε απασχολημένοι, όχι τι.'
		);
		const rows = within(screen.getByTestId('doctor-calendar-sync-google-read-rows')).getAllByRole(
			'checkbox'
		);
		expect(rows.map((row) => [row.textContent?.trim(), row.getAttribute('aria-checked')])).toEqual([
			['Κύριο ημερολόγιο Εδώ γράφουμε τα ραντεβού', 'true'],
			['Οικογένεια', 'true'],
			['Κλινική', 'false'],
			['Αργίες στην Ελλάδα', 'false']
		]);
		expect(rows[0]).toHaveAttribute('aria-disabled', 'true');
		const save = screen.getByTestId('doctor-calendar-sync-google-read-save');
		expect(save).toBeDisabled();
		await user().click(rows[0]);
		expect(rows[0]).toHaveAttribute('aria-checked', 'true');
		await user().click(rows[1]);
		await user().click(rows[2]);
		expect(save).toBeEnabled();
		await user().click(save);
		await waitFor(() => expect(toastOf(show)).toBe('Αποθηκεύτηκε.'));
		expect(onHub).toHaveBeenCalledWith(true);
		expect(server.callsOf('PATCH')).toEqual([
			{
				method: 'PATCH',
				path: '/calendar-sync/connection/google/calendars',
				body: { readCalendarRefs: [REFS.primary, REFS.clinic], writeCalendarRef: REFS.primary }
			}
		]);
	});

	it('🔴 D-W53-100.6: without a calendar written to — nothing ticked: «Διαλέξτε τουλάχιστον ένα ημερολόγιο.»; only one we may read: «…όπου μπορούμε να γράψουμε.»; the primary ticked — the save names it the one written to', async () => {
		const server = serve({
			google: sampleGoogleConnection({
				readCalendars: [],
				writeCalendar: null,
				syncStatus: 'INACTIVE'
			})
		});
		open({ choice: { provider: 'google', page: 'read' } });
		await screen.findByTestId('doctor-calendar-sync-google-read');
		const rows = within(screen.getByTestId('doctor-calendar-sync-google-read-rows')).getAllByRole(
			'checkbox'
		);
		expect(rows.every((row) => row.getAttribute('aria-disabled') !== 'true')).toBe(true);
		expect(screen.getByTestId('doctor-calendar-sync-google-read-problem')).toHaveTextContent(
			'Διαλέξτε τουλάχιστον ένα ημερολόγιο.'
		);
		const save = screen.getByTestId('doctor-calendar-sync-google-read-save');
		expect(save).toBeDisabled();
		await user().click(rows[3]);
		expect(screen.getByTestId('doctor-calendar-sync-google-read-problem')).toHaveTextContent(
			'Διαλέξτε τουλάχιστον ένα ημερολόγιο όπου μπορούμε να γράψουμε.'
		);
		expect(save).toBeDisabled();
		await user().click(rows[0]);
		expect(screen.queryByTestId('doctor-calendar-sync-google-read-problem')).toBeNull();
		await user().click(save);
		await waitFor(() => expect(server.callsOf('PATCH')).toHaveLength(1));
		expect(server.callsOf('PATCH')[0]?.body).toEqual({
			readCalendarRefs: [REFS.primary, REFS.holidays],
			writeCalendarRef: REFS.primary
		});
	});

	it('🔴 D-W53-100.6 (`m-write.png`): «Πού γράφουμε τα ραντεβού» — only those we may write to, one of them; one outside the reads joins them with the save', async () => {
		const server = serve();
		open({ choice: { provider: 'google', page: 'write' } });
		const page = await screen.findByTestId('doctor-calendar-sync-google-write');
		expect(page).toHaveTextContent(
			'Εδώ γράφεται κάθε ραντεβού του eDoctor, και σβήνεται αν ακυρωθεί.'
		);
		const radios = within(
			screen.getByTestId('doctor-calendar-sync-google-write-rows')
		).getAllByRole('radio');
		expect(
			radios.map((radio) => [radio.textContent?.trim(), radio.getAttribute('aria-checked')])
		).toEqual([
			['Κύριο ημερολόγιο', 'true'],
			['Οικογένεια', 'false'],
			['Κλινική', 'false']
		]);
		const save = screen.getByTestId('doctor-calendar-sync-google-write-save');
		expect(save).toBeDisabled();
		await user().click(radios[2]);
		await user().click(save);
		await waitFor(() => expect(server.callsOf('PATCH')).toHaveLength(1));
		expect(server.callsOf('PATCH')[0]?.body).toEqual({
			readCalendarRefs: [REFS.primary, REFS.family, REFS.clinic],
			writeCalendarRef: REFS.clinic
		});
	});

	it('«Άκυρο» writes nothing and leads back to the hub', async () => {
		const server = serve();
		const { onHub } = open({ choice: { provider: 'google', page: 'read' } });
		await screen.findByTestId('doctor-calendar-sync-google-read');
		await user().click(
			within(screen.getByTestId('doctor-calendar-sync-google-read-rows')).getAllByRole(
				'checkbox'
			)[2]
		);
		await user().click(screen.getByTestId('doctor-calendar-sync-google-read-cancel'));
		expect(onHub).toHaveBeenCalledWith(false);
		expect(writes(server)).toEqual([]);
	});

	it('🔴 D-W53-100.6 (negative): the provider unavailable or no answer — «Δεν μπορούμε να φέρουμε τα ημερολόγιά σας από το Google αυτή τη στιγμή. …» with «Δοκιμάστε ξανά»; a grant ended or no connection — back to the hub', async () => {
		serve({ configured: false });
		const first = open({ choice: { provider: 'google', page: 'read' } });
		expect(
			await screen.findByTestId('doctor-calendar-sync-google-read-unavailable')
		).toHaveTextContent(
			'Δεν μπορούμε να φέρουμε τα ημερολόγιά σας από το Google αυτή τη στιγμή. Δοκιμάστε ξανά αργότερα.'
		);
		expect(screen.queryByTestId('doctor-calendar-sync-google-read-save')).toBeNull();
		first.unmount();
		const broken = serve();
		// No answer twice (the read tries once more by itself).
		broken.refuse('GET', '/google/calendars', 502);
		broken.refuse('GET', '/google/calendars', 502);
		const second = open({ choice: { provider: 'google', page: 'write' } });
		await screen.findByTestId('doctor-calendar-sync-google-write-unavailable');
		await user().click(screen.getByTestId('doctor-calendar-sync-google-write-retry'));
		await screen.findByTestId('doctor-calendar-sync-google-write');
		second.unmount();
		serve({
			google: sampleGoogleConnection({ connectionStatus: 'REAUTH_REQUIRED' })
		});
		const stopped = open({ choice: { provider: 'google', page: 'read' } });
		await waitFor(() => expect(stopped.onHub).toHaveBeenCalledWith(true));
		stopped.unmount();
		serve();
		const none = open({ choice: { provider: 'microsoft', page: 'write' } });
		await waitFor(() => expect(none.onHub).toHaveBeenCalledWith(true));
		expect(none.onHub).toHaveBeenCalledTimes(1);
	});

	it('D-W53-100.6 (negative): a save the server refuses keeps the choice with its words — 422 «not saved», 429 the shared words', async () => {
		const server = serve();
		const { onHub } = open({ choice: { provider: 'google', page: 'write' } });
		await screen.findByTestId('doctor-calendar-sync-google-write');
		const radios = within(
			screen.getByTestId('doctor-calendar-sync-google-write-rows')
		).getAllByRole('radio');
		await user().click(radios[1]);
		server.refuse('PATCH', '/google/calendars', 422, 'VALIDATION_ERROR');
		await user().click(screen.getByTestId('doctor-calendar-sync-google-write-save'));
		expect(
			await screen.findByTestId('doctor-calendar-sync-google-write-failure')
		).toHaveTextContent('Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.');
		expect(radios[1]).toHaveAttribute('aria-checked', 'true');
		server.refuse('PATCH', '/google/calendars', 429, 'TOO_MANY_REQUESTS');
		await user().click(screen.getByTestId('doctor-calendar-sync-google-write-save'));
		await waitFor(() =>
			expect(screen.getByTestId('doctor-calendar-sync-google-write-failure')).toHaveTextContent(
				'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'
			)
		);
		expect(onHub).not.toHaveBeenCalled();
	});
});
