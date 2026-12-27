import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { beforeNavigate, goto } from '$app/navigation';
import { page as appPage } from '$app/state';
import { forgetStaffSession } from '$modules/backoffice/api/client';
import {
	sampleAccountId,
	sampleDoctorCard,
	sampleDoctorId
} from '$modules/backoffice/api/doctors/doctors.sample';
import type { DoctorOnboardingProgress } from '$modules/doctor-onboarding/api/progress';
import { doctorOnboardingProgressSample } from '$modules/doctor-onboarding/lib/onboarding.sample';
import type { DoctorOnboardingScreen } from '$modules/doctor-onboarding/lib/steps';
import Harness from './screen.harness.svelte';

/*
 * Wave 7.2 · screen 150 (`api-contract.md` §Η.3, §Η.4): the doctor's own sign-up walked by the team. The server is stubbed at
 * `fetch`: the card, the sign-up's progress and its writes; made-up people only.
 */

const BASE = `/backoffice/doctors/${sampleDoctorId(1)}`;
const TERMS =
	'Τους όρους τους αποδέχεται ο γιατρός. Θα πάρει email για να τους δει και να τους αποδεχθεί.';

type Call = { method: string; path: string; account: string | undefined; body: unknown };
let calls: Call[] = [];
let progress: DoctorOnboardingProgress;
let answers: Record<string, () => Response>;

const json = (data: unknown, status = 200) =>
	new Response(JSON.stringify({ status: 'success', message: '', data }), { status });
const refusal = (status: number, errorMessage: string, details?: unknown) =>
	new Response(JSON.stringify({ errorCode: `EC${status}`, errorMessage, details }), { status });

/** Everything filled in but what only the doctor gives. */
const filled = (patch: Partial<DoctorOnboardingProgress> = {}) =>
	doctorOnboardingProgressSample({
		missing: ['TERMS'],
		activationIntent: { wantsMarketplace: true, wantsAppointments: false, wantsPayments: false },
		...patch
	});
const writes = () => calls.filter(({ method }) => method !== 'GET');

beforeEach(() => {
	forgetStaffSession();
	calls = [];
	answers = {};
	progress = filled();
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string, init: RequestInit = {}) => {
			const path = new URL(input).pathname.replace(/^.*\/api\/v1/u, '');
			const method = init.method ?? 'GET';
			calls.push({
				method,
				path,
				account: (init.headers as Record<string, string>)['X-Doctor-Account'],
				body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined
			});
			const planted = answers[`${method} ${path}`];
			if (planted) return planted();
			if (path === '/auth/staff/me') return json({});
			if (path.startsWith('/doctor/backoffice/doctors/')) {
				return json(sampleDoctorCard(1, { completedAt: null, approval: 'incomplete' }));
			}
			return path.startsWith('/doctor/onboarding') ? json(progress) : json(null, 404);
		})
	);
});
afterEach(async () => {
	cleanup();
	await new Promise((done) => setTimeout(done, 5));
	appPage.state = {};
	appPage.url = new URL('http://localhost/');
	vi.unstubAllGlobals();
});

function open(step: DoctorOnboardingScreen, lang = '') {
	appPage.url = new URL(`http://localhost${lang}${BASE}/registration`);
	const client = new QueryClient({
		defaultOptions: { queries: { retryDelay: 0, gcTime: Infinity } }
	});
	return render(Harness, {
		props: { client, data: { doctorId: sampleDoctorId(1), screen: step } }
	});
}
const opened = () => vi.mocked(goto).mock.calls.map(([href]) => href);

