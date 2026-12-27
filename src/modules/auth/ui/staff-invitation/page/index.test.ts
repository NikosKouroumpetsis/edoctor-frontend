import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { goto, replaceState } from '$app/navigation';
import Harness from './invitation.harness.svelte';

/* Wave 7.1 · screen 140: `/staff-invitation#<token>` (`140-web-contract.md` §5). */

type Reply = { status: number; body?: unknown };

const TOKEN = 'AbCdEfGh_-123456';
const TICKET = 'T'.repeat(48);
const SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
const ok = (data: unknown): Reply => ({ status: 200, body: { status: 'success', data } });
const refuse = (status: number, errorCode?: string, details?: Record<string, number>): Reply => ({
	status,
	body: { errorCode, details }
});

let account: 'guest' | 'patient' | 'staff';
let routes: Record<string, () => Reply>;
let calls: { path: string; url: string; body: Record<string, unknown> }[];

beforeEach(() => {
	account = 'guest';
	calls = [];
	routes = {
		'GET /patient/me': () =>
			account === 'guest'
				? refuse(401, 'EC401')
				: ok(account === 'patient' ? { id: 'p', firstName: 'Μαρία' } : null),
		'GET /doctor/profile/base': () => refuse(403),
		'GET /auth/staff/me': () => ok({ tenantUserId: 's', role: 'SUPPORT' }),
		'POST /auth/logout': () => {
			account = 'guest';
			return ok({ revokedCount: 1 });
		},
		'POST /auth/staff-invitations/open': () => ok({ email: 'thanos@example.gr' }),
		'POST /auth/staff-invitations/accept': () =>
			ok({ secondStep: { ticket: TICKET, state: 'setup', expiresInSeconds: 900 } }),
		'POST /auth/second-step/setup/start': () =>
			ok({ secret: SECRET, otpauthUri: `otpauth://totp/eDoctor:t?secret=${SECRET}` }),
		'POST /auth/second-step/setup/confirm': () => {
			account = 'staff';
			return ok({ recoveryCodes: ['4F7K-2QXM', 'H9TD-8WRA'] });
		}
	};
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
			const url = new URL(String(input));
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			calls.push({
				path,
				url: url.href,
				body: init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {}
			});
			const reply = routes[`${init.method ?? 'GET'} ${path}`]?.() ?? refuse(404);
			if (reply.status === 0) throw new TypeError('Failed to fetch');
			return new Response(JSON.stringify(reply.body ?? {}), { status: reply.status });
		})
	);
	window.location.hash = `#${TOKEN}`;
});

afterEach(() => {
	vi.unstubAllGlobals();
	window.localStorage.clear();
	window.sessionStorage.clear();
	window.location.hash = '';
});

const user = () => userEvent.setup({ delay: null });
const phase = (value: string) =>
	waitFor(() =>
		expect(screen.getByTestId('staff-invitation')).toHaveAttribute('data-phase', value)
	);
const callsTo = (path: string) => calls.filter((call) => call.path === path);

async function makePassword(value = 'a-long-password') {
	await phase('password');
	await user().type(screen.getByTestId('staff-invitation-password'), value);
	await user().click(screen.getByTestId('staff-invitation-submit'));
}

