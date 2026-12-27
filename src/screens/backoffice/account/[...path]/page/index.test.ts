import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { page as appPage } from '$app/state';
import { resetServerClock } from '$shared/lib/server-clock';
import { ToastState } from '$shared/ui/molecules/toast';
import { forgetStaffSession } from '$modules/backoffice/api/client';
import {
	SAMPLE_CODES,
	SAMPLE_SECRET,
	SAMPLE_TEAM_NOW,
	sampleMembers,
	sampleSessionId,
	sampleTeamServer
} from '$modules/backoffice/api/team/team.sample';
import { readBackofficeAccountAddress } from '$modules/backoffice/lib/paths';
import Harness from './account.harness.svelte';

/*
 * Wave 7.1 · screen 144 «Ο λογαριασμός μου» whole: the page, «Αλλαγή κωδικού», «Νέο κινητό» and «Νέοι κωδικοί», with the
 * server stubbed at `fetch` and the auth module's own pieces. Made-up people, passwords and codes.
 */

let server: ReturnType<typeof sampleTeamServer>;
let back: ReturnType<typeof vi.spyOn>;
let stored: ReturnType<typeof vi.spyOn>;

function open(rest = '', { locale = 'el', signOut = vi.fn(async () => undefined) } = {}) {
	const address = readBackofficeAccountAddress(rest);
	if (!address) throw new Error(`no such address: ${rest}`);
	appPage.url = new URL(
		`http://localhost${locale === 'en' ? '/en' : ''}/backoffice/account${rest ? `/${rest}` : ''}`
	);
	const client = new QueryClient({
		defaultOptions: { queries: { gcTime: Infinity, retryDelay: 0 } }
	});
	const toasts = new ToastState();
	const view = render(Harness, { props: { client, toasts, data: { address }, signOut } });
	return {
		client,
		toasts,
		signOut,
		view,
		user: userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
	};
}
/** Every place a secret must never be in: the caches of the reads and of the writes, the storages, the address. */
function keptSomewhere(client: QueryClient): string {
	const queries = client.getQueryCache().getAll();
	const mutations = client.getMutationCache().getAll();
	return JSON.stringify([
		queries.map((query) => [query.queryKey, query.state.data]),
		mutations.map((mutation) => mutation.state),
		stored.mock.calls,
		vi.mocked(goto).mock.calls.map(([href]) => String(href))
	]);
}
const typeCode = (user: ReturnType<typeof userEvent.setup>, testId: string, code: string) =>
	user.type(screen.getByTestId(testId), code);
const save = () => screen.getByTestId('backoffice-second-step-save');

beforeEach(() => {
	vi.useFakeTimers({ shouldAdvanceTime: true, now: SAMPLE_TEAM_NOW });
	resetServerClock();
	forgetStaffSession();
	server = sampleTeamServer();
	vi.stubGlobal('fetch', vi.fn(server.fetch));
	back = vi.spyOn(history, 'go').mockImplementation(() => undefined);
	stored = vi.spyOn(Storage.prototype, 'setItem');
	appPage.state = {};
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	appPage.state = {};
	appPage.url = new URL('http://localhost/');
});

