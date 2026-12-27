import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterNavigate, goto } from '$app/navigation';
import { page } from '$app/state';
import { knownAccountStorageKey, staffDeviceStorageKey } from '$shared/config/env';
import Harness from './host.harness.svelte';

/* Wave 7.1 · screen 140: a member of the eDoctor team in the ONE sign-in of the site (`140-web-contract.md` §1, §2). */

type Reply = { status: number; body?: unknown };
type Route = (body: Record<string, unknown>) => Reply;

const TICKET = 'T'.repeat(48);
const SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
const CODES = [
	'4F7K-2QXM',
	'H9TD-8WRA',
	'P3VN-6JYC',
	'X8LB-5GEK',
	'R2MW-9DTF',
	'C6QH-3NPZ',
	'Y7KA-4VXS',
	'T5JG-7BLR'
];
const ok = (data: unknown): Reply => ({ status: 200, body: { status: 'success', data } });
const refuse = (status: number, errorCode?: string, details?: Record<string, number>): Reply => ({
	status,
	body: { errorCode, details }
});

let account: 'guest' | 'staff' | 'doctor' | 'patient' | 'new';
/** What else the team's account is (audit M4): the profiles it had before the role, or got beside it. */
let also: { patient: boolean; doctor: boolean };
let routes: Record<string, Route>;
let calls: { method: string; path: string; search: string; body: Record<string, unknown> }[];

const secondStep = (state: 'code' | 'setup') =>
	ok({
		outcome: 'second-step-required',
		tenantUser: null,
		registrationTicket: null,
		secondStep: { ticket: TICKET, state, expiresInSeconds: 900 }
	});
const signInAs = (who: typeof account, data: unknown): Route => {
	return () => {
		account = who;
		return ok(data);
	};
};

function serve() {
	routes = {
		'GET /patient/me': () => {
			if (account === 'guest') return refuse(401, 'EC401');
			const hasProfile = account === 'patient' || (account === 'staff' && also.patient);
			return ok(hasProfile ? { id: 'p', firstName: 'Μαρία', tenantUserId: 'account-1' } : null);
		},
		'GET /doctor/profile/base': () =>
			account === 'doctor' || (account === 'staff' && also.doctor)
				? ok({ doctorId: 'doctor-1' })
				: refuse(account === 'staff' ? 422 : 403),
		'GET /auth/staff/me': () =>
			account === 'staff'
				? ok({
						tenantUserId: 'staff-1',
						role: 'ADMIN',
						firstName: 'Ελένη',
						lastName: 'Παππά',
						loginEmailMasked: 'e***i@example.gr',
						session: { idleSeconds: 1800, endsAt: null }
					})
				: refuse(403, 'EC403'),
		'POST /auth/access/start': () => ok({ success: true, channel: 'email' }),
		'POST /auth/access/verify': () => secondStep('code'),
		'POST /auth/login': () => secondStep('code'),
		'POST /auth/second-step/verify': signInAs('staff', { tenantUser: { id: 'staff-1' } }),
		'POST /auth/second-step/recovery': signInAs('staff', {
			tenantUser: { id: 'staff-1' },
			recoveryCodesLeft: 7
		}),
		'POST /auth/second-step/setup/start': () =>
			ok({
				secret: SECRET,
				otpauthUri: `otpauth://totp/eDoctor:x%40example.gr?secret=${SECRET}&issuer=eDoctor`
			}),
		'POST /auth/second-step/setup/confirm': signInAs('staff', {
			tenantUser: { id: 'staff-1' },
			recoveryCodes: CODES
		}),
		'POST /auth/logout': signInAs('guest', { revokedCount: 1 })
	};
	calls = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
			const url = new URL(String(input));
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const method = init.method ?? 'GET';
			const body = init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
			calls.push({ method, path, search: url.search, body });
			const reply = routes[`${method} ${path}`]?.(body) ?? refuse(404);
			if (reply.status === 0) throw new TypeError('Failed to fetch');
			return new Response(JSON.stringify(reply.body ?? {}), { status: reply.status });
		})
	);
}

const callsTo = (path: string) => calls.filter((call) => call.path === path);
const user = () => userEvent.setup({ delay: null });
const settle = () => new Promise((done) => setTimeout(done, 0));
const status = (value: string) =>
	waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent(value));

