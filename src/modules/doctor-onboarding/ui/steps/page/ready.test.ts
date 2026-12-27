import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import type { Component } from 'svelte';
import { goto } from '$app/navigation';
import { page } from '$app/state';
import QueryHarness from '$shared/query/query.harness.svelte';
import type { DoctorOnboardingProgress } from '$modules/doctor-onboarding/api/progress';
import type { DoctorOnboardingScreen } from '$modules/doctor-onboarding/lib/steps';
import { doctorOnboardingProgressSample } from '$modules/doctor-onboarding/lib/onboarding.sample';
import type { OnboardingDraft } from '$modules/doctor-onboarding/ui/draft-host';
import Harness from './onboarding.harness.svelte';
import type { DoctorOnboardingContext } from '../types';

/*
 * Wave 7.2 · screen 150 (`api-contract.md` §Η.3): the doctor whose sign-up the eDoctor team filled in gives the terms' acceptance
 * and the email's code, and writes nothing again. The server is stubbed at `fetch`; made-up facts only.
 */

const PATH = '/doctor/onboarding';
const CODE = `${PATH}/notification-email/verification-code`;
const VERIFY = `${PATH}/notification-email/verify`;

type Call = { method: string; path: string; body: unknown };
let calls: Call[];
let server: DoctorOnboardingProgress;
let answers: Record<string, () => Response>;

const json = (data: unknown, status = 200) =>
	new Response(JSON.stringify({ status: 'success', message: '', data }), { status });
const refusal = (status: number, errorMessage: string) =>
	new Response(JSON.stringify({ errorCode: `EC${status}`, errorMessage }), { status });
const writes = () => calls.filter(({ method }) => method !== 'GET');
const opened = () => vi.mocked(goto).mock.calls.map(([href]) => href);

/** Everything answered by the team, what to turn on too; the doctor's own part missing. */
const filled = (missing: DoctorOnboardingProgress['missing']) =>
	doctorOnboardingProgressSample({
		missing,
		contactEmail: {
			notificationEmailMasked: 'd***r@example.test',
			verified: !missing.includes('CONTACT_EMAIL')
		},
		liability: {
			liabilityInsurance: false,
			liabilityCompany: null,
			liabilityInsuranceExpiresAt: null
		},
		activationIntent: { wantsMarketplace: true, wantsAppointments: true, wantsPayments: false }
	});
/** The server takes a step: what it gave is no longer missing. */
const takes = (section: DoctorOnboardingProgress['missing'][number]) => () => {
	server = {
		...server,
		missing: server.missing.filter((one) => one !== section),
		terms: section === 'TERMS' ? { accepted: true, version: '2026-11' } : server.terms
	};
	return json(server);
};

beforeEach(() => {
	calls = [];
	server = filled(['TERMS']);
	answers = {
		[`POST ${PATH}/liability`]: takes('TERMS'),
		[`POST ${VERIFY}`]: takes('CONTACT_EMAIL'),
		[`POST ${CODE}`]: () => json({ success: true }),
		[`POST ${PATH}/complete`]: () => json({ ...server, state: 'COMPLETED', missing: [] })
	};
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string, init: RequestInit = {}) => {
			const method = init.method ?? 'GET';
			const path = new URL(url).pathname.replace(/^\/api\/v\d+/u, '');
			calls.push({
				method,
				path,
				body: init.body ? JSON.parse(String(init.body)) : undefined
			});
			const answer = answers[`${method} ${path}`];
			if (answer) return answer();
			if (path.startsWith('/content/')) {
				return json({ slug: 'doctor-marketplace-terms', version: '2026-11' });
			}
			return json(path.startsWith(PATH) ? server : {});
		})
	);
	page.state = {};
});
afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

const context: DoctorOnboardingContext = {
	locale: 'el',
	href: (path) => path,
	helpHref: '/help',
	homeHref: '/',
	readCodeFailure: () => 'unknown',
	toPhoneNumber: (typed) => typed,
	showPhoneNumber: (stored) => stored
};
function draw(first: DoctorOnboardingScreen, prepare?: (draft: OnboardingDraft) => void) {
	const propsOf = (name: DoctorOnboardingScreen) => ({
		component: Harness as unknown as Component<never>,
		props: {
			screen: name,
			context,
			onReady: ({ draft }: { draft: OnboardingDraft }) => prepare?.(draft)
		}
	});
	const view = render(QueryHarness, { props: propsOf(first) });
	return (next: DoctorOnboardingScreen) => view.rerender({ props: propsOf(next) } as never);
}
const next = () => screen.getByTestId('doctor-onboarding-next');
const start = async () => {
	const button = await screen.findByTestId('doctor-onboarding-start');
	await waitFor(() => expect(button).not.toBeDisabled());
	return button;
};