describe('the last step, «Ασφάλιση και όροι»', () => {
	it('🔴 says who accepts the terms, has no box for it, and sends the sign-up to the doctor', async () => {
		answers['POST /doctor/onboarding/complete'] = () =>
			json({ state: 'waiting-for-doctor', missing: ['TERMS'] });
		open('terms');
		expect(await screen.findByText(TERMS)).toBeInTheDocument();
		expect(screen.queryByTestId('doctor-onboarding-terms-accept')).not.toBeInTheDocument();
		await userEvent.click(screen.getByText('Όχι'));
		const send = screen.getByTestId('doctor-onboarding-next');
		expect(send).toHaveTextContent('Αποστολή στον γιατρό');
		await userEvent.click(send);
		await waitFor(() => expect(opened()).toEqual([`${BASE}/registration/done`]));
		expect(writes().map(({ path, account }) => [path, account])).toEqual([
			['/doctor/onboarding/liability', sampleAccountId(1)],
			['/doctor/onboarding/complete', sampleAccountId(1)]
		]);
		expect(writes()[0].body).not.toHaveProperty('legalAcceptance');
		expect(calls.filter(({ path }) => path.includes('/content/'))).toEqual([]);
	});

	it('an email sent a moment ago says when the next may leave, and nothing typed is lost', async () => {
		answers['POST /doctor/onboarding/complete'] = () =>
			refusal(409, 'ALREADY_SENT', { retryAt: '2026-12-26T13:20:00.000Z' });
		open('terms');
		await userEvent.click(await screen.findByText('Όχι'));
		await userEvent.click(screen.getByTestId('doctor-onboarding-next'));
		expect(await screen.findByTestId('doctor-onboarding-hand-over-error')).toHaveTextContent(
			'Μπορείτε να το ξαναστείλετε μετά τις 15:20.'
		);
		expect(opened()).toEqual([]);
	});

	it('with the terms accepted and the email confirmed the team ends the sign-up itself', async () => {
		progress = filled({ missing: ['LIABILITY'], terms: { accepted: true, version: '1.0' } });
		open('terms');
		expect(await screen.findByTestId('doctor-onboarding-next')).toHaveTextContent(
			'Ολοκλήρωση εγγραφής'
		);
		await waitFor(() => expect(screen.getByText('Όχι')).toBeInTheDocument());
		expect(screen.queryByText(TERMS)).not.toBeInTheDocument();
	});
});

describe('the steps before it', () => {
	it('🔴 an email is written and never confirmed here: no code is asked for, the next step opens', async () => {
		progress = filled({
			missing: ['CONTACT_EMAIL', 'PROFESSIONAL', 'TERMS'],
			contactEmail: { notificationEmailMasked: null, verified: false }
		});
		answers['PUT /doctor/onboarding/notification-email'] = () => {
			progress = {
				...progress,
				contactEmail: { notificationEmailMasked: 'n***s@example.test', verified: false }
			};
			return json(progress);
		};
		open('email');
		await userEvent.type(
			await screen.findByTestId('doctor-onboarding-email-field'),
			'nikos@example.test'
		);
		await userEvent.click(screen.getByTestId('doctor-onboarding-next'));
		await waitFor(() => expect(opened()).toEqual([`${BASE}/registration/specialty`]));
		expect(writes()).toEqual([
			{
				method: 'PUT',
				path: '/doctor/onboarding/notification-email',
				account: sampleAccountId(1),
				body: { notificationEmail: 'nikos@example.test' }
			}
		]);
	});

	it('«Πρόσβαση» goes on to the terms, with no call from eDoctor to ask for', async () => {
		progress = filled({ missing: ['LIABILITY', 'TERMS', 'ACTIVATION_INTENT'] });
		open('access');
		await waitFor(() =>
			expect(screen.getByTestId('doctor-onboarding-next')).toHaveTextContent('Επόμενο')
		);
		expect(screen.queryByTestId('doctor-onboarding-contact')).not.toBeInTheDocument();
		await waitFor(() => expect(screen.getByTestId('doctor-onboarding-next')).toBeEnabled());
		await userEvent.click(screen.getByTestId('doctor-onboarding-next'));
		await waitFor(() => expect(opened()).toEqual([`${BASE}/registration/terms`]));
	});

	it('🔴 no link of the sign-up opens a page of `/doctor`, in either language', async () => {
		progress = filled({ missing: ['PROFESSIONAL'] });
		for (const lang of ['', '/en']) {
			const { container } = open('specialty-list', lang);
			await waitFor(() =>
				expect(screen.getByTestId('doctor-onboarding-sub-back')).toBeInTheDocument()
			);
			const links = [...container.querySelectorAll('a[href]')].map((link) =>
				link.getAttribute('href')
			);
			expect(links.length).toBeGreaterThanOrEqual(2);
			for (const href of links) expect(href).toMatch(new RegExp(`^${lang}${BASE}`, 'u'));
			cleanup();
			await new Promise((done) => setTimeout(done, 5));
		}
	});
});

