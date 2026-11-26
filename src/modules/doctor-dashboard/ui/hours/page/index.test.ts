import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import {
	SAMPLE_APPOINTMENT_1,
	SAMPLE_SCHEDULE_A,
	SAMPLE_VACATION,
	sampleHoursServer,
	sampleOutside,
	sampleSchedule,
	sampleSchedules
} from '$modules/doctor-dashboard/api/availability/availability.sample';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import {
	SAMPLE_DOCTOR_ID,
	SAMPLE_OFFICE_A,
	SAMPLE_OFFICE_B,
	sampleOfficeItem,
	sampleOffices
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import type { DoctorHoursPage } from '$modules/doctor-dashboard/lib/paths';
import Harness from './hours.harness.svelte';

/*
 * Wave 5.3 · screen 89 «Ώρες διαθεσιμότητας» (U-235, D-W53-67 … 70): the hours of an office and every page under them,
 * with the server stubbed at `fetch` (the module's precedent) on the prototype's day — Saturday 14 November 2026, 12:40
 * in Athens (D-W53-08: a pinned scenario, a pinned clock). Made-up offices, people and ids only.
 */
const NOW = new Date('2026-11-14T10:40:00.000Z');

type ServerInput = Parameters<typeof sampleHoursServer>[0];

function serve(input: Partial<ServerInput> = {}) {
	const server = sampleHoursServer({ offices: sampleOffices, ...input });
	vi.stubGlobal('fetch', vi.fn(server.fetch));
	return server;
}

function open(
	options: {
		officeId?: string | null;
		page?: DoctorHoursPage | null;
		session?: Session;
		locale?: 'el' | 'en';
	} = {}
) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	const toasts = new ToastState();
	const show = vi.spyOn(toasts, 'show');
	const onHub = vi.fn();
	const onPick = vi.fn();
	const onGone = vi.fn();
	const onWrite = vi.fn();
	const view = render(Harness, {
		props: { client, toasts, onHub, onPick, onGone, onWrite, ...options }
	});
	return { client, show, onHub, onPick, onGone, onWrite, ...view };
}

const user = () => userEvent.setup({ delay: null });
const hub = () => screen.findByTestId('doctor-hours');
const member = (expire = vi.fn()) =>
	new Session({
		status: () => 'member',
		member: () => ({ firstName: 'Ελένη' }),
		signOut: async () => undefined,
		expire
	});