describe('the overview', () => {
	it('🔴 says who filled the sign-up in, and its button opens the terms at once', async () => {
		draw('overview');
		await waitFor(() =>
			expect(screen.getByTestId('doctor-onboarding-resume')).toHaveTextContent(
				'Η ομάδα του eDoctor συμπλήρωσε την εγγραφή σας. Δείτε τη και αποδεχθείτε τους όρους.'
			)
		);
		expect(document.body.textContent).not.toContain('από εκεί που μείνατε');
		const button = await start();
		expect(button).toHaveTextContent('Συνέχεια στους όρους');
		await userEvent.click(button);
		expect(opened()).toEqual([`${PATH}/terms`]);
		expect(writes()).toEqual([]);
	});

	it('🔴 with the email not confirmed the code leaves for the address on file, and its page opens', async () => {
		server = filled(['CONTACT_EMAIL', 'TERMS']);
		draw('overview');
		expect(await screen.findByTestId('doctor-onboarding-code-to')).toHaveTextContent(
			'Θα σας στείλουμε κωδικό στο d***r@example.test.'
		);
		const button = await start();
		expect(button).toHaveTextContent('Αποστολή κωδικού');
		await userEvent.click(button);
		await waitFor(() => expect(opened()).toEqual([`${PATH}/email/code`]));
		expect(writes()).toEqual([{ method: 'POST', path: CODE, body: {} }]);
	});

	it('(negative) a code that did not leave says so and opens nothing', async () => {
		server = filled(['CONTACT_EMAIL']);
		answers[`POST ${CODE}`] = () => refusal(500, 'DOCTOR_NOTIFICATION_EMAIL_SEND_FAILED');
		draw('overview');
		await userEvent.click(await start());
		expect(await screen.findByTestId('doctor-onboarding-start-error')).toHaveTextContent(
			'Δεν μπορέσαμε να στείλουμε τον κωδικό.'
		);
		expect(opened()).toEqual([]);
	});

	it('what was filled in can be read from its first page', async () => {
		draw('overview');
		await userEvent.click(await screen.findByTestId('doctor-onboarding-ready-review'));
		expect(opened()).toEqual([`${PATH}/basic`]);
	});
});

