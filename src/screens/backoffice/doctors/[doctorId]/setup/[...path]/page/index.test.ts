import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { page as appPage } from '$app/state';
import type { StaffRole } from '$shared/state/session';
import { forgetStaffSession } from '$modules/backoffice/api/client';
import {
	sampleAccountId,
	sampleDoctorCard,
	sampleDoctorId
} from '$modules/backoffice/api/doctors/doctors.sample';
import { sampleAccountServer } from '$modules/doctor-dashboard/api/account/account.sample';
import {
	SAMPLE_VACATION,
	sampleHoursServer
} from '$modules/doctor-dashboard/api/availability/availability.sample';
import { sampleBookingServer } from '$modules/doctor-dashboard/api/booking/booking.sample';
import {
	sampleCredentialId,
	sampleCredentialsServer
} from '$modules/doctor-dashboard/api/credentials/credentials.sample';
import { samplePhotoServer } from '$modules/doctor-dashboard/api/images/images.sample';
import { sampleInsurersServer } from '$modules/doctor-dashboard/api/insurers/insurers.sample';
import { sampleLanguagesServer } from '$modules/doctor-dashboard/api/languages/languages.sample';
import {
	SAMPLE_OFFICE_A,
	sampleOffices
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import {
	sampleMyProfileView,
	sampleProfileTextView
} from '$modules/doctor-dashboard/api/profile/profile.sample';
import {
	sampleDoctorServiceId,
	sampleServicesServer
} from '$modules/doctor-dashboard/api/services/services.sample';
import { sampleSpecialtyServer } from '$modules/doctor-dashboard/api/specializations/specializations.sample';
import { readDoctorSetupAddress } from '$modules/doctor-dashboard/lib/paths';
import Harness from './screen.harness.svelte';

/*
 * Wave 7.2 · screen 151 (`api-contract.md` §Η): the doctor's own pages for the team. The doctor's servers are the samples of
 * the doctor's own specs, asked one after the other; two made-up doctors, each with a name of their own.
 */

const A = 1;
const B = 2;
const HEADER = 'X-Doctor-Account';
const accountOf = sampleAccountId;

type Call = { method: string; path: string; account: string | undefined };
let calls: Call[] = [];
/** The full name each account's own profile answers. */
let names: Record<string, string> = {};

type Sample = { fetch: (input: string, init?: RequestInit) => Promise<Response> };
let samples: Sample[] = [];

const envelope = (data: unknown, status = 200) =>
	new Response(JSON.stringify({ status: 'success', message: '', data }), { status });

function profileOf(account: string | undefined) {
	const view = sampleMyProfileView();
	return {
		...view,
		sections: {
			...view.sections,
			about: { ...view.sections.about, fullName: names[account ?? ''] ?? 'Κανένας' }
		}
	};
}

beforeEach(() => {
	forgetStaffSession();
	calls = [];
	names = { [accountOf(A)]: 'Άννα Αλεξίου', [accountOf(B)]: 'Βασίλης Βλάχος' };
	const offices = () => sampleOffices();
	// In this order: more than one of them knows a doctor's base profile, and the bookings' answer holds the most of it.
	samples = [
		sampleHoursServer({ offices }),
		sampleBookingServer(),
		samplePhotoServer({ text: () => sampleProfileTextView() }),
		sampleCredentialsServer(),
		sampleSpecialtyServer(),
		sampleLanguagesServer(),
		sampleServicesServer(),
		sampleInsurersServer({ offices }),
		sampleAccountServer()
	] as unknown as Sample[];
	vi.stubGlobal(
		'matchMedia',
		vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
	);
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string, init: RequestInit = {}) => {
			const path = new URL(input).pathname.replace(/^.*\/api\/v1/u, '');
			const account = (init.headers as Record<string, string> | undefined)?.[HEADER];
			const method = init.method ?? 'GET';
			calls.push({ method, path, account });
			if (path === '/auth/staff/me') return envelope({});
			for (const index of [A, B]) {
				if (path === `/doctor/backoffice/doctors/${sampleDoctorId(index)}`) {
					return envelope(sampleDoctorCard(index));
				}
			}
			if (path === '/doctor/me/profile') return envelope(profileOf(account));
			for (const sample of samples) {
				const answer = await sample.fetch(input, init);
				if (answer.status !== 404) return answer;
			}
			return envelope(null, 404);
		})
	);
});
afterEach(async () => {
	cleanup();
	await new Promise((done) => setTimeout(done, 5));
	appPage.url = new URL('http://localhost/');
	vi.unstubAllGlobals();
});