const oneOffice = () => [sampleOffices()[0]];
const toastOf = (show: ReturnType<typeof vi.spyOn>) =>
	(show.mock.calls.at(-1)?.[0] as { message?: string } | undefined)?.message;

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['Date'], now: NOW });
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('«Ώρες διαθεσιμότητας» (wave 5.3 · screen 89), the hours of an office', () => {
	it('🔴 U-235.1 · D-W53-67 (`89-hours/shots/m-hub.png`, `m-hub-end.png`, `w-hub-1440.png`): the title and its line, the box «Ιατρείο», «Δέχεστε ραντεβού online εδώ» on, «Εβδομάδα» of seven rows, «Αλλαγές σε ημερομηνίες» in the order of their day with «Μία ημέρα» and «Διακοπές», «Ραντεβού» and the end’s line', async () => {
		serve();
		open();
		const page = await hub();
		expect(page).toHaveAttribute('data-office', SAMPLE_OFFICE_A);
		expect(
			screen.getByRole('heading', { level: 2, name: 'Ώρες διαθεσιμότητας' })
		).toBeInTheDocument();
		expect(screen.getByTestId('doctor-hours-lead')).toHaveTextContent(
			'Πότε σας κλείνουν ραντεβού οι ασθενείς, σε κάθε ιατρείο.'
		);
		expect(screen.getByTestId('doctor-hours-back')).toHaveAttribute(
			'href',
			'/doctor/practice-settings'
		);
		expect(screen.getByTestId('doctor-hours-back')).toHaveClass('split:hidden');
		const box = screen.getByTestId('doctor-hours-office');
		expect(box).toHaveTextContent('Ιατρείο');
		expect(box).toHaveTextContent('Λεωφ. Κηφισίας 120');
		expect(box).toHaveAttribute('aria-haspopup', 'dialog');
		const online = await screen.findByTestId('doctor-hours-online-switch');
		await waitFor(() => expect(online).toHaveAttribute('aria-checked', 'true'));
		expect(online).not.toBeDisabled();
		expect(screen.getByTestId('doctor-hours-online')).toHaveTextContent(
			/^Δέχεστε ραντεβού online εδώ\s*Οι ασθενείς κλείνουν στις ώρες σας\.$/u
		);
		const week = within(screen.getByTestId('doctor-hours-week')).getAllByRole('link');
		expect(week.map((row) => row.textContent?.replace(/\s+/gu, ' ').trim())).toEqual([
			'Δευτέρα 09:00–17:00',
			'Τρίτη 09:00–17:00',
			'Τετάρτη 09:00–17:00',
			'Πέμπτη 09:00–17:00',
			'Παρασκευή 09:00–17:00',
			'Σάββατο Κλειστά',
			'Κυριακή Κλειστά'
		]);
		expect(week[2]).toHaveAttribute(
			'href',
			`/doctor/practice-settings/hours/${SAMPLE_OFFICE_A}/day/wednesday`
		);
		const changes = within(screen.getByTestId('doctor-hours-changes')).getAllByRole('link');
		expect(changes.map((row) => row.textContent?.replace(/\s+/gu, ' ').trim())).toEqual([
			'Άλλες ώρες Σάββατο 28 Νοεμβρίου · 10:00–13:00',
			'Κλειστά Δευτέρα 7 Δεκεμβρίου',
			'Διακοπές Τετάρτη 23 Δεκεμβρίου – Σάββατο 2 Ιανουαρίου · όλα τα ιατρεία'
		]);
		expect(changes[0]).toHaveAttribute(
			'href',
			`/doctor/practice-settings/hours/${SAMPLE_OFFICE_A}/date/2026-11-28`
		);
		expect(changes[2]).toHaveAttribute(
			'href',
			`/doctor/practice-settings/hours/${SAMPLE_OFFICE_A}/vacation/${SAMPLE_VACATION}`
		);
		expect(screen.getByTestId('doctor-hours-new-day')).toHaveAttribute(
			'href',
			`/doctor/practice-settings/hours/${SAMPLE_OFFICE_A}/date`
		);
		expect(screen.getByTestId('doctor-hours-new-day')).toHaveTextContent('Μία ημέρα');
		expect(screen.getByTestId('doctor-hours-new-vacation')).toHaveTextContent('Διακοπές');
		expect(screen.getByTestId('doctor-hours-step')).toHaveTextContent(
			/^Κάθε πότε ξεκινά ένα ραντεβού\s*Κάθε 30 λεπτά$/u
		);
		expect(screen.getByTestId('doctor-hours-period')).toHaveTextContent(
			/^Περίοδος\s*Από σήμερα, χωρίς λήξη$/u
		);
		expect(screen.getByTestId('doctor-hours-foot')).toHaveTextContent(
			'Οι αλλαγές ισχύουν για τα νέα ραντεβού. Όσα έχουν ήδη κλειστεί μένουν· αν κάποιο πέφτει έξω από τις νέες ώρες, σας το λέμε πριν αποθηκευτεί.'
		);
		// 🔴 D-W53-70.2: the far end of «χωρίς λήξη» is never a date of the page's.
		expect(document.body.textContent).not.toMatch(/9999|10000/u);
	});

	it('🔴 U-235.1 (`89-hours/shots/m-one.png`): one office — no box «Ιατρείο», the line without «σε κάθε ιατρείο», a vacation without «όλα τα ιατρεία»', async () => {
		serve({
			offices: oneOffice,
			vacations: [
				{
					id: SAMPLE_VACATION,
					firstDay: '2026-12-23',
					lastDay: '2027-01-02',
					officeIds: [SAMPLE_OFFICE_A]
				}
			]
		});
		open();
		await hub();
		expect(screen.queryByTestId('doctor-hours-office')).toBeNull();
		expect(screen.getByTestId('doctor-hours-lead')).toHaveTextContent(
			'Πότε σας κλείνουν ραντεβού οι ασθενείς.'
		);
		expect(screen.getByTestId(`doctor-hours-vacation-${SAMPLE_VACATION}`)).toHaveTextContent(
			'Τετάρτη 23 Δεκεμβρίου – Σάββατο 2 Ιανουαρίου'
		);
		expect(screen.getByTestId(`doctor-hours-vacation-${SAMPLE_VACATION}`)).not.toHaveTextContent(
			'ιατρεία'
		);
	});

	it('🔴 D-W53-64 (`89-hours/shots/m-empty.png`): an office without hours — the switch off and held, «Βάλτε ώρες σε μία ημέρα τουλάχιστον.», every day «Κλειστά», «Καμία αλλαγή. …», the server’s step and «Από σήμερα, χωρίς λήξη»', async () => {
		serve({ schedules: [], vacations: [] });
		open();
		await hub();
		const online = await screen.findByTestId('doctor-hours-online-switch');
		expect(online).toHaveAttribute('aria-checked', 'false');
		expect(await screen.findByTestId('doctor-hours-no-hours')).toHaveTextContent(
			'Βάλτε ώρες σε μία ημέρα τουλάχιστον.'
		);
		expect(online).toBeDisabled();
		expect(screen.getByTestId('doctor-hours-online')).toHaveTextContent(
			'Οι ασθενείς δεν βλέπουν ελεύθερες ώρες εδώ.'
		);
		for (const row of within(screen.getByTestId('doctor-hours-week')).getAllByRole('link')) {
			expect(row).toHaveTextContent('Κλειστά');
		}
		expect(screen.getByTestId('doctor-hours-changes-none')).toHaveTextContent(
			'Καμία αλλαγή. Οι ώρες της εβδομάδας ισχύουν κάθε εβδομάδα.'
		);
		expect(screen.getByTestId('doctor-hours-step')).toHaveTextContent('Κάθε 30 λεπτά');
		expect(screen.getByTestId('doctor-hours-period')).toHaveTextContent('Από σήμερα, χωρίς λήξη');
	});

	it('🔴 D-W53-64 (`89-hours/shots/m-nophone.png`): an office without a phone — the switch off and held, «Χωρίς τηλέφωνο δεν ανοίγουν οι ώρες. Βάλτε τηλέφωνο στο ιατρείο» to 87’s «Πώς θα σας βρουν»', async () => {
		serve({ phones: { [SAMPLE_OFFICE_A]: null } });
		open();
		await hub();
		const note = await screen.findByTestId('doctor-hours-no-phone');
		expect(note).toHaveTextContent(
			'Χωρίς τηλέφωνο δεν ανοίγουν οι ώρες. Βάλτε τηλέφωνο στο ιατρείο'
		);
		expect(screen.getByTestId('doctor-hours-no-phone-link')).toHaveAttribute(
			'href',
			`/doctor/practice-settings/offices/${SAMPLE_OFFICE_A}/reach`
		);
		expect(screen.getByTestId('doctor-hours-online-switch')).toHaveAttribute(
			'aria-checked',
			'false'
		);
		expect(screen.getByTestId('doctor-hours-online-switch')).toBeDisabled();
	});

	it('🔴 D-W53-67 (`89-hours/shots/m-pick.png`): «Ιατρείο» is a window over the page — the offices as rows with their week, the open one chosen; another opens its hours', async () => {
		serve();
		const { onPick } = open();
		await hub();
		await user().click(screen.getByTestId('doctor-hours-office'));
		const dialog = await screen.findByTestId('doctor-hours-offices');
		const rows = within(dialog).getAllByRole('radio');
		expect(rows.map((row) => row.textContent?.replace(/\s+/gu, ' ').trim())).toEqual([
			'Λεωφ. Κηφισίας 120 Δευτέρα–Παρασκευή · 09:00–17:00',
			'Πατησίων 45 Χωρίς ώρες'
		]);
		expect(rows[0]).toHaveAttribute('aria-checked', 'true');
		await user().click(rows[1]);
		expect(onPick).toHaveBeenCalledWith(SAMPLE_OFFICE_B);
	});

	it('🔴 D-W53-64 (`sw.js` `hr-on`): the switch off — ONE `PATCH { isEnabled: false }`, «Οι ασθενείς δεν κλείνουν νέα ραντεβού εδώ. Όσα έχουν κλειστεί μένουν.», the page stays', async () => {
		const server = serve();
		const { show, onHub, onWrite } = open();
		await hub();
		const online = await screen.findByTestId('doctor-hours-online-switch');
		await waitFor(() => expect(online).not.toBeDisabled());
		await user().click(online);
		await waitFor(() => expect(server.callsOf('PATCH')).toHaveLength(1));
		expect(server.callsOf('PATCH')[0]).toMatchObject({
			path: `/availability/availabilities/${SAMPLE_SCHEDULE_A}`,
			body: { isEnabled: false }
		});
		await waitFor(() =>
			expect(toastOf(show)).toBe(
				'Οι ασθενείς δεν κλείνουν νέα ραντεβού εδώ. Όσα έχουν κλειστεί μένουν.'
			)
		);
		expect(onHub).not.toHaveBeenCalled();
		expect(onWrite).toHaveBeenCalledTimes(1);
	});

	it('🔴 D-W53-42 · U-65.6: an address that names an office that is not the doctor’s leaves for the main one, once', async () => {
		serve();
		const { onGone } = open({ officeId: '0193d000-0000-7000-8000-0000000000ee' });
		await waitFor(() => expect(onGone).toHaveBeenCalledTimes(1));
		expect(screen.queryByTestId('doctor-hours')).toBeNull();
	});

	it('(negative) a read without an answer says so with «Δοκιμάστε ξανά», and reads again', async () => {
		const server = serve();
		server.refuse('GET', '/availability/availabilities', 404, 'Resource not found');
		open();
		expect(await screen.findByTestId('doctor-hours-error')).toHaveTextContent(
			'Δεν μπορέσαμε να φορτώσουμε τη σελίδα.'
		);
		await user().click(screen.getByTestId('doctor-hours-retry'));
		expect(await hub()).toBeInTheDocument();
	});

	it('(negative) a `401` of a read ends the session once', async () => {
		const server = serve();
		server.refuse('GET', '/availability/vacations', 401, 'Unauthorized');
		const expire = vi.fn();
		open({ session: member(expire) });
		await waitFor(() => expect(expire).toHaveBeenCalledTimes(1));
	});
});

