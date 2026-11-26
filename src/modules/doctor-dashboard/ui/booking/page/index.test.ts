import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import {
	SAMPLE_SCHEDULE_A,
	SAMPLE_SCHEDULE_B
} from '$modules/doctor-dashboard/api/availability/availability.sample';
import {
	sampleBookingRules,
	sampleBookingSchedules,
	sampleBookingServer
} from '$modules/doctor-dashboard/api/booking/booking.sample';
import {
	SAMPLE_OFFICE_A,
	SAMPLE_OFFICE_B,
	sampleOfficeItem,
	sampleOffices
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import type { DoctorBookingRule } from '$modules/doctor-dashboard/lib/paths';
import Harness from './booking.harness.svelte';

/*
 * Wave 5.3 · screen 91 «Ρυθμίσεις κρατήσεων» (U-237, D-W53-90 … 92): the hub and the page of each rule, with the server
 * stubbed at `fetch` (the module's precedent): the prototype's doctor — «Με έγκριση», 8 hours, 2 hours, 60 days, online
 * on — with «Πατησίων 45: άμεσα». No date is read (the rules hold no day). Made-up offices, people and ids only.
 */
type ServerInput = Parameters<typeof sampleBookingServer>[0];
const MASK = '+30 69•• ••• 412';

function serve(input: ServerInput = {}) {
	const server = sampleBookingServer(input);
	vi.stubGlobal('fetch', vi.fn(server.fetch));
	return server;
}

const member = (expire = vi.fn()) =>
	new Session({
		status: () => 'member',
		member: () => ({ firstName: 'Ελένη', maskedLoginPhone: MASK }),
		signOut: async () => undefined,
		expire
	});

function open(options: { rule?: DoctorBookingRule | null; session?: Session } = {}) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	const toasts = new ToastState();
	const show = vi.spyOn(toasts, 'show');
	const onHub = vi.fn();
	const onWrite = vi.fn();
	const view = render(Harness, {
		props: { client, toasts, onHub, onWrite, session: options.session ?? member(), ...options }
	});
	return { client, show, onHub, onWrite, ...view };
}

const user = () => userEvent.setup({ delay: null });
const hub = () => screen.findByTestId('doctor-booking');
/** A row's words, each of its lines on its own: its name, what it holds, what it lacks. */
const rowText = (testId: string) =>
	[...screen.getByTestId(testId).querySelectorAll('[data-slot^="doctor-booking-row-"]')]
		.map((line) => line.textContent?.trim())
		.filter(Boolean)
		.join(' ');
const toastOf = (show: ReturnType<typeof vi.spyOn>) =>
	(show.mock.calls.at(-1)?.[0] as { message?: string } | undefined)?.message;