async function reachSecondStep(email = 'eleni@example.gr') {
	const onSignedIn = vi.fn();
	render(Harness, { props: { onSignedIn } });
	await status('guest');
	await user().click(screen.getByTestId('ask'));
	const entry = await screen.findByTestId('auth-step-entry');
	await user().type(within(entry).getByTestId('auth-identifier'), email);
	await user().click(screen.getByTestId('auth-continue'));
	await fireEvent.input(await screen.findByTestId('auth-code'), { target: { value: '111111' } });
	await user().click(screen.getByTestId('auth-verify'));
	return onSignedIn;
}

async function typeEmailCode(code = '111111') {
	await fireEvent.input(await screen.findByTestId('auth-code'), { target: { value: code } });
	await user().click(screen.getByTestId('auth-verify'));
}

const typeDigits = async (code = '123456') =>
	fireEvent.input(await screen.findByTestId('second-step-code'), { target: { value: code } });

beforeEach(() => {
	account = 'guest';
	also = { patient: false, doctor: false };
	serve();
});

afterEach(() => {
	vi.unstubAllGlobals();
	window.localStorage.clear();
	window.sessionStorage.clear();
	(page as { url: typeof page.url }).url = new URL('http://localhost/');
});

describe('who of the team is here (§2)', () => {
	it('a member of the team is `staff`: no member of the site, no owed profile, nothing of a patient', async () => {
		account = 'staff';
		render(Harness);
		await status('staff');
		await settle();
		expect(screen.queryByTestId('auth-dialog')).not.toBeInTheDocument();
		expect(screen.getByTestId('member-facts')).toHaveTextContent('null');
		expect(window.localStorage.getItem(knownAccountStorageKey)).toBeNull();
	});

	it('on a browser where the member signed in, the team’s question goes first and the doctor’s is never asked', async () => {
		account = 'staff';
		window.localStorage.setItem(staffDeviceStorageKey, '1');
		render(Harness);
		await status('staff');
		await settle();
		expect(calls.map((call) => call.path)).toEqual(['/patient/me', '/auth/staff/me']);
	});

	it('🔴 a patient’s page load asks exactly what it asked before', async () => {
		account = 'patient';
		render(Harness);
		await status('member');
		await settle();
		expect(calls.map((call) => call.path)).toEqual(['/patient/me']);
	});

	it('🔴 a doctor’s page load (no patient’s profile) asks exactly what it asked before', async () => {
		account = 'doctor';
		render(Harness);
		await status('member');
		await settle();
		expect(calls.map((call) => call.path)).toEqual(['/patient/me', '/doctor/profile/base']);
	});

	it('a doctor on a browser a member of the team used: `403`, the mark goes, and it is a doctor’s page', async () => {
		account = 'doctor';
		window.localStorage.setItem(staffDeviceStorageKey, '1');
		render(Harness);
		await status('member');
		await waitFor(() => expect(callsTo('/doctor/profile/base')).toHaveLength(1));
		expect(window.localStorage.getItem(staffDeviceStorageKey)).toBeNull();
		expect(screen.queryByTestId('auth-dialog')).not.toBeInTheDocument();
	});

	it('a new patient still owes the profile, once the server said «not of the team»', async () => {
		account = 'new';
		render(Harness);
		expect(await screen.findByTestId('auth-step-onboarding')).toBeInTheDocument();
		expect(callsTo('/auth/staff/me').length).toBeGreaterThan(0);
	});

	it('m14: a doctor’s page waits for nobody: a member at once, before the doctor’s own read has answered', async () => {
		account = 'doctor';
		let answerDoctor: ((reply: Response) => void) | undefined;
		const fetchMock = vi.mocked(fetch);
		const served = fetchMock.getMockImplementation() as typeof fetch;
		fetchMock.mockImplementation((input, init) =>
			String(input).includes('/doctor/profile/base')
				? new Promise<Response>((resolve) => (answerDoctor = resolve))
				: served(input, init)
		);
		render(Harness);
		await status('member');
		await waitFor(() => expect(answerDoctor).toBeDefined());
		expect(screen.getByTestId('status')).toHaveTextContent('member');
		answerDoctor?.(new Response(JSON.stringify({ data: { doctorId: 'doctor-1' } })));
		await settle();
		expect(screen.getByTestId('status')).toHaveTextContent('member');
		expect(callsTo('/auth/staff/me')).toHaveLength(0);
	});

	it('🔴 a member signs out and a patient signs in on the same page: a patient’s page, with nothing of the team’s', async () => {
		account = 'staff';
		window.localStorage.setItem(staffDeviceStorageKey, '1');
		render(Harness);
		await status('staff');
		await user().click(screen.getByTestId('sign-out'));
		await status('guest');
		const asked = callsTo('/auth/staff/me').length;
		account = 'patient';
		await user().click(screen.getByTestId('reread'));
		await status('member');
		await settle();
		expect(screen.getByTestId('member-facts')).toHaveTextContent('Μαρία');
		expect(callsTo('/auth/staff/me')).toHaveLength(asked);
	});

	it('a patient who signs in by a code on a browser a member of the team left: the mark goes, and nothing new is asked', async () => {
		window.localStorage.setItem(staffDeviceStorageKey, '1');
		routes['POST /auth/access/verify'] = signInAs('patient', {
			outcome: 'signed-in',
			tenantUser: { id: 'u' },
			registrationTicket: null
		});
		await reachSecondStep('maria@example.gr');
		await status('member');
		await settle();
		expect(callsTo('/auth/staff/me')).toHaveLength(0);
		expect(window.localStorage.getItem(staffDeviceStorageKey)).toBeNull();
	});

	it('(negative) an outage of the team’s answer opens nothing and closes nothing: the session is not known yet', async () => {
		account = 'staff';
		window.localStorage.setItem(staffDeviceStorageKey, '1');
		routes['GET /auth/staff/me'] = () => refuse(503);
		render(Harness);
		await waitFor(() => expect(callsTo('/auth/staff/me').length).toBeGreaterThan(0));
		await settle();
		await settle();
		expect(screen.getByTestId('status')).toHaveTextContent('unknown');
		expect(screen.queryByTestId('auth-dialog')).not.toBeInTheDocument();
		routes['GET /auth/staff/me'] = () =>
			ok({ tenantUserId: 'staff-1', role: 'SUPPORT', firstName: null, lastName: null });
		await user().click(screen.getByTestId('reread'));
		await status('staff');
	});

	it('a session the server ended between the two answers is a guest’s', async () => {
		account = 'staff';
		routes['GET /auth/staff/me'] = () => refuse(401, 'EC401');
		render(Harness);
		await status('guest');
		expect(screen.queryByTestId('auth-dialog')).not.toBeInTheDocument();
	});

	it('a sign-out takes what the page kept of the member, and the browser’s mark', async () => {
		account = 'staff';
		render(Harness);
		await status('staff');
		await waitFor(() => expect(window.localStorage.getItem(staffDeviceStorageKey)).toBe('1'));
		await user().click(screen.getByTestId('sign-out'));
		await status('guest');
		expect(window.localStorage.getItem(staffDeviceStorageKey)).toBeNull();
		expect(screen.getByTestId('forgotten')).toHaveTextContent('1');
	});
});