describe('a day of the week (wave 5.3 · screen 89, `day/<weekday>`)', () => {
	const wednesday: DoctorHoursPage = { view: 'day', weekday: 'wednesday' };

	it('🔴 U-235.1 · D-W53-67 (`89-hours/shots/m-day.png`): a PAGE — the street over the day, «Ανοιχτά», its ranges from the list of hours, «Προσθήκη διαστήματος», «Ίδιες ώρες σε άλλες ημέρες» and «Άκυρο · Αποθήκευση»', async () => {
		serve();
		const { onHub } = open({ officeId: SAMPLE_OFFICE_A, page: wednesday });
		const page = await screen.findByTestId('doctor-hours-day');
		expect(page).toHaveAttribute('data-slot', 'step-screen');
		expect(page).toHaveAttribute('data-placement', 'menu');
		expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent('Τετάρτη');
		expect(page).toHaveTextContent('Λεωφ. Κηφισίας 120');
		expect(screen.getByTestId('doctor-hours-day-open')).toHaveTextContent(
			/^Ανοιχτά\s*Σας κλείνουν ραντεβού σε αυτές τις ώρες\.$/u
		);
		expect(screen.getByTestId('doctor-hours-day-ranges-start-0')).toHaveTextContent('09:00');
		expect(screen.getByTestId('doctor-hours-day-ranges-end-0')).toHaveTextContent('17:00');
		expect(screen.queryByTestId('doctor-hours-day-ranges-remove-0')).toBeNull();
		await user().click(screen.getByTestId('doctor-hours-day-ranges-add'));
		expect(screen.getByTestId('doctor-hours-day-ranges-start-1')).toHaveTextContent('18:00');
		expect(screen.getByTestId('doctor-hours-day-ranges-end-1')).toHaveTextContent('21:00');
		expect(screen.getByTestId('doctor-hours-day-ranges-remove-1')).toHaveAccessibleName(
			'Αφαίρεση διαστήματος 18:00–21:00'
		);
		await user().click(screen.getByTestId('doctor-hours-day-cancel'));
		expect(onHub).toHaveBeenCalledWith(SAMPLE_OFFICE_A, false);
	});

	it('🔴 D-W53-73 (`89-hours/shots/w-day-1440.png`, `m-day.png`): each hour in the MIDDLE of its box with no chevron; «Ίδιες ώρες σε άλλες ημέρες» beside «Προσθήκη διαστήματος» from 744 and under it below; closed, it stands alone', async () => {
		serve();
		open({ officeId: SAMPLE_OFFICE_A, page: { view: 'day', weekday: 'wednesday' } });
		await screen.findByTestId('doctor-hours-day');
		for (const id of ['doctor-hours-day-ranges-start-0', 'doctor-hours-day-ranges-end-0']) {
			const box = screen.getByTestId(id);
			expect(box).toHaveAttribute('role', 'combobox');
			expect(box.querySelector('[data-icon="chevron-down"]'), id).toBeNull();
			expect(within(box).getByText(/^\d{2}:\d{2}$/u)).toHaveClass('text-center');
		}
		const row = screen.getByTestId('doctor-hours-day-ranges-actions');
		expect(row).toHaveClass('flex-col', 'tablet:flex-row', 'tablet:items-center');
		expect(within(row).getByTestId('doctor-hours-day-ranges-add')).toBeInTheDocument();
		const copy = within(row).getByTestId('doctor-hours-day-copy');
		expect(copy).toHaveClass('mt-4', 'tablet:mt-0');
		await user().click(screen.getByTestId('doctor-hours-day-open-switch'));
		const alone = screen.getByTestId('doctor-hours-day-copy');
		expect(screen.queryByTestId('doctor-hours-day-ranges-actions')).toBeNull();
		expect(alone).toHaveClass('mt-4');
		expect(alone).not.toHaveClass('tablet:mt-0');
	});

	it('🔴 U-235.1 (`89-hours/shots/m-dayerr.png`): two ranges that overlap say «Τα διαστήματα επικαλύπτονται.» on «Αποθήκευση» and nothing is sent; closed says «Κλειστά κάθε τετάρτη.»', async () => {
		const server = serve();
		open({ officeId: SAMPLE_OFFICE_A, page: wednesday });
		await screen.findByTestId('doctor-hours-day');
		await user().click(screen.getByTestId('doctor-hours-day-ranges-add'));
		await user().click(screen.getByTestId('doctor-hours-day-ranges-start-1'));
		await user().click(await screen.findByRole('option', { name: /^12:00/u }));
		await user().click(screen.getByTestId('doctor-hours-day-save'));
		expect(screen.getByTestId('doctor-hours-day-error')).toHaveTextContent(
			'Τα διαστήματα επικαλύπτονται.'
		);
		expect(server.callsOf('POST')).toHaveLength(0);
		expect(server.callsOf('PUT')).toHaveLength(0);
		await user().click(screen.getByTestId('doctor-hours-day-open-switch'));
		expect(screen.getByTestId('doctor-hours-day-open')).toHaveTextContent('Κλειστά κάθε τετάρτη.');
		expect(screen.queryByTestId('doctor-hours-day-error')).toBeNull();
		expect(screen.queryByTestId('doctor-hours-day-ranges')).toBeNull();
	});

	it('🔴 U-235.2 · D-W53-62 (`89-hours/shots/m-clash.png`): «Αποθήκευση» first reads what the week leaves out — «2 ραντεβού είναι έξω από τις νέες ώρες», each a link to 68; «Πίσω» saves nothing; «Αποθήκευση» there sends ONE week', async () => {
		const server = serve({ outside: sampleOutside() });
		const { onHub, show, client } = open({ officeId: SAMPLE_OFFICE_A, page: wednesday });
		await screen.findByTestId('doctor-hours-day');
		const spy = vi.spyOn(client, 'invalidateQueries');
		await user().click(screen.getByTestId('doctor-hours-day-save'));
		const dialog = await screen.findByTestId('doctor-hours-outside');
		expect(dialog).toHaveTextContent('2 ραντεβού είναι έξω από τις νέες ώρες');
		expect(screen.getByTestId('doctor-hours-outside-lead')).toHaveTextContent(
			'Μένουν κλεισμένα. Αν δεν μπορείτε να τα εξυπηρετήσετε, αλλάξτε την ώρα ή ακυρώστε τα: ο ασθενής ειδοποιείται.'
		);
		const rows = within(screen.getByTestId('doctor-hours-outside-rows')).getAllByRole('link');
		expect(rows.map((row) => row.textContent?.replace(/\s+/gu, ' ').trim())).toEqual([
			'Τετάρτη 25 Νοεμβρίου, 14:30 Μαρία Κωνσταντίνου',
			'Τετάρτη 2 Δεκεμβρίου, 15:00 Γιώργος Παπαδάκης'
		]);
		expect(rows[0]).toHaveAttribute('href', `/doctor/appointments/${SAMPLE_APPOINTMENT_1}`);
		expect(server.callsOf('POST', '/schedule/outside-appointments')).toHaveLength(1);
		expect(server.callsOf('PUT')).toHaveLength(0);
		await user().click(screen.getByTestId('doctor-hours-outside-back'));
		await waitFor(() => expect(screen.queryByTestId('doctor-hours-outside')).toBeNull());
		expect(server.callsOf('PUT')).toHaveLength(0);
		await user().click(screen.getByTestId('doctor-hours-day-save'));
		await user().click(await screen.findByTestId('doctor-hours-outside-save'));
		await waitFor(() => expect(onHub).toHaveBeenCalledWith(SAMPLE_OFFICE_A, true));
		const puts = server.callsOf('PUT', '/schedule');
		expect(puts).toHaveLength(1);
		expect(puts[0].path).toBe(`/availability/availabilities/${SAMPLE_SCHEDULE_A}/schedule`);
		expect((puts[0].body as Record<string, unknown>).wednesday).toEqual([
			{ startMinute: 540, endMinute: 1020 }
		]);
		expect(Object.keys(puts[0].body as object)).toHaveLength(7);
		expect(toastOf(show)).toBe('Αποθηκεύτηκε.');
		const keys = spy.mock.calls.map(([filters]) => JSON.stringify(filters?.queryKey));
		for (const key of [
			doctorDashboardQueryKeys.availability(),
			doctorDashboardQueryKeys.officeCards(),
			doctorDashboardQueryKeys.readiness()
		]) {
			expect(keys).toContain(JSON.stringify(key));
		}
	});

	it('🔴 U-235.1 (`89-hours/shots/m-copy.png`): «Ίδιες ώρες σε άλλες ημέρες» opens the other days as rows with ticks, with their hours; the ticked ones go with the day in ONE week', async () => {
		const server = serve();
		open({ officeId: SAMPLE_OFFICE_A, page: { view: 'day', weekday: 'saturday' } });
		await screen.findByTestId('doctor-hours-day');
		expect(screen.getByTestId('doctor-hours-day-open-switch')).toHaveAttribute(
			'aria-checked',
			'false'
		);
		await user().click(screen.getByTestId('doctor-hours-day-open-switch'));
		expect(screen.getByTestId('doctor-hours-day-ranges-start-0')).toHaveTextContent('09:00');
		const copy = screen.getByTestId('doctor-hours-day-copy');
		expect(copy).toHaveAttribute('aria-expanded', 'false');
		await user().click(copy);
		expect(copy).toHaveAttribute('aria-expanded', 'true');
		const rows = within(screen.getByTestId('doctor-hours-day-copy-rows')).getAllByRole('checkbox');
		expect(rows.map((row) => row.textContent?.replace(/\s+/gu, ' ').trim())).toEqual([
			'Δευτέρα 09:00–17:00',
			'Τρίτη 09:00–17:00',
			'Τετάρτη 09:00–17:00',
			'Πέμπτη 09:00–17:00',
			'Παρασκευή 09:00–17:00',
			'Κυριακή Κλειστά'
		]);
		await user().click(rows[5]);
		expect(rows[5]).toHaveAttribute('aria-checked', 'true');
		expect(rows[5]).toHaveTextContent('Ίδιες ώρες');
		await user().click(screen.getByTestId('doctor-hours-day-save'));
		await waitFor(() => expect(server.callsOf('PUT', '/schedule')).toHaveLength(1));
		const body = server.callsOf('PUT', '/schedule')[0].body as Record<string, unknown>;
		expect(body.saturday).toEqual([{ startMinute: 540, endMinute: 1020 }]);
		expect(body.sunday).toEqual([{ startMinute: 540, endMinute: 1020 }]);
		expect(body.monday).toEqual([{ startMinute: 540, endMinute: 1020 }]);
	});

	it('🔴 D-W53-64 · D-W53-70.2: an office without a schedule gets one first — `POST` with its doctor, the office, today’s start, an empty week and NO end — then its first hours, «Αποθηκεύτηκε. Δέχεστε πλέον ραντεβού εδώ.»', async () => {
		const server = serve({ schedules: sampleSchedules().slice(0, 1) });
		const { show, onHub } = open({
			officeId: SAMPLE_OFFICE_B,
			page: { view: 'day', weekday: 'tuesday' }
		});
		await screen.findByTestId('doctor-hours-day');
		await user().click(screen.getByTestId('doctor-hours-day-open-switch'));
		await user().click(screen.getByTestId('doctor-hours-day-save'));
		await waitFor(() => expect(onHub).toHaveBeenCalledWith(SAMPLE_OFFICE_B, true));
		const posts = server.callsOf('POST', '/availability/availabilities');
		expect(posts).toHaveLength(1);
		expect(posts[0].body).toEqual({
			doctorId: SAMPLE_DOCTOR_ID,
			officeId: SAMPLE_OFFICE_B,
			availabilityFrom: '2026-11-13T22:00:00.000Z',
			scheduleAvailability: {
				monday: [],
				tuesday: [],
				wednesday: [],
				thursday: [],
				friday: [],
				saturday: [],
				sunday: []
			}
		});
		expect(server.callsOf('POST', '/outside-appointments')).toHaveLength(0);
		expect(server.callsOf('PUT', '/schedule')).toHaveLength(1);
		expect(toastOf(show)).toBe('Αποθηκεύτηκε. Δέχεστε πλέον ραντεβού εδώ.');
	});

	it('(negative) a refusal keeps the page and says why — 429 «Πολλές προσπάθειες…», 403 «Η αλλαγή δεν αποθηκεύτηκε…»; a `401` ends the session', async () => {
		const server = serve();
		const expire = vi.fn();
		const { onHub } = open({ officeId: SAMPLE_OFFICE_A, page: wednesday, session: member(expire) });
		await screen.findByTestId('doctor-hours-day');
		server.refuse('PUT', '/schedule', 429, 'Too many');
		await user().click(screen.getByTestId('doctor-hours-day-save'));
		expect(await screen.findByTestId('doctor-hours-day-failure')).toHaveTextContent(
			'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'
		);
		server.refuse(
			'PUT',
			'/schedule',
			403,
			'Forbidden: availability record is not accessible to this account.'
		);
		await user().click(screen.getByTestId('doctor-hours-day-save'));
		await waitFor(() =>
			expect(screen.getByTestId('doctor-hours-day-failure')).toHaveTextContent(
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			)
		);
		server.refuse('PUT', '/schedule', 401, 'Unauthorized');
		await user().click(screen.getByTestId('doctor-hours-day-save'));
		await waitFor(() => expect(expire).toHaveBeenCalledTimes(1));
		expect(onHub).not.toHaveBeenCalled();
	});
});