const oneOffice = () => [sampleOffices()[0]];
const oneSchedule = () => [sampleBookingSchedules()[0]];
const patches = (server: ReturnType<typeof sampleBookingServer>) =>
	server.callsOf('PATCH').map((call) => ({ path: call.path, body: call.body }));

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('«Ρυθμίσεις κρατήσεων» (wave 5.3 · screen 91), the hub', () => {
	it('🔴 U-237.1 · D-W53-90 (`91-booking/shots/m-hub.png`, `w-hub-1440.png`): the title and its line, «Δέχεστε ραντεβού online» on, the four rules with their values and «Πατησίων 45: άμεσα», «Κινητό» as the server hides it, the platform’s constants', async () => {
		serve();
		open();
		await hub();
		expect(
			screen.getByRole('heading', { level: 2, name: 'Ρυθμίσεις κρατήσεων' })
		).toBeInTheDocument();
		expect(screen.getByTestId('doctor-booking-lead')).toHaveTextContent(
			'Πώς σας κλείνουν ραντεβού οι ασθενείς.'
		);
		expect(screen.getByTestId('doctor-booking-back')).toHaveAttribute(
			'href',
			'/doctor/practice-settings'
		);
		expect(screen.getByTestId('doctor-booking-back')).toHaveClass('split:hidden');
		const online = screen.getByTestId('doctor-booking-online-switch');
		expect(online).toHaveAttribute('aria-checked', 'true');
		expect(online).not.toBeDisabled();
		expect(screen.getByRole('switch', { name: 'Δέχεστε ραντεβού online' })).toBe(online);
		expect(screen.getByTestId('doctor-booking-online')).toHaveTextContent(
			'Οι ασθενείς βλέπουν τις ελεύθερες ώρες σας και κλείνουν.'
		);
		expect(screen.queryByTestId('doctor-booking-missing')).toBeNull();
		expect(rowText('doctor-booking-rule-mode')).toBe(
			'Πώς κλείνονται τα ραντεβού Με έγκριση Πατησίων 45: άμεσα'
		);
		expect(rowText('doctor-booking-rule-cancellation')).toBe(
			'Ακύρωση ή αλλαγή από τον ασθενή Έως 8 ώρες πριν'
		);
		expect(rowText('doctor-booking-rule-notice')).toBe(
			'Πόσο νωρίτερα κλείνουν Τουλάχιστον 2 ώρες πριν'
		);
		expect(rowText('doctor-booking-rule-horizon')).toBe(
			'Πόσο μπροστά κλείνουν Έως 60 ημέρες μπροστά'
		);
		expect(rowText('doctor-booking-phone')).toBe(
			`Κινητό ${MASK} Επαληθευμένο · εδώ σας στέλνουμε τα SMS`
		);
		const links = within(screen.getByTestId('doctor-booking-rules')).getAllByRole('link');
		expect(links.map((link) => link.getAttribute('href'))).toEqual([
			'/doctor/practice-settings/booking/mode',
			'/doctor/practice-settings/booking/cancellation',
			'/doctor/practice-settings/booking/notice',
			'/doctor/practice-settings/booking/horizon',
			'/profile/account-settings/personal?back=doctor-booking'
		]);
		expect(screen.getByTestId('doctor-booking-foot')).toHaveTextContent(
			'Ίδια για όλους: ένα αίτημα λήγει αν δεν απαντήσετε σε 24 ώρες ή 1 ώρα πριν από την ώρα του. Ο ασθενής παίρνει υπενθύμιση 24 ώρες πριν. Οι ώρες, το ημερολόγιο και τα SMS έχουν τις δικές τους γραμμές στις «Ρυθμίσεις ιατρείου».'
		);
	});

	it('🔴 D-W53-91 (`m-missing.png`): without a verified mobile — the fact says it, with no blocker — the switch is off and held, «Για να δέχεστε ραντεβού λείπει:» with «Επαλήθευση κινητού» to the mobile’s flow, and «Κινητό» says «Δεν έχει επαληθευτεί» with its dot', async () => {
		serve({ phoneVerified: false, blockers: ['APPOINTMENT_INTENT_MISSING'] });
		open();
		await hub();
		const online = await screen.findByTestId('doctor-booking-online-switch');
		await waitFor(() => expect(online).toBeDisabled());
		expect(online).toHaveAttribute('aria-checked', 'false');
		expect(screen.getByTestId('doctor-booking-online')).toHaveTextContent(
			'Δεν σας κλείνουν νέα ραντεβού, σε κανένα ιατρείο. Όσα έχουν κλειστεί μένουν.'
		);
		const missing = screen.getByTestId('doctor-booking-missing');
		expect(missing).toHaveTextContent(/^Για να δέχεστε ραντεβού λείπει:/u);
		expect(screen.getByTestId('doctor-booking-missing-phone')).toHaveTextContent(
			'Επαληθευμένο κινητό: εκεί σας στέλνουμε τα SMS των ραντεβού.'
		);
		expect(screen.getByTestId('doctor-booking-missing-phone-action')).toHaveTextContent(
			'Επαλήθευση κινητού'
		);
		expect(screen.getByTestId('doctor-booking-missing-phone-action')).toHaveAttribute(
			'href',
			'/profile/account-settings/personal?back=doctor-booking'
		);
		expect(screen.queryByTestId('doctor-booking-missing-hours')).toBeNull();
		// The intent's blocker is not the page's to say.
		expect(missing).not.toHaveTextContent(/πρόθεση|intent/iu);
		expect(rowText('doctor-booking-phone')).toBe(`Κινητό ${MASK} Δεν έχει επαληθευτεί`);
		expect(screen.getByTestId('doctor-booking-phone')).toHaveAttribute('data-missing');
		expect(
			screen
				.getByTestId('doctor-booking-phone')
				.querySelector('[data-slot="doctor-booking-row-dot"]')
		).not.toBeNull();
	});

	it('🔴 D-W53-91 · D-W53-89.2: without hours «Ώρες σε ένα ιατρείο τουλάχιστον.» with «Ώρες διαθεσιμότητας» to screen 89 and back; with both missing «λείπουν:», the mobile first', async () => {
		serve({ blockers: ['NO_ENABLED_AVAILABILITY', 'APPOINTMENTS_DISABLED'] });
		const first = open();
		await hub();
		expect(await screen.findByTestId('doctor-booking-missing-hours')).toHaveTextContent(
			'Ώρες σε ένα ιατρείο τουλάχιστον.'
		);
		expect(screen.getByTestId('doctor-booking-missing-hours-action')).toHaveAttribute(
			'href',
			'/doctor/practice-settings/hours?from=booking'
		);
		expect(screen.getByTestId('doctor-booking-missing-hours-action')).toHaveTextContent(
			'Ώρες διαθεσιμότητας'
		);
		expect(screen.getByTestId('doctor-booking-online-switch')).toBeDisabled();
		first.unmount();
		vi.unstubAllGlobals();
		serve({
			phoneVerified: false,
			blockers: ['NO_ENABLED_AVAILABILITY', 'DOCTOR_PHONE_UNVERIFIED']
		});
		open();
		await hub();
		const missing = await screen.findByTestId('doctor-booking-missing');
		expect(missing).toHaveTextContent(/^Για να δέχεστε ραντεβού λείπουν:/u);
		expect(
			[...missing.querySelectorAll('[data-testid^="doctor-booking-missing-"]')]
				.map((item) => item.getAttribute('data-testid'))
				.filter((id) => !id?.endsWith('-action'))
		).toEqual(['doctor-booking-missing-phone', 'doctor-booking-missing-hours']);
	});

	it('🔴 D-W53-90 (`m-off.png`): the doctor turned it off — off, NOT held; a press writes `appointmentsEnabled` alone, the switch shows it and says «Δέχεστε ραντεβού online.»; off again «Δεν σας κλείνουν νέα ραντεβού…»', async () => {
		const server = serve({ rules: { ...sampleBookingRules(), appointmentsEnabled: false } });
		const page = open();
		await hub();
		const online = screen.getByTestId('doctor-booking-online-switch');
		expect(online).toHaveAttribute('aria-checked', 'false');
		expect(online).not.toBeDisabled();
		await user().click(online);
		await waitFor(() => expect(online).toHaveAttribute('aria-checked', 'true'));
		expect(patches(server)).toEqual([
			{ path: '/doctor/profile/base', body: { appointmentsEnabled: true } }
		]);
		await waitFor(() => expect(toastOf(page.show)).toBe('Δέχεστε ραντεβού online.'));
		expect(page.onWrite).toHaveBeenCalled();
		await user().click(online);
		await waitFor(() => expect(online).toHaveAttribute('aria-checked', 'false'));
		expect(patches(server).at(-1)).toEqual({
			path: '/doctor/profile/base',
			body: { appointmentsEnabled: false }
		});
		await waitFor(() =>
			expect(toastOf(page.show)).toBe('Δεν σας κλείνουν νέα ραντεβού. Όσα έχουν κλειστεί μένουν.')
		);
		expect(page.onHub).not.toHaveBeenCalled();
	});

	it('🔴 D-W53-88.3 (negative): the server refuses the switch without a verified mobile (403 `DOCTOR_PHONE_UNVERIFIED`) — the page says what is missing and the switch stays off', async () => {
		const server = serve({ rules: { ...sampleBookingRules(), appointmentsEnabled: false } });
		server.refuse('PATCH', '/doctor/profile/base', 403, 'Forbidden: DOCTOR_PHONE_UNVERIFIED');
		open();
		await hub();
		const online = screen.getByTestId('doctor-booking-online-switch');
		await user().click(online);
		expect(await screen.findByTestId('doctor-booking-failure')).toHaveTextContent(
			'Επαληθευμένο κινητό: εκεί σας στέλνουμε τα SMS των ραντεβού.'
		);
		expect(online).toHaveAttribute('aria-checked', 'false');
	});

	it('🔴 D-W53-88.1 (`m-one.png`): one office with a schedule (three offices) — no office line under any rule', async () => {
		serve({ schedules: oneSchedule() });
		open();
		await hub();
		expect(rowText('doctor-booking-rule-mode')).toBe('Πώς κλείνονται τα ραντεβού Με έγκριση');
	});

	it('🔴 D-W53-88.2: a value of the server outside the page’s list reads in the same words (3 hours)', async () => {
		serve({ rules: { ...sampleBookingRules(), cancellationCutoffHours: 3 } });
		open();
		await hub();
		expect(rowText('doctor-booking-rule-cancellation')).toBe(
			'Ακύρωση ή αλλαγή από τον ασθενή Έως 3 ώρες πριν'
		);
	});

	it('the reads without an answer say so with «Δοκιμάστε ξανά» (never an empty page); a `401` ends the session once', async () => {
		const server = serve();
		// Twice: the read asks again once by itself before it says it failed.
		server.refuse('GET', '/doctor/profile/base', 500);
		server.refuse('GET', '/doctor/profile/base', 500);
		open();
		expect(await screen.findByTestId('doctor-booking-closed')).toBeInTheDocument();
		await user().click(screen.getByTestId('doctor-booking-retry'));
		expect(await hub()).toBeInTheDocument();
		vi.unstubAllGlobals();
		const expire = vi.fn();
		const refused = serve();
		refused.refuse('GET', '/availability/availabilities', 401, 'Unauthorized');
		open({ session: member(expire) });
		await waitFor(() => expect(expire).toHaveBeenCalledTimes(1));
	});

	it('U-65.6 (negative): an office’s street with markup is text — never HTML', async () => {
		serve({
			offices: () => [
				sampleOffices()[0],
				sampleOfficeItem({
					id: SAMPLE_OFFICE_B,
					street: '<img src=x onerror=alert(1)>',
					streetNumber: '45',
					city: 'Αθήνα',
					postalCode: '10681'
				})
			]
		});
		open();
		await hub();
		const row = screen.getByTestId('doctor-booking-rule-mode');
		expect(row.querySelector('img')).toBeNull();
		expect(row).toHaveTextContent('<img src=x onerror=alert(1)> 45: άμεσα');
	});
});

