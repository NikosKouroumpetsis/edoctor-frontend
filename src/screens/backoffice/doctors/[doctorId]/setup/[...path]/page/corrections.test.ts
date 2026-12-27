import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { page as appPage } from '$app/state';
import { forgetStaffSession } from '$modules/backoffice/api/client';
import {
	sampleAccountId,
	sampleDoctorCard,
	sampleDoctorId
} from '$modules/backoffice/api/doctors/doctors.sample';
import {
	SAMPLE_DESCRIPTION,
	sampleMyProfileView,
	sampleProfileTextView
} from '$modules/doctor-dashboard/api/profile/profile.sample';
import { sampleSpecialtyServer } from '$modules/doctor-dashboard/api/specializations/specializations.sample';
import { readDoctorSetupAddress } from '$modules/doctor-dashboard/lib/paths';
import { doctorOnboardingProgressSample } from '$modules/doctor-onboarding/lib/onboarding.sample';
import Harness from './screen.harness.svelte';

/*
 * Wave 7.2 · screen 151 (U-207, U-209.2): what the doctor only reads — the name, the description, the specialty and the
 * practice licence — corrected by the eDoctor team. The server is stubbed at `fetch`; a made-up doctor only.
 */

const BASE = `/backoffice/doctors/${sampleDoctorId(1)}/setup/profile`;
const TEXT = '/doctor/profile/translations/el';

type Call = { method: string; path: string; account: string | undefined; body: unknown };
let calls: Call[] = [];
let answers: Record<string, () => Response>;
let cardName: string;
let greekText: unknown;

const json = (data: unknown, status = 200) =>
	new Response(JSON.stringify({ status: 'success', message: '', data }), { status });
const refusal = (status: number, errorMessage: string) =>
	new Response(JSON.stringify({ errorCode: `EC${status}`, errorMessage }), { status });
const writes = () => calls.filter(({ method }) => method !== 'GET');
const opened = () => vi.mocked(goto).mock.calls.map(([href]) => href);

beforeEach(() => {
	forgetStaffSession();
	vi.mocked(goto).mockClear();
	calls = [];
	answers = {};
	cardName = 'Ελένη Παππά';
	greekText = sampleProfileTextView();
	const specialty = sampleSpecialtyServer();
	vi.stubGlobal(
		'matchMedia',
		vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
	);
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string, init: RequestInit = {}) => {
			const path = new URL(input).pathname.replace(/^.*\/api\/v1/u, '');
			const method = init.method ?? 'GET';
			calls.push({
				method,
				path,
				account: (init.headers as Record<string, string> | undefined)?.['X-Doctor-Account'],
				body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined
			});
			const planted = answers[`${method} ${path}`];
			if (planted) return planted();
			if (path === '/auth/staff/me') return json({});
			if (path.startsWith('/doctor/backoffice/doctors/')) {
				return json(sampleDoctorCard(1, { name: cardName }));
			}
			if (path === '/doctor/me/profile') return json(sampleMyProfileView());
			if (path === TEXT) return json(greekText);
			if (path.startsWith('/doctor/onboarding')) {
				return json(
					doctorOnboardingProgressSample({
						state: 'COMPLETED',
						missing: [],
						basicInfo: {
							firstName: 'Ελένη',
							lastName: 'Παππά',
							dateOfBirth: '1980-05-01',
							gender: 'FEMALE'
						},
						professional: {
							professionalId: 'p-1',
							licenseNumber: '48213',
							licenseObtainedDate: '2010-03-12T00:00:00.000Z'
						}
					})
				);
			}
			if (path === '/professional/professionals') {
				return json([
					{ id: 'p-1', translations: [{ language: 'el', name: 'Καρδιολόγος' }] },
					{ id: 'p-2', translations: [{ language: 'el', name: 'Παθολόγος' }] }
				]);
			}
			return specialty.fetch(input, init);
		})
	);
});
afterEach(async () => {
	cleanup();
	await new Promise((done) => setTimeout(done, 5));
	appPage.url = new URL('http://localhost/');
	vi.unstubAllGlobals();
});

function open(rest: string, lang = '') {
	const setup = readDoctorSetupAddress(rest);
	if (!setup) throw new Error(`No page: ${rest}`);
	appPage.url = new URL(
		`http://localhost${lang}/backoffice/doctors/${sampleDoctorId(1)}/setup/${rest}`
	);
	const client = new QueryClient({
		defaultOptions: { queries: { retryDelay: 0, gcTime: Infinity } }
	});
	return render(Harness, {
		props: { client, data: { doctorId: sampleDoctorId(1), setup, fromBooking: false } }
	});
}