const dataOf = (index: number, rest: string) => {
	const setup = readDoctorSetupAddress(rest);
	if (!setup) throw new Error(`No page: ${rest}`);
	return { doctorId: sampleDoctorId(index), setup, fromBooking: false };
};
function open(rest: string, { doctor = A, role = 'ADMIN' as StaffRole, lang = '' } = {}) {
	appPage.url = new URL(
		`http://localhost${lang}/backoffice/doctors/${sampleDoctorId(doctor)}/setup/${rest}`
	);
	const client = new QueryClient({
		defaultOptions: { queries: { retryDelay: 0, gcTime: Infinity } }
	});
	return render(Harness, { props: { client, data: dataOf(doctor, rest), role } });
}
const linksOf = (container: HTMLElement) =>
	[...container.querySelectorAll('a[href]')].map((link) => link.getAttribute('href') ?? '');
/** The page has settled: the bar names the doctor and nothing on it still waits. */
const settled = () =>
	waitFor(() => {
		expect(screen.getByTestId('doctor-work-name')).toHaveTextContent('Ρυθμίζετε:');
		expect(document.querySelector('main')).not.toBeNull();
		expect(document.querySelector('[aria-busy="true"]')).toBeNull();
	});

const PAGES = [
	'profile',
	'profile/photos',
	'profile/about',
	'profile/about/description',
	'profile/specialty',
	'profile/specialty/specializations',
	'profile/cv',
	`profile/cv/studies/${sampleCredentialId(1)}`,
	'profile/languages',
	'profile/languages/spoken',
	'profile/languages/networks',
	'profile/services',
	`profile/services/${sampleDoctorServiceId(1)}`,
	'profile/services/new',
	'practice-settings',
	'practice-settings/offices',
	'practice-settings/offices/new',
	`practice-settings/offices/${SAMPLE_OFFICE_A}`,
	`practice-settings/offices/${SAMPLE_OFFICE_A}/reach`,
	'practice-settings/hours',
	`practice-settings/hours/${SAMPLE_OFFICE_A}/vacation/${SAMPLE_VACATION}`,
	'practice-settings/booking',
	'practice-settings/booking/mode',
	'practice-settings/insurers',
	'practice-settings/account',
	'practice-settings/account/email',
	'practice-settings/account/insurance'
];

describe('every page of the setup', () => {
	it.each(PAGES)(
		'🔴 %s: no link opens a page of `/doctor`, and every call is for this doctor',
		async (rest) => {
			const { container } = open(rest);
			await settled();
			const links = linksOf(container);
			expect(links.length).toBeGreaterThanOrEqual(3);
			expect(links.filter((href) => /^(?:\/en)?\/doctor(?:\/|$)/u.test(href))).toEqual([]);
			expect(links.filter((href) => href.startsWith('/profile'))).toEqual([]);
			const own = calls.filter(
				({ path }) => path === '/auth/staff/me' || path.startsWith('/doctor/backoffice/')
			);
			expect(own.filter((call) => call.account !== undefined)).toEqual([]);
			const asked = calls.filter((call) => !own.includes(call) && !call.path.includes('/public/'));
			expect(asked.length).toBeGreaterThan(0);
			expect(asked.filter((call) => call.account !== accountOf(A))).toEqual([]);
		}
	);

	it('in English every link stays English', async () => {
		const { container } = open('profile/cv', { lang: '/en' });
		await waitFor(() => expect(screen.getByTestId('doctor-profile-rows')).toBeInTheDocument());
		const inside = linksOf(container).filter((href) => href.startsWith('/'));
		expect(inside.length).toBeGreaterThan(5);
		expect(inside.filter((href) => !href.startsWith('/en/'))).toEqual([]);
	});
});