describe('screen 144 «Ο λογαριασμός μου» · the page', () => {
	it('the name and the role, the address as the server hides it, the second step, the codes left, the devices', async () => {
		open();
		expect(await screen.findByTestId('backoffice-account-lead')).toHaveTextContent(
			'Ελένη Παππά · Admin'
		);
		expect(screen.getByTestId('backoffice-account-email')).toHaveTextContent('e***i@example.gr');
		expect(document.body.textContent).not.toContain('eleni@example.gr');
		expect(screen.getByTestId('backoffice-account-second-step')).toHaveTextContent(
			'Ενεργό από 3 Νοεμβρίου'
		);
		expect(screen.getByTestId('backoffice-account-codes')).toHaveTextContent(
			'Σας μένουν 7 από τους 8'
		);
		const devices = within(await screen.findByTestId('backoffice-account-device-list'));
		expect(devices.getAllByRole('listitem').map((item) => item.textContent?.trim())).toEqual([
			'Chrome σε Mac · τώρα',
			'Safari σε iPhone · χθες στις 21:40'
		]);
		for (const [row, href] of [
			['password', 'password'],
			['second-step', 'phone'],
			['codes', 'recovery-codes']
		]) {
			expect(screen.getByTestId(`backoffice-account-${row}-action`)).toHaveAttribute(
				'href',
				`/backoffice/account/${href}`
			);
		}
	});

	it('«Αποσύνδεση των άλλων» is one request and leaves this device alone', async () => {
		const { user, toasts } = open();
		await screen.findByTestId('backoffice-account-device-list');
		await user.dblClick(screen.getByTestId('backoffice-account-devices-action'));
		await waitFor(() => expect(toasts.current?.message).toBe('Έμεινε μόνο αυτή η συσκευή'));
		expect(server.writes().map((call) => call.path)).toEqual([
			'/auth/staff/me/sessions/end-others'
		]);
		expect(screen.queryByTestId('backoffice-account-devices-action')).toBeNull();
	});

	it('with two other devices each has its own «Αποσύνδεση» — 🔴 never this one', async () => {
		const [mine] = sampleMembers();
		const sessions = mine.sessions as Record<string, unknown>[];
		server.set({
			members: [
				{ ...mine, sessions: [...sessions, { ...sessions[1], sessionId: sampleSessionId(9) }] }
			]
		});
		const { user, toasts } = open();
		await screen.findByTestId('backoffice-account-device-list');
		expect(screen.queryByTestId('backoffice-account-device-0-end')).toBeNull();
		await user.click(screen.getByTestId('backoffice-account-device-2-end'));
		await waitFor(() => expect(toasts.current?.message).toBe('Η συσκευή αποσυνδέθηκε'));
		expect(server.writes().map((call) => call.path)).toEqual([
			`/auth/sessions/me/${sampleSessionId(9)}/end`
		]);
	});

	it('the devices fail on their own: the page stands and «Δοκιμάστε ξανά» brings them', async () => {
		server.lose('GET', '/auth/sessions/me');
		server.lose('GET', '/auth/sessions/me');
		const { user } = open();
		await user.click(await screen.findByTestId('backoffice-account-devices-retry'));
		expect(await screen.findByTestId('backoffice-account-device-list')).toBeInTheDocument();
		expect(screen.getByTestId('backoffice-account')).toHaveAttribute('data-view', 'ready');
	});

	it('«Αποσύνδεση» ends the session once', async () => {
		// The server has not answered yet: the second press finds the first one on its way.
		const { user, signOut } = open('', { signOut: vi.fn(() => new Promise<undefined>(() => {})) });
		await user.dblClick(await screen.findByTestId('backoffice-account-sign-out'));
		expect(signOut).toHaveBeenCalledTimes(1);
	});

	it('`/en/backoffice/account`: the words and the addresses in the page’s language', async () => {
		open('', { locale: 'en' });
		expect(
			await screen.findByRole('heading', { level: 1, name: 'My account' })
		).toBeInTheDocument();
		expect(await screen.findByTestId('backoffice-account-password-action')).toHaveAttribute(
			'href',
			'/en/backoffice/account/password'
		);
		// Only the member's own name is Greek.
		expect(document.body.textContent?.replace('Ελένη Παππά', '')).not.toMatch(/\p{Script=Greek}/u);
	});
});

describe('screen 144 · «Αλλαγή κωδικού»', () => {
	const current = () => screen.getByTestId('backoffice-password-current');
	const next = () => screen.getByTestId('backoffice-password-next');

	it('🔴 Enter in a field sends the form, whose button stands outside it', async () => {
		const { user } = open('password');
		await user.type(current(), 'made up old 1');
		await user.type(next(), 'made up new 22{Enter}');
		await waitFor(() => expect(server.writes()).toHaveLength(1));
	});

	it('its own checks first; then one request, a passing word and back — 🔴 and the two passwords are kept nowhere', async () => {
		appPage.state = { backofficeAccount: { depth: 1 } };
		const { user, toasts, client } = open('password');
		await user.click(screen.getByTestId('backoffice-password-save'));
		expect(screen.getByText('Γράψτε τον τωρινό κωδικό.')).toBeInTheDocument();
		expect(screen.getByText('Χρειάζονται τουλάχιστον 12 χαρακτήρες.')).toBeInTheDocument();
		expect(current()).toHaveFocus();
		expect(server.writes()).toEqual([]);
		await user.type(current(), 'made up old 1');
		await user.type(next(), 'made up new 22');
		await user.dblClick(screen.getByTestId('backoffice-password-save'));
		await waitFor(() => expect(back).toHaveBeenCalledWith(-1));
		expect(toasts.current?.message).toBe('Ο κωδικός άλλαξε');
		expect(server.writes().map((call) => call.body)).toEqual([
			{ currentPassword: 'made up old 1', newPassword: 'made up new 22' }
		]);
		expect(keptSomewhere(client)).not.toMatch(/made up/u);
		expect(current()).toHaveValue('');
	});

	it('🔴 a wrong current password (`401 EC412`) is said under its field, and what was typed stays', async () => {
		const { user } = open('password');
		await user.type(current(), 'made up old 1');
		await user.type(next(), 'made up new 22');
		server.refuse('POST', '/password', 401, 'EC412');
		await user.click(screen.getByTestId('backoffice-password-save'));
		expect(await screen.findByText('Ο κωδικός δεν είναι σωστός.')).toBeInTheDocument();
		await waitFor(() => expect(current()).toHaveFocus());
		expect(next()).toHaveValue('made up new 22');
		expect(back).not.toHaveBeenCalled();
	});
});