describe('the two sections, for the team', () => {
	it.each([
		['about', 'doctor-about', ['name', 'description']],
		['specialty', 'doctor-specialty', ['profession', 'licence']]
	])(
		'🔴 «%s» has its changes, and never says that the team makes them',
		async (rest, page, kinds) => {
			open(`profile/${rest}`);
			await waitFor(() => expect(screen.getByTestId(page)).toHaveAttribute('data-view', 'ready'));
			const section = screen.getByTestId(page);
			const links = [...section.querySelectorAll('[data-slot="change-link"]')];
			expect(links.map((link) => link.getAttribute('href'))).toEqual(
				kinds.map((kind) => `${BASE}/${rest}/${kind}`)
			);
			expect(section.textContent).not.toMatch(/ομάδα|κλείδωσ|σελίδα σας/iu);
		}
	);
});

describe('the name', () => {
	it('🔴 one write for this doctor, back to the section, and the bar says the new name', async () => {
		open('profile/about/name');
		const first = await screen.findByTestId('doctor-correction-first-name');
		expect(first).toHaveValue('Ελένη');
		expect(screen.getByTestId('doctor-correction-last-name')).toHaveValue('Παππά');
		await userEvent.clear(first);
		expect(screen.getByTestId('doctor-correction-save')).toBeDisabled();
		await userEvent.type(first, ' Ελένα ');
		cardName = 'Ελένα Παππά';
		await userEvent.click(screen.getByTestId('doctor-correction-save'));
		await waitFor(() => expect(opened()).toEqual([`${BASE}/about`]));
		expect(writes()).toEqual([
			{
				method: 'PATCH',
				path: TEXT,
				account: sampleAccountId(1),
				body: { firstName: 'Ελένα', lastName: 'Παππά' }
			}
		]);
		await waitFor(() =>
			expect(screen.getByTestId('doctor-work-name')).toHaveTextContent('Ελένα Παππά')
		);
	});

	it('a doctor with no Greek page yet gets the name from the sign-up’s own write', async () => {
		answers[`PATCH ${TEXT}`] = () => json(null);
		open('profile/about/name');
		await userEvent.type(await screen.findByTestId('doctor-correction-last-name'), 'ς');
		await userEvent.click(screen.getByTestId('doctor-correction-save'));
		await waitFor(() => expect(writes()).toHaveLength(2));
		expect(writes()[1]).toMatchObject({
			method: 'POST',
			path: '/doctor/onboarding/basic-info',
			account: sampleAccountId(1),
			body: { firstName: 'Ελένη', lastName: 'Παππάς', language: 'el' }
		});
	});

	it('a refusal keeps the words and says so; the same name writes nothing', async () => {
		answers[`PATCH ${TEXT}`] = () => refusal(422, 'VALIDATION_ERROR');
		open('profile/about/name');
		const last = await screen.findByTestId('doctor-correction-last-name');
		await userEvent.type(last, 'ς');
		await userEvent.click(screen.getByTestId('doctor-correction-save'));
		expect(await screen.findByTestId('doctor-correction-failure')).toHaveTextContent(
			'Ελέγξτε τα στοιχεία που συμπληρώσατε και δοκιμάστε ξανά.'
		);
		expect(last).toHaveValue('Παππάς');
		expect(opened()).toEqual([]);
		calls = [];
		await userEvent.type(last, '{Backspace}');
		await userEvent.click(screen.getByTestId('doctor-correction-save'));
		await waitFor(() => expect(opened()).toEqual([`${BASE}/about`]));
		expect(writes()).toEqual([]);
	});
});