describe('«Μία ημέρα» (wave 5.3 · screen 89, `date[/<day>]`)', () => {
	it('🔴 D-W53-61 (`89-hours/shots/m-ex.png`, `m-exopen.png`): a new one from today — «Κλειστά όλη την ημέρα» or «Άλλες ώρες» as two rows; ONE `PUT …/days/<day>`', async () => {
		const server = serve();
		const { onHub, show } = open({ officeId: SAMPLE_OFFICE_A, page: { view: 'date', date: null } });
		const page = await screen.findByTestId('doctor-hours-date');
		expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent('Μία ημέρα');
		expect(page).toHaveTextContent("Κλείστε μία ημέρα, ή βάλτε άλλες ώρες μόνο γι' αυτήν.");
		const date = screen.getByLabelText('Ημερομηνία') as HTMLInputElement;
		expect(date).toHaveValue('2026-11-14');
		expect(date).toHaveAttribute('min', '2026-11-14');
		expect(page).toHaveTextContent('Σάββατο 14 Νοεμβρίου');
		const kinds = within(screen.getByTestId('doctor-hours-date-kind')).getAllByRole('radio');
		expect(kinds.map((row) => row.textContent?.replace(/\s+/gu, ' ').trim())).toEqual([
			'Κλειστά όλη την ημέρα Δεν σας κλείνουν ραντεβού.',
			"Άλλες ώρες Μόνο γι' αυτή την ημέρα, αντί για τις συνηθισμένες."
		]);
		expect(kinds[0]).toHaveAttribute('aria-checked', 'true');
		expect(screen.queryByTestId('doctor-hours-date-delete')).toBeNull();
		await user().click(kinds[1]);
		expect(screen.getByTestId('doctor-hours-date-ranges-start-0')).toHaveTextContent('09:00');
		expect(screen.getByTestId('doctor-hours-date-ranges-end-0')).toHaveTextContent('13:00');
		await user().click(screen.getByTestId('doctor-hours-date-save'));
		await waitFor(() => expect(onHub).toHaveBeenCalledWith(SAMPLE_OFFICE_A, true));
		const puts = server.callsOf('PUT', '/days/2026-11-14');
		expect(puts).toHaveLength(1);
		expect(puts[0].body).toEqual({
			kind: 'HOURS',
			intervals: [{ startMinute: 540, endMinute: 780 }]
		});
		expect(server.callsOf('POST', '/days/2026-11-14/outside-appointments')).toHaveLength(1);
		expect(toastOf(show)).toBe('Αποθηκεύτηκε.');
	});

	it('🔴 D-W53-70.6: a date the server names opens «Αλλαγή ημέρας» with its hours; «Διαγραφή» sends ONE `DELETE` with the empty body, «Διαγράφηκε.»', async () => {
		const server = serve();
		const { onHub, show } = open({
			officeId: SAMPLE_OFFICE_A,
			page: { view: 'date', date: '2026-11-28' }
		});
		const page = await screen.findByTestId('doctor-hours-date');
		expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent('Αλλαγή ημέρας');
		const kinds = within(screen.getByTestId('doctor-hours-date-kind')).getAllByRole('radio');
		expect(kinds[1]).toHaveAttribute('aria-checked', 'true');
		expect(screen.getByTestId('doctor-hours-date-ranges-start-0')).toHaveTextContent('10:00');
		expect(screen.getByTestId('doctor-hours-date-ranges-end-0')).toHaveTextContent('13:00');
		await user().click(screen.getByTestId('doctor-hours-date-delete'));
		await waitFor(() => expect(onHub).toHaveBeenCalledWith(SAMPLE_OFFICE_A, true));
		const deletes = server.callsOf('DELETE', '/days/2026-11-28');
		expect(deletes).toHaveLength(1);
		expect(deletes[0].body).toEqual({});
		expect(toastOf(show)).toBe('Διαγράφηκε.');
	});

	it('🔴 D-W53-70.5 (negative): a day inside a vacation — 409 `AVAILABILITY_DAY_IN_VACATION` says «Η ημέρα είναι μέσα στις διακοπές σας.» and the page stays', async () => {
		const server = serve();
		const { onHub } = open({
			officeId: SAMPLE_OFFICE_A,
			page: { view: 'date', date: '2026-12-24' }
		});
		await screen.findByTestId('doctor-hours-date');
		server.refuse(
			'POST',
			'/days/2026-12-24/outside-appointments',
			409,
			'Already exist: AVAILABILITY_DAY_IN_VACATION'
		);
		await user().click(screen.getByTestId('doctor-hours-date-save'));
		expect(await screen.findByTestId('doctor-hours-date-failure')).toHaveTextContent(
			'Η ημέρα είναι μέσα στις διακοπές σας.'
		);
		expect(server.callsOf('PUT')).toHaveLength(0);
		expect(onHub).not.toHaveBeenCalled();
	});
});