describe.each([
	['a patient', { patient: true, doctor: false }],
	['a doctor', { patient: false, doctor: true }],
	['a patient and a doctor', { patient: true, doctor: true }]
])('🔴 audit M4: the team’s role wins — a member who is also %s', (_, profiles) => {
	beforeEach(() => {
		also = { ...profiles };
	});

	/** Never a member of the site on the way: nobody is greeted later, nothing of a patient or a doctor is asked. */
	function expectTeamAlone() {
		expect(screen.getByTestId('member-facts')).toHaveTextContent('null');
		expect(callsTo('/doctor/profile/base')).toHaveLength(0);
		expect(window.localStorage.getItem(knownAccountStorageKey)).toBeNull();
		expect(window.localStorage.getItem(staffDeviceStorageKey)).toBe('1');
	}

	it('after the second step: `staff`, the backoffice, and the patient’s action dropped', async () => {
		const onSignedIn = await reachSecondStep();
		await typeDigits();
		await user().click(screen.getByTestId('second-step-submit'));
		await status('staff');
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/backoffice'));
		expect(onSignedIn).not.toHaveBeenCalled();
		expectTeamAlone();
	});

	it('after a reload: the team’s answer goes first, and the session is not known until it is here', async () => {
		account = 'staff';
		window.localStorage.setItem(staffDeviceStorageKey, '1');
		const team = routes['GET /auth/staff/me'];
		routes['GET /auth/staff/me'] = () => refuse(503);
		render(Harness);
		await waitFor(() => expect(callsTo('/auth/staff/me')).toHaveLength(1));
		await settle();
		expect(screen.getByTestId('status')).toHaveTextContent('unknown');
		routes['GET /auth/staff/me'] = team;
		await user().click(screen.getByTestId('reread'));
		await status('staff');
		expectTeamAlone();
	});

	it('in a second tab that was open as a guest’s: the next read finds the member', async () => {
		render(Harness);
		await status('guest');
		account = 'staff';
		window.localStorage.setItem(staffDeviceStorageKey, '1');
		await user().click(screen.getByTestId('reread'));
		await status('staff');
		expectTeamAlone();
	});

	it('on a browser that lost the mark: a page of the backoffice asks, and the mark is back', async () => {
		account = 'staff';
		(page as { url: typeof page.url }).url = new URL('http://localhost/en/backoffice/team');
		render(Harness);
		await status('staff');
		await waitFor(() => expect(window.localStorage.getItem(staffDeviceStorageKey)).toBe('1'));
		expect(screen.getByTestId('member-facts')).toHaveTextContent('null');
	});

	it('a heart opens the notice, as for every member', async () => {
		account = 'staff';
		window.localStorage.setItem(staffDeviceStorageKey, '1');
		render(Harness);
		await status('staff');
		await user().click(screen.getByTestId('ask'));
		expect(await screen.findByTestId('auth-step-staff-account')).toBeInTheDocument();
	});
});