describe('the description', () => {
	it('🔴 opens with the page’s paragraphs, shows them as the page will, and writes plain Greek text', async () => {
		open('profile/about/description');
		const field = await screen.findByTestId('doctor-description-field');
		expect(field).toHaveValue(SAMPLE_DESCRIPTION.join('\n\n'));
		await fireEvent.input(field, { target: { value: 'Πρώτη.\n<b>Δεύτερη</b>.' } });
		const preview = screen.getByTestId('doctor-description-preview');
		expect(preview.textContent).toContain('<b>Δεύτερη</b>.');
		expect(preview.querySelector('b')).toBeNull();
		await userEvent.click(screen.getByTestId('doctor-description-save'));
		await waitFor(() => expect(opened()).toEqual([`${BASE}/about`]));
		expect(writes()).toEqual([
			{
				method: 'PATCH',
				path: TEXT,
				account: sampleAccountId(1),
				body: {
					description: {
						blocks: [
							{ type: 'paragraph', children: [{ text: 'Πρώτη.' }] },
							{ type: 'paragraph', children: [{ text: '<b>Δεύτερη</b>.' }] }
						]
					}
				}
			}
		]);
	});

	it('a page with no Greek text yet gets one under the doctor’s name', async () => {
		greekText = null;
		answers[`PATCH ${TEXT}`] = () => json(null);
		answers['POST /doctor/profile/translations'] = () => json(sampleProfileTextView(), 201);
		open('profile/about/description');
		const field = await screen.findByTestId('doctor-description-field');
		await waitFor(() =>
			expect(screen.getByTestId('doctor-profile-rows')).toHaveTextContent('Ελένη Παππά')
		);
		await fireEvent.input(field, { target: { value: 'Πρώτη.' } });
		await userEvent.click(screen.getByTestId('doctor-description-save'));
		await waitFor(() => expect(writes()).toHaveLength(2));
		expect(writes()[1]).toMatchObject({
			method: 'POST',
			path: '/doctor/profile/translations',
			account: sampleAccountId(1),
			body: { language: 'el', fullName: 'Ελένη Παππά' }
		});
	});

	it('a write that is lost keeps every word', async () => {
		answers[`PATCH ${TEXT}`] = () => refusal(500, 'INTERNAL');
		open('profile/about/description');
		const field = await screen.findByTestId('doctor-description-field');
		await fireEvent.input(field, { target: { value: 'Νέα.' } });
		await userEvent.click(screen.getByTestId('doctor-description-save'));
		expect(await screen.findByRole('alert')).toHaveTextContent('Η αλλαγή δεν αποθηκεύτηκε.');
		expect(field).toHaveValue('Νέα.');
		expect(opened()).toEqual([]);
	});
});

describe('the specialty and the practice licence', () => {
	it('🔴 the catalogue’s list with its search; another one says what goes with it, and is one write', async () => {
		open('profile/specialty/profession');
		const other = await screen.findByTestId('doctor-onboarding-specialty-p-2');
		expect(screen.getByTestId('doctor-onboarding-specialty-p-1')).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		expect(screen.queryByText(/^Με νέα ειδικότητα/u)).not.toBeInTheDocument();
		await userEvent.click(other);
		expect(screen.getByText(/^Με νέα ειδικότητα/u)).toBeInTheDocument();
		expect(writes()).toEqual([]);
		await userEvent.click(screen.getByTestId('doctor-correction-save'));
		await waitFor(() => expect(opened()).toEqual([`${BASE}/specialty`]));
		expect(writes().map(({ path, account, body }) => [path, account, body])).toEqual([
			['/doctor/onboarding/professional', sampleAccountId(1), { professionalId: 'p-2' }]
		]);
	});

	it('🔴 the number and the day, both in one write; the day that stands is never lost', async () => {
		open('profile/specialty/licence');
		const number = await screen.findByTestId('doctor-correction-licence-number');
		expect(number).toHaveValue('48213');
		await userEvent.clear(number);
		await userEvent.type(number, '50001');
		await userEvent.click(screen.getByTestId('doctor-correction-save'));
		await waitFor(() => expect(opened()).toEqual([`${BASE}/specialty`]));
		const [write, ...more] = writes();
		expect(more).toEqual([]);
		expect(write).toMatchObject({
			method: 'POST',
			path: '/doctor/onboarding/license',
			account: sampleAccountId(1),
			body: { licenseNumber: '50001' }
		});
		expect((write.body as { licenseObtainedDate: string }).licenseObtainedDate).toContain(
			'2010-03-12'
		);
	});
});

it('«Άκυρο» goes back to the section with nothing written, in the page’s language', async () => {
	open('profile/specialty/licence', '/en');
	await userEvent.click(await screen.findByTestId('doctor-correction-cancel'));
	expect(opened()).toEqual([`/en${BASE}/specialty`]);
	expect(writes()).toEqual([]);
});
