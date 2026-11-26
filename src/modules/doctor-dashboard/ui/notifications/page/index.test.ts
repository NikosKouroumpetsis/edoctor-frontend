import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import {
	SAMPLE_SMS_PACKAGES,
	sampleSmsLedger,
	sampleSmsPackages,
	sampleSmsServer,
	sampleSmsSettings
} from '$modules/doctor-dashboard/api/sms/sms.sample';
import type { DoctorNotificationSettingsPage } from '$modules/doctor-dashboard/lib/paths';
import Harness from './notifications.harness.svelte';

/*
 * Wave 5.3 · screen 93 «Ειδοποιήσεις και SMS» (U-239, D-W53-104; card w53-w8): the page and «Ιστορικό SMS», with the server
 * stubbed at `fetch` (`w53-b8` §7) — a made-up doctor shaped as the seed's `flagship-doctor-8`. The clock is the
 * prototypes' day (D-W53-08: Saturday 14/11/2026, 12:40 in Athens). «Οι ειδοποιήσεις σας» are the screen's to compose
 * (the notifications module's rows, tested there): here a stand-in.
 */
const NOW = new Date('2026-11-14T10:40:00.000Z');
type ServerInput = Parameters<typeof sampleSmsServer>[0];

function serve(input: ServerInput = {}) {
	const server = sampleSmsServer(input);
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
		page?: DoctorNotificationSettingsPage;
		session?: Session;
		locale?: 'el' | 'en';
		withYours?: boolean;
	} = {}
) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	const toasts = new ToastState();
	const show = vi.spyOn(toasts, 'show');
	const view = render(Harness, {
		props: { client, toasts, session: options.session ?? member(), ...options }
	});
	return { client, show, ...view };
}

const user = () => userEvent.setup({ delay: null, advanceTimers: vi.advanceTimersByTime });
const hub = () => screen.findByTestId('doctor-sms-switches');
const switchOf = (id: string) => screen.getByTestId(`doctor-sms-switch-${id}-switch`);
const toastOf = (show: ReturnType<typeof vi.spyOn>) =>
	show.mock.calls.at(-1)?.[0] as { message?: string; tone?: string } | undefined;
const puts = (server: ReturnType<typeof sampleSmsServer>) =>
	server.callsOf('PUT', '/notification/settings/me');
const reminderRow = (label: string) =>
	within(screen.getByTestId('doctor-sms-reminder')).getByRole('checkbox', { name: label });

