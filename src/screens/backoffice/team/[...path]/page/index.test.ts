import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { page as appPage } from '$app/state';
import { resetServerClock } from '$shared/lib/server-clock';
import type { StaffRole } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import { forgetStaffSession } from '$modules/backoffice/api/client';
import {
	SAMPLE_TEAM_NOW,
	sampleInvitation,
	sampleInvitationId,
	sampleMember,
	sampleMemberId,
	sampleMembers,
	sampleTeamServer
} from '$modules/backoffice/api/team/team.sample';
import { readBackofficeTeamAddress } from '$modules/backoffice/lib/paths';
import Harness from './team.harness.svelte';

/*
 * Wave 7.1 · screen 142 «Ομάδα» whole: the list, a member, the role, «Νέο μέλος» and an invitation, with the server
 * stubbed at `fetch` and «now» the prototype's Saturday 26 December 2026, 15:00 Athens. Made-up people.
 */

const MANOS = sampleMemberId(2);
const THANOS = sampleInvitationId(1);

let server: ReturnType<typeof sampleTeamServer>;
let back: ReturnType<typeof vi.spyOn>;

function open(rest = '', { role = 'ADMIN' as StaffRole, locale = 'el' } = {}) {
	const address = readBackofficeTeamAddress(rest);
	if (!address) throw new Error(`no such address: ${rest}`);
	appPage.url = new URL(
		`http://localhost${locale === 'en' ? '/en' : ''}/backoffice/team${rest ? `/${rest}` : ''}`
	);
	const client = new QueryClient({
		defaultOptions: { queries: { gcTime: Infinity, retryDelay: 0 } }
	});
	const toasts = new ToastState();
	render(Harness, { props: { client, toasts, data: { address }, role } });
	return { client, toasts, user: userEvent.setup({ advanceTimers: vi.advanceTimersByTime }) };
}
const wideScreen = (matches: boolean) =>
	vi.stubGlobal(
		'matchMedia',
		vi.fn(() => ({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
	);
const teamCalls = () => server.calls.filter((call) => call.path.startsWith('/auth/staff-team'));

beforeEach(() => {
	vi.useFakeTimers({ shouldAdvanceTime: true, now: SAMPLE_TEAM_NOW });
	resetServerClock();
	forgetStaffSession();
	server = sampleTeamServer();
	vi.stubGlobal('fetch', vi.fn(server.fetch));
	back = vi.spyOn(history, 'go').mockImplementation(() => undefined);
	appPage.state = {};
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	appPage.state = {};
	appPage.url = new URL('http://localhost/');
});

describe('screen 142 «Ομάδα» · the list', () => {
	it('the members and the invitations that wait, each with its count and its line; nothing chosen says what to do', async () => {
		open();
		expect(screen.getByTestId('backoffice-team-loading')).toHaveAttribute('aria-busy', 'true');
		const members = within(await screen.findByTestId('backoffice-team-members'));
		expect(screen.getByRole('heading', { level: 1, name: 'Ομάδα' })).toBeInTheDocument();
		const rows = members.getAllByRole('link');
		expect(rows).toHaveLength(4);
		expect(rows[1]).toHaveTextContent('Μάνος Ρήγας');
		expect(rows[1]).toHaveTextContent('Semi admin · σύνδεση σήμερα στις 08:55');
		expect(rows[1]).toHaveAttribute('href', `/backoffice/team/${MANOS}`);
		expect(screen.getByRole('list', { name: /^Μέλη\s*4$/u })).toBeInTheDocument();
		const waiting = within(screen.getByTestId('backoffice-team-invitations')).getByRole('link');
		expect(waiting).toHaveTextContent('Back office · λήγει αύριο στις 16:20');
		expect(waiting).toHaveAttribute('href', `/backoffice/team/invitations/${THANOS}`);
		expect(screen.getByTestId('backoffice-team-choose')).toHaveTextContent(
			'Διαλέξτε ένα μέλος από τη λίστα.'
		);
	});

	it('only me in the team: the list says how the next one comes in', async () => {
		server.set({ members: [sampleMember(1, { isMe: true })], invitations: [] });
		open();
		expect(await screen.findByTestId('backoffice-team-alone')).toBeInTheDocument();
		expect(screen.queryByTestId('backoffice-team-invitations')).toBeNull();
	});

	it('🔴 (negative) a role that is no admin sees «Δεν έχετε πρόσβαση εδώ» at every address, and nothing is asked', async () => {
		for (const role of ['SEMI_ADMIN', 'SUPPORT'] as const) {
			open(MANOS, { role });
			expect(await screen.findAllByText('Δεν έχετε πρόσβαση εδώ')).not.toHaveLength(0);
			expect(screen.queryByTestId('backoffice-member')).toBeNull();
			document.body.innerHTML = '';
		}
		expect(teamCalls()).toEqual([]);
	});

	it('an admin whose role changed meanwhile (`403`) reads the same', async () => {
		server.refuse('GET', '/auth/staff-team', 403);
		open();
		expect(await screen.findByTestId('backoffice-team-denied')).toBeInTheDocument();
		expect(screen.queryByTestId('backoffice-team-new')).toBeNull();
	});

	it('a read with no answer: «Δοκιμάστε ξανά» brings the list', async () => {
		server.lose('GET', '/auth/staff-team');
		server.lose('GET', '/auth/staff-team');
		const { user } = open();
		const failed = await screen.findByTestId('backoffice-team-failed');
		await user.click(within(failed).getByRole('button', { name: 'Δοκιμάστε ξανά' }));
		expect(await screen.findByTestId('backoffice-team-members')).toBeInTheDocument();
	});

	it('a row opens in the list’s place below 950, one step on, and beside the list from 950', async () => {
		const { user } = open();
		await user.click(
			within(await screen.findByTestId('backoffice-team-members')).getAllByRole('link')[1]
		);
		expect(goto).toHaveBeenLastCalledWith(`/backoffice/team/${MANOS}`, {
			state: { backofficeTeam: { depth: 1 } },
			persistState: true
		});
		document.body.innerHTML = '';
		wideScreen(true);
		const wide = open(MANOS);
		const rows = within(await screen.findByTestId('backoffice-team-members')).getAllByRole('link');
		expect(rows[1]).toHaveAttribute('aria-current', 'page');
		await wide.user.click(rows[2]);
		expect(goto).toHaveBeenLastCalledWith(`/backoffice/team/${sampleMemberId(3)}`, {
			reset: false
		});
	});
});

describe('screen 142 «Ομάδα» · a member', () => {
	const member = () => screen.findByTestId('backoffice-member-name');

	it('the name, the address, the role with what it does, the second step, the devices, the latest actions', async () => {
		open(MANOS);
		expect(await member()).toHaveTextContent('Μάνος Ρήγας');
		expect(screen.getByTestId('backoffice-member-email')).toHaveTextContent('manos@example.gr');
		expect(screen.getByTestId('backoffice-member-role')).toHaveTextContent(
			'Semi admin. Γιατροί, άδειες, ραντεβού και πληρωμές.'
		);
		expect(screen.getByTestId('backoffice-member-second-step')).toHaveTextContent(
			'Ενεργό από 3 Νοεμβρίου'
		);
		expect(screen.getByTestId('backoffice-member-devices')).toHaveTextContent(
			'Chrome σε Windows · σήμερα στις 08:55'
		);
		expect(await screen.findByTestId('recent-actions')).toBeInTheDocument();
		expect(server.calls.find((call) => call.path === '/staff-history')?.query).toMatchObject({
			actorId: MANOS
		});
	});

	it('🔴 my own card: no change of role, no reset, no sign-out, no removal — and why', async () => {
		open(sampleMemberId(1));
		await member();
		const card = screen.getByTestId('backoffice-member');
		expect(card).toHaveAttribute('data-me', 'true');
		for (const action of ['role', 'second-step', 'devices']) {
			expect(screen.queryByTestId(`backoffice-member-${action}-action`)).toBeNull();
		}
		expect(screen.queryByTestId('backoffice-member-remove')).toBeNull();
		expect(screen.getByTestId('backoffice-member-self')).toHaveTextContent(
			'Δεν μπορείτε να αλλάξετε τον δικό σας ρόλο ούτε να αφαιρέσετε τον εαυτό σας. Έτσι μένει πάντα ένας admin.'
		);
	});

	it('a member with no phone and no device has nothing to reset and nothing to sign out', async () => {
		open(sampleMemberId(4));
		expect(await member()).toHaveTextContent('aris@example.gr');
		expect(screen.getByTestId('backoffice-member-devices')).toHaveTextContent(
			'Καμία αυτή τη στιγμή'
		);
		expect(screen.queryByTestId('backoffice-member-second-step-action')).toBeNull();
		expect(screen.queryByTestId('backoffice-member-devices-action')).toBeNull();
	});

	it('«Αποσύνδεση» is one press and one request; the devices go at once', async () => {
		const { user, toasts } = open(MANOS);
		await member();
		await user.dblClick(screen.getByTestId('backoffice-member-devices-action'));
		await waitFor(() => expect(toasts.current?.message).toBe('Αποσυνδέθηκε από παντού'));
		expect(server.writes().map((call) => call.path)).toEqual([
			`/auth/staff-team/members/${MANOS}/sign-out`
		]);
		expect(screen.getByTestId('backoffice-member-devices')).toHaveTextContent(
			'Καμία αυτή τη στιγμή'
		);
	});

	it('«Μηδενισμός» asks why first: with no reason nothing leaves; with one, the second step is off', async () => {
		const { user, toasts } = open(MANOS);
		await member();
		await user.click(screen.getByTestId('backoffice-member-second-step-action'));
		const dialog = await screen.findByRole('dialog', { name: 'Μηδενισμός δεύτερου βήματος;' });
		const confirm = within(dialog).getByRole('button', { name: 'Μηδενισμός' });
		await user.click(confirm);
		expect(within(dialog).getByRole('alert')).toHaveTextContent('Γράψτε τον λόγο.');
		expect(within(dialog).getByRole('textbox')).toHaveFocus();
		expect(server.writes()).toEqual([]);
		await user.type(within(dialog).getByRole('textbox'), '  Έχασε το κινητό  ');
		await user.click(confirm);
		await waitFor(() => expect(toasts.current?.message).toBe('Το δεύτερο βήμα μηδενίστηκε'));
		expect(server.writes().map((call) => call.body)).toEqual([{ reason: 'Έχασε το κινητό' }]);
		expect(screen.getByTestId('backoffice-member-second-step')).toHaveTextContent(
			'Θα συνδέσει κινητό στην επόμενη σύνδεση.'
		);
	});

	it('a removal that did not go through keeps the window and the reason; the second press removes and goes back to the list', async () => {
		appPage.state = { backofficeTeam: { depth: 1 } };
		const { user, toasts } = open(MANOS);
		await member();
		await user.click(screen.getByTestId('backoffice-member-remove'));
		const dialog = await screen.findByRole('dialog', { name: 'Αφαίρεση από την ομάδα;' });
		await user.type(within(dialog).getByRole('textbox'), 'Έφυγε από την εταιρεία');
		server.lose('POST', '/remove');
		await user.click(within(dialog).getByRole('button', { name: 'Αφαίρεση' }));
		expect(
			await within(dialog).findByTestId('backoffice-member-remove-dialog-failure')
		).toHaveTextContent('Δεν ολοκληρώθηκε.');
		expect(within(dialog).getByRole('textbox')).toHaveValue('Έφυγε από την εταιρεία');
		await user.click(within(dialog).getByRole('button', { name: 'Αφαίρεση' }));
		await waitFor(() => expect(back).toHaveBeenCalledWith(-1));
		expect(toasts.current?.message).toBe('Το μέλος αφαιρέθηκε');
		await waitFor(() =>
			expect(
				within(screen.getByTestId('backoffice-team-members')).getAllByRole('link')
			).toHaveLength(3)
		);
	});

	it('🔴 m11: a member who is a doctor or a patient too leaves only the team, and the window says so before', async () => {
		const members = sampleMembers();
		server.set({ members: [members[0], { ...members[1], keepsAccount: true }, members[2]] });
		const { user } = open(MANOS);
		await member();
		await user.click(screen.getByTestId('backoffice-member-remove'));
		const dialog = await screen.findByRole('dialog', { name: 'Αφαίρεση από την ομάδα;' });
		expect(dialog).toHaveTextContent('Φεύγει μόνο από την ομάδα');
		expect(dialog).toHaveTextContent('Ο λογαριασμός του ως γιατρός ή ασθενής μένει ανοιχτός.');
	});

	it('🔴 m12: a press refused with `403` never says «δεν έχετε πρόσβαση»', async () => {
		const { user, toasts } = open(MANOS);
		await member();
		server.refuse('POST', '/sign-out', 403, 'EC403');
		await user.click(screen.getByTestId('backoffice-member-devices-action'));
		await waitFor(() =>
			expect(toasts.current?.message).toBe(
				'Η ενέργεια δεν έγινε. Ανανεώστε τη σελίδα και δοκιμάστε ξανά.'
			)
		);
	});

	it('one who left the team meanwhile, and one the server never had, read the same', async () => {
		server.set({ members: sampleMembers().slice(0, 1) });
		open(MANOS);
		expect(await screen.findByTestId('backoffice-member-missing')).toHaveTextContent(
			'Αυτό το μέλος δεν είναι πια στην ομάδα'
		);
	});
});

describe('screen 142 «Ομάδα» · «Ρόλος»', () => {
	it('the member’s own role is chosen; the same role or no reason sends nothing; a change is one request and goes back', async () => {
		appPage.state = { backofficeTeam: { depth: 1 } };
		const { user, toasts } = open(`${MANOS}/role`);
		const roles = await screen.findByRole('radiogroup', { name: 'Ρόλος' });
		expect(within(roles).getByRole('radio', { name: /^Semi admin/u })).toBeChecked();
		expect(
			screen.getByText('Μάνος Ρήγας. Αλλάζει αμέσως, και γράφεται στο ιστορικό.')
		).toBeVisible();
		await user.click(screen.getByTestId('backoffice-role-save'));
		expect(screen.getByTestId('backoffice-role-same')).toHaveTextContent(
			'Διαλέξτε έναν άλλο ρόλο.'
		);
		expect(screen.getByText('Γράψτε τον λόγο.')).toBeInTheDocument();
		await user.click(within(roles).getByRole('radio', { name: /^Back office/u }));
		await user.type(screen.getByTestId('backoffice-role-reason'), 'Αλλάζει ομάδα');
		await user.dblClick(screen.getByTestId('backoffice-role-save'));
		await waitFor(() => expect(back).toHaveBeenCalledWith(-1));
		expect(server.writes().map(({ method, path, body }) => [method, path, body])).toEqual([
			[
				'PATCH',
				`/auth/staff-team/members/${MANOS}/role`,
				{ role: 'SUPPORT', reason: 'Αλλάζει ομάδα' }
			]
		]);
		expect(toasts.current?.message).toBe('Ο ρόλος άλλαξε');
	});

	it('🔴 a `409` says that somebody else changed it and keeps the words; the last admin is said in the page’s words', async () => {
		const { user } = open(`${MANOS}/role`);
		const roles = await screen.findByRole('radiogroup', { name: 'Ρόλος' });
		await user.click(within(roles).getByRole('radio', { name: /^Admin/u }));
		await user.type(screen.getByTestId('backoffice-role-reason'), 'Αναλαμβάνει');
		server.refuse('PATCH', '/role', 409, 'EC409');
		await user.click(screen.getByTestId('backoffice-role-save'));
		expect(await screen.findByTestId('backoffice-role-failure')).toHaveTextContent(
			'Κάποιος άλλος το άλλαξε μόλις τώρα.'
		);
		expect(screen.getByTestId('backoffice-role-reason')).toHaveValue('Αναλαμβάνει');
		server.refuse('PATCH', '/role', 422, 'EC422', {
			errorMessage: 'the last ADMIN account cannot lose its ADMIN role.'
		});
		await user.click(screen.getByTestId('backoffice-role-save'));
		await waitFor(() =>
			expect(screen.getByTestId('backoffice-role-failure')).toHaveTextContent(
				'Στην ομάδα μένει πάντα τουλάχιστον ένας admin.'
			)
		);
	});

	it('🔴 (negative) my own role by its address: the explanation and no form', async () => {
		open(`${sampleMemberId(1)}/role`);
		expect(await screen.findByTestId('backoffice-role-self')).toBeInTheDocument();
		expect(screen.queryByTestId('backoffice-role-save')).toBeNull();
		expect(screen.queryByRole('radiogroup')).toBeNull();
	});
});

describe('screen 142 «Ομάδα» · «Νέο μέλος»', () => {
	async function fill(user: ReturnType<typeof userEvent.setup>, email: string) {
		await user.type(screen.getByTestId('backoffice-invite-first-name'), 'Νίκος');
		await user.type(screen.getByTestId('backoffice-invite-last-name'), 'Δήμου');
		await user.type(screen.getByTestId('backoffice-invite-email'), email);
	}

	it('empty: each field says what it needs, the first takes the focus, nothing leaves', async () => {
		const { user } = open('new');
		await user.click(screen.getByTestId('backoffice-invite-send'));
		expect(screen.getByText('Γράψτε το όνομα.')).toBeInTheDocument();
		expect(screen.getByText('Γράψτε το επώνυμο.')).toBeInTheDocument();
		expect(screen.getByText('Το email δεν είναι σωστό.')).toBeInTheDocument();
		expect(screen.getByTestId('backoffice-invite-first-name')).toHaveFocus();
		expect(server.writes()).toEqual([]);
	});

	it('sent once, whatever the presses: the invitation opens in the form’s place and is in the list', async () => {
		appPage.state = { backofficeTeam: { depth: 1 } };
		const { user, toasts } = open('new');
		await screen.findByTestId('backoffice-team-members');
		await fill(user, 'nikos@example.gr');
		await user.click(
			within(screen.getByTestId('backoffice-invite-role')).getByRole('radio', { name: /^Semi/u })
		);
		await user.dblClick(screen.getByTestId('backoffice-invite-send'));
		await waitFor(() => expect(toasts.current?.message).toBe('Η πρόσκληση στάλθηκε'));
		expect(server.writes().map((call) => call.body)).toEqual([
			{
				email: 'nikos@example.gr',
				firstName: 'Νίκος',
				lastName: 'Δήμου',
				role: 'SEMI_ADMIN'
			}
		]);
		expect(goto).toHaveBeenLastCalledWith(
			`/backoffice/team/invitations/${sampleInvitationId(60)}`,
			expect.objectContaining({
				replace: true,
				state: { backofficeTeam: { depth: 1 } },
				persistState: true
			})
		);
		expect(screen.getByTestId('backoffice-team-invitations')).toHaveTextContent('Νίκος Δήμου');
	});

	it('an address of the team is refused before any request, one with an account by the server — under its field, the words kept', async () => {
		const { user } = open('new');
		await screen.findByTestId('backoffice-team-members');
		await fill(user, 'manos@example.gr');
		await user.keyboard('{Enter}');
		expect(await screen.findByText('Αυτό το email υπάρχει ήδη στην ομάδα.')).toBeInTheDocument();
		expect(server.writes()).toEqual([]);
		const email = screen.getByTestId('backoffice-invite-email');
		await user.clear(email);
		await user.type(email, 'asthenis@example.gr');
		server.refuse('POST', '/invitations', 409, 'EC415');
		await user.click(screen.getByTestId('backoffice-invite-send'));
		expect(
			await screen.findByText(
				'Αυτό το email έχει ήδη λογαριασμό στο eDoctor. Χρησιμοποιήστε άλλο για την ομάδα.'
			)
		).toBeInTheDocument();
		await waitFor(() => expect(email).toHaveFocus());
		expect(screen.getByTestId('backoffice-invite-first-name')).toHaveValue('Νίκος');
		expect(goto).not.toHaveBeenCalled();
	});

	it('🔴 m12: a banned address (`403 USER_LOCKED`) is said under its field', async () => {
		const { user } = open('new');
		await screen.findByTestId('backoffice-team-members');
		await fill(user, 'nikos@example.gr');
		server.refuse('POST', '/invitations', 403, 'USER_LOCKED');
		await user.click(screen.getByTestId('backoffice-invite-send'));
		expect(
			await screen.findByText(
				'Αυτό το email είναι αποκλεισμένο από το eDoctor. Χρησιμοποιήστε άλλο για την ομάδα.'
			)
		).toBeInTheDocument();
		await waitFor(() => expect(screen.getByTestId('backoffice-invite-email')).toHaveFocus());
	});

	it('an email that could not be sent leaves everything as it was typed', async () => {
		const { user } = open('new');
		await screen.findByTestId('backoffice-team-members');
		await fill(user, 'nikos@example.gr');
		server.refuse('POST', '/invitations', 502, 'EC502');
		await user.click(screen.getByTestId('backoffice-invite-send'));
		expect(await screen.findByTestId('backoffice-invite-failure')).toHaveTextContent(
			'Το email δεν στάλθηκε. Δοκιμάστε ξανά σε λίγο.'
		);
		expect(screen.getByTestId('backoffice-invite-email')).toHaveValue('nikos@example.gr');
	});
});

describe('screen 142 «Ομάδα» · an invitation', () => {
	it('who, which role, until when; «Αποστολή ξανά» is one request and the same page says the new time', async () => {
		const { user, toasts } = open(`invitations/${THANOS}`);
		expect(await screen.findByRole('heading', { level: 1, name: 'Θάνος Βλάχος' })).toBeVisible();
		expect(screen.getByTestId('backoffice-invitation-state')).toHaveTextContent(
			'Περιμένει απάντηση'
		);
		const sent = screen.getByTestId('backoffice-invitation-sent');
		expect(sent).toHaveTextContent('Στάλθηκε χθες στις 16:20. Λήγει αύριο στις 16:20.');
		await user.dblClick(screen.getByTestId('backoffice-invitation-sent-action'));
		await waitFor(() => expect(toasts.current?.message).toBe('Η πρόσκληση στάλθηκε ξανά'));
		expect(server.writes()).toHaveLength(1);
		expect(sent).toHaveTextContent('Στάλθηκε σήμερα στις 15:00. Λήγει μεθαύριο στις 15:00.');
		expect(goto).not.toHaveBeenCalled();
	});

	it('an email that did not leave says so and the invitation stands; an expired one is told so and may go again', async () => {
		server.set({ invitations: [sampleInvitation(1, { state: 'EXPIRED' })] });
		const { user, toasts } = open(`invitations/${THANOS}`);
		expect(await screen.findByTestId('backoffice-invitation-state')).toHaveTextContent('Έληξε');
		server.refuse('POST', '/resend', 502, 'EC502');
		await user.click(screen.getByTestId('backoffice-invitation-sent-action'));
		await waitFor(() =>
			expect(toasts.current?.message).toBe('Το email δεν στάλθηκε. Δοκιμάστε ξανά σε λίγο.')
		);
		await user.click(screen.getByTestId('backoffice-invitation-sent-action'));
		await waitFor(() =>
			expect(screen.getByTestId('backoffice-invitation-state')).toHaveTextContent(
				'Περιμένει απάντηση'
			)
		);
	});

	it('its cancellation asks first, with no reason to write, and goes back to the list', async () => {
		appPage.state = { backofficeTeam: { depth: 1 } };
		const { user, toasts } = open(`invitations/${THANOS}`);
		await user.click(await screen.findByTestId('backoffice-invitation-cancel'));
		const dialog = await screen.findByRole('dialog', { name: 'Ακύρωση πρόσκλησης;' });
		expect(within(dialog).queryByRole('textbox')).toBeNull();
		await user.click(within(dialog).getByRole('button', { name: 'Ακύρωση πρόσκλησης' }));
		await waitFor(() => expect(back).toHaveBeenCalledWith(-1));
		expect(toasts.current?.message).toBe('Η πρόσκληση ακυρώθηκε');
		expect(server.writes().map((call) => call.path)).toEqual([
			`/auth/staff-team/invitations/${THANOS}/cancel`
		]);
	});

	it('one accepted meanwhile says it waits no more, on arrival and at a press', async () => {
		const { user, toasts } = open(`invitations/${THANOS}`);
		await screen.findByTestId('backoffice-invitation-sent');
		server.set({ invitations: [] });
		await user.click(screen.getByTestId('backoffice-invitation-sent-action'));
		await waitFor(() => expect(toasts.current?.message).toBe('Αυτή η πρόσκληση δεν περιμένει πια'));
		expect(await screen.findByTestId('backoffice-invitation-missing')).toBeInTheDocument();
	});
});

describe('screen 142 «Ομάδα» · in English', () => {
	it('`/en/backoffice/team`: the words and every address in the page’s language', async () => {
		open(MANOS, { locale: 'en' });
		expect(await screen.findByRole('heading', { level: 1, name: 'Team' })).toBeInTheDocument();
		expect(await screen.findByTestId('backoffice-member-role-action')).toHaveAttribute(
			'href',
			`/en/backoffice/team/${MANOS}/role`
		);
		expect(document.body.textContent).not.toMatch(/Αλλαγή|Μέλη/u);
	});
});