describe('«Διακοπές» (wave 5.3 · screen 89, `vacation[/<id>]`)', () => {
	it('🔴 D-W53-60 (`89-hours/shots/m-vac.png`, `m-vacerr.png`): two days from today, the span and its days, «Σε ποια ιατρεία» all ticked; over 60 days, the last before the first and no office say so and nothing is sent', async () => {
		const server = serve();
		open({ officeId: SAMPLE_OFFICE_A, page: { view: 'vacation', vacationId: null } });
		const page = await screen.findByTestId('doctor-hours-vacation');
		expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent('Διακοπές');
		expect(page).toHaveTextContent(
			'Το ιατρείο είναι κλειστό όλες αυτές τις ημέρες, και την πρώτη και την τελευταία.'
		);
		const first = screen.getByLabelText('Πρώτη ημέρα') as HTMLInputElement;
		const last = screen.getByLabelText('Τελευταία ημέρα') as HTMLInputElement;
		expect(first).toHaveValue('2026-11-14');
		expect(screen.getByTestId('doctor-hours-vacation-span')).toHaveTextContent(
			'Σάββατο 14 Νοεμβρίου – Σάββατο 14 Νοεμβρίου · 1 ημέρα'
		);
		const offices = within(screen.getByTestId('doctor-hours-vacation-offices')).getAllByRole(
			'checkbox'
		);
		expect(offices.map((row) => row.getAttribute('aria-checked'))).toEqual(['true', 'true']);
		await user().clear(last);
		await user().type(last, '2027-02-01');
		await waitFor(() => expect(last).toHaveValue('2027-02-01'));
		await user().click(screen.getByTestId('doctor-hours-vacation-save'));
		expect(screen.getByTestId('doctor-hours-vacation-error')).toHaveTextContent(
			'Έως 60 ημέρες τη φορά.'
		);
		await user().clear(last);
		await user().type(last, '2026-11-10');
		await user().click(screen.getByTestId('doctor-hours-vacation-save'));
		expect(screen.getByTestId('doctor-hours-vacation-error')).toHaveTextContent(
			'Η τελευταία ημέρα πρέπει να είναι μετά την πρώτη.'
		);
		await user().clear(last);
		await user().type(last, '2026-11-20');
		await user().click(offices[0]);
		await user().click(offices[1]);
		await user().click(screen.getByTestId('doctor-hours-vacation-save'));
		expect(screen.getByTestId('doctor-hours-vacation-error')).toHaveTextContent(
			'Διαλέξτε τουλάχιστον ένα ιατρείο.'
		);
		expect(server.callsOf('POST', '/availability/vacations')).toHaveLength(0);
		expect(server.callsOf('POST', '/outside-appointments')).toHaveLength(0);
	});

	it('🔴 U-235.2 · D-W53-60 / 62 (`89-hours/shots/m-vacclash.png`): «1 ραντεβού πέφτει στις διακοπές» first, then ONE `POST` of every day and office, «Οι διακοπές αποθηκεύτηκαν.»', async () => {
		const server = serve({ outside: sampleOutside().slice(0, 1) });
		const { onHub, show } = open({
			officeId: SAMPLE_OFFICE_A,
			page: { view: 'vacation', vacationId: null }
		});
		await screen.findByTestId('doctor-hours-vacation');
		const last = screen.getByLabelText('Τελευταία ημέρα') as HTMLInputElement;
		await user().clear(last);
		await user().type(last, '2026-11-27');
		await user().click(screen.getByTestId('doctor-hours-vacation-save'));
		const dialog = await screen.findByTestId('doctor-hours-outside');
		expect(dialog).toHaveTextContent('1 ραντεβού πέφτει στις διακοπές');
		expect(screen.getByTestId('doctor-hours-outside-lead')).toHaveTextContent('Μένει κλεισμένο.');
		// Two offices: the office of each appointment beside its patient.
		expect(screen.getByTestId(`doctor-hours-outside-${SAMPLE_APPOINTMENT_1}`)).toHaveTextContent(
			'Μαρία Κωνσταντίνου · Λεωφ. Κηφισίας 120'
		);
		await user().click(screen.getByTestId('doctor-hours-outside-save'));
		await waitFor(() => expect(onHub).toHaveBeenCalledWith(SAMPLE_OFFICE_A, true));
		const posts = server.callsOf('POST', '/availability/vacations');
		expect(posts).toHaveLength(1);
		expect(posts[0].body).toEqual({
			firstDay: '2026-11-14',
			lastDay: '2026-11-27',
			officeIds: [SAMPLE_OFFICE_A, SAMPLE_OFFICE_B]
		});
		expect(toastOf(show)).toBe('Οι διακοπές αποθηκεύτηκαν.');
	});

	it('🔴 D-W53-87 (negative): an office without a schedule — nothing is written before the last «Αποθήκευση» of a vacation: «τι μένει απέξω» read at the offices with one only, «Πίσω» on it makes no schedule; the last «Αποθήκευση» makes it, then the vacation; that office alone reads nothing', async () => {
		const server = serve({
			schedules: sampleSchedules().slice(0, 1),
			outside: sampleOutside().slice(0, 1)
		});
		const view = open({
			officeId: SAMPLE_OFFICE_B,
			page: { view: 'vacation', vacationId: null }
		});
		await screen.findByTestId('doctor-hours-vacation');
		const last = screen.getByLabelText('Τελευταία ημέρα') as HTMLInputElement;
		await user().clear(last);
		await user().type(last, '2026-11-27');
		await user().click(screen.getByTestId('doctor-hours-vacation-save'));
		await screen.findByTestId('doctor-hours-outside');
		const reads = server.callsOf('POST', '/outside-appointments');
		expect(reads).toHaveLength(1);
		expect(reads[0].body).toEqual({
			firstDay: '2026-11-14',
			lastDay: '2026-11-27',
			officeIds: [SAMPLE_OFFICE_A]
		});
		await user().click(screen.getByTestId('doctor-hours-outside-back'));
		await waitFor(() => expect(screen.queryByTestId('doctor-hours-outside')).toBeNull());
		expect(server.callsOf('POST', '/availability/availabilities')).toHaveLength(0);
		expect(server.callsOf('POST', '/availability/vacations')).toHaveLength(0);
		await user().click(screen.getByTestId('doctor-hours-vacation-save'));
		await user().click(await screen.findByTestId('doctor-hours-outside-save'));
		await waitFor(() => expect(view.onHub).toHaveBeenCalledWith(SAMPLE_OFFICE_B, true));
		const made = server.callsOf('POST', '/availability/availabilities');
		expect(made).toHaveLength(1);
		expect(made[0].body).toMatchObject({ officeId: SAMPLE_OFFICE_B });
		expect(server.callsOf('POST', '/availability/vacations')[0].body).toEqual({
			firstDay: '2026-11-14',
			lastDay: '2026-11-27',
			officeIds: [SAMPLE_OFFICE_A, SAMPLE_OFFICE_B]
		});
		view.unmount();
		const alone = serve({
			schedules: sampleSchedules().slice(0, 1),
			outside: sampleOutside().slice(0, 1)
		});
		const again = open({
			officeId: SAMPLE_OFFICE_B,
			page: { view: 'vacation', vacationId: null }
		});
		await screen.findByTestId('doctor-hours-vacation');
		const [other] = within(screen.getByTestId('doctor-hours-vacation-offices')).getAllByRole(
			'checkbox'
		);
		await user().click(other);
		await user().click(screen.getByTestId('doctor-hours-vacation-save'));
		await waitFor(() => expect(again.onHub).toHaveBeenCalledWith(SAMPLE_OFFICE_B, true));
		expect(alone.callsOf('POST', '/outside-appointments')).toHaveLength(0);
		expect(alone.callsOf('POST', '/availability/availabilities')).toHaveLength(1);
		expect(alone.callsOf('POST', '/availability/vacations')[0].body).toMatchObject({
			officeIds: [SAMPLE_OFFICE_B]
		});
	});

	it('🔴 D-W53-60: a vacation opened again has its days and offices, and «Διαγραφή» — ONE `DELETE` of the whole group with the empty body', async () => {
		const server = serve();
		const { onHub } = open({
			officeId: SAMPLE_OFFICE_A,
			page: { view: 'vacation', vacationId: SAMPLE_VACATION }
		});
		await screen.findByTestId('doctor-hours-vacation');
		expect(screen.getByLabelText('Πρώτη ημέρα')).toHaveValue('2026-12-23');
		expect(screen.getByLabelText('Τελευταία ημέρα')).toHaveValue('2027-01-02');
		expect(screen.getByTestId('doctor-hours-vacation-span')).toHaveTextContent('11 ημέρες');
		await user().click(screen.getByTestId('doctor-hours-vacation-delete'));
		await waitFor(() => expect(onHub).toHaveBeenCalledWith(SAMPLE_OFFICE_A, true));
		const deletes = server.callsOf('DELETE', `/availability/vacations/${SAMPLE_VACATION}`);
		expect(deletes).toHaveLength(1);
		expect(deletes[0].body).toEqual({});
	});
});