describe('screen 144 · «Νέο κινητό»', () => {
	it('the phone I have, then the new one, then the eight codes — 🔴 the key and the codes only on the screen', async () => {
		appPage.state = { backofficeAccount: { depth: 1 } };
		const { user, client, toasts } = open('phone');
		expect(save()).toBeDisabled();
		await typeCode(user, 'backoffice-second-step-code', '123456');
		await user.click(save());
		expect(await screen.findByTestId('second-step-qr')).toBeInTheDocument();
		expect(screen.getByTestId('second-step-key').textContent?.replace(/\s/gu, '')).toBe(
			SAMPLE_SECRET
		);
		expect(screen.getByTestId('backoffice-second-step-content')).toHaveFocus();
		expect(screen.getByText('Το παλιό κινητό ισχύει μέχρι να τελειώσετε.')).toBeInTheDocument();
		await typeCode(user, 'backoffice-second-step-scan-code', '654321');
		await user.click(save());
		const codes = await screen.findByTestId('second-step-recovery-codes');
		expect(
			within(codes)
				.getAllByRole('listitem')
				.map((item) => item.textContent?.trim())
		).toEqual(SAMPLE_CODES);
		expect(toasts.current?.message).toBe('Το νέο κινητό συνδέθηκε');
		expect(screen.queryByTestId('second-step-qr')).toBeNull();
		expect(screen.queryByTestId('backoffice-second-step-back')).toBeNull();
		expect(screen.queryByTestId('backoffice-second-step-cancel')).toBeNull();
		const kept = keptSomewhere(client);
		for (const secret of [SAMPLE_SECRET, 'ticket-of-the-new-phone', ...SAMPLE_CODES]) {
			expect(kept).not.toContain(secret);
		}
		await user.click(screen.getByTestId('second-step-codes-kept'));
		await user.click(screen.getByTestId('second-step-codes-done'));
		expect(back).toHaveBeenCalledWith(-1);
		expect(server.writes().map((call) => call.body)).toEqual([
			{ code: '123456' },
			{ ticket: 'ticket-of-the-new-phone', code: '654321' }
		]);
	});

	it('with no phone at hand a code of need, however it is typed; half a code asks for the rest', async () => {
		const { user } = open('phone');
		await user.click(screen.getByTestId('backoffice-second-step-no-phone'));
		const field = screen.getByTestId('backoffice-second-step-recovery');
		await user.type(field, '4f7k');
		await user.click(save());
		expect(screen.getByText('Γράψτε ολόκληρο τον κωδικό, π.χ. 4F7K-2QXM.')).toBeInTheDocument();
		expect(server.writes()).toEqual([]);
		await user.type(field, '2qxm{Enter}');
		expect(await screen.findByTestId('second-step-qr')).toBeInTheDocument();
		expect(server.writes()[0].body).toEqual({ code: '4F7K-2QXM' });
	});

	it('🔴 a wrong code (`401 EC011`) signs nobody out: it is said, the field empties, the next press goes on; the lock says how long', async () => {
		const { user } = open('phone');
		server.refuse('POST', '/replace/start', 401, 'EC011', { details: { attemptsLeft: 4 } });
		await typeCode(user, 'backoffice-second-step-code', '000000');
		await user.click(save());
		expect(await screen.findByText(/^Ο κωδικός δεν είναι σωστός\./u)).toBeInTheDocument();
		expect(screen.getByTestId('backoffice-second-step-code')).toHaveValue('');
		server.refuse('POST', '/replace/start', 403, 'USER_LOCKED', {
			details: { retryAfterSeconds: 700 }
		});
		await typeCode(user, 'backoffice-second-step-code', '000000');
		await user.click(save());
		expect(
			await screen.findByText('Πολλές λάθος προσπάθειες. Δοκιμάστε ξανά σε 12 λεπτά.')
		).toBeInTheDocument();
	});

	it('a ticket that expired starts over from the proof, and says so', async () => {
		const { user } = open('phone');
		await typeCode(user, 'backoffice-second-step-code', '123456');
		await user.click(save());
		await screen.findByTestId('second-step-qr');
		server.refuse('POST', '/replace/confirm', 401, 'EC010');
		await typeCode(user, 'backoffice-second-step-scan-code', '654321');
		await user.click(save());
		expect(await screen.findByText('Η σύνδεση άργησε. Ξεκινήστε ξανά.')).toBeInTheDocument();
		expect(screen.getByTestId('backoffice-second-step-content')).toHaveAttribute(
			'data-step',
			'prove'
		);
		expect(document.body.textContent).not.toContain('JBSW');
	});
});

describe('screen 144 · «Νέοι κωδικοί ανάγκης»', () => {
	it('one proof, one request, eight codes — 🔴 gone with the page', async () => {
		const { user, client, view } = open('recovery-codes');
		expect(screen.getByText(/^Οι παλιοί κωδικοί σταματούν να ισχύουν\./u)).toBeInTheDocument();
		await typeCode(user, 'backoffice-second-step-code', '123456');
		await user.dblClick(save());
		expect(await screen.findByText(SAMPLE_CODES[0])).toBeInTheDocument();
		expect(server.writes()).toHaveLength(1);
		expect(keptSomewhere(client)).not.toContain(SAMPLE_CODES[0]);
		await view.rerender({ data: { address: { view: 'account' } } });
		expect(screen.queryByText(SAMPLE_CODES[0])).toBeNull();
	});
});