describe('a page of the backoffice opened by somebody else (audit M4)', () => {
	it.each(['patient', 'doctor'] as const)(
		'a %s stays a member: one question there, no mark',
		async (who) => {
			account = who;
			(page as { url: typeof page.url }).url = new URL('http://localhost/backoffice');
			render(Harness);
			await status('member');
			expect(callsTo('/auth/staff/me')).toHaveLength(1);
			expect(window.localStorage.getItem(staffDeviceStorageKey)).toBeNull();
			expect(screen.queryByTestId('auth-dialog')).not.toBeInTheDocument();
		}
	);
});

describe('the second step in the window (§1)', () => {
	it('the email’s code leads to the phone’s six digits, and they open the backoffice; the patient’s action is dropped', async () => {
		const onSignedIn = await reachSecondStep();
		expect(await screen.findByText('Κωδικός από το κινητό')).toBeInTheDocument();
		expect(callsTo('/auth/access/verify')[0].body).toMatchObject({ supportsSecondStep: true });
		expect(screen.getByTestId('second-step-submit')).toBeDisabled();
		await typeDigits();
		await user().click(screen.getByTestId('second-step-submit'));
		await status('staff');
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/backoffice'));
		expect(callsTo('/auth/second-step/verify')[0].body).toEqual({ ticket: TICKET, code: '123456' });
		await waitFor(() => expect(screen.queryByTestId('auth-dialog')).not.toBeInTheDocument());
		expect(onSignedIn).not.toHaveBeenCalled();
		expect(window.localStorage.getItem(knownAccountStorageKey)).toBeNull();
	});

	it('the password leads there too, with the field the server asks for', async () => {
		render(Harness);
		await status('guest');
		await user().click(screen.getByTestId('ask'));
		const entry = await screen.findByTestId('auth-step-entry');
		await user().type(within(entry).getByTestId('auth-identifier'), 'eleni@example.gr');
		await user().click(screen.getByTestId('auth-continue'));
		await user().click(await screen.findByTestId('auth-try-another-way'));
		await user().click(await screen.findByTestId('auth-use-password'));
		await user().type(await screen.findByTestId('auth-password'), 'long-enough-password');
		await user().click(screen.getByTestId('auth-password-submit'));
		expect(await screen.findByTestId('auth-step-second-step')).toBeInTheDocument();
		expect(callsTo('/auth/login')[0].body).toMatchObject({ supportsSecondStep: true });
		// «‹» goes to the first step: what led here has been used. The same email comes back with no new code.
		await user().click(screen.getByTestId('auth-back'));
		await user().click(
			within(await screen.findByTestId('auth-step-entry')).getByTestId('auth-continue')
		);
		expect(await screen.findByTestId('auth-step-second-step')).toBeInTheDocument();
		expect(callsTo('/auth/access/start')).toHaveLength(1);
	});

	it('🔴 audit m2: a right password of a member with no phone goes back to the email’s code, says why in a neutral line, and that code goes on to the phone', async () => {
		routes['POST /auth/login'] = () => refuse(401, 'SECOND_STEP_NEEDS_EMAIL_CODE');
		routes['POST /auth/access/verify'] = () => secondStep('setup');
		render(Harness);
		await status('guest');
		await user().click(screen.getByTestId('ask'));
		const entry = await screen.findByTestId('auth-step-entry');
		await user().type(within(entry).getByTestId('auth-identifier'), 'eleni@example.gr');
		await user().click(screen.getByTestId('auth-continue'));
		// (negative) The code's step as everybody sees it says nothing of the kind.
		expect(await screen.findByTestId('auth-step-otp')).toBeInTheDocument();
		expect(screen.queryByTestId('auth-code-reason')).not.toBeInTheDocument();
		await user().click(screen.getByTestId('auth-try-another-way'));
		await user().click(await screen.findByTestId('auth-use-password'));
		await user().type(await screen.findByTestId('auth-password'), 'long-enough-password');
		await user().click(screen.getByTestId('auth-password-submit'));
		const reason = await screen.findByTestId('auth-code-reason');
		expect(reason).toHaveTextContent(
			'Για να συνδέσετε κινητό, γράψτε τον κωδικό που στείλαμε στο email σας.'
		);
		// Neutral: no error on the step, no red field.
		const otp = screen.getByTestId('auth-step-otp');
		expect(within(otp).queryByTestId('auth-error')).not.toBeInTheDocument();
		expect(within(otp).getByTestId('auth-code')).not.toHaveAttribute('aria-invalid');
		expect(reason).not.toHaveClass('text-danger-text');
		// No second code was asked, and nobody is signed in.
		expect(callsTo('/auth/access/start')).toHaveLength(1);
		expect(screen.getByTestId('status')).toHaveTextContent('guest');
		// A code that ran out: today's words, with «Αποστολή νέου κωδικού» there.
		const verify = routes['POST /auth/access/verify'];
		routes['POST /auth/access/verify'] = () => refuse(401, 'EC009');
		await typeEmailCode();
		expect(await within(otp).findByTestId('auth-error')).toHaveTextContent(
			'Ο κωδικός έληξε. Ζητήστε νέο κωδικό.'
		);
		expect(within(otp).getByTestId('auth-resend')).toBeInTheDocument();
		routes['POST /auth/access/verify'] = verify;
		await typeEmailCode();
		expect(await screen.findByTestId('auth-step-second-step-setup')).toBeInTheDocument();
	});

	it('🔴 the ticket and the codes are in no storage and in no address', async () => {
		await reachSecondStep();
		await typeDigits();
		const kept = JSON.stringify([{ ...window.localStorage }, { ...window.sessionStorage }]);
		expect(kept).not.toContain(TICKET);
		expect(window.location.href).not.toContain(TICKET);
		expect(calls.every((call) => !call.search.includes(TICKET))).toBe(true);
	});

	it('a wrong code says so and empties the field; no network says so and keeps it', async () => {
		await reachSecondStep();
		routes['POST /auth/second-step/verify'] = () => refuse(401, 'EC011', { attemptsLeft: 4 });
		await typeDigits();
		await user().click(screen.getByTestId('second-step-submit'));
		expect(await screen.findByTestId('second-step-code-error')).toHaveTextContent(
			'Ο κωδικός δεν είναι σωστός. Περιμένετε να αλλάξει και γράψτε τον καινούργιο.'
		);
		expect(screen.getByTestId('second-step-code')).toHaveValue('');
		routes['POST /auth/second-step/verify'] = () => refuse(0);
		await typeDigits('654321');
		await user().click(screen.getByTestId('second-step-submit'));
		await waitFor(() =>
			expect(screen.getByTestId('second-step-code-error')).toHaveTextContent(
				'Ελέγξτε το internet σας'
			)
		);
		expect(screen.getByTestId('second-step-code')).toHaveValue('654321');
		expect(screen.getByTestId('status')).toHaveTextContent('guest');
	});

	it('five wrong answers: the lock, with the minutes the server says', async () => {
		await reachSecondStep();
		routes['POST /auth/second-step/verify'] = () =>
			refuse(403, 'USER_LOCKED', { retryAfterSeconds: 840 });
		await typeDigits();
		await user().click(screen.getByTestId('second-step-submit'));
		expect(await screen.findByTestId('second-step-locked')).toHaveTextContent(
			'Δοκιμάστε ξανά σε 14 λεπτά. Αν δεν ήσασταν εσείς, ενημερώστε έναν admin.'
		);
		expect(screen.queryByTestId('second-step-submit')).not.toBeInTheDocument();
	});

	it('a ticket that is over: the first step, with «Η σύνδεση άργησε. Ξεκινήστε ξανά.»', async () => {
		await reachSecondStep();
		routes['POST /auth/second-step/verify'] = () => refuse(401, 'EC010');
		await typeDigits();
		await user().click(screen.getByTestId('second-step-submit'));
		const entry = await screen.findByTestId('auth-step-entry');
		expect(within(entry).getByTestId('auth-error')).toHaveTextContent(
			'Η σύνδεση άργησε. Ξεκινήστε ξανά.'
		);
		expect(within(entry).getByTestId('auth-identifier')).toHaveValue('eleni@example.gr');
	});

	it('one press, one request, however fast the second one comes', async () => {
		await reachSecondStep();
		await typeDigits();
		const submit = screen.getByTestId('second-step-submit');
		await Promise.all([fireEvent.click(submit), fireEvent.click(submit)]);
		await status('staff');
		expect(callsTo('/auth/second-step/verify')).toHaveLength(1);
	});

	it('without the phone: a recovery code, typed any way; a wrong one says so; without those, an admin', async () => {
		await reachSecondStep();
		await user().click(await screen.findByTestId('second-step-no-phone'));
		const field = await screen.findByTestId('second-step-recovery');
		await user().type(field, '4f7k');
		await user().click(screen.getByTestId('second-step-recovery-submit'));
		expect(await screen.findByTestId('second-step-recovery-error')).toHaveTextContent('4F7K-2QXM');
		expect(callsTo('/auth/second-step/recovery')).toHaveLength(0);
		routes['POST /auth/second-step/recovery'] = () => refuse(401, 'EC011', { attemptsLeft: 3 });
		await user().type(field, '2qxm');
		await user().click(screen.getByTestId('second-step-recovery-submit'));
		await waitFor(() =>
			expect(screen.getByTestId('second-step-recovery-error')).toHaveTextContent(
				'Ο κωδικός δεν είναι σωστός ή έχει ήδη χρησιμοποιηθεί.'
			)
		);
		expect(callsTo('/auth/second-step/recovery')[0].body).toEqual({
			ticket: TICKET,
			recoveryCode: '4F7K-2QXM'
		});
		await user().click(screen.getByTestId('second-step-recovery-none'));
		expect(await screen.findByText('Μιλήστε με έναν admin')).toBeInTheDocument();
		await user().click(screen.getByTestId('second-step-help-back'));
		expect(await screen.findByTestId('auth-step-entry')).toBeInTheDocument();
	});

	it('a recovery code opens the backoffice', async () => {
		await reachSecondStep();
		await user().click(await screen.findByTestId('second-step-no-phone'));
		await user().type(await screen.findByTestId('second-step-recovery'), 'H9TD-8WRA');
		await user().click(screen.getByTestId('second-step-recovery-submit'));
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/backoffice'));
	});

	it('a member with no phone yet: the QR and its key, the digits, the eight codes with no way past them', async () => {
		routes['POST /auth/access/verify'] = () => secondStep('setup');
		await reachSecondStep();
		expect(await screen.findByTestId('second-step-qr')).toBeInTheDocument();
		expect(screen.getByTestId('second-step-key')).toHaveTextContent(
			'JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP'
		);
		await typeDigits();
		await user().click(screen.getByTestId('second-step-submit'));
		const codes = await screen.findByTestId('auth-step-second-step-codes');
		await status('staff');
		for (const code of CODES) expect(await within(codes).findByText(code)).toBeInTheDocument();
		expect(screen.queryByTestId('auth-close')).not.toBeInTheDocument();
		expect(screen.queryByTestId('auth-back')).not.toBeInTheDocument();
		await fireEvent.keyDown(screen.getByTestId('auth-dialog'), { key: 'Escape' });
		// Another page under them (the browser's «back») does not take them either.
		const navigated = vi.mocked(afterNavigate).mock.calls.at(-1)?.[0] as (nav: unknown) => void;
		navigated({
			type: 'popstate',
			from: { url: new URL('http://localhost/a') },
			to: { url: new URL('http://localhost/b') }
		});
		await settle();
		expect(screen.getByTestId('auth-dialog')).toHaveAttribute('data-state', 'open');
		expect(goto).not.toHaveBeenCalled();
		expect(screen.getByTestId('second-step-codes-done')).toBeDisabled();
		await user().click(screen.getByTestId('second-step-codes-kept'));
		await user().click(screen.getByTestId('second-step-codes-done'));
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/backoffice'));
	});

	it('a QR that did not load says so, with «Δοκιμάστε ξανά»', async () => {
		routes['POST /auth/access/verify'] = () => secondStep('setup');
		const start = routes['POST /auth/second-step/setup/start'];
		routes['POST /auth/second-step/setup/start'] = () => refuse(0);
		await reachSecondStep();
		expect(await screen.findByTestId('second-step-phone-failed')).toBeInTheDocument();
		expect(screen.queryByTestId('second-step-submit')).not.toBeInTheDocument();
		routes['POST /auth/second-step/setup/start'] = start;
		await user().click(screen.getByTestId('second-step-phone-retry'));
		expect(await screen.findByTestId('second-step-qr')).toBeInTheDocument();
	});

	it('a session that ended on a page of the backoffice: the member signs in over it and stays there', async () => {
		(page as { url: typeof page.url }).url = new URL('http://localhost/backoffice/team');
		await reachSecondStep();
		await typeDigits();
		await user().click(screen.getByTestId('second-step-submit'));
		await status('staff');
		await waitFor(() => expect(screen.queryByTestId('auth-dialog')).not.toBeInTheDocument());
		expect(goto).not.toHaveBeenCalled();
	});
});