describe('modules/auth ui/staff-invitation (wave 7.1, screen 140)', () => {
	it('the three steps: the password with the email locked, the phone, the codes, and the backoffice', async () => {
		render(Harness);
		await phase('password');
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Καλώς ήρθατε στην ομάδα');
		expect(screen.getByTestId('staff-invitation-email')).toHaveValue('thanos@example.gr');
		expect(screen.getByTestId('staff-invitation-email')).toHaveAttribute('readonly');
		expect(screen.getByRole('progressbar')).toHaveAccessibleName('Βήμα 1 από 3');
		await makePassword();
		await phase('setup');
		expect(await screen.findByTestId('second-step-qr')).toBeInTheDocument();
		expect(screen.getByRole('progressbar')).toHaveAccessibleName('Βήμα 2 από 3');
		// Spent: the token leaves the address, and it was in no request's address.
		expect(replaceState).toHaveBeenCalledWith('/', {});
		expect(calls.every((call) => !call.url.includes(TOKEN) && !call.url.includes(TICKET))).toBe(
			true
		);
		await fireEvent.input(screen.getByTestId('second-step-code'), { target: { value: '123456' } });
		await user().click(screen.getByTestId('second-step-submit'));
		await phase('codes');
		expect(screen.getByRole('progressbar')).toHaveAccessibleName('Βήμα 3 από 3');
		expect(await screen.findByText('4F7K-2QXM')).toBeInTheDocument();
		const kept = JSON.stringify([{ ...window.localStorage }, { ...window.sessionStorage }]);
		for (const secret of [TOKEN, TICKET, '4F7K-2QXM']) expect(kept).not.toContain(secret);
		expect(goto).not.toHaveBeenCalled();
		await user().click(screen.getByTestId('second-step-codes-kept'));
		await user().click(screen.getByTestId('second-step-codes-done'));
		expect(goto).toHaveBeenCalledWith('/backoffice', { replace: true });
	});

	it('(negative) no token, or one of another shape: the one screen, and no request about an invitation', async () => {
		for (const hash of ['', '#short', '#AbCdEfGh_-1234567']) {
			window.location.hash = hash;
			const view = render(Harness);
			await phase('invalid');
			view.unmount();
		}
		expect(calls.some((call) => call.path.startsWith('/auth/staff-invitations'))).toBe(false);
	});

	it('(negative) expired, cancelled, used or unknown: the same screen, before and after the password', async () => {
		routes['POST /auth/staff-invitations/open'] = () => refuse(401, 'EC010');
		const view = render(Harness);
		await phase('invalid');
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Ο σύνδεσμος δεν ισχύει');
		expect(screen.getByTestId('staff-invitation-body')).toHaveTextContent(
			'Ζητήστε καινούργιο από όποιο μέλος σάς προσκάλεσε.'
		);
		view.unmount();
		routes['POST /auth/staff-invitations/open'] = () => ok({ email: 'thanos@example.gr' });
		routes['POST /auth/staff-invitations/accept'] = () => refuse(401, 'EC010');
		render(Harness);
		await makePassword();
		await phase('invalid');
	});

	it('an outage is no dead link: «Δοκιμάστε ξανά» opens it', async () => {
		const open = routes['POST /auth/staff-invitations/open'];
		routes['POST /auth/staff-invitations/open'] = () => refuse(0);
		render(Harness);
		await phase('failed');
		routes['POST /auth/staff-invitations/open'] = open;
		await user().click(screen.getByTestId('staff-invitation-retry'));
		await phase('password');
	});

	it('a password under 12 characters is refused here; one that did not get through stays in its field', async () => {
		render(Harness);
		await makePassword('short');
		expect(screen.getByText('Χρειάζονται τουλάχιστον 12 χαρακτήρες.')).toBeInTheDocument();
		expect(callsTo('/auth/staff-invitations/accept')).toHaveLength(0);
		routes['POST /auth/staff-invitations/accept'] = () => refuse(0);
		await user().type(screen.getByTestId('staff-invitation-password'), '-but-longer');
		await user().click(screen.getByTestId('staff-invitation-submit'));
		expect(await screen.findByTestId('staff-invitation-error')).toHaveTextContent(
			'Ελέγξτε το internet σας'
		);
		expect(screen.getByTestId('staff-invitation-password')).toHaveValue('short-but-longer');
	});

	it('another account signed in here: it says so and asks for the sign-out first, then goes on', async () => {
		account = 'patient';
		render(Harness);
		await phase('signed-in');
		expect(callsTo('/auth/staff-invitations/open')).toHaveLength(0);
		await user().click(screen.getByTestId('staff-invitation-sign-out'));
		await phase('password');
	});

	it('the account is made but the ticket ran out: the sign-in goes on from there', async () => {
		routes['POST /auth/second-step/setup/confirm'] = () => refuse(401, 'EC010');
		render(Harness);
		await makePassword();
		await fireEvent.input(await screen.findByTestId('second-step-code'), {
			target: { value: '123456' }
		});
		await user().click(screen.getByTestId('second-step-submit'));
		await phase('expired');
		expect(screen.getByTestId('staff-invitation-sign-in')).toHaveAttribute('href', '/login');
	});

	it('two presses make one account', async () => {
		render(Harness);
		await phase('password');
		await user().type(screen.getByTestId('staff-invitation-password'), 'a-long-password');
		const submit = screen.getByTestId('staff-invitation-submit');
		await Promise.all([fireEvent.click(submit), fireEvent.click(submit)]);
		await phase('setup');
		expect(callsTo('/auth/staff-invitations/accept')).toHaveLength(1);
	});
});