describe('«Ραντεβού»: the step and the period (wave 5.3 · screen 89, `step`, `period`)', () => {
	it('🔴 D-W53-65 (`89-hours/shots/m-step.png`): the five steps as one choice, «Π.χ. 09:00, 09:30, 10:00…»; «Αποθήκευση» waits for a change, then ONE `PATCH { slotStepMinutes }`', async () => {
		const server = serve();
		const { onHub } = open({ officeId: SAMPLE_OFFICE_A, page: { view: 'step' } });
		const page = await screen.findByTestId('doctor-hours-step-page');
		expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Κάθε πότε ξεκινά ένα ραντεβού'
		);
		const steps = within(screen.getByTestId('doctor-hours-steps')).getAllByRole('radio');
		expect(steps.map((step) => step.textContent?.trim())).toEqual([
			'15 λεπτά',
			'20 λεπτά',
			'30 λεπτά',
			'45 λεπτά',
			'60 λεπτά'
		]);
		expect(steps[2]).toHaveAttribute('aria-checked', 'true');
		// 🔴 D-W53-73 (`m-step.png`): the chosen one bold, ringed 2 in the words' colour, no fill.
		const chosen = steps[2].querySelector('[data-slot="chip-pill"]') as HTMLElement;
		expect(chosen).toHaveClass('border-foreground', 'bg-card', 'ring-1', 'ring-foreground');
		expect(chosen.querySelector('span')).toHaveClass('font-semibold');
		expect(
			(steps[0].querySelector('[data-slot="chip-pill"]') as HTMLElement).querySelector('span')
		).not.toHaveClass('font-semibold');
		expect(screen.getByTestId('doctor-hours-step-example')).toHaveTextContent(
			'Π.χ. 09:00, 09:30, 10:00…'
		);
		expect(screen.getByTestId('doctor-hours-step-save')).toBeDisabled();
		await user().click(steps[3]);
		expect(screen.getByTestId('doctor-hours-step-example')).toHaveTextContent(
			'Π.χ. 09:00, 09:45, 10:30…'
		);
		await user().click(screen.getByTestId('doctor-hours-step-save'));
		await waitFor(() => expect(onHub).toHaveBeenCalledWith(SAMPLE_OFFICE_A, true));
		expect(server.callsOf('PATCH')[0].body).toEqual({ slotStepMinutes: 45 });
	});

	it('🔴 D-W53-70.2 (`89-hours/shots/m-period.png`, `m-season.png`): «Από σήμερα, χωρίς λήξη» is no end — «Με ημερομηνία λήξης» off; on, «Έως» 90 days on and ONE `PATCH` of Athens’ midnight; never «+1 χρόνος»', async () => {
		const server = serve();
		const { onHub } = open({ officeId: SAMPLE_OFFICE_A, page: { view: 'period' } });
		const page = await screen.findByTestId('doctor-hours-period-page');
		expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent('Περίοδος');
		expect(screen.getByLabelText('Από')).toHaveValue('2026-11-14');
		expect(screen.queryByLabelText('Έως')).toBeNull();
		expect(screen.getByTestId('doctor-hours-period-end')).toHaveTextContent(
			/^Με ημερομηνία λήξης\s*Οι ώρες ισχύουν χωρίς λήξη\.$/u
		);
		await user().click(screen.getByTestId('doctor-hours-period-end-switch'));
		expect(screen.getByLabelText('Έως')).toHaveValue('2027-02-12');
		await user().click(screen.getByTestId('doctor-hours-period-save'));
		await waitFor(() => expect(onHub).toHaveBeenCalledWith(SAMPLE_OFFICE_A, true));
		expect(server.callsOf('PATCH')[0].body).toEqual({
			availabilityUntil: '2027-02-11T22:00:00.000Z'
		});
	});

	it('🔴 D-W53-70.2: a period with an end — «<first> – <last>» on the hours; its end off sends `availabilityUntil: null` («χωρίς λήξη»)', async () => {
		const server = serve({
			schedules: [
				sampleSchedule({
					id: SAMPLE_SCHEDULE_A,
					officeId: SAMPLE_OFFICE_A,
					week: { monday: [{ startMinute: 540, endMinute: 600 }] },
					from: '2027-05-31T21:00:00.000Z',
					until: '2027-09-29T21:00:00.000Z'
				})
			],
			offices: oneOffice
		});
		const first = open();
		await hub();
		expect(screen.getByTestId('doctor-hours-period')).toHaveTextContent(
			'Τρίτη 1 Ιουνίου – Πέμπτη 30 Σεπτεμβρίου'
		);
		first.unmount();
		const { onHub } = open({ officeId: SAMPLE_OFFICE_A, page: { view: 'period' } });
		await screen.findByTestId('doctor-hours-period-page');
		expect(screen.getByLabelText('Από')).toHaveValue('2027-06-01');
		expect(screen.getByLabelText('Έως')).toHaveValue('2027-09-30');
		await user().click(screen.getByTestId('doctor-hours-period-end-switch'));
		await user().click(screen.getByTestId('doctor-hours-period-save'));
		await waitFor(() => expect(onHub).toHaveBeenCalled());
		expect(server.callsOf('PATCH')[0].body).toEqual({ availabilityUntil: null });
	});
});