describe('the terms, its last step', () => {
	const accept = async () => {
		await waitFor(() => expect(next()).toHaveTextContent('Ολοκλήρωση εγγραφής'));
		expect(next()).toBeDisabled();
		await userEvent.click(screen.getByRole('checkbox'));
		await waitFor(() => expect(next()).not.toBeDisabled());
	};

	it('🔴 one press writes the acceptance and ends the sign-up: no «Πρόσβαση», no call asked for', async () => {
		draw('terms');
		await accept();
		expect(screen.queryByTestId('doctor-onboarding-save-exit')).not.toBeInTheDocument();
		await userEvent.click(next());
		await waitFor(() => expect(opened()).toEqual([`${PATH}/done`]));
		expect(writes().map(({ path }) => path)).toEqual([`${PATH}/liability`, `${PATH}/complete`]);
		expect(writes()[0].body).toMatchObject({ legalAcceptance: expect.anything() });
		expect(writes()[1].body).toEqual({});
	});

	it('🔴 an end that failed after the acceptance stays here, still the last step, and a second press ends it', async () => {
		const ends = answers[`POST ${PATH}/complete`];
		answers[`POST ${PATH}/complete`] = () => refusal(500, 'INTERNAL');
		draw('terms');
		await accept();
		await userEvent.click(next());
		expect(await screen.findByTestId('doctor-onboarding-save-error')).toBeInTheDocument();
		await waitFor(() => expect(next()).not.toBeDisabled());
		expect(next()).toHaveTextContent('Ολοκλήρωση εγγραφής');
		expect(opened()).toEqual([]);
		answers[`POST ${PATH}/complete`] = ends;
		await userEvent.click(next());
		await waitFor(() => expect(opened()).toEqual([`${PATH}/done`]));
	});

	it('a section that went missing meanwhile opens its own step', async () => {
		answers[`POST ${PATH}/complete`] = () => {
			server = { ...server, missing: ['OFFICE_PHONE'] };
			return refusal(422, 'DOCTOR_ONBOARDING_INCOMPLETE: OFFICE_PHONE');
		};
		draw('terms');
		await accept();
		await userEvent.click(next());
		await waitFor(() => expect(opened()).toEqual([`${PATH}/office`]));
	});

	it('🔴 «Πρόσβαση» opened from a link gives its place to the terms', async () => {
		draw('access');
		await waitFor(() => expect([...new Set(opened())]).toEqual([`${PATH}/terms`]));
	});

	it('🔴 (negative) the doctor’s own sign-up goes on to «Πρόσβαση»: what to turn on is not answered', async () => {
		server = { ...filled(['TERMS', 'ACTIVATION_INTENT']), activationIntent: null };
		draw('terms');
		await userEvent.click(await screen.findByRole('checkbox'));
		await waitFor(() => expect(next()).not.toBeDisabled());
		expect(next()).toHaveTextContent('Επόμενο');
		await userEvent.click(next());
		await waitFor(() => expect(opened()).toEqual([`${PATH}/access`]));
		expect(writes().map(({ path }) => path)).toEqual([`${PATH}/liability`]);
	});

	it('(negative) whoever answered the call of 42 in this tab goes back to it, and the answer is sent there', async () => {
		draw('terms', (draft) => draft.update('salesContact', { salesContactPhone: '6912345678' }));
		await userEvent.click(await screen.findByRole('checkbox'));
		await waitFor(() => expect(next()).toHaveTextContent('Επόμενο'));
		await userEvent.click(next());
		await waitFor(() => expect(opened()).toEqual([`${PATH}/access`]));
	});
});

describe('the email’s code', () => {
	const type = async () => {
		await userEvent.type(await screen.findByTestId('doctor-onboarding-code-input'), '123456');
		await waitFor(() => expect(next()).not.toBeDisabled());
		await userEvent.click(next());
	};

	it('🔴 is enough: the address is not typed again, and the terms come next', async () => {
		server = filled(['CONTACT_EMAIL', 'TERMS']);
		draw('email-code');
		await type();
		await waitFor(() => expect(opened()).toEqual([`${PATH}/terms`]));
		expect(writes()).toEqual([{ method: 'POST', path: VERIFY, body: { code: '123456' } }]);
	});

	it('🔴 with the terms accepted already the terms’ page still ends the sign-up', async () => {
		server = { ...filled(['CONTACT_EMAIL']), terms: { accepted: true, version: '2026-11' } };
		const go = draw('email-code');
		await type();
		await waitFor(() => expect(opened()).toEqual([`${PATH}/terms`]));
		await go('terms');
		await waitFor(() => expect(next()).toHaveTextContent('Ολοκλήρωση εγγραφής'));
		await waitFor(() => expect(next()).not.toBeDisabled());
	});

	it('a wrong address is changed on its own page, where the one on file may also stay', async () => {
		server = filled(['CONTACT_EMAIL', 'TERMS']);
		const go = draw('email-code');
		await userEvent.click(await screen.findByTestId('doctor-onboarding-code-change'));
		expect(opened()).toEqual([`${PATH}/email`]);
		await go('email');
		await waitFor(() => expect(next()).not.toBeDisabled());
		await userEvent.click(next());
		await waitFor(() => expect(opened()).toEqual([`${PATH}/email`, `${PATH}/email/code`]));
		expect(writes()).toEqual([{ method: 'POST', path: CODE, body: {} }]);
	});

	it('🔴 a verified address leaves the draft without its page being opened again', async () => {
		server = { ...filled(['CONTACT_EMAIL', 'PROFESSIONAL']), activationIntent: null };
		draw('email-code', (draft) =>
			draft.update('contactEmail', { notificationEmail: 'dr@example.test' })
		);
		await type();
		await waitFor(() => expect(opened()).toEqual([`${PATH}/specialty`]));
		await new Promise((done) => setTimeout(done, 20));
		expect(opened()).toEqual([`${PATH}/specialty`]);
	});
});