beforeEach(() => {
	vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('«Ειδοποιήσεις και SMS» — the page (screen 93, D-W53-104.2 / 104.3)', () => {
	it('🔴 D-W53-104.1 (`93-sms/shots/m-hub.png`, `w-hub-1440.png`): «‹» below 950 to «Ρυθμίσεις ιατρείου»; the title; «Οι ειδοποιήσεις σας» with the rows the screen composes; «SMS προς τους ασθενείς σας» and its line', async () => {
		serve();
		open();
		await hub();
		const page = screen.getByTestId('doctor-notifications');
		expect(screen.getByTestId('doctor-notifications-back')).toHaveAttribute(
			'href',
			'/doctor/practice-settings'
		);
		expect(screen.getByTestId('doctor-notifications-back')).toHaveClass('split:hidden');
		expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Ειδοποιήσεις και SMS'
		);
		expect(
			within(page)
				.getAllByRole('heading', { level: 3 })
				.map((h) => h.textContent?.trim())
		).toEqual(['Οι ειδοποιήσεις σας', 'SMS προς τους ασθενείς σας']);
		expect(
			within(screen.getByTestId('doctor-notifications-yours')).getByTestId('composed-own-rows')
		).toBeInTheDocument();
		expect(screen.getByTestId('doctor-sms-lead')).toHaveTextContent(
			'Χρεώνονται στο πακέτο σας. Τα email και οι ειδοποιήσεις της εφαρμογής προς τους ασθενείς στέλνονται πάντα, χωρίς χρέωση.'
		);
		expect(screen.getByTestId('doctor-sms-foot')).toHaveTextContent(
			'Τα πακέτα SMS τα δίνει η ομάδα του eDoctor. Για νέο πακέτο, γράψτε μας.'
		);
		expect(screen.getByTestId('doctor-sms-foot-help')).toHaveAttribute(
			'href',
			'/help#help-contact'
		);
	});

	it('🔴 D-W53-104.3 · U-239.1 (units): the balance — «Υπόλοιπο: 195 SMS» over «195 από 200 μονάδες, έως 31 Δεκεμβρίου 2026 · αυτόν τον μήνα: 4 SMS, 4 μονάδες», with «Ιστορικό» to its page', async () => {
		serve();
		open();
		await hub();
		const balance = screen.getByTestId('doctor-sms-balance');
		expect(balance).not.toHaveAttribute('data-zero');
		expect(within(balance).getByTestId('doctor-sms-balance-title')).toHaveTextContent(
			'Υπόλοιπο: 195 SMS'
		);
		expect(within(balance).getByTestId('doctor-sms-balance-line')).toHaveTextContent(
			'195 από 200 μονάδες, έως 31 Δεκεμβρίου 2026 · αυτόν τον μήνα: 4 SMS, 4 μονάδες'
		);
		const history = screen.getByTestId('doctor-sms-history-link');
		expect(history.tagName).toBe('A');
		expect(history).toHaveAttribute('href', '/doctor/practice-settings/notifications/history');
		expect(history).toHaveTextContent('Ιστορικό');
	});

	it('🔴 D-W53-104.3 (`m-zero.png`, the seed’s `demo-doctor-active`): with no unit left — «Χωρίς υπόλοιπο SMS», what it means, «γράψτε μας» to the Help Centre’s contact, and «Ιστορικό»; the switches stay', async () => {
		serve({ packages: [], remainingUnits: 0 });
		open();
		await hub();
		const balance = screen.getByTestId('doctor-sms-balance');
		expect(balance).toHaveAttribute('data-zero', 'true');
		expect(balance).toHaveClass('border-warning/40', 'bg-warning/10');
		expect(balance).toHaveTextContent('Χωρίς υπόλοιπο SMS');
		expect(within(balance).getByTestId('doctor-sms-balance-line')).toHaveTextContent(
			'Τα SMS δεν στέλνονται μέχρι να πάρετε νέο πακέτο. Τα email και οι ειδοποιήσεις στέλνονται κανονικά. Για πακέτο, γράψτε μας.'
		);
		expect(screen.getByTestId('doctor-sms-zero-help')).toHaveAttribute(
			'href',
			'/help#help-contact'
		);
		expect(within(balance).getByTestId('doctor-sms-history-link')).toBeInTheDocument();
		expect(balance).not.toHaveTextContent('Υπόλοιπο:');
		expect(screen.getAllByRole('switch')).toHaveLength(4);
	});

	it('D-W53-104.3: two active packages — T their sum, «έως» the nearest end of one that still has units', async () => {
		const [active] = sampleSmsPackages();
		serve({
			packages: [
				{
					...active,
					id: 'b',
					units: 100,
					remainingUnits: 40,
					expiresAt: '2027-01-20T10:00:00.000Z'
				},
				{ ...active, id: 'c', units: 50, remainingUnits: 0, expiresAt: '2026-11-20T10:00:00.000Z' },
				active
			]
		});
		open();
		await hub();
		expect(screen.getByTestId('doctor-sms-balance-title')).toHaveTextContent('Υπόλοιπο: 235 SMS');
		expect(screen.getByTestId('doctor-sms-balance-line')).toHaveTextContent(
			'235 από 350 μονάδες, έως 31 Δεκεμβρίου 2026'
		);
	});

	it('🔴 D-W53-104.3 (`sw.js:836-837`): the four switches as rows, each its line, as the server keeps them (`rejectedOrExpired` off)', async () => {
		serve();
		open();
		await hub();
		const rows = within(screen.getByTestId('doctor-sms-switches')).getAllByRole('switch');
		expect(
			rows.map((entry) => [entry.getAttribute('aria-label'), entry.getAttribute('aria-checked')])
		).toEqual([
			['Επιβεβαίωση ραντεβού', 'true'],
			['Αλλαγή ώρας', 'true'],
			['Απόρριψη ή λήξη αιτήματος', 'false'],
			['Ακύρωση από εσάς', 'true']
		]);
		expect(screen.getByTestId('doctor-sms-switch-confirmed')).toHaveAttribute('data-look', 'row');
		expect(screen.getByTestId('doctor-sms-switch-rejectedOrExpired')).toHaveTextContent(
			'SMS στον ασθενή όταν το αίτημα απορρίπτεται ή λήγει.'
		);
	});

	it('🔴 D-W53-104.6 · D-W45-24: a switch moves AT ONCE, ONE write of that ONE field, «Αποθηκεύτηκε.»; screen 72’s «SMS επιβεβαίωσης» is read again', async () => {
		const server = serve();
		const { show, client } = open();
		await hub();
		const invalidate = vi.spyOn(client, 'invalidateQueries');
		await user().click(switchOf('rejectedOrExpired'));
		expect(switchOf('rejectedOrExpired')).toHaveAttribute('aria-checked', 'true');
		await waitFor(() => expect(puts(server)).toHaveLength(1));
		expect(puts(server)[0].body).toEqual({ smsPatientRejectedOrExpired: true });
		await waitFor(() => expect(toastOf(show)?.message).toBe('Αποθηκεύτηκε.'));
		expect(server.settings().smsPatientRejectedOrExpired).toBe(true);
		expect(switchOf('rejectedOrExpired')).toHaveAttribute('aria-checked', 'true');
		expect(invalidate).toHaveBeenCalledWith({ queryKey: doctorDashboardQueryKeys.smsSettings() });
		// Off again: another write, the switch where the last press put it.
		await user().click(switchOf('confirmed'));
		await waitFor(() => expect(puts(server)).toHaveLength(2));
		expect(puts(server)[1].body).toEqual({ smsPatientConfirmed: false });
		await waitFor(() => expect(server.settings().smsPatientConfirmed).toBe(false));
		expect(switchOf('confirmed')).toHaveAttribute('aria-checked', 'false');
	});

	it('🔴 D-W53-104.6 (negative): a refused press goes back with the page’s words and reads again; a bound of writes says the shared words; a `401` ends the session', async () => {
		const server = serve();
		const expire = vi.fn();
		const { show } = open({ session: member(expire) });
		await hub();
		server.refuse('PUT', '/settings/me', 500);
		await user().click(switchOf('confirmed'));
		await waitFor(() =>
			expect(toastOf(show)).toEqual({
				tone: 'danger',
				message: 'Η αλλαγή δεν αποθηκεύτηκε. Δοκιμάστε ξανά.'
			})
		);
		await waitFor(() => expect(switchOf('confirmed')).toHaveAttribute('aria-checked', 'true'));
		expect(server.settings().smsPatientConfirmed).toBe(true);
		server.refuse('PUT', '/settings/me', 429);
		await user().click(switchOf('confirmed'));
		await waitFor(() =>
			expect(toastOf(show)?.message).toBe('Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.')
		);
		await waitFor(() => expect(switchOf('confirmed')).toHaveAttribute('aria-checked', 'true'));
		server.refuse('PUT', '/settings/me', 401);
		await user().click(switchOf('confirmed'));
		await waitFor(() => expect(expire).toHaveBeenCalledTimes(1));
	});

	it('🔴 D-W53-104.3 · D-W53-102.7: «Υπενθύμιση ασθενή» — ONLY the server’s hours, «24 ώρες πριν» over «3 ώρες πριν»; a press adds 3 (ONE write `[3, 24]`), another takes 24 out; none is a choice too', async () => {
		const server = serve();
		const { show } = open();
		await hub();
		expect(screen.getByTestId('doctor-sms-reminder-help')).toHaveTextContent(
			'Πότε φεύγει η υπενθύμιση με SMS. Χωρίς επιλογή, μόνο με email και ειδοποίηση.'
		);
		const rows = within(screen.getByTestId('doctor-sms-reminder')).getAllByRole('checkbox');
		expect(
			rows.map((entry) => [entry.textContent?.trim(), entry.getAttribute('aria-checked')])
		).toEqual([
			['24 ώρες πριν', 'true'],
			['3 ώρες πριν', 'false']
		]);
		await user().click(reminderRow('3 ώρες πριν'));
		expect(reminderRow('3 ώρες πριν')).toHaveAttribute('aria-checked', 'true');
		await waitFor(() => expect(puts(server)).toHaveLength(1));
		expect(puts(server)[0].body).toEqual({ smsPatientReminderOffsetsHours: [3, 24] });
		await waitFor(() => expect(toastOf(show)?.message).toBe('Αποθηκεύτηκε.'));
		await user().click(reminderRow('24 ώρες πριν'));
		await waitFor(() => expect(puts(server)).toHaveLength(2));
		expect(puts(server)[1].body).toEqual({ smsPatientReminderOffsetsHours: [3] });
		await user().click(reminderRow('3 ώρες πριν'));
		await waitFor(() => expect(puts(server)).toHaveLength(3));
		expect(puts(server)[2].body).toEqual({ smsPatientReminderOffsetsHours: [] });
		await waitFor(() => expect(server.settings().smsPatientReminderOffsetsHours).toEqual([]));
		expect(reminderRow('24 ώρες πριν')).toHaveAttribute('aria-checked', 'false');
	});

	it('🔴 D-W53-104.3 (negative): a server that offers `[24]` alone shows one row; an hour it keeps but does not offer is never shown chosen nor written', async () => {
		const server = serve({
			settings: sampleSmsSettings({
				reminderOffsetOptionsHours: [24],
				smsPatientReminderOffsetsHours: [3, 24]
			})
		});
		open();
		await hub();
		const rows = within(screen.getByTestId('doctor-sms-reminder')).getAllByRole('checkbox');
		expect(rows.map((entry) => entry.textContent?.trim())).toEqual(['24 ώρες πριν']);
		expect(rows[0]).toHaveAttribute('aria-checked', 'true');
		expect(document.body.textContent).not.toContain('3 ώρες πριν');
		await user().click(rows[0]);
		await waitFor(() => expect(puts(server)).toHaveLength(1));
		expect(puts(server)[0].body).toEqual({ smsPatientReminderOffsetsHours: [] });
	});

	it('the wait, then a read with no answer (its one retry too): «Δεν μπορέσαμε…» with «Δοκιμάστε ξανά», which reads again; «Οι ειδοποιήσεις σας» stay drawn', async () => {
		const server = serve();
		server.refuse('GET', '/sms-packages/me', 500);
		server.refuse('GET', '/sms-packages/me', 500);
		open();
		expect(screen.getByTestId('doctor-sms-wait')).toHaveAttribute('aria-busy', 'true');
		expect(
			await screen.findByTestId('doctor-sms-error', undefined, { timeout: 4000 })
		).toBeInTheDocument();
		expect(screen.getByTestId('composed-own-rows')).toBeInTheDocument();
		expect(screen.queryByRole('switch')).toBeNull();
		await user().click(screen.getByTestId('doctor-sms-retry'));
		await hub();
		expect(screen.getAllByRole('switch')).toHaveLength(4);
	});

	it('🔴 U-65.6 (negative): a read refused with `401` ends the session once; a broken answer is a failed read, never a made-up balance', async () => {
		const server = serve();
		server.refuse('GET', '/settings/me', 401);
		const expire = vi.fn();
		const view = open({ session: member(expire) });
		await waitFor(() => expect(expire).toHaveBeenCalledTimes(1));
		view.unmount();
		const broken = serve();
		// The answer and its one retry.
		broken.answer('GET', '/sms-packages/me', { remainingUnits: '<b>999</b>' });
		broken.answer('GET', '/sms-packages/me', { remainingUnits: '<b>999</b>' });
		open();
		expect(
			await screen.findByTestId('doctor-sms-error', undefined, { timeout: 4000 })
		).toBeInTheDocument();
		expect(document.body.textContent).not.toMatch(/999|<b>/u);
	});

	it('in English: the words of the page', async () => {
		serve();
		open({ locale: 'en' });
		await hub();
		expect(screen.getByTestId('doctor-sms-title')).toHaveTextContent('SMS to your patients');
		expect(screen.getByTestId('doctor-sms-balance-title')).toHaveTextContent('Balance: 195 SMS');
		expect(reminderRow('24 hours before')).toBeInTheDocument();
	});
});

describe('«Ιστορικό SMS» (screen 93, D-W53-104.4)', () => {
	const history = () => screen.findByTestId('doctor-sms-history-month-2026-11');
	const rowsOf = (key: string) =>
		within(screen.getByTestId(`doctor-sms-history-month-${key}`)).getAllByRole('listitem');

	it('🔴 D-W53-104.4 (`93-sms/shots/m-ledger.png`, `w-ledger-1440.png`): «‹» below 950 to the page; the title and its line; months of Athens, newest first — each SMS with its time, the recipient as the server hides it, its pill and units; each package «+200 μονάδες»', async () => {
		serve();
		open({ page: 'history' });
		await history();
		expect(screen.getByTestId('doctor-sms-history-back')).toHaveAttribute(
			'href',
			'/doctor/practice-settings/notifications'
		);
		expect(screen.getByTestId('doctor-sms-history-back')).toHaveClass('split:hidden');
		expect(
			within(screen.getByTestId('doctor-sms-history')).getByRole('heading', { level: 2 })
		).toHaveTextContent('Ιστορικό SMS');
		expect(screen.getByTestId('doctor-sms-history-lead')).toHaveTextContent(
			'Κάθε SMS προς τους ασθενείς σας και κάθε πακέτο. Χρεώνονται μόνο όσα στάλθηκαν.'
		);
		expect(
			screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent?.trim())
		).toEqual(['Νοέμβριος 2026', 'Οκτώβριος 2026', 'Σεπτέμβριος 2026', 'Αύγουστος 2026']);
		const [skipped, reminder] = rowsOf('2026-11');
		expect(skipped).toHaveTextContent('Επιβεβαίωση ραντεβού');
		expect(skipped).toHaveTextContent('14 Νοε, 10:40 · ***31');
		expect(skipped.querySelector('[data-slot="status-pill"]')).toHaveTextContent('Παραλείφθηκε');
		expect(skipped).toHaveTextContent('χωρίς χρέωση');
		expect(reminder).toHaveTextContent('Υπενθύμιση ραντεβού');
		expect(reminder).toHaveTextContent('1 μονάδα');
		const october = rowsOf('2026-10');
		const failed = october.find((entry) => entry.textContent?.includes('Απέτυχε'));
		expect(failed?.querySelector('[data-slot="status-pill"]')).toHaveAttribute(
			'data-tone',
			'refused'
		);
		const pack = screen.getByTestId(`doctor-sms-history-package-${SAMPLE_SMS_PACKAGES.active}`);
		expect(pack).toHaveTextContent('Πακέτο από το eDoctor');
		expect(pack).toHaveTextContent('14 Οκτ');
		expect(pack.querySelector('[data-slot="sms-history-units"]')).toHaveTextContent('+200 μονάδες');
		expect(pack.querySelector('[data-slot="sms-history-units"]')).toHaveClass('text-success-text');
		expect(screen.getAllByText('2 μονάδες')).toHaveLength(1);
		expect(screen.getAllByText('Νέο αίτημα · SMS σε εσάς')).toHaveLength(1);
		expect(screen.queryByTestId('doctor-sms-history-more')).toBeNull();
		expect(screen.queryByTestId('doctor-sms-history-empty')).toBeNull();
	});

	it('🔴 D-W53-104.4: page after page — «Εμφάνιση παλαιότερων» reads the next by its cursor; a package joins only once its day is inside what was read', async () => {
		const lines = Array.from({ length: 25 }, (_, index) => ({
			...sampleSmsLedger()[1],
			id: `0193d000-0000-7000-8000-0000000003${String(index).padStart(2, '0')}`,
			sentAt: new Date(
				Date.parse('2026-11-14T08:00:00.000Z') - index * 3 * 86_400_000
			).toISOString()
		}));
		const server = serve({ ledger: lines });
		open({ page: 'history' });
		await history();
		expect(server.callsOf('GET', '/ledger')[0]?.query).toEqual({ limit: '20' });
		expect(
			screen.getAllByRole('listitem').filter((entry) => entry.dataset.kind === 'sms')
		).toHaveLength(20);
		// The oldest line read is 57 days back (18 September): the active package (14 October) is in, the expired one (5 August)
		// not yet.
		expect(
			screen.getByTestId(`doctor-sms-history-package-${SAMPLE_SMS_PACKAGES.active}`)
		).toBeInTheDocument();
		expect(
			screen.queryByTestId(`doctor-sms-history-package-${SAMPLE_SMS_PACKAGES.lapsed}`)
		).toBeNull();
		await user().click(screen.getByTestId('doctor-sms-history-more'));
		await waitFor(() =>
			expect(
				screen.getAllByRole('listitem').filter((entry) => entry.dataset.kind === 'sms')
			).toHaveLength(25)
		);
		expect(server.callsOf('GET', '/ledger')[1]?.query).toEqual({ limit: '20', cursor: 'after-20' });
		expect(screen.queryByTestId('doctor-sms-history-more')).toBeNull();
		// No page left: every package, the expired one too.
		expect(
			screen.getByTestId(`doctor-sms-history-package-${SAMPLE_SMS_PACKAGES.lapsed}`)
		).toBeInTheDocument();
	});

	it('🔴 D-W53-104.4: an empty history — «Δεν έχει σταλεί ακόμη κανένα SMS.»; a doctor without a package has nothing else', async () => {
		serve({ ledger: [], packages: [], remainingUnits: 0 });
		open({ page: 'history' });
		expect(await screen.findByTestId('doctor-sms-history-empty')).toHaveTextContent(
			'Δεν έχει σταλεί ακόμη κανένα SMS.'
		);
		expect(screen.queryAllByRole('listitem')).toHaveLength(0);
		expect(screen.queryByRole('heading', { level: 3 })).toBeNull();
	});

	it('🔴 D-W53-104.4 · U-65.6 (negative): a kind the page does not know is «SMS»; a revoked package says «Ανακλήθηκε»; markup in an answer is text or nothing, never HTML', async () => {
		const [line] = sampleSmsLedger();
		const [active] = sampleSmsPackages();
		serve({
			ledger: [
				{ ...line, templateKey: 'SOMETHING_NEW' },
				{
					...line,
					id: '0193d000-0000-7000-8000-000000000399',
					templateKey: '<img src=x onerror=alert(1)>',
					recipientMasked: '<b>***78</b>'
				}
			],
			packages: [{ ...active, revokedAt: '2026-11-01T09:00:00.000Z' }]
		});
		open({ page: 'history' });
		await history();
		const rows = rowsOf('2026-11');
		expect(within(rows[0]).getByText('SMS')).toBeInTheDocument();
		expect(rows[0]).not.toHaveTextContent('SOMETHING_NEW');
		expect(rows[1]).toHaveTextContent('SMS');
		expect(rows[1]).not.toHaveTextContent('***78');
		expect(document.body.innerHTML).not.toMatch(/onerror|<img|<b>/u);
		const pack = screen.getByTestId(`doctor-sms-history-package-${active.id}`);
		expect(pack.querySelector('[data-slot="sms-history-revoked"]')).toHaveTextContent('Ανακλήθηκε');
	});

	it('the wait, a read with no answer (its one retry too) and «Δοκιμάστε ξανά»', async () => {
		const server = serve();
		server.refuse('GET', '/ledger', 500);
		server.refuse('GET', '/ledger', 500);
		open({ page: 'history' });
		expect(screen.getByTestId('doctor-sms-history-wait')).toHaveAttribute('aria-busy', 'true');
		expect(
			await screen.findByTestId('doctor-sms-history-error', undefined, { timeout: 4000 })
		).toBeInTheDocument();
		await user().click(screen.getByTestId('doctor-sms-history-retry'));
		await history();
	});
});