describe('what is the doctor’s alone is not here', () => {
	it('the titles never say «μου»; no preview, no calendar connection, no notifications, no licences', async () => {
		open('profile');
		await settled();
		expect(screen.getByRole('heading', { level: 1, name: 'Προφίλ γιατρού' })).toBeInTheDocument();
		expect(document.title).toContain('Προφίλ γιατρού');
		expect(document.body.textContent).not.toMatch(/ μου(?:\s|$)/u);
		expect(screen.queryByTestId('doctor-profile-preview')).not.toBeInTheDocument();
		cleanup();
		open('practice-settings/account');
		await settled();
		expect(screen.queryByTestId('doctor-practice-settings-calendar-sync')).not.toBeInTheDocument();
		expect(screen.queryByTestId('doctor-practice-settings-notifications')).not.toBeInTheDocument();
		expect(screen.getByTestId('doctor-account-row-email')).toBeInTheDocument();
		expect(screen.queryByTestId('doctor-account-row-terms')).not.toBeInTheDocument();
		expect(screen.queryByTestId('doctor-account-row-licences')).not.toBeInTheDocument();
	});

	it.each([
		[`profile/cv/studies/${sampleCredentialId(1)}`, 'doctor-credential'],
		[`profile/services/${sampleDoctorServiceId(1)}`, 'doctor-service'],
		[`practice-settings/offices/${SAMPLE_OFFICE_A}`, 'doctor-office'],
		[
			`practice-settings/hours/${SAMPLE_OFFICE_A}/vacation/${SAMPLE_VACATION}`,
			'doctor-hours-vacation'
		]
	] as const)('%s: the support has no «Διαγραφή», a semi admin does', async (rest, page) => {
		const deletes = () =>
			[...document.querySelectorAll('[data-testid]')]
				.map((node) => node.getAttribute('data-testid') ?? '')
				.filter((id) => id.startsWith('doctor-') && id.endsWith('-delete'));
		open(rest, { role: 'SUPPORT' });
		await settled();
		expect(document.querySelector(`[data-testid^="${page}"]`)).not.toBeNull();
		expect(deletes()).toEqual([]);
		cleanup();
		open(rest, { role: 'SEMI_ADMIN' });
		await settled();
		expect(deletes().length).toBeGreaterThan(0);
	});
});

describe('two doctors', () => {
	const shownName = () => screen.getByTestId('doctor-profile-rows').textContent ?? '';

	it('🔴 the second starts from nothing of the first: its own reads, its own facts', async () => {
		const { rerender } = open('profile');
		await waitFor(() => expect(shownName()).toContain('Άννα Αλεξίου'));
		calls = [];
		await rerender({ data: dataOf(B, 'profile') });
		expect(document.body.textContent).not.toContain('Άννα Αλεξίου');
		await waitFor(() => expect(shownName()).toContain('Βασίλης Βλάχος'));
		const reads = calls.filter(({ path }) => path === '/doctor/me/profile');
		expect(reads.map((call) => call.account)).toEqual([accountOf(B)]);
	});

	it('🔴 a late answer for the first is never shown for the second', async () => {
		let late: (() => void) | null = null;
		const stub = vi.mocked(fetch);
		const answer = stub.getMockImplementation();
		stub.mockImplementation(async (input, init) => {
			const account = (init?.headers as Record<string, string>)?.[HEADER];
			const reply = await answer?.(input, init);
			if (String(input).includes('/doctor/me/profile') && account === accountOf(A)) {
				await new Promise<void>((done) => (late = done));
			}
			return reply ?? new Response(null, { status: 500 });
		});
		const { rerender } = open('profile');
		await waitFor(() => expect(late).not.toBeNull());
		await rerender({ data: dataOf(B, 'profile') });
		(late as (() => void) | null)?.();
		await waitFor(() => expect(shownName()).toContain('Βασίλης Βλάχος'));
		await new Promise((done) => setTimeout(done, 20));
		expect(document.body.textContent).not.toContain('Άννα Αλεξίου');
	});
});

describe('the bar', () => {
	it('names the doctor, leads to the card, and to both parts', async () => {
		open('practice-settings/insurers');
		await settled();
		const base = `/backoffice/doctors/${sampleDoctorId(A)}`;
		expect(screen.getByTestId('doctor-work-back')).toHaveAttribute('href', base);
		expect(screen.getByTestId('doctor-work-area-profile')).toHaveAttribute(
			'href',
			`${base}/setup/profile`
		);
		expect(screen.getByTestId('doctor-work-area-practice-settings')).toHaveAttribute(
			'aria-current',
			'page'
		);
	});

	it.each([
		[404, 'doctor-work-missing'],
		[403, 'doctor-work-denied']
	])('a card that answers %i opens nothing of the doctor’s', async (status, testId) => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async (input: string) => {
				const path = new URL(input).pathname;
				calls.push({ method: 'GET', path, account: undefined });
				return envelope({}, path.endsWith('/auth/staff/me') ? 200 : status);
			})
		);
		open('profile');
		expect(await screen.findByTestId(testId)).toBeInTheDocument();
		expect(calls).toHaveLength(2);
	});
});
