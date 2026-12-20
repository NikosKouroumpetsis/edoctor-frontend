import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { sampleHoursServer } from '$modules/doctor-dashboard/api/availability/availability.sample';
import { sampleBookingServer } from '$modules/doctor-dashboard/api/booking/booking.sample';
import { sampleCalendarSyncServer } from '$modules/doctor-dashboard/api/calendar-sync/calendar-sync.sample';
import { sampleInsurersServer } from '$modules/doctor-dashboard/api/insurers/insurers.sample';
import { sampleSmsServer } from '$modules/doctor-dashboard/api/sms/sms.sample';
import { sampleAccountServer } from '$modules/doctor-dashboard/api/account/account.sample';
import {
	SAMPLE_OFFICE_A,
	SAMPLE_OFFICE_C,
	sampleOfficeDetail,
	sampleOfficeItem,
	sampleOffices
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import {
	readDoctorPracticeSettingsAddress,
	type DoctorCalendarReturn,
	type DoctorCalendarState,
	type DoctorCalendarSyncOutcome,
	type DoctorHoursPage,
	type DoctorPracticeSettingsAddress
} from '$modules/doctor-dashboard/lib/paths';
import Harness from './practice-settings.harness.svelte';

/*
 * Wave 5.3 · «Ρυθμίσεις ιατρείου» (D-W53-02, D-W53-21, U-215 … U-217): the page of the row of the doctor's «Μενού» — its
 * one section since screen 86, «Ιατρεία», below 950 a page of its own, from 950 beside the list; the steps of «Νέο
 * ιατρείο» in the section's place. The server stubbed at `fetch`, made-up offices only.
 */

/** From 950 (`wide`) or below it: the one width the page reads in JS (the profile's way, D-W52-41). */
const media = (matches: boolean) =>
	vi.stubGlobal(
		'matchMedia',
		vi.fn(() => ({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
	);

function open(
	address?: DoctorPracticeSettingsAddress,
	calendar: DoctorCalendarReturn | null = null
) {
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			// 🔴 D-W53-40: one office's read (screen 87), 🔴 D-W53-68 the hours' reads (screen 89: none yet), else the list.
			const data = url.pathname.endsWith(`/offices/${SAMPLE_OFFICE_A}`)
				? sampleOfficeDetail()
				: url.pathname.includes('/availability/')
					? []
					: sampleOffices();
			return new Response(JSON.stringify({ status: 'success', message: '', data }), {
				status: 200
			});
		})
	);
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	return render(Harness, { props: { client, address, calendar } });
}

const split = () => screen.getByTestId('doctor-practice-settings-split');
const pane = () => split().querySelector('[data-slot="split-view-pane"]') as HTMLElement;

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('«Ρυθμίσεις ιατρείου» of the doctor (wave 5.3 · D-W53-02, D-W53-21)', () => {
	// Rewrites «ONE row «Ιατρεία»» by D-W53-58 (card w53-w3 §2, screen 88): «Ασφαλιστικοί φορείς και ΕΟΠΥΥ» joins the list
	// SECOND, with its screen (D-W45-02); and by D-W53-68 (card w53-w4 §2, screen 89): «Ώρες διαθεσιμότητας» joins it FIRST
	// with the clock (`sw.js` `DSET`); and by D-W53-90 (card w53-w6 §2, screen 91): «Ρυθμίσεις κρατήσεων» joins it THIRD, with
	// the sliders; and by D-W53-100.1 (card w53-w7 §2, screen 92): «Σύνδεση ημερολογίου» joins it FOURTH, with the chain
	// (`sw.js` `DSET` `I.link`); and by D-W53-104.1 (card w53-w8 §2, screen 93): «Ειδοποιήσεις και SMS» joins it SIXTH, with
	// the phone (`sw.js` `DSET` `I.sms`); and by D-W53-108.1 (card w53-w9 §2, screen 94): «Λογαριασμός γιατρού» joins it
	// SEVENTH and last, with the case with a cross (`sw.js` `DSET` `I.medkit`); the rest of the guard is as it was.
	it('🔴 D-W53-02 · D-W53-21 · D-W53-58 · D-W53-68 · D-W53-90 · D-W53-100.1 · D-W53-104.1 · D-W53-108.1 (`86-offices/shots/m-dset.png`, `88-insurers/shots/m-dset.png`, `89-hours/shots/w-hub-1440.png`, `91-booking/shots/m-dset.png`, `92-calsync/shots/w-none-1440.png`, `93-sms/shots/w-hub-1440.png`, `94-account/shots/w-hub-1440.png`): below 950 the list — «‹» to «Μενού», the title, «Όσα ρυθμίζετε μία φορά, και τις ώρες σας.», «Ώρες διαθεσιμότητας» with the clock, the row «Ιατρεία» with the house with a cross and «›», «Ρυθμίσεις κρατήσεων» with the sliders, «Σύνδεση ημερολογίου» with the chain, «Ασφαλιστικοί φορείς και ΕΟΠΥΥ» with the shield, «Ειδοποιήσεις και SMS» with the phone, then «Λογαριασμός γιατρού» with the case; no section opened beside it', () => {
		media(false);
		open();
		const menu = screen.getByTestId('doctor-practice-settings-menu');
		expect(within(menu).getByRole('heading', { level: 1 })).toHaveTextContent('Ρυθμίσεις ιατρείου');
		expect(screen.getByTestId('doctor-practice-settings-back')).toHaveAttribute(
			'href',
			'/doctor/menu'
		);
		expect(screen.getByTestId('doctor-practice-settings-back')).toHaveClass('split:hidden');
		expect(screen.getByTestId('doctor-practice-settings-lead')).toHaveTextContent(
			'Όσα ρυθμίζετε μία φορά, και τις ώρες σας.'
		);
		const rows = within(menu)
			.getAllByRole('link')
			.filter((link) => link.closest('nav'));
		expect(rows.map((row) => [row.textContent?.trim(), row.getAttribute('href')])).toEqual([
			['Ώρες διαθεσιμότητας', '/doctor/practice-settings/hours'],
			['Ιατρεία', '/doctor/practice-settings/offices'],
			['Ρυθμίσεις κρατήσεων', '/doctor/practice-settings/booking'],
			['Σύνδεση ημερολογίου', '/doctor/practice-settings/calendar-sync'],
			['Ασφαλιστικοί φορείς και ΕΟΠΥΥ', '/doctor/practice-settings/insurers'],
			['Ειδοποιήσεις και SMS', '/doctor/practice-settings/notifications'],
			['Λογαριασμός γιατρού', '/doctor/practice-settings/account']
		]);
		expect(rows[0].querySelector('[data-icon="time-outline"]')).not.toBeNull();
		expect(rows[1].querySelector('[data-slot="house-cross"]')).not.toBeNull();
		expect(rows[2].querySelector('[data-icon="options-outline"]')).not.toBeNull();
		expect(rows[3].querySelector('[data-icon="link"]')).not.toBeNull();
		expect(rows[4].querySelector('[data-icon="shield-checkmark-outline"]')).not.toBeNull();
		expect(rows[5].querySelector('[data-icon="phone-portrait-outline"]')).not.toBeNull();
		expect(rows[6].querySelector('[data-icon="medkit-outline"]')).not.toBeNull();
		for (const row of rows) expect(row).not.toHaveAttribute('aria-current');
		expect(rows[1].querySelector('[data-icon="chevron-forward"]')).toHaveClass('split:hidden');
		expect(rows[1].className).not.toMatch(/hover:/u);
		expect(screen.getByTestId('doctor-practice-settings')).not.toHaveAttribute('data-section');
		expect(screen.queryByTestId('doctor-offices')).toBeNull();
		expect(screen.queryByTestId('doctor-hours')).toBeNull();
	});

	// Rewrites «… and «Ιατρεία» beside it on the list's own address» by D-W53-68 (card w53-w4 §2): the FIRST section is
	// «Ώρες διαθεσιμότητας» now, so it is the one beside the list there; the rest of the guard is as it was.
	it('🔴 D-W53-21 · D-W53-68 · U-215.3 · U-217: from 950 the list on the left — no fold, no «‹» — and «Ώρες διαθεσιμότητας» beside it on the list’s own address, its row the current one', async () => {
		media(true);
		open();
		expect(screen.getByTestId('doctor-practice-settings')).toHaveAttribute('data-section', 'hours');
		const row = screen.getByTestId('doctor-practice-settings-hours');
		expect(row).toHaveAttribute('aria-current', 'page');
		expect(row).toHaveClass('split:bg-chip', 'split:font-semibold');
		expect(screen.getByTestId('doctor-practice-settings-offices')).not.toHaveAttribute(
			'aria-current'
		);
		// U-215.3: only «Το προφίλ μου» folds — no fold button, no rail here.
		expect(split().querySelector('[data-slot="split-view-fold"]')).toBeNull();
		expect(screen.queryByRole('button', { name: /Σύμπτυξη|Άνοιγμα/u })).toBeNull();
		await waitFor(() => expect(within(pane()).getByTestId('doctor-hours')).toBeInTheDocument());
		expect(within(pane()).getByTestId('doctor-hours-back')).toHaveClass('split:hidden');
	});

	it('🔴 D-W53-22: the address of «Ιατρεία» opens it in place of the list below 950, «‹» to the settings; a step of «Νέο ιατρείο» opens in the same place', async () => {
		media(false);
		const view = open({ section: 'offices', step: null });
		await waitFor(() =>
			expect(screen.getByTestId('doctor-offices')).toHaveAttribute('data-view', 'ready')
		);
		expect(screen.getByTestId('doctor-offices-back')).toHaveAttribute(
			'href',
			'/doctor/practice-settings'
		);
		await view.rerender({ address: { section: 'offices', step: 'find' } });
		expect(await screen.findByTestId('doctor-new-office-find')).toBeInTheDocument();
		expect(screen.queryByTestId('doctor-offices')).toBeNull();
	});

	it('🔴 D-W53-40: each card of «Ιατρεία» opens its office; the office’s address opens «Το ιατρείο» in the section’s place, «Ιατρεία» still the current row from 950', async () => {
		media(true);
		const view = open({ section: 'offices', step: null });
		const card = await screen.findByTestId(`doctor-office-${SAMPLE_OFFICE_A}`);
		expect(within(card).getByRole('link')).toHaveAttribute(
			'href',
			`/doctor/practice-settings/offices/${SAMPLE_OFFICE_A}`
		);
		await view.rerender({
			address: { section: 'offices', step: null, officeId: SAMPLE_OFFICE_A, page: null }
		});
		await waitFor(() =>
			expect(screen.getByTestId('doctor-office')).toHaveAttribute('data-view', 'ready')
		);
		expect(screen.getByTestId('doctor-office-title')).toHaveTextContent('Λεωφ. Κηφισίας 120');
		expect(screen.getByTestId('doctor-practice-settings-offices')).toHaveAttribute(
			'aria-current',
			'page'
		);
		expect(within(screen.getByTestId('doctor-office-row-reach')).getByRole('link')).toHaveAttribute(
			'href',
			`/doctor/practice-settings/offices/${SAMPLE_OFFICE_A}/reach`
		);
		await view.rerender({
			address: {
				section: 'offices',
				step: null,
				officeId: SAMPLE_OFFICE_A,
				page: { view: 'payments' }
			}
		});
		expect(await screen.findByTestId('doctor-office-payments')).toBeInTheDocument();
		await view.rerender({
			address: {
				section: 'offices',
				step: null,
				officeId: SAMPLE_OFFICE_A,
				page: { view: 'photos', cropId: null }
			}
		});
		await waitFor(() =>
			expect(screen.getByTestId('doctor-photos-eyebrow')).toHaveTextContent('Λεωφ. Κηφισίας 120')
		);
		expect(screen.queryByTestId('doctor-photos-foot')).toBeNull();
	});
});

describe('a write of the address leaves for the office, however its steps were opened (D-W53-42)', () => {
	const NEW = '/doctor/practice-settings/offices/new';
	const office = (id: string) => `/doctor/practice-settings/offices/${id}`;
	const officeApi = (id: string) => `/doctor/profile/offices/${id}`;
	const user = () => userEvent.setup({ delay: null });
	const ok = (data: unknown, status = 200) =>
		new Response(JSON.stringify({ status: 'success', message: '', data }), { status });

	afterEach(() => {
		vi.mocked(goto).mockReset();
	});

	/**
	 * The page as the router holds it: each `goto` a navigation whose route answers a moment later, a later one winning
	 * (SvelteKit's own rule), its address what the route reads of the path. The server stubbed at `fetch`.
	 */
	function route(start: DoctorPracticeSettingsAddress, answers: Record<string, () => unknown>) {
		const writes: string[] = [];
		vi.stubGlobal(
			'fetch',
			vi.fn(async (input: string | URL | Request, init: RequestInit = {}) => {
				const url = new URL(input instanceof Request ? input.url : String(input));
				const method = init.method ?? 'GET';
				const path = url.pathname.replace(/^\/api\/v\d+/u, '');
				if (method !== 'GET') writes.push(`${method} ${path}`);
				const answer = answers[`${method} ${path}`];
				return ok(answer ? answer() : sampleOffices(), method === 'POST' ? 201 : 200);
			})
		);
		const client = new QueryClient({
			defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
		});
		const session = new Session({
			status: () => 'member',
			member: () => ({ firstName: 'Ελένη' }),
			signOut: async () => undefined,
			expire: vi.fn()
		});
		const view = render(Harness, { props: { client, session, address: start } });
		const landed: string[] = [];
		let navigations = 0;
		vi.mocked(goto).mockImplementation(async (target) => {
			const mine = ++navigations;
			await new Promise((done) => setTimeout(done, 5));
			if (mine !== navigations) return;
			landed.push(String(target));
			const rest = String(target).replace(/^\/doctor\/practice-settings\/?/u, '');
			await view.rerender({ address: readDoctorPracticeSettingsAddress(rest) });
		});
		const asked = () => vi.mocked(goto).mock.calls.map(([target, opts]) => [String(target), opts]);
		return { ...view, writes, landed, asked };
	}

	/** Never a blank step: the pane holds a step, the wait or the office the whole way. */
	const drawn = () =>
		within(pane()).queryByTestId('doctor-new-office-pin') ??
		within(pane()).queryByTestId('doctor-new-office-waiting') ??
		within(pane()).queryByTestId('doctor-office');

	it('🔴 D-W53-42 (`w53-live/s2/after/a-addr.png`): «Αποθήκευση» of an address opened at its own link — booked appointments, «Αλλαγή διεύθυνσης» — replaces the steps with the office and nothing navigates after it; the pin stays drawn until then', async () => {
		media(true);
		let saved = false;
		const view = route(
			{
				section: 'offices',
				step: null,
				officeId: SAMPLE_OFFICE_A,
				page: { view: 'address', step: 'confirm' }
			},
			{
				[`GET ${officeApi(SAMPLE_OFFICE_A)}`]: () =>
					sampleOfficeDetail({ upcomingAppointments: 2, streetNumber: saved ? '124' : '120' }),
				[`PATCH ${officeApi(SAMPLE_OFFICE_A)}`]: () => {
					saved = true;
					return sampleOfficeDetail({ streetNumber: '124' });
				}
			}
		);
		const street = await screen.findByLabelText('Οδός και αριθμός');
		await user().clear(street);
		await user().type(street, 'Λεωφ. Κηφισίας 124');
		await user().click(screen.getByTestId('doctor-new-office-next'));
		await screen.findByTestId('doctor-new-office-pin');
		await user().click(screen.getByTestId('doctor-new-office-add'));
		await user().click(await screen.findByTestId('doctor-office-move-confirm'));
		await waitFor(() => expect(view.writes).toEqual([`PATCH ${officeApi(SAMPLE_OFFICE_A)}`]));
		expect(drawn()).not.toBeNull();
		await waitFor(() =>
			expect(within(pane()).getByTestId('doctor-office')).toHaveAttribute('data-view', 'ready')
		);
		expect(screen.getByTestId('doctor-office-title')).toHaveTextContent('Λεωφ. Κηφισίας 124');
		// The office's read again and a moment for any late step: no navigation after the office's.
		await new Promise((done) => setTimeout(done, 60));
		expect(view.asked()).toEqual([
			[`${office(SAMPLE_OFFICE_A)}/address/pin`, undefined],
			[office(SAMPLE_OFFICE_A), { replaceState: true }]
		]);
		expect(view.landed.at(-1)).toBe(office(SAMPLE_OFFICE_A));
		expect(view.writes).toHaveLength(1);
	});

	it('🔴 D-W53-42: a reload of the pin below 950 waits for the office’s address (never blank), and «Αποθήκευση» without booked appointments saves at once and replaces it with the office', async () => {
		media(false);
		const view = route(
			{
				section: 'offices',
				step: null,
				officeId: SAMPLE_OFFICE_A,
				page: { view: 'address', step: 'pin' }
			},
			{
				[`GET ${officeApi(SAMPLE_OFFICE_A)}`]: () =>
					sampleOfficeDetail({ upcomingAppointments: 0 }),
				[`PATCH ${officeApi(SAMPLE_OFFICE_A)}`]: () => sampleOfficeDetail()
			}
		);
		expect(within(pane()).getByTestId('doctor-new-office-waiting')).toHaveAttribute(
			'aria-busy',
			'true'
		);
		await user().click(await screen.findByTestId('doctor-new-office-add'));
		await waitFor(() =>
			expect(within(pane()).getByTestId('doctor-office')).toHaveAttribute('data-view', 'ready')
		);
		await new Promise((done) => setTimeout(done, 60));
		expect(view.asked()).toEqual([[office(SAMPLE_OFFICE_A), { replaceState: true }]]);
		expect(view.writes).toEqual([`PATCH ${officeApi(SAMPLE_OFFICE_A)}`]);
	});

	it('🔴 D-W53-40 · D-W53-42 (screen 86): «Προσθήκη ιατρείου» from «Νέο ιατρείο» opened at its own link replaces the steps with the new office, never again «Νέο ιατρείο»; ONE write', async () => {
		media(true);
		const view = route(
			{ section: 'offices', step: 'find' },
			{
				'POST /location/address-search/suggestions': () => ({
					sessionToken: '3b241101-e2bb-4255-8caf-4136c566a962',
					suggestions: []
				}),
				'GET /doctor/public/locations/suggestions': () => ({
					items: [{ latitude: 37.98, longitude: 23.75 }]
				}),
				'POST /doctor/profile/offices': () =>
					sampleOfficeItem({
						id: SAMPLE_OFFICE_C,
						street: 'Μεσογείων',
						streetNumber: '2',
						city: 'Αθήνα',
						postalCode: '11527'
					}),
				[`GET ${officeApi(SAMPLE_OFFICE_C)}`]: () =>
					sampleOfficeDetail({
						id: SAMPLE_OFFICE_C,
						street: 'Μεσογείων',
						streetNumber: '2',
						postalCode: '11527',
						isPrimary: false
					})
			}
		);
		await user().type(await screen.findByTestId('doctor-new-office-address-field'), 'μεσογ 2');
		await user().click(await screen.findByTestId('doctor-new-office-address-manual'));
		await user().type(await screen.findByLabelText('Οδός και αριθμός'), 'Μεσογείων 2');
		await user().type(screen.getByLabelText('Ταχυδρομικός κώδικας'), '11527');
		await user().type(screen.getByLabelText('Πόλη ή περιοχή'), 'Αθήνα');
		await user().click(screen.getByTestId('doctor-new-office-next'));
		await user().click(await screen.findByTestId('doctor-new-office-add'));
		await waitFor(() =>
			expect(within(pane()).getByTestId('doctor-office')).toHaveAttribute('data-view', 'ready')
		);
		expect(screen.getByTestId('doctor-office-title')).toHaveTextContent('Μεσογείων 2');
		await new Promise((done) => setTimeout(done, 60));
		expect(view.asked()).toEqual([
			[`${NEW}/confirm`, undefined],
			[`${NEW}/pin`, undefined],
			[office(SAMPLE_OFFICE_C), { replaceState: true }]
		]);
		expect(view.landed.at(-1)).toBe(office(SAMPLE_OFFICE_C));
		expect(view.writes.filter((write) => write === 'POST /doctor/profile/offices')).toHaveLength(1);
	});
});

describe('«Ασφαλιστικοί φορείς και ΕΟΠΥΥ» in «Ρυθμίσεις ιατρείου» (wave 5.3 · screen 88, D-W53-57 / 58)', () => {
	const SETTINGS = '/doctor/practice-settings';

	function insurers(address: DoctorPracticeSettingsAddress) {
		const server = sampleInsurersServer({
			picks: [{ id: 'EOPYY', officeIds: [SAMPLE_OFFICE_A] }, { id: 'INTERAMERICAN' }],
			offices: sampleOffices
		});
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		const client = new QueryClient({
			defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
		});
		return { server, ...render(Harness, { props: { client, address } }) };
	}

	it('🔴 D-W53-58 · U-215.3 · U-217: from 950 the section beside the list — its row the current one, no «‹», «Άκυρο» keeps the page, puts the saved choice back and goes to its top (`sw.js` `fo-x`)', async () => {
		media(true);
		const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
		insurers({ section: 'insurers' });
		expect(screen.getByTestId('doctor-practice-settings')).toHaveAttribute(
			'data-section',
			'insurers'
		);
		expect(screen.getByTestId('doctor-practice-settings-insurers')).toHaveAttribute(
			'aria-current',
			'page'
		);
		expect(screen.getByTestId('doctor-practice-settings-offices')).not.toHaveAttribute(
			'aria-current'
		);
		const page = await within(pane()).findByTestId('doctor-insurers');
		expect(within(page).getByTestId('doctor-insurers-back').closest('div')).toHaveClass(
			'split:hidden'
		);
		await userEvent.click(within(page).getByRole('checkbox', { name: /Generali/u }));
		await userEvent.click(screen.getByTestId('doctor-insurers-cancel'));
		expect(goto).not.toHaveBeenCalled();
		expect(scroll).toHaveBeenCalledWith(0, 0);
		expect(within(page).getByRole('checkbox', { name: /Generali/u })).toHaveAttribute(
			'aria-checked',
			'false'
		);
		scroll.mockRestore();
	});

	it('🔴 D-W53-58 (`sw.js` `fo-save`): below 950 the section in the list’s place, «‹» to the settings; «Αποθήκευση» done goes back to the settings, «Άκυρο» too', async () => {
		media(false);
		const { server } = insurers({ section: 'insurers' });
		await screen.findByTestId('doctor-insurers');
		expect(screen.getByTestId('doctor-insurers-back')).toHaveAttribute('href', SETTINGS);
		await userEvent.click(screen.getByRole('checkbox', { name: /Generali/u }));
		await userEvent.click(screen.getByTestId('doctor-insurers-save'));
		await waitFor(() => expect(goto).toHaveBeenCalledWith(SETTINGS));
		expect(server.callsOf('PUT', '/doctor/profile/insurers')).toHaveLength(1);
		vi.mocked(goto).mockClear();
		await userEvent.click(screen.getByTestId('doctor-insurers-cancel'));
		expect(goto).toHaveBeenCalledWith(SETTINGS);
	});

	it('🔴 D-W53-59: «Σε ποια ιατρεία;» is a window over the section — the address stays the section’s, nothing navigates, «Ασφαλιστικοί φορείς και ΕΟΠΥΥ» the current row; what was pressed before is still there after', async () => {
		media(true);
		insurers({ section: 'insurers' });
		await screen.findByTestId('doctor-insurers');
		await userEvent.click(screen.getByRole('checkbox', { name: /Generali/u }));
		const line = screen.getByTestId('doctor-insurers-where-EOPYY');
		expect(line).not.toHaveAttribute('href');
		await userEvent.click(line);
		expect(await screen.findByTestId('doctor-insurer-offices')).toBeInTheDocument();
		expect(goto).not.toHaveBeenCalled();
		expect(screen.getByTestId('doctor-practice-settings-insurers')).toHaveAttribute(
			'aria-current',
			'page'
		);
		await userEvent.click(screen.getByTestId('doctor-insurer-offices-ok'));
		await waitFor(() => expect(screen.queryByTestId('doctor-insurer-offices')).toBeNull());
		expect(screen.getByRole('checkbox', { name: /Generali/u })).toHaveAttribute(
			'aria-checked',
			'true'
		);
		expect(screen.getByTestId('doctor-insurers-save')).toBeEnabled();
		expect(goto).not.toHaveBeenCalled();
	});
});

describe('🔴 D-W53-84 · screen 90: the hours opened from «Ημερολόγιο» (card w53-w5)', () => {
	const CALENDAR: DoctorCalendarState = { view: 'week', date: '2026-11-16', officeId: null };

	it('D-W53-84: «Ώρες» — the hours’ «‹» below 950 leads back to the calendar as it was; without it, to «Ρυθμίσεις ιατρείου»', async () => {
		media(false);
		open({ section: 'hours', officeId: null, page: null }, CALENDAR);
		expect(await screen.findByTestId('doctor-hours-back')).toHaveAttribute(
			'href',
			'/doctor/calendar?view=week&date=2026-11-16'
		);
	});

	it('D-W53-84: «Αλλαγή» of a day — 89’s «Μία ημέρα» with its date; «‹» and «Άκυρο» lead back to the calendar on that day', async () => {
		media(false);
		vi.mocked(goto).mockClear();
		open(
			{ section: 'hours', officeId: SAMPLE_OFFICE_A, page: { view: 'date', date: '2026-11-16' } },
			CALENDAR
		);
		const page = await screen.findByTestId('doctor-hours-date');
		expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent('Μία ημέρα');
		expect(within(page).getByRole('link', { name: 'Πίσω' })).toHaveAttribute(
			'href',
			'/doctor/calendar?view=week&date=2026-11-16'
		);
		await userEvent.setup().click(screen.getByTestId('doctor-hours-date-cancel'));
		expect(goto).toHaveBeenLastCalledWith('/doctor/calendar?view=week&date=2026-11-16', {
			replaceState: false
		});
	});
});

describe('🔴 D-W53-85.9 · screen 90: every page of the hours’ hub the calendar opened keeps the way back (card w53-w5)', () => {
	const CALENDAR: DoctorCalendarState = { view: 'week', date: '2026-11-16', officeId: null };
	const HUB = `/doctor/practice-settings/hours/${SAMPLE_OFFICE_A}`;
	const KEPT = '?from=calendar&view=week&date=2026-11-16';

	/** The hours of 89 over their own made-up server (its schedules, vacations and writes). */
	function hours(page: DoctorHoursPage | null, calendar: DoctorCalendarReturn | null) {
		const server = sampleHoursServer({ offices: sampleOffices });
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		const client = new QueryClient({
			defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
		});
		vi.mocked(goto).mockClear();
		render(Harness, {
			props: {
				client,
				address: { section: 'hours', officeId: SAMPLE_OFFICE_A, page },
				calendar
			}
		});
		return server;
	}
	const user = () => userEvent.setup({ delay: null });

	it('🔴 D-W53-85.9: the hub the calendar opened — a weekday, «Μία ημέρα», «Διακοπές», the step and the period each keep the calendar and say the hub is their way back (`&back=hours`)', async () => {
		media(false);
		hours(null, CALENDAR);
		const hub = await screen.findByTestId('doctor-hours');
		expect(within(hub).getByTestId('doctor-hours-day-monday')).toHaveAttribute(
			'href',
			`${HUB}/day/monday${KEPT}&back=hours`
		);
		expect(within(hub).getByTestId('doctor-hours-new-day')).toHaveAttribute(
			'href',
			`${HUB}/date${KEPT}&back=hours`
		);
		expect(within(hub).getByTestId('doctor-hours-new-vacation')).toHaveAttribute(
			'href',
			`${HUB}/vacation${KEPT}&back=hours`
		);
		expect(within(hub).getByTestId('doctor-hours-step')).toHaveAttribute(
			'href',
			`${HUB}/step${KEPT}&back=hours`
		);
		expect(within(hub).getByTestId('doctor-hours-period')).toHaveAttribute(
			'href',
			`${HUB}/period${KEPT}&back=hours`
		);
		expect(screen.getByTestId('doctor-hours-back')).toHaveAttribute(
			'href',
			`/doctor/calendar${KEPT.replace('from=calendar&', '')}`
		);
	});

	it('🔴 D-W53-85.9: «Αποθήκευση» of a page of that hub (the step) leads back to the hub, the calendar kept — its «‹» there leads to the calendar on that day', async () => {
		media(false);
		const server = hours({ view: 'step' }, { ...CALENDAR, hub: true });
		const page = await screen.findByTestId('doctor-hours-step-page');
		expect(within(page).getByRole('link', { name: 'Πίσω' })).toHaveAttribute(
			'href',
			`${HUB}${KEPT}`
		);
		const steps = within(screen.getByTestId('doctor-hours-steps')).getAllByRole('radio');
		await user().click(steps[3]);
		await user().click(screen.getByTestId('doctor-hours-step-save'));
		await waitFor(() =>
			expect(goto).toHaveBeenLastCalledWith(`${HUB}${KEPT}`, { replaceState: true })
		);
		expect(server.callsOf('PATCH')).toHaveLength(1);
	});

	it('🔴 D-W53-85.9: «Άκυρο» of a page of that hub (a weekday) leads back to the hub, the calendar kept', async () => {
		media(false);
		hours({ view: 'day', weekday: 'wednesday' }, { ...CALENDAR, hub: true });
		await screen.findByTestId('doctor-hours-day');
		await user().click(screen.getByTestId('doctor-hours-day-cancel'));
		expect(goto).toHaveBeenLastCalledWith(`${HUB}${KEPT}`, { replaceState: false });
	});

	it('D-W53-85.9 (negative): without `from=calendar` everything is as it was — the hub’s pages bare, «‹» to «Ρυθμίσεις ιατρείου», «Αποθήκευση» and «Άκυρο» to the bare hub', async () => {
		media(false);
		hours(null, null);
		const hub = await screen.findByTestId('doctor-hours');
		expect(within(hub).getByTestId('doctor-hours-day-monday')).toHaveAttribute(
			'href',
			`${HUB}/day/monday`
		);
		expect(within(hub).getByTestId('doctor-hours-step')).toHaveAttribute('href', `${HUB}/step`);
		expect(screen.getByTestId('doctor-hours-back')).toHaveAttribute(
			'href',
			'/doctor/practice-settings'
		);
		cleanup();
		hours({ view: 'step' }, null);
		const page = await screen.findByTestId('doctor-hours-step-page');
		expect(within(page).getByRole('link', { name: 'Πίσω' })).toHaveAttribute('href', HUB);
		await user().click(within(screen.getByTestId('doctor-hours-steps')).getAllByRole('radio')[3]);
		await user().click(screen.getByTestId('doctor-hours-step-save'));
		await waitFor(() => expect(goto).toHaveBeenLastCalledWith(HUB, { replaceState: true }));
		cleanup();
		hours({ view: 'day', weekday: 'wednesday' }, null);
		await screen.findByTestId('doctor-hours-day');
		await user().click(screen.getByTestId('doctor-hours-day-cancel'));
		expect(goto).toHaveBeenLastCalledWith(HUB, { replaceState: false });
	});
});

describe('«Ρυθμίσεις κρατήσεων» in «Ρυθμίσεις ιατρείου» (wave 5.3 · screen 91, D-W53-90 … 92)', () => {
	const BOOKING = '/doctor/practice-settings/booking';
	const PHONE = '/profile/account-settings/personal?back=doctor-booking';
	const user = () => userEvent.setup({ delay: null });

	/** The section over its made-up server (the doctor's rules, the schedules, the readiness, the offices). */
	function booking(
		address: DoctorPracticeSettingsAddress,
		input: Parameters<typeof sampleBookingServer>[0] = {}
	) {
		const server = sampleBookingServer(input);
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		const client = new QueryClient({
			defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
		});
		vi.mocked(goto).mockClear();
		render(Harness, { props: { client, address, accountPhone: PHONE } });
		return server;
	}

	it('🔴 D-W53-90 · U-215.3 · U-217 (`91-booking/shots/w-hub-1440.png`): from 950 the hub beside the list — its row the current one, no «‹»; the rows open the pages of the rules, «Κινητό» the account’s mobile flow composed by the screen', async () => {
		media(true);
		booking({ section: 'booking', rule: null });
		expect(screen.getByTestId('doctor-practice-settings')).toHaveAttribute(
			'data-section',
			'booking'
		);
		expect(screen.getByTestId('doctor-practice-settings-booking')).toHaveAttribute(
			'aria-current',
			'page'
		);
		const hub = await within(pane()).findByTestId('doctor-booking');
		expect(within(hub).getByTestId('doctor-booking-back')).toHaveClass('split:hidden');
		expect(within(hub).getByTestId('doctor-booking-rule-mode').querySelector('a')).toHaveAttribute(
			'href',
			`${BOOKING}/mode`
		);
		expect(within(hub).getByTestId('doctor-booking-phone').querySelector('a')).toHaveAttribute(
			'href',
			PHONE
		);
	});

	it('🔴 D-W53-90 (`m-missing.png`): «Ώρες διαθεσιμότητας» of «λείπει» opens screen 89 with the way back (`?from=booking`)', async () => {
		media(false);
		booking({ section: 'booking', rule: null }, { blockers: ['NO_ENABLED_AVAILABILITY'] });
		expect(await screen.findByTestId('doctor-booking-missing-hours-action')).toHaveAttribute(
			'href',
			'/doctor/practice-settings/hours?from=booking'
		);
		expect(screen.getByTestId('doctor-booking-back')).toHaveAttribute(
			'href',
			'/doctor/practice-settings'
		);
	});

	it('🔴 D-W53-91: a rule’s page below 950 — «‹» to the hub; «Αποθήκευση» leads back to the hub in place of the page, «Άκυρο» back to it too', async () => {
		media(false);
		booking({ section: 'booking', rule: 'horizon' });
		const page = await screen.findByTestId('doctor-booking-horizon');
		expect(within(page).getByRole('link', { name: 'Πίσω' })).toHaveAttribute('href', BOOKING);
		await user().click(screen.getByRole('radio', { name: 'Έως 90 ημέρες μπροστά' }));
		await user().click(screen.getByTestId('doctor-booking-horizon-save'));
		await waitFor(() => expect(goto).toHaveBeenLastCalledWith(BOOKING, { replaceState: true }));
		cleanup();
		booking({ section: 'booking', rule: 'notice' });
		await screen.findByTestId('doctor-booking-notice');
		await user().click(screen.getByTestId('doctor-booking-notice-cancel'));
		expect(goto).toHaveBeenLastCalledWith(BOOKING, { replaceState: false });
	});

	it('🔴 D-W53-90: the hours opened from «Ρυθμίσεις κρατήσεων» — their «‹» below 950 leads back to it, and every page of their hub keeps the way; without it, as it was', async () => {
		media(false);
		const server = sampleHoursServer({ offices: sampleOffices });
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		const client = new QueryClient({
			defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
		});
		render(Harness, {
			props: {
				client,
				address: { section: 'hours', officeId: SAMPLE_OFFICE_A, page: null },
				fromBooking: true
			}
		});
		const hub = await screen.findByTestId('doctor-hours');
		expect(screen.getByTestId('doctor-hours-back')).toHaveAttribute('href', BOOKING);
		expect(within(hub).getByTestId('doctor-hours-step')).toHaveAttribute(
			'href',
			`/doctor/practice-settings/hours/${SAMPLE_OFFICE_A}/step?from=booking`
		);
	});
});

describe('«Σύνδεση ημερολογίου» in «Ρυθμίσεις ιατρείου» (wave 5.3 · screen 92, D-W53-100)', () => {
	const HUB = '/doctor/practice-settings/calendar-sync';
	const user = () => userEvent.setup({ delay: null });

	/** The section over its made-up server (Google Calendar syncing, Outlook not connected). */
	function calendarSync(
		address: DoctorPracticeSettingsAddress,
		props: {
			calendarSyncReturn?: { outcome: DoctorCalendarSyncOutcome | null } | null;
			leave?: (url: string) => void;
		} = {}
	) {
		const server = sampleCalendarSyncServer();
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		const client = new QueryClient({
			defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
		});
		vi.mocked(goto).mockClear();
		render(Harness, { props: { client, address, ...props } });
		return server;
	}

	it('🔴 D-W53-100.1 · U-215.3 · U-217 (`92-calsync/shots/w-google-1440.png`): from 950 the hub beside the list — its row the current one, no «‹»; the rows of a card open its pages', async () => {
		media(true);
		calendarSync({ section: 'calendar-sync', choice: null });
		expect(screen.getByTestId('doctor-practice-settings')).toHaveAttribute(
			'data-section',
			'calendar-sync'
		);
		expect(screen.getByTestId('doctor-practice-settings-calendar-sync')).toHaveAttribute(
			'aria-current',
			'page'
		);
		const hub = await within(pane()).findByTestId('doctor-calendar-sync');
		expect(within(hub).getByTestId('doctor-calendar-sync-back')).toHaveClass('split:hidden');
		expect(
			within(hub).getByTestId('doctor-calendar-sync-google-write').querySelector('a')
		).toHaveAttribute('href', `${HUB}/google/write`);
		expect(goto).not.toHaveBeenCalled();
	});

	it('🔴 D-W53-100.3 · U-112.2: the return from the provider — its message over the cards, kept by the page, and its words leave the address at once (the hub’s own address in place of the entry, `replaceState: true`); words out of the lists show nothing and leave too', async () => {
		media(false);
		const left = { replaceState: true, noScroll: true, keepFocus: true };
		calendarSync(
			{ section: 'calendar-sync', choice: null },
			{ calendarSyncReturn: { outcome: { code: 'CONSENT_DENIED', provider: 'google' } } }
		);
		expect(await screen.findByTestId('doctor-calendar-sync-banner')).toHaveTextContent(
			'Δεν δώσατε άδεια στο Google. Δοκιμάστε ξανά όποτε θέλετε.'
		);
		expect(goto).toHaveBeenCalledTimes(1);
		expect(goto).toHaveBeenCalledWith(HUB, left);
		cleanup();
		calendarSync(
			{ section: 'calendar-sync', choice: null },
			{ calendarSyncReturn: { outcome: null } }
		);
		await screen.findByTestId('doctor-calendar-sync');
		expect(screen.queryByTestId('doctor-calendar-sync-banner')).toBeNull();
		expect(goto).toHaveBeenCalledTimes(1);
		expect(goto).toHaveBeenCalledWith(HUB, left);
	});

	it('🔴 D-W53-100.3: «Σύνδεση» sends the hub’s absolute address on the web’s origin — in the page’s language — and the whole page leaves', async () => {
		media(false);
		const leave = vi.fn();
		const server = calendarSync({ section: 'calendar-sync', choice: null }, { leave });
		await screen.findByTestId('doctor-calendar-sync');
		await user().click(
			within(screen.getByTestId('doctor-calendar-sync-microsoft')).getByRole('button', {
				name: 'Σύνδεση'
			})
		);
		await waitFor(() => expect(leave).toHaveBeenCalledTimes(1));
		expect(server.callsOf('POST', '/init')[0]?.body).toEqual({
			redirectUrl: `${window.location.origin}${HUB}`
		});
	});

	it('🔴 D-W53-100.6: a page of the choice below 950 — «‹» to the hub; «Αποθήκευση» leads back to the hub in place of the page, «Άκυρο» back to it too', async () => {
		media(false);
		calendarSync({ section: 'calendar-sync', choice: { provider: 'google', page: 'write' } });
		const page = await screen.findByTestId('doctor-calendar-sync-google-write');
		expect(within(page).getByRole('link', { name: 'Πίσω' })).toHaveAttribute('href', HUB);
		await user().click(screen.getByRole('radio', { name: 'Κλινική' }));
		await user().click(screen.getByTestId('doctor-calendar-sync-google-write-save'));
		await waitFor(() => expect(goto).toHaveBeenLastCalledWith(HUB, { replaceState: true }));
		cleanup();
		calendarSync({ section: 'calendar-sync', choice: { provider: 'google', page: 'read' } });
		await screen.findByTestId('doctor-calendar-sync-google-read');
		await user().click(screen.getByTestId('doctor-calendar-sync-google-read-cancel'));
		expect(goto).toHaveBeenLastCalledWith(HUB, { replaceState: false });
	});
});

describe('«Ειδοποιήσεις και SMS» in «Ρυθμίσεις ιατρείου» (wave 5.3 · screen 93, D-W53-104)', () => {
	const HUB = '/doctor/practice-settings/notifications';

	/** The section over its made-up server (the seed's doctor 8: a package, its history). */
	function sms(address: DoctorPracticeSettingsAddress) {
		const server = sampleSmsServer();
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		const client = new QueryClient({
			defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
		});
		vi.mocked(goto).mockClear();
		render(Harness, { props: { client, address } });
		return server;
	}

	it('🔴 D-W53-104.1 · U-215.3 · U-217 (`93-sms/shots/w-hub-1440.png`): from 950 the page beside the list — its row the current one, no «‹»; «Ιστορικό» opens its page; «γράψτε μας» the Help Centre’s contact', async () => {
		media(true);
		sms({ section: 'notifications', page: null });
		expect(screen.getByTestId('doctor-practice-settings')).toHaveAttribute(
			'data-section',
			'notifications'
		);
		expect(screen.getByTestId('doctor-practice-settings-notifications')).toHaveAttribute(
			'aria-current',
			'page'
		);
		const page = await within(pane()).findByTestId('doctor-notifications');
		expect(within(page).getByTestId('doctor-notifications-back')).toHaveClass('split:hidden');
		await within(page).findByTestId('doctor-sms-switches');
		expect(within(page).getByTestId('doctor-sms-history-link')).toHaveAttribute(
			'href',
			`${HUB}/history`
		);
		expect(within(page).getByTestId('doctor-sms-foot-help')).toHaveAttribute(
			'href',
			'/help#help-contact'
		);
		expect(document.title).toBe('Ειδοποιήσεις και SMS | eDoctor');
		expect(goto).not.toHaveBeenCalled();
	});

	it('🔴 D-W53-104.1: «Ιστορικό SMS» below 950 — in the section’s place, «‹» to the page; from 950 beside the list, the row still the current one', async () => {
		media(false);
		sms({ section: 'notifications', page: 'history' });
		const history = await screen.findByTestId('doctor-sms-history');
		expect(within(history).getByTestId('doctor-sms-history-back')).toHaveAttribute('href', HUB);
		expect(document.title).toBe('Ιστορικό SMS | eDoctor');
		cleanup();
		media(true);
		sms({ section: 'notifications', page: 'history' });
		await within(pane()).findByTestId('doctor-sms-history');
		expect(screen.getByTestId('doctor-practice-settings-notifications')).toHaveAttribute(
			'aria-current',
			'page'
		);
	});
});

describe('«Λογαριασμός γιατρού» in «Ρυθμίσεις ιατρείου» (wave 5.3 · screen 94, D-W53-108)', () => {
	const HUB = '/doctor/practice-settings/account';
	const user = () => userEvent.setup({ delay: null });

	/** The section over its made-up server (the seed's `demo-doctor-review`: active, the next under review). */
	function account(address: DoctorPracticeSettingsAddress) {
		const server = sampleAccountServer();
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		const client = new QueryClient({
			defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
		});
		vi.mocked(goto).mockClear();
		render(Harness, { props: { client, address } });
		return server;
	}

	it('🔴 D-W53-108.1 · U-215.3 · U-217 (`94-account/shots/w-hub-1440.png`): from 950 the hub beside the list — its row the current one, no «‹»; its rows open its pages and the doctors’ terms', async () => {
		media(true);
		account({ section: 'account', page: null });
		expect(screen.getByTestId('doctor-practice-settings')).toHaveAttribute(
			'data-section',
			'account'
		);
		expect(screen.getByTestId('doctor-practice-settings-account')).toHaveAttribute(
			'aria-current',
			'page'
		);
		const hub = await within(pane()).findByTestId('doctor-account');
		expect(within(hub).getByTestId('doctor-account-back')).toHaveClass('split:hidden');
		const link = (testId: string) =>
			within(hub).getByTestId(testId).querySelector('a')?.getAttribute('href');
		expect(link('doctor-account-row-licences')).toBe(`${HUB}/licences`);
		expect(link('doctor-account-row-email')).toBe(`${HUB}/email`);
		expect(link('doctor-account-row-insurance')).toBe(`${HUB}/insurance`);
		expect(link('doctor-account-row-terms')).toBe('/legal/doctor-marketplace-terms');
		expect(document.title).toBe('Λογαριασμός γιατρού | eDoctor');
		expect(goto).not.toHaveBeenCalled();
	});

	it('🔴 D-W53-108.1: a page of the account below 950 — in the section’s place, «‹» to the hub; «Άκυρο» of the insurance leads back to it, keeping the history', async () => {
		media(false);
		account({ section: 'account', page: 'licences' });
		const licences = await screen.findByTestId('doctor-account-licences');
		expect(within(licences).getByTestId('doctor-account-licences-back')).toHaveAttribute(
			'href',
			HUB
		);
		expect(document.title).toBe('Οι άδειές σας | eDoctor');
		cleanup();
		account({ section: 'account', page: 'insurance' });
		await screen.findByTestId('doctor-account-insurance');
		expect(document.title).toBe('Ασφάλιση αστικής ευθύνης | eDoctor');
		await user().click(screen.getByTestId('doctor-account-insurance-cancel'));
		expect(goto).toHaveBeenLastCalledWith(HUB, { replaceState: false });
		cleanup();
		media(true);
		account({ section: 'account', page: 'email' });
		await within(pane()).findByTestId('doctor-account-email');
		expect(screen.getByTestId('doctor-practice-settings-account')).toHaveAttribute(
			'aria-current',
			'page'
		);
	});
});

describe('🔴 wave 6.1 · screen 95 — «Λογαριασμός γιατρού» of the till’s licence alone (D-W61-1B, U-215.3)', () => {
	const HUB = '/doctor/practice-settings/account';

	function alone(address: DoctorPracticeSettingsAddress, kind: 'payments' | 'doctor' = 'payments') {
		const server = sampleAccountServer();
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		const client = new QueryClient({
			defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
		});
		vi.mocked(goto).mockClear();
		const standing = new DoctorStanding({
			facts: () => ({
				kind,
				notice: null,
				lastMode: 'DOCTOR',
				card: null,
				till: { status: 'ACTIVE', endsAt: '2027-01-01T00:00:00.000Z' }
			}),
			switchTo: vi.fn(async () => true)
		});
		render(Harness, { props: { client, address, standing } });
		return server;
	}

	it('🔴 D-W61-1B: below 950 the section alone — its «‹» back to his «Μενού»; no list of the practice’s sections, no `SplitView`', async () => {
		media(false);
		alone({ section: 'account', page: null });
		const main = screen.getByTestId('doctor-practice-settings');
		expect(main).toHaveAttribute('data-alone', 'true');
		expect(main).toHaveAttribute('data-section', 'account');
		const hub = await screen.findByTestId('doctor-account');
		expect(within(hub).getByTestId('doctor-account-back')).toHaveAttribute('href', '/doctor/menu');
		expect(screen.queryByTestId('doctor-practice-settings-split')).toBeNull();
		expect(main.querySelector('[data-slot="split-view"]')).toBeNull();
		expect(main).not.toHaveTextContent(
			/Ώρες διαθεσιμότητας|Ιατρεία|Ρυθμίσεις κρατήσεων|Σύνδεση ημερολογίου|Ασφαλιστικοί φορείς|Ειδοποιήσεις και SMS/u
		);
		expect(screen.queryByTestId('doctor-practice-settings-account')).toBeNull();
		expect(document.title).toBe('Λογαριασμός γιατρού | eDoctor');
	});

	it('🔴 D-W61-1B · U-215.3 · U-217: from 950 the section in the MIDDLE of the page’s frame at the right column’s width — no «‹», no list; its rows open its pages and the doctors’ terms', async () => {
		media(true);
		alone({ section: 'account', page: null });
		const box = screen.getByTestId('doctor-practice-settings-alone');
		expect(box).toHaveClass(
			'split:mx-auto',
			'split:max-w-wide',
			'split:px-pane-inset',
			'split:pt-section',
			'laptop:pt-reading-gap'
		);
		expect(box.firstElementChild).toHaveClass('split:mx-auto', 'split:max-w-split-solo');
		const hub = await within(box).findByTestId('doctor-account');
		expect(within(hub).getByTestId('doctor-account-back')).toHaveClass('split:hidden');
		const link = (testId: string) =>
			within(hub).getByTestId(testId).querySelector('a')?.getAttribute('href');
		expect(link('doctor-account-row-licences')).toBe(`${HUB}/licences`);
		expect(link('doctor-account-row-terms')).toBe('/legal/doctor-marketplace-terms');
		expect(screen.queryByTestId('doctor-practice-settings-split')).toBeNull();
		expect(goto).not.toHaveBeenCalled();
	});

	it('🔴 D-W61-1B: a page of the account alone too — «‹» to the hub; «Άκυρο» of the insurance back to it', async () => {
		media(false);
		alone({ section: 'account', page: 'licences' });
		const licences = await screen.findByTestId('doctor-account-licences');
		expect(within(licences).getByTestId('doctor-account-licences-back')).toHaveAttribute(
			'href',
			HUB
		);
		expect(screen.getByTestId('doctor-practice-settings')).toHaveAttribute('data-alone', 'true');
		cleanup();
		alone({ section: 'account', page: 'insurance' });
		await screen.findByTestId('doctor-account-insurance');
		await userEvent
			.setup({ delay: null })
			.click(screen.getByTestId('doctor-account-insurance-cancel'));
		expect(goto).toHaveBeenLastCalledWith(HUB, { replaceState: false });
	});

	it('(negative) two licences keep «Λογαριασμός γιατρού» inside «Ρυθμίσεις ιατρείου», beside its list, «‹» to it', async () => {
		media(false);
		alone({ section: 'account', page: null }, 'doctor');
		expect(screen.getByTestId('doctor-practice-settings')).not.toHaveAttribute('data-alone');
		expect(screen.getByTestId('doctor-practice-settings-split')).toBeInTheDocument();
		const hub = await screen.findByTestId('doctor-account');
		expect(within(hub).getByTestId('doctor-account-back')).toHaveAttribute(
			'href',
			'/doctor/practice-settings'
		);
	});
});

/*
 * Wave 6.4 · screen 136 (D-W64-77, U-324; card w64-w7 §3): the gear of the till-only doctor's 75 opens 93's own address —
 * «Ειδοποιήσεις» alone, his rows alone, no SMS to patients (`136-notify/shots/k2-settings.png`, `k2-w-settings.png`).
 */
describe('🔴 D-W64-77 · screen 136 — «Ειδοποιήσεις» of the till’s licence alone', () => {
	const tillStanding = (kind: 'payments' | 'doctor', till: 'ACTIVE' | 'EXPIRED' = 'ACTIVE') =>
		new DoctorStanding({
			facts: () => ({
				kind,
				notice: null,
				lastMode: 'DOCTOR',
				card: null,
				till: { status: till, endsAt: '2027-01-01T00:00:00.000Z' }
			}),
			switchTo: vi.fn(async () => true)
		});

	function notificationsOf(
		standing: DoctorStanding,
		address: DoctorPracticeSettingsAddress = { section: 'notifications', page: null }
	) {
		const server = sampleSmsServer();
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		const client = new QueryClient({
			defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
		});
		vi.mocked(goto).mockClear();
		render(Harness, { props: { client, address, standing } });
		return server;
	}

	it.each([
		['Β', 'ACTIVE'],
		['Δ', 'EXPIRED']
	] as const)(
		'🔴 D-W64-77 (`k2-settings.png`): %s below 950 — the page alone: «Ειδοποιήσεις», «Οι ειδοποιήσεις σας», «‹» to his list; no list of the practice, no SMS — nothing of it asked',
		async (_kind, till) => {
			media(false);
			const server = notificationsOf(tillStanding('payments', till));
			const main = screen.getByTestId('doctor-practice-settings');
			expect(main).toHaveAttribute('data-alone', 'true');
			expect(main).toHaveAttribute('data-section', 'notifications');
			const page = await screen.findByTestId('doctor-notifications');
			expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent(/^Ειδοποιήσεις$/u);
			expect(within(page).getByTestId('doctor-notifications-yours-title')).toHaveTextContent(
				'Οι ειδοποιήσεις σας'
			);
			expect(within(page).getByTestId('doctor-notifications-back')).toHaveAttribute(
				'href',
				'/doctor/notifications'
			);
			expect(screen.queryByTestId('doctor-practice-settings-split')).toBeNull();
			expect(screen.queryByTestId('doctor-sms-title')).toBeNull();
			expect(screen.queryByTestId('doctor-sms-wait')).toBeNull();
			expect(screen.queryByTestId('doctor-sms-foot')).toBeNull();
			expect(main).not.toHaveTextContent(/SMS|ασθεν/u);
			await new Promise((resolve) => setTimeout(resolve, 20));
			expect(server.calls).toHaveLength(0);
			expect(document.title).toBe('Ειδοποιήσεις | eDoctor');
			expect(goto).not.toHaveBeenCalled();
		}
	);

	it('🔴 D-W64-77 · U-217 (`k2-w-settings.png`): from 950 the page in the MIDDLE of the frame, alone — and its «‹» stays (the prototype’s: the gear is his only way in)', async () => {
		media(true);
		notificationsOf(tillStanding('payments'));
		const box = screen.getByTestId('doctor-practice-settings-alone');
		expect(box.firstElementChild).toHaveClass('split:mx-auto', 'split:max-w-split-solo');
		const page = await within(box).findByTestId('doctor-notifications');
		expect(within(page).getByTestId('doctor-notifications-back')).not.toHaveClass('split:hidden');
		expect(screen.queryByTestId('doctor-practice-settings-notifications')).toBeNull();
	});

	it('🔴 D-W64-77 (negative): Γ — two licences keep «Ειδοποιήσεις και SMS» inside «Ρυθμίσεις ιατρείου», beside its list, with the SMS; «‹» below 950 to «Ρυθμίσεις ιατρείου»', async () => {
		media(false);
		const server = notificationsOf(tillStanding('doctor'));
		expect(screen.getByTestId('doctor-practice-settings')).not.toHaveAttribute('data-alone');
		expect(screen.getByTestId('doctor-practice-settings-split')).toBeInTheDocument();
		const page = await screen.findByTestId('doctor-notifications');
		expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Ειδοποιήσεις και SMS'
		);
		expect(within(page).getByTestId('doctor-notifications-back')).toHaveAttribute(
			'href',
			'/doctor/practice-settings'
		);
		await screen.findByTestId('doctor-sms-switches');
		expect(server.callsOf('GET', '/notification/settings/me')).toHaveLength(1);
	});

	it('D-W64-77 (negative): «Ιστορικό SMS» is not alone for the till’s licence (the frame sends him home: not his page)', async () => {
		media(false);
		notificationsOf(tillStanding('payments'), { section: 'notifications', page: 'history' });
		expect(screen.getByTestId('doctor-practice-settings')).not.toHaveAttribute('data-alone');
	});
});