describe('where the sign-up stands', () => {
	it.each(['overview', 'done'] as const)(
		'%s, with only the doctor’s part left: it waits, and the email may leave again',
		async (step) => {
			progress = filled({
				missing: ['CONTACT_EMAIL', 'TERMS'],
				contactEmail: { notificationEmailMasked: 'n***s@example.test', verified: false }
			});
			answers['POST /doctor/onboarding/complete'] = () =>
				json({ state: 'waiting-for-doctor', missing: ['CONTACT_EMAIL', 'TERMS'] });
			open(step);
			expect(
				await screen.findByRole('heading', { level: 1, name: 'Περιμένει τον γιατρό' })
			).toBeInTheDocument();
			expect(screen.getByText(TERMS)).toBeInTheDocument();
			expect(screen.getByText(/Το email επικοινωνίας το επιβεβαιώνει ο γιατρός/u)).toBeVisible();
			expect(screen.getByTestId('doctor-onboarding-to-card')).toHaveAttribute('href', BASE);
			await userEvent.click(screen.getByTestId('doctor-onboarding-send'));
			expect(await screen.findByText('Στάλθηκε email στον γιατρό.')).toBeInTheDocument();
			expect(writes()).toHaveLength(1);
		}
	);

	it('completed: what comes next is on the card, and nothing is left to send', async () => {
		progress = filled({ state: 'COMPLETED', missing: [] });
		open('done');
		expect(
			await screen.findByRole('heading', { level: 1, name: 'Ολοκληρώθηκε' })
		).toBeInTheDocument();
		expect(screen.getByText('Από την καρτέλα δώστε έγκριση και άδεια.')).toBeInTheDocument();
		expect(screen.queryByTestId('doctor-onboarding-send')).not.toBeInTheDocument();
	});

	it('one in the middle goes on from the first step the team can fill in', async () => {
		progress = filled({ missing: ['OFFICE_PHONE', 'TERMS'] });
		open('overview');
		await waitFor(() =>
			expect(screen.getByTestId('doctor-onboarding-start')).toHaveTextContent('Συνέχεια')
		);
		await userEvent.click(screen.getByTestId('doctor-onboarding-start'));
		await waitFor(() => expect(opened()).toEqual([`${BASE}/registration/office`]));
	});
});

describe('leaving with something not saved', () => {
	type Leaving = Parameters<Parameters<typeof beforeNavigate>[0]>[0];
	const leaveFor = (path: string) => {
		const cancel = vi.fn();
		vi.mocked(beforeNavigate).mock.calls.at(-1)?.[0]({
			type: 'link',
			willUnload: false,
			to: { url: new URL(`http://localhost${path}`) },
			cancel
		} as unknown as Leaving);
		return cancel;
	};

	it('asks before the card, never between two steps; «Έξοδος» goes there', async () => {
		progress = filled({ missing: ['BASIC_INFO'] });
		open('basic');
		await waitFor(() => expect(document.querySelector('input')).not.toBeNull());
		expect(leaveFor(BASE)).not.toHaveBeenCalled();
		await userEvent.type(document.querySelector('input') as HTMLInputElement, 'ος');
		expect(leaveFor(`${BASE}/registration/email`)).not.toHaveBeenCalled();
		expect(leaveFor(BASE)).toHaveBeenCalledOnce();
		await userEvent.click(await screen.findByTestId('doctor-work-leave-go'));
		expect(String(opened().at(-1))).toBe(`http://localhost${BASE}`);
	});
});