describe('what only a patient does, asked by the team’s account (§2)', () => {
	it('no sign-in again and again: the notice, and «Αποσύνδεση» brings the first step for another email', async () => {
		account = 'staff';
		const onSignedIn = vi.fn();
		render(Harness, { props: { onSignedIn } });
		await status('staff');
		await user().click(screen.getByTestId('ask'));
		const notice = await screen.findByTestId('auth-step-staff-account');
		expect(notice).toHaveTextContent(
			/Ο λογαριασμός της ομάδας δεν κλείνει ραντεβού\.\s*Συνδεθείτε με άλλο email\./u
		);
		expect(onSignedIn).not.toHaveBeenCalled();
		await user().click(within(notice).getByTestId('auth-staff-sign-out'));
		await status('guest');
		expect(await screen.findByTestId('auth-step-entry')).toBeInTheDocument();
		expect(goto).not.toHaveBeenCalled();
	});

	it('«×» closes it and the member stays signed in', async () => {
		account = 'staff';
		render(Harness);
		await status('staff');
		await user().click(screen.getByTestId('ask'));
		await screen.findByTestId('auth-step-staff-account');
		await user().click(screen.getByTestId('auth-close'));
		await waitFor(() => expect(screen.queryByTestId('auth-dialog')).not.toBeInTheDocument());
		expect(screen.getByTestId('status')).toHaveTextContent('staff');
	});
});