describe('«Ρυθμίσεις κρατήσεων» (wave 5.3 · screen 91), the page of a rule', () => {
	const page = (rule: DoctorBookingRule) => screen.findByTestId(`doctor-booking-${rule}`);
	const office = (rule: DoctorBookingRule, id: string) =>
		screen.getByTestId(`doctor-booking-${rule}-office-${id}`);

	it('🔴 U-237.1 · D-W53-90 (`m-mode.png`, `w-mode-1440.png`): «Πώς κλείνονται τα ραντεβού» — its line, «Άμεσα» / «Με έγκριση» with their lines, «Με έγκριση» chosen; «Σε κάποιο ιατρείο διαφορετικά» with a field per office; the note; «Αποθήκευση» waits for a change', async () => {
		serve();
		open({ rule: 'mode' });
		await page('mode');
		expect(screen.getByRole('heading', { name: 'Πώς κλείνονται τα ραντεβού' })).toBeInTheDocument();
		expect(screen.getByText('Άμεσα, ή αφού τα εγκρίνετε εσείς.')).toBeInTheDocument();
		const radios = within(screen.getByTestId('doctor-booking-mode-choices')).getAllByRole('radio');
		expect(radios.map((radio) => radio.textContent?.replace(/\s+/gu, ' ').trim())).toEqual([
			'Άμεσα Ο ασθενής κλείνει και το ραντεβού επιβεβαιώνεται αμέσως.',
			'Με έγκριση Ο ασθενής στέλνει αίτημα, και εσείς το επιβεβαιώνετε ή το απορρίπτετε.'
		]);
		expect(radios[1]).toHaveAttribute('aria-checked', 'true');
		expect(screen.getByText('Σε κάποιο ιατρείο διαφορετικά')).toBeInTheDocument();
		const kifisias = office('mode', SAMPLE_OFFICE_A);
		expect(kifisias).toHaveAccessibleName('Λεωφ. Κηφισίας 120');
		expect(kifisias).toHaveTextContent('Λεωφ. Κηφισίας 120 Όπως παραπάνω');
		expect(office('mode', SAMPLE_OFFICE_B)).toHaveTextContent('Πατησίων 45 Άμεσα');
		expect(screen.getByTestId('doctor-booking-mode-note')).toHaveTextContent(
			'Ισχύει για τα νέα ραντεβού. Όσα αιτήματα περιμένουν, περιμένουν την απάντησή σας.'
		);
		expect(screen.getByTestId('doctor-booking-mode-save')).toBeDisabled();
	});

	it('🔴 D-W53-91 («Αποθήκευση» only with the field that changed): «Άμεσα» writes the doctor’s mode alone — no office — then «Αποθηκεύτηκε.» and back to the hub', async () => {
		const server = serve();
		const view = open({ rule: 'mode' });
		await page('mode');
		await user().click(screen.getByRole('radio', { name: /^Άμεσα/u }));
		const save = screen.getByTestId('doctor-booking-mode-save');
		expect(save).not.toBeDisabled();
		await user().click(save);
		await waitFor(() => expect(view.onHub).toHaveBeenCalledWith(true));
		expect(patches(server)).toEqual([
			{ path: '/doctor/profile/base', body: { appointmentConfirmationMode: 'AUTO' } }
		]);
		expect(toastOf(view.show)).toBe('Αποθηκεύτηκε.');
		expect(view.onWrite).toHaveBeenCalled();
	});

	it('🔴 D-W53-88.1: «Όπως παραπάνω» for «Πατησίων 45» writes that office alone, with `null` — never the doctor’s', async () => {
		const server = serve();
		const view = open({ rule: 'mode' });
		await page('mode');
		await user().click(office('mode', SAMPLE_OFFICE_B));
		await user().click(await screen.findByRole('option', { name: /Όπως παραπάνω/u }));
		await user().click(screen.getByTestId('doctor-booking-mode-save'));
		await waitFor(() => expect(view.onHub).toHaveBeenCalledWith(true));
		expect(patches(server)).toEqual([
			{
				path: `/availability/availabilities/${SAMPLE_SCHEDULE_B}`,
				body: { confirmationMode: null }
			}
		]);
	});

	it('🔴 D-W53-91: the doctor’s value and an office’s in one save — the doctor first, then the office, each with its own field', async () => {
		const server = serve();
		const view = open({ rule: 'cancellation' });
		await page('cancellation');
		await user().click(screen.getByRole('radio', { name: 'Έως 4 ώρες πριν' }));
		await user().click(office('cancellation', SAMPLE_OFFICE_A));
		await user().click(await screen.findByRole('option', { name: /Έως 24 ώρες πριν/u }));
		await user().click(screen.getByTestId('doctor-booking-cancellation-save'));
		await waitFor(() => expect(view.onHub).toHaveBeenCalledWith(true));
		expect(patches(server)).toEqual([
			{ path: '/doctor/profile/base', body: { cancellationCutoffHours: 4 } },
			{
				path: `/availability/availabilities/${SAMPLE_SCHEDULE_A}`,
				body: { cancellationCutoffHours: 24 }
			}
		]);
	});

	it('🔴 D-W53-87 (negative): «Άκυρο» writes nothing — the choices made go with the page', async () => {
		const server = serve();
		const view = open({ rule: 'notice' });
		await page('notice');
		await user().click(screen.getByRole('radio', { name: 'Τουλάχιστον 24 ώρες πριν' }));
		await user().click(screen.getByTestId('doctor-booking-notice-cancel'));
		expect(view.onHub).toHaveBeenCalledWith(false);
		expect(server.callsOf('PATCH')).toEqual([]);
	});

	it('🔴 U-237.1 (`m-cancel.png`, `m-cancel-end.png`): «Ακύρωση ή αλλαγή από τον ασθενή» — the seven limits, 8 chosen, and 🔴 D-W53-88.4 the note: a shorter limit holds for the visits already booked, a longer only for the new', async () => {
		serve();
		open({ rule: 'cancellation' });
		await page('cancellation');
		expect(
			screen.getByText(
				'Έως πόσο πριν από το ραντεβού ο ασθενής το ακυρώνει ή αλλάζει την ώρα online. Μετά, επικοινωνεί με το ιατρείο.'
			)
		).toBeInTheDocument();
		const radios = within(screen.getByTestId('doctor-booking-cancellation-choices')).getAllByRole(
			'radio'
		);
		expect(radios.map((radio) => radio.textContent?.trim())).toEqual([
			'Έως 1 ώρα πριν',
			'Έως 2 ώρες πριν',
			'Έως 4 ώρες πριν',
			'Έως 8 ώρες πριν',
			'Έως 12 ώρες πριν',
			'Έως 24 ώρες πριν',
			'Έως 48 ώρες πριν'
		]);
		expect(radios[3]).toHaveAttribute('aria-checked', 'true');
		// 🔴 D-W53-90: every label 15/600 in a row of 64 (`.w-chkrow`).
		expect(radios[0]).toHaveClass('min-h-control-xl');
		expect(screen.getByTestId('doctor-booking-cancellation-note')).toHaveTextContent(
			'Αν μικρύνετε το όριο (π.χ. από 8 σε 4 ώρες), ισχύει και για τα ραντεβού που έχουν ήδη κλειστεί, γιατί βολεύει τον ασθενή. Αν το μεγαλώσετε, μόνο για τα νέα.'
		);
	});

	it('🔴 D-W53-88.2: a value outside the list (3 hours) is its own row, chosen, and stays as it is when another rule is saved — only a new choice writes', async () => {
		const server = serve({ rules: { ...sampleBookingRules(), cancellationCutoffHours: 3 } });
		const view = open({ rule: 'cancellation' });
		await page('cancellation');
		const three = screen.getByRole('radio', { name: 'Έως 3 ώρες πριν' });
		expect(three).toHaveAttribute('aria-checked', 'true');
		expect(
			within(screen.getByTestId('doctor-booking-cancellation-choices')).getAllByRole('radio')
		).toHaveLength(8);
		expect(screen.getByTestId('doctor-booking-cancellation-save')).toBeDisabled();
		await user().click(screen.getByRole('radio', { name: 'Έως 2 ώρες πριν' }));
		await user().click(three);
		expect(screen.getByTestId('doctor-booking-cancellation-save')).toBeDisabled();
		expect(server.callsOf('PATCH')).toEqual([]);
		expect(view.onHub).not.toHaveBeenCalled();
	});

	it('🔴 U-237.1 (`m-horizon.png`): «Πόσο μπροστά κλείνουν» is the doctor’s alone — no office fields with two offices, no note; 90 days writes `maxBookingHorizonDays` alone', async () => {
		const server = serve();
		const view = open({ rule: 'horizon' });
		await page('horizon');
		expect(screen.queryByText('Σε κάποιο ιατρείο διαφορετικά')).toBeNull();
		expect(screen.queryByTestId('doctor-booking-horizon-note')).toBeNull();
		expect(
			within(screen.getByTestId('doctor-booking-horizon-choices'))
				.getAllByRole('radio')
				.map((radio) => radio.textContent?.trim())
		).toEqual([
			'Έως 7 ημέρες μπροστά',
			'Έως 14 ημέρες μπροστά',
			'Έως 30 ημέρες μπροστά',
			'Έως 60 ημέρες μπροστά',
			'Έως 90 ημέρες μπροστά',
			'Έως 180 ημέρες μπροστά'
		]);
		await user().click(screen.getByRole('radio', { name: 'Έως 90 ημέρες μπροστά' }));
		await user().click(screen.getByTestId('doctor-booking-horizon-save'));
		await waitFor(() => expect(view.onHub).toHaveBeenCalledWith(true));
		expect(patches(server)).toEqual([
			{ path: '/doctor/profile/base', body: { maxBookingHorizonDays: 90 } }
		]);
	});

	it('🔴 D-W53-88.1 (`m-one.png`): one office with a schedule «Όπως παραπάνω» — no «Σε κάποιο ιατρείο διαφορετικά»; one that keeps a value of its own shows it, so it can go back', async () => {
		serve({ schedules: oneSchedule(), offices: oneOffice });
		const first = open({ rule: 'mode' });
		await page('mode');
		expect(screen.queryByText('Σε κάποιο ιατρείο διαφορετικά')).toBeNull();
		first.unmount();
		vi.unstubAllGlobals();
		serve({
			schedules: [{ ...sampleBookingSchedules()[0], confirmationMode: 'AUTO' }],
			offices: oneOffice
		});
		open({ rule: 'mode' });
		await page('mode');
		expect(screen.getByText('Σε κάποιο ιατρείο διαφορετικά')).toBeInTheDocument();
		expect(office('mode', SAMPLE_OFFICE_A)).toHaveTextContent('Λεωφ. Κηφισίας 120 Άμεσα');
	});

	it('🔴 D-W53-91 (negative): a refusal of the server (422, 429) says so in the page’s words, keeps the choice and stays', async () => {
		const server = serve();
		server.refuse('PATCH', '/doctor/profile/base', 422, 'Validation Error: minBookingNoticeHours');
		const view = open({ rule: 'notice' });
		await page('notice');
		await user().click(screen.getByRole('radio', { name: 'Τουλάχιστον 4 ώρες πριν' }));
		await user().click(screen.getByTestId('doctor-booking-notice-save'));
		expect(await screen.findByTestId('doctor-booking-notice-failure')).toHaveTextContent(
			'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
		);
		expect(screen.getByRole('radio', { name: 'Τουλάχιστον 4 ώρες πριν' })).toHaveAttribute(
			'aria-checked',
			'true'
		);
		expect(view.onHub).not.toHaveBeenCalled();
		server.refuse('PATCH', '/doctor/profile/base', 429, 'Too many');
		await user().click(screen.getByTestId('doctor-booking-notice-save'));
		await waitFor(() =>
			expect(screen.getByTestId('doctor-booking-notice-failure')).toHaveTextContent(
				'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'
			)
		);
	});

	it('🔴 D-W53-88.2 (negative, U-65.6): a schedule of another doctor answers 403 — the page says the change was not saved; an office without a phone (422 `OFFICE_PHONE_REQUIRED`) says why', async () => {
		const server = serve();
		server.refuse(
			'PATCH',
			`/availability/availabilities/${SAMPLE_SCHEDULE_B}`,
			403,
			'Forbidden: availability record is not accessible to this account.'
		);
		open({ rule: 'mode' });
		await page('mode');
		await user().click(office('mode', SAMPLE_OFFICE_B));
		await user().click(await screen.findByRole('option', { name: /Με έγκριση/u }));
		await user().click(screen.getByTestId('doctor-booking-mode-save'));
		expect(await screen.findByTestId('doctor-booking-mode-failure')).toHaveTextContent(
			'Η αλλαγή δεν αποθηκεύτηκε.'
		);
		server.refuse(
			'PATCH',
			`/availability/availabilities/${SAMPLE_SCHEDULE_B}`,
			422,
			'Validation Error: OFFICE_PHONE_REQUIRED'
		);
		await user().click(screen.getByTestId('doctor-booking-mode-save'));
		await waitFor(() =>
			expect(screen.getByTestId('doctor-booking-mode-failure')).toHaveTextContent(
				'Χωρίς τηλέφωνο δεν ανοίγουν οι ώρες.'
			)
		);
	});
});