describe('U-65.6 · the server’s words are text', () => {
	it('(negative) a name with markup in the list of appointments left out is words, never an element', async () => {
		const server = serve();
		server.leaveOut([{ ...sampleOutside()[0], patientName: '<img src=x onerror=alert(1)>Ελένη' }]);
		open({ officeId: SAMPLE_OFFICE_A, page: { view: 'day', weekday: 'monday' } });
		await screen.findByTestId('doctor-hours-day');
		await user().click(screen.getByTestId('doctor-hours-day-save'));
		const row = await screen.findByTestId(`doctor-hours-outside-${SAMPLE_APPOINTMENT_1}`);
		expect(row).toHaveTextContent('<img src=x onerror=alert(1)>Ελένη');
		expect(row.querySelector('img')).toBeNull();
	});

	it('(negative) an office named by a made-up id is not drawn: the list of the offices holds the doctor’s own only', async () => {
		serve({
			offices: () => [
				...sampleOffices(),
				sampleOfficeItem({
					id: 'not-an-id',
					street: 'Ψεύτικη',
					streetNumber: '1',
					city: 'Αθήνα',
					postalCode: '10000'
				})
			]
		});
		open();
		await hub();
		await user().click(screen.getByTestId('doctor-hours-office'));
		const dialog = await screen.findByTestId('doctor-hours-offices');
		expect(within(dialog).getAllByRole('radio')).toHaveLength(2);
		expect(dialog).not.toHaveTextContent('Ψεύτικη');
	});
});
