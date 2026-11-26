import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { doctorAppointmentRow } from '$modules/doctor-dashboard/api/appointments/doctor-appointment.sample';
import {
	CALENDAR_BUSY_VIEW,
	CALENDAR_OFFICE,
	CALENDAR_OFFICE_TWO,
	calendarDaysView
} from '$modules/doctor-dashboard/api/calendar/calendar.sample';
import { sampleOfficeItem } from '$modules/doctor-dashboard/api/offices/offices.sample';
import type { DoctorCalendarState } from '$modules/doctor-dashboard/lib/paths';
import Harness from './calendar.harness.svelte';

/*
 * Wave 5.3 · screen 90 «Ημερολόγιο» (U-236.1, D-W53-81 … 85, card w53-w5): the month, the week and the day in each of
 * their states, with the server stubbed at `fetch` (the module's precedent) on the prototype's day — Saturday 14 November
 * 2026, 12:40 in Athens (D-W53-08: a pinned scenario, a pinned clock). Made-up offices, people and ids only.
 */
const NOW = new Date('2026-11-14T10:40:00.000Z');
const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];

const OFFICES = () => [
	sampleOfficeItem({
		id: CALENDAR_OFFICE,
		street: 'Λεωφ. Κηφισίας',
		streetNumber: '120',
		city: 'Αθήνα',
		postalCode: '11526',
		isPrimary: true,
		weeklyHours: WEEKDAYS.map((weekday) => ({
			weekday,
			intervals: [{ from: '09:00', to: '17:00' }]
		}))
	}),
	sampleOfficeItem({
		id: CALENDAR_OFFICE_TWO,
		street: 'Πατησίων',
		streetNumber: '45',
		city: 'Αθήνα',
		postalCode: '10681',
		weeklyHours: [{ weekday: 'tuesday', intervals: [{ from: '17:00', to: '21:00' }] }]
	})
];

/** 🔴 D-W53-85.5: `flagship-doctor-1`'s case — three offices, hours in one (made-up streets). */
const THIRD_OFFICE = '0193d000-0000-7000-8000-0000000000f3';
const ONE_WITH_HOURS = () => [
	OFFICES()[0],
	{ ...OFFICES()[1], weeklyHours: [] },
	sampleOfficeItem({
		id: THIRD_OFFICE,
		street: 'Ερμού',
		streetNumber: '81',
		city: 'Αθήνα',
		postalCode: '10563',
		weeklyHours: []
	})
];

const person = (firstName: string, lastName: string) => ({
	id: '0193d000-0000-7000-8000-0000000000e1',
	tenantUserId: null,
	firstName,
	lastName,
	phoneE164: null
});
const A_REQUEST = '0193d000-0000-7000-8000-000000000091';
const A_KEPT = '0193d000-0000-7000-8000-000000000092';
const A_DONE = '0193d000-0000-7000-8000-000000000093';
const A_GONE = '0193d000-0000-7000-8000-000000000094';
const ROWS = () => [
	doctorAppointmentRow({
		id: A_REQUEST,
		status: 'pending',
		startTime: '2026-11-16T08:00:00.000Z',
		patientSnapshot: person('Γιώργος', 'Αντωνίου')
	}),
	doctorAppointmentRow({
		id: A_KEPT,
		startTime: '2026-11-16T09:00:00.000Z',
		patientSnapshot: person('Ιωάννα', 'Καρρά')
	}),
	doctorAppointmentRow({
		id: A_DONE,
		status: 'completed',
		startTime: '2026-11-14T07:00:00.000Z',
		patientSnapshot: person('Σοφία', 'Ρήγα')
	}),
	doctorAppointmentRow({
		id: A_GONE,
		status: 'canceled',
		canceledBy: 'PATIENT',
		startTime: '2026-11-14T09:30:00.000Z',
		patientSnapshot: person('<b>Μάρκος</b>', 'Ηλιόπουλος')
	})
];

type Serve = { offices?: () => unknown[]; daysStatus?: number; rows?: () => unknown[] };

function serve(input: Serve = {}) {
	const calls: URL[] = [];
	const fetch = vi.fn(async (request: string | URL | Request) => {
		const url = new URL(request instanceof Request ? request.url : String(request));
		calls.push(url);
		const ok = (data: unknown) =>
			new Response(JSON.stringify({ status: 'success', message: '', data }), { status: 200 });
		if (url.pathname.endsWith('/availability/calendar-days')) {
			if (input.daysStatus) {
				return new Response(JSON.stringify({ errorCode: 'EC500', errorMessage: 'x' }), {
					status: input.daysStatus
				});
			}
			const params = url.searchParams;
			return ok(
				calendarDaysView(
					params.get('firstDay') ?? '',
					params.get('lastDay') ?? '',
					params.get('officeId')
				)
			);
		}
		if (url.pathname.endsWith('/calendar-sync/busy-windows')) return ok(CALENDAR_BUSY_VIEW);
		if (url.pathname.endsWith('/appointment/appointments')) {
			const from = Date.parse(url.searchParams.get('from') ?? '');
			const to = Date.parse(url.searchParams.get('to') ?? '');
			const items = (input.rows ?? ROWS)().filter((row) => {
				const at = Date.parse((row as { startTime: string }).startTime);
				return at >= from && at <= to;
			});
			return ok({ items, nextCursor: null, total: items.length });
		}
		if (url.pathname.endsWith('/doctor/profile/offices')) return ok((input.offices ?? OFFICES)());
		return new Response(JSON.stringify({ errorCode: 'EC404', errorMessage: 'x' }), { status: 404 });
	});
	vi.stubGlobal('fetch', fetch);
	return calls;
}

/** From 950 (`wide`) or below it: the one width the page reads in JS (the practice settings' way). */
const media = (matches: boolean) =>
	vi.stubGlobal(
		'matchMedia',
		vi.fn(() => ({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
	);

function open(shown: Partial<DoctorCalendarState> = {}, locale: 'el' | 'en' = 'el') {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	const onState = vi.fn();
	const view = render(Harness, {
		props: {
			client,
			locale,
			shown: { view: 'month', date: null, officeId: null, ...shown },
			onState
		}
	});
	return { client, onState, ...view };
}

const user = () => userEvent.setup({ delay: null });
const ready = () =>
	waitFor(() =>
		expect(screen.getByTestId('doctor-calendar')).toHaveAttribute('data-state', 'ready')
	);
const items = () => screen.findByTestId('doctor-calendar-items');

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['Date'], now: NOW });
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('«Ημερολόγιο» (wave 5.3 · screen 90), the doctor’s calendar', () => {
	it('🔴 D-W53-81 / 84 · U-236.1 (`90-calendar/shots/m-month.png`, `m-today.png`): below 950 the month — «Ημερολόγιο», «Ώρες» (89 with the way back), «+» (72), the three pills, «Όλα τα ιατρεία», «‹ Νοέμβριος 2026 ›», «Σήμερα» held on today; dots, the closed days hatched and struck, the legend; today’s day under it', async () => {
		media(false);
		const calls = serve();
		open();
		await ready();
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Ημερολόγιο');
		expect(screen.getByTestId('doctor-calendar-hours-link')).toHaveAttribute(
			'href',
			'/doctor/practice-settings/hours?from=calendar&'
		);
		expect(screen.getByTestId('doctor-calendar-hours-link')).toHaveTextContent('Ώρες');
		expect(screen.getByTestId('doctor-calendar-new')).toHaveAttribute(
			'href',
			'/doctor/calendar/new?'
		);
		expect(screen.getByTestId('doctor-calendar-new')).toHaveAccessibleName('Νέο ραντεβού');
		const pills = screen.getByRole('tablist', { name: 'Προβολή' });
		expect(
			within(pills)
				.getAllByRole('tab')
				.map((tab) => tab.textContent?.trim())
		).toEqual(['Μήνας', 'Εβδομάδα', 'Ημέρα']);
		expect(screen.getByTestId('doctor-calendar-view-month')).toHaveAttribute(
			'aria-selected',
			'true'
		);
		expect(screen.getByTestId('doctor-calendar-filter')).toHaveTextContent('Όλα τα ιατρεία');
		expect(screen.getByTestId('doctor-calendar-heading')).toHaveTextContent('Νοέμβριος 2026');
		expect(screen.getByTestId('doctor-calendar-prev')).toHaveAccessibleName('Προηγούμενο');
		expect(screen.getByTestId('doctor-calendar-next')).toHaveAccessibleName('Επόμενο');
		expect(screen.getByTestId('doctor-calendar-today')).toBeDisabled();
		const month = screen.getByTestId('doctor-calendar-month');
		expect(month).toHaveAttribute('data-wide', 'false');
		expect(within(month).getAllByRole('button')).toHaveLength(42);
		const today = screen.getByTestId('doctor-calendar-day-2026-11-14');
		expect(today).toHaveAttribute('data-today', 'true');
		expect(today).toHaveAttribute('aria-pressed', 'true');
		expect(today).toHaveAccessibleName('Σάββατο 14 Νοεμβρίου, 5 ραντεβού');
		expect(
			[...today.querySelectorAll('[data-slot="calendar-dot"]')].map((dot) =>
				dot.getAttribute('data-state')
			)
		).toEqual(['completed', 'confirmed', 'confirmed']);
		const closed = screen.getByTestId('doctor-calendar-day-2026-11-21');
		expect(closed).toHaveAttribute('data-closed', 'true');
		expect(closed.className).toContain('bg-hatch');
		expect(closed.querySelector('[data-slot="calendar-day-number"]')?.className).toContain(
			'line-through'
		);
		expect(screen.getByTestId('doctor-calendar-day-2026-12-01').className).toContain('opacity-35');
		expect(month).toHaveTextContent('Αχνές οι ημέρες που είστε κλειστά.');
		const panel = screen.getByTestId('doctor-calendar-panel');
		expect(within(panel).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Σάββατο 14 Νοεμβρίου · σήμερα'
		);
		expect(panel.className).toContain('border-t');
		// The one month read in ONE call (D-W53-76), the busy times of the same instants (D-W53-75).
		const days = calls.find((url) => url.pathname.endsWith('/availability/calendar-days'));
		expect(Object.fromEntries(days?.searchParams ?? [])).toEqual({
			firstDay: '2026-10-26',
			lastDay: '2026-12-06'
		});
		const busy = calls.find((url) => url.pathname.endsWith('/calendar-sync/busy-windows'));
		expect(Object.fromEntries(busy?.searchParams ?? [])).toEqual({
			from: '2026-10-25T22:00:00.000Z',
			to: '2026-12-06T22:00:00.000Z'
		});
	});

	it('🔴 D-W53-81 / 84: the day — each office’s hours with «Αλλαγή» (89’s «Μία ημέρα» of that office and day, with the way back), its rows by their hour (the request, the kept one, the busy time), «Νέο ραντεβού» for that day', async () => {
		media(false);
		serve();
		open({ date: '2026-11-16' });
		await ready();
		const rows = await items();
		const lines = screen.getByTestId('doctor-calendar-hours');
		expect(within(lines).getByTestId(`doctor-calendar-hours-${CALENDAR_OFFICE}`)).toHaveTextContent(
			/Λεωφ\. Κηφισίας 120\s*09:00–17:00\s*Αλλαγή/u
		);
		expect(
			within(lines).getByTestId(`doctor-calendar-hours-${CALENDAR_OFFICE_TWO}`)
		).toHaveTextContent(/Πατησίων 45\s*Κλειστά\s*Αλλαγή/u);
		const change = screen.getByTestId(`doctor-calendar-change-${CALENDAR_OFFICE}`);
		expect(change).toHaveAttribute(
			'href',
			`/doctor/practice-settings/hours/${CALENDAR_OFFICE}/date/2026-11-16?from=calendar&date=2026-11-16`
		);
		expect(change).toHaveAccessibleName('Αλλαγή · Λεωφ. Κηφισίας 120');
		const texts = within(rows)
			.getAllByRole('listitem')
			.map((row) => row.textContent?.replace(/\s+/gu, ' ').trim());
		expect(texts).toEqual([
			'10:00 Γιώργος Αντωνίου Επίσκεψη · 30΄ · Κηφισίας 120 Αίτημα',
			'11:00 Ιωάννα Καρρά Επίσκεψη · 30΄ · Κηφισίας 120',
			'15:00 Απασχολημένοι 15:00–16:00 · Google Calendar'
		]);
		const request = screen.getByTestId(`doctor-calendar-appointment-${A_REQUEST}`);
		expect(request).toHaveAttribute('href', `/doctor/calendar/${A_REQUEST}?date=2026-11-16`);
		expect(request).toHaveAttribute('data-tone', 'request');
		expect(request.className).toContain('border-l-accent');
		expect(screen.getByTestId(`doctor-calendar-appointment-${A_KEPT}`).className).toContain(
			'border-l-foreground'
		);
		expect(screen.getByTestId('doctor-calendar-busy').className).toContain('bg-hatch-busy');
		expect(screen.getByTestId('doctor-calendar-new-day')).toHaveAttribute(
			'href',
			'/doctor/calendar/new?date=2026-11-16'
		);
	});

	it('🔴 D-W53-81: today’s rows — one done grey with «Ολοκληρώθηκε», one canceled struck with who canceled it; U-65.6: a name with markup is words', async () => {
		media(false);
		serve();
		open();
		const rows = await items();
		const done = screen.getByTestId(`doctor-calendar-appointment-${A_DONE}`);
		expect(done).toHaveAttribute('data-tone', 'completed');
		expect(done).toHaveTextContent('Ολοκληρώθηκε');
		expect(done.className).toContain('opacity-70');
		const gone = screen.getByTestId(`doctor-calendar-appointment-${A_GONE}`);
		expect(gone).toHaveAttribute('data-tone', 'canceled');
		expect(gone).toHaveTextContent('Ακυρώθηκε από τον ασθενή');
		expect(gone.querySelector('.line-through')).toHaveTextContent('<b>Μάρκος</b> Ηλιόπουλος');
		expect(rows.querySelector('b')).toBeNull();
		expect(within(rows).getByText('Απασχολημένοι').closest('li')).toHaveTextContent(
			'19:00–20:30 · Google Calendar'
		);
	});

	it('D-W53-84 (`sw.js`: `date >= CL_TODAY`): a day gone has no «Αλλαγή» and no «Νέο ραντεβού»; «Κανένα ραντεβού.» without one', async () => {
		media(false);
		serve({ rows: () => [] });
		open({ date: '2026-11-09' });
		await ready();
		expect(await screen.findByTestId('doctor-calendar-none')).toHaveTextContent('Κανένα ραντεβού.');
		expect(screen.queryByTestId(`doctor-calendar-change-${CALENDAR_OFFICE}`)).toBeNull();
		expect(screen.queryByTestId('doctor-calendar-new-day')).toBeNull();
		expect(screen.getByTestId('doctor-calendar-today')).not.toBeDisabled();
	});

	it('🔴 D-W53-81 · U-236.1 (`w-month-1440.png`): from 950 each cell carries «10:00 Αντωνίου» up to three, «+2 ακόμη», «Απασχολημένοι»; the day stands beside the month (held while it scrolls), no line over it', async () => {
		media(true);
		serve();
		open({ date: '2026-11-16' });
		await ready();
		expect(screen.getByTestId('doctor-calendar-month')).toHaveAttribute('data-wide', 'true');
		const saturday = screen.getByTestId('doctor-calendar-day-2026-11-14');
		expect(
			[...saturday.querySelectorAll('[data-slot="calendar-chip"]')].map((chip) =>
				chip.textContent?.trim()
			)
		).toEqual(['09:00 Ρήγα', '10:30 Ζαφειρίου', '13:00 Πέτρου', 'Απασχολημένοι']);
		expect(saturday).toHaveTextContent('+2 ακόμη');
		const monday = screen.getByTestId('doctor-calendar-day-2026-11-16');
		expect(monday).toHaveAttribute('aria-pressed', 'true');
		expect(
			monday.querySelector('[data-slot="calendar-chip"][data-state="request"]')?.className
		).toContain('border-accent');
		const panel = screen.getByTestId('doctor-calendar-panel');
		expect(panel.closest('aside')?.className).toContain('sticky');
		expect(panel.className).not.toContain('border-t');
		expect(within(panel).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Δευτέρα 16 Νοεμβρίου'
		);
	});

	it('U-236.1 (`cl-pick`, `cl-prev`, `cl-next`, `cl-today`, `cl-view`): a day, «‹ ›», «Σήμερα» and a pill are choices the screen writes in the address — today is no date', async () => {
		media(false);
		serve();
		const { onState } = open({ date: '2026-11-16' });
		await ready();
		const u = user();
		await u.click(screen.getByTestId('doctor-calendar-day-2026-11-20'));
		expect(onState).toHaveBeenLastCalledWith({ view: 'month', date: '2026-11-20', officeId: null });
		await u.click(screen.getByTestId('doctor-calendar-day-2026-11-14'));
		expect(onState).toHaveBeenLastCalledWith({ view: 'month', date: null, officeId: null });
		await u.click(screen.getByTestId('doctor-calendar-next'));
		expect(onState).toHaveBeenLastCalledWith({ view: 'month', date: '2026-12-01', officeId: null });
		await u.click(screen.getByTestId('doctor-calendar-prev'));
		expect(onState).toHaveBeenLastCalledWith({ view: 'month', date: '2026-10-01', officeId: null });
		await u.click(screen.getByTestId('doctor-calendar-today'));
		expect(onState).toHaveBeenLastCalledWith({ view: 'month', date: null, officeId: null });
		await u.click(screen.getByTestId('doctor-calendar-view-week'));
		expect(onState).toHaveBeenLastCalledWith({ view: 'week', date: '2026-11-16', officeId: null });
	});

	it('🔴 D-W53-81 / 84 (`w-week-1440.png`): from 950 the week is seven columns — heads «Δευ 16» … (each opens «Ημέρα»), the open hours over the hatch, the blocks («10:00 Αντωνίου» opens its 68), the busy time, the legend', async () => {
		media(true);
		serve();
		const { onState } = open({ view: 'week', date: '2026-11-16' });
		await ready();
		const grid = await screen.findByTestId('doctor-calendar-grid');
		expect(grid).toHaveAttribute('data-kind', 'week');
		expect(screen.getByTestId('doctor-calendar-heading')).toHaveTextContent('16–22 Νοεμβρίου');
		const heads = within(screen.getByTestId('doctor-calendar-heads')).getAllByRole('button');
		expect(heads.map((head) => head.textContent?.trim())).toEqual([
			'Δευ 16',
			'Τρί 17',
			'Τετ 18',
			'Πέμ 19',
			'Παρ 20',
			'Σάβ 21',
			'Κυρ 22'
		]);
		const block = screen.getByTestId(`doctor-calendar-block-${A_REQUEST}`);
		expect(block).toHaveTextContent('10:00 Αντωνίου');
		expect(block).toHaveAttribute(
			'href',
			`/doctor/calendar/${A_REQUEST}?view=week&date=2026-11-16`
		);
		expect(block.className).toContain('ring-accent');
		expect(screen.getByTestId(`doctor-calendar-block-${A_KEPT}`).className).toContain(
			'bg-foreground'
		);
		// 🔴 D-W53-85.1: each column is 13 hours (08:00 – 21:00) of the week's hour, a utility the theme writes.
		const body = screen.getByTestId('doctor-calendar-body');
		expect(body.getAttribute('style')).toMatch(/--calendar-hours:\s*13\b/u);
		// 🔴 D-W53-85.8: room under the days' heads for the first hour, half above the columns (the day needs none).
		expect(body.className).toContain('pt-2');
		const monday = screen.getByTestId('doctor-calendar-column-2026-11-16');
		expect(monday.className).toContain('h-calendar-week');
		expect(monday.getAttribute('style')).toBeNull();
		// D-W53-85.2: as high as its 30΄ (30 of 780 minutes), 24 at least — not the 48 of a row, the registry's exception.
		expect(block.getAttribute('style')).toMatch(/height: 3\.84\d*%/u);
		expect(block.className).toContain('min-h-6');
		expect(block.className).not.toContain('min-h-touch');
		expect(block).toHaveAttribute('data-slot', 'calendar-block');
		expect(monday.querySelectorAll('[data-slot="calendar-open"]')).toHaveLength(1);
		expect(within(monday).getAllByTestId('doctor-calendar-busy-block')).toHaveLength(1);
		expect(screen.getByTestId('doctor-calendar-column-2026-11-22')).toHaveAttribute(
			'data-closed',
			'true'
		);
		expect(screen.queryByTestId('doctor-calendar-now')).toBeNull();
		expect(screen.getByTestId('doctor-calendar-legend')).toHaveTextContent(
			'Ανοιχτές ώρες · Απασχολημένοι στο Google Calendar'
		);
		await user().click(heads[2]);
		expect(onState).toHaveBeenLastCalledWith({ view: 'day', date: '2026-11-18', officeId: null });
	});

	it('🔴 D-W53-81 (`m-week.png`): below 950 the week is a list — each day its name and its hours (the street with two offices), its rows; a day opens «Ημέρα»', async () => {
		media(false);
		serve();
		const { onState } = open({ view: 'week', date: '2026-11-16' });
		await ready();
		const list = await screen.findByTestId('doctor-calendar-week-list');
		expect(screen.queryByTestId('doctor-calendar-grid')).toBeNull();
		const monday = within(list).getByTestId('doctor-calendar-week-head-2026-11-16');
		expect(monday).toHaveTextContent(/Δευτέρα 16 Νοεμβρίου\s*Λεωφ\. Κηφισίας 120: 09:00–17:00/u);
		expect(within(list).getByTestId('doctor-calendar-week-head-2026-11-17')).toHaveTextContent(
			'Λεωφ. Κηφισίας 120: 09:00–17:00 · Πατησίων 45: 17:00–21:00'
		);
		expect(within(list).getByTestId('doctor-calendar-week-head-2026-11-22')).toHaveTextContent(
			/Κυριακή 22 Νοεμβρίου\s*Κλειστά/u
		);
		expect(
			within(screen.getByTestId('doctor-calendar-week-items-2026-11-16')).getAllByRole('listitem')
		).toHaveLength(3);
		await user().click(monday);
		expect(onState).toHaveBeenLastCalledWith({ view: 'day', date: '2026-11-16', officeId: null });
	});

	it('🔴 D-W53-81 / 83 (`m-day-today.png`, `w-day-1440.png`): the day is one column of hours under each office’s hours — the accent line «now» on today alone', async () => {
		media(false);
		serve();
		const view = open({ view: 'day' });
		await ready();
		const grid = await screen.findByTestId('doctor-calendar-grid');
		expect(grid).toHaveAttribute('data-kind', 'day');
		expect(screen.getByTestId('doctor-calendar-column-2026-11-14').className).toContain(
			'h-calendar-day'
		);
		expect(screen.getByTestId('doctor-calendar-body').className).not.toContain('pt-2');
		expect(screen.getByTestId('doctor-calendar-heading')).toHaveTextContent('Σάββατο 14 Νοεμβρίου');
		expect(screen.getByTestId('doctor-calendar-hours')).toHaveTextContent('09:00–18:30');
		expect(screen.getByTestId(`doctor-calendar-block-${A_DONE}`)).toHaveTextContent(
			'09:00 Σοφία Ρήγα · Επίσκεψη · Κηφισίας 120'
		);
		expect(screen.getByTestId(`doctor-calendar-block-${A_GONE}`).className).toContain(
			'line-through'
		);
		expect(screen.getByTestId('doctor-calendar-now')).toBeInTheDocument();
		view.unmount();
		serve();
		open({ view: 'day', date: '2026-11-16' });
		await ready();
		await screen.findByTestId('doctor-calendar-grid');
		expect(screen.queryByTestId('doctor-calendar-now')).toBeNull();
	});

	it('🔴 D-W53-84 (`m-filter.png`): «Όλα τα ιατρεία» with two offices — the shared sheet / window «Ιατρεία», every office with hours under «Όλα τα ιατρεία»; a choice is written in the address and its reads ask that office alone', async () => {
		media(false);
		const calls = serve();
		const { onState } = open();
		await ready();
		const u = user();
		await u.click(screen.getByTestId('doctor-calendar-filter'));
		const dialog = await screen.findByTestId('doctor-calendar-offices');
		const rows = within(dialog).getAllByRole('radio');
		expect(rows.map((row) => row.textContent?.replace(/\s+/gu, ' ').trim())).toEqual([
			'Όλα τα ιατρεία',
			'Λεωφ. Κηφισίας 120 115 26 Αθήνα',
			'Πατησίων 45 106 81 Αθήνα'
		]);
		await u.click(rows[2]);
		expect(onState).toHaveBeenLastCalledWith({
			view: 'month',
			date: null,
			officeId: CALENDAR_OFFICE_TWO
		});
		calls.length = 0;
		open({ officeId: CALENDAR_OFFICE_TWO });
		await waitFor(() =>
			expect(
				screen
					.getAllByTestId('doctor-calendar-filter')
					.some((button) => button.textContent?.includes('Πατησίων 45'))
			).toBe(true)
		);
		await waitFor(() =>
			expect(
				calls
					.find((url) => url.pathname.endsWith('/availability/calendar-days'))
					?.searchParams.get('officeId')
			).toBe(CALENDAR_OFFICE_TWO)
		);
		expect(
			calls
				.find((url) => url.pathname.endsWith('/appointment/appointments'))
				?.searchParams.get('officeId')
		).toBe(CALENDAR_OFFICE_TWO);
	});

	it('D-W53-84 (negative): with one office there is no filter and no street on a line', async () => {
		media(false);
		serve({ offices: () => OFFICES().slice(0, 1) });
		open({ date: '2026-11-16' });
		await ready();
		expect(screen.queryByTestId('doctor-calendar-filter')).toBeNull();
		expect(screen.getByTestId(`doctor-calendar-hours-${CALENDAR_OFFICE}`)).not.toHaveTextContent(
			'Κηφισίας'
		);
	});

	it('🔴 D-W53-85.5 / 85.4 (negative, `flagship-doctor-1`): three offices, hours in one — no filter (never a sheet of one), yet the week’s line names the street; «· σήμερα» after a space', async () => {
		media(false);
		serve({ offices: ONE_WITH_HOURS });
		const view = open({ view: 'week', date: '2026-11-16' });
		await ready();
		const list = await screen.findByTestId('doctor-calendar-week-list');
		expect(screen.queryByTestId('doctor-calendar-filter')).toBeNull();
		expect(screen.queryByTestId('doctor-calendar-offices')).toBeNull();
		expect(within(list).getByTestId('doctor-calendar-week-head-2026-11-16')).toHaveTextContent(
			/Δευτέρα 16 Νοεμβρίου\s*Λεωφ\. Κηφισίας 120: 09:00–17:00$/u
		);
		view.unmount();
		serve();
		open({ view: 'week' });
		await ready();
		expect(
			(await screen.findByTestId('doctor-calendar-week-head-2026-11-14')).textContent
		).toContain('Σάββατο 14 Νοεμβρίου · σήμερα');
	});

	it('🔴 D-W53-85.6 / 85.7 (`sw.js` `clOffices`, `clWhy`): the day shows an office without hours that has an appointment — «Χωρίς ώρες», and its «Αλλαγή» opens that office’s hours (89) with the way back, never one day; an office with neither is not there', async () => {
		media(false);
		serve({
			offices: ONE_WITH_HOURS,
			rows: () => [
				...ROWS(),
				doctorAppointmentRow({
					id: '0193d000-0000-7000-8000-000000000095',
					officeId: CALENDAR_OFFICE_TWO,
					startTime: '2026-11-16T12:00:00.000Z',
					patientSnapshot: person('Άννα', 'Λάμπρου')
				})
			]
		});
		open({ date: '2026-11-16' });
		await ready();
		await items();
		const lines = screen.getByTestId('doctor-calendar-hours');
		expect(within(lines).getByTestId(`doctor-calendar-hours-${CALENDAR_OFFICE}`)).toHaveTextContent(
			/Λεωφ\. Κηφισίας 120\s*09:00–17:00/u
		);
		await waitFor(() =>
			expect(
				within(lines).getByTestId(`doctor-calendar-hours-${CALENDAR_OFFICE_TWO}`)
			).toHaveTextContent(/Πατησίων 45\s*Χωρίς ώρες\s*Αλλαγή/u)
		);
		expect(within(lines).queryByTestId(`doctor-calendar-hours-${THIRD_OFFICE}`)).toBeNull();
		expect(screen.getByTestId(`doctor-calendar-change-${CALENDAR_OFFICE_TWO}`)).toHaveAttribute(
			'href',
			`/doctor/practice-settings/hours/${CALENDAR_OFFICE_TWO}?from=calendar&date=2026-11-16`
		);
		expect(screen.getByTestId(`doctor-calendar-change-${CALENDAR_OFFICE}`)).toHaveAttribute(
			'href',
			`/doctor/practice-settings/hours/${CALENDAR_OFFICE}/date/2026-11-16?from=calendar&date=2026-11-16`
		);
	});

	it('D-W53-85.5 (negative): an address that names an office of the doctor’s with no filter to leave it is every office, written back in place', async () => {
		media(false);
		serve({ offices: ONE_WITH_HOURS });
		const { onState } = open({ officeId: THIRD_OFFICE, date: '2026-11-16' });
		await waitFor(() =>
			expect(onState).toHaveBeenCalledWith({ view: 'month', date: '2026-11-16', officeId: null })
		);
		expect(screen.queryByTestId('doctor-calendar-filter')).toBeNull();
	});

	it('🔴 D-W53-42 (negative, the lesson of 87): an address that names an office of another is every office — written back in place, never an empty page', async () => {
		media(false);
		serve();
		const { onState } = open({
			officeId: '0193d000-0000-7000-8000-0000000000ff',
			date: '2026-11-16'
		});
		await waitFor(() =>
			expect(onState).toHaveBeenCalledWith({ view: 'month', date: '2026-11-16', officeId: null })
		);
	});

	it('a read without an answer says so, with «Δοκιμάστε ξανά»; while the reads are on their way, the wait', async () => {
		media(false);
		serve({ daysStatus: 500 });
		open();
		expect(screen.getByTestId('doctor-calendar-wait')).toHaveAttribute('aria-busy', 'true');
		expect(await screen.findByTestId('doctor-calendar-error')).toHaveTextContent('Δοκιμάστε ξανά');
	});

	it('D-W53-81 · i18n: in English the same page — «Calendar», «Month · Week · Day», «November 2026»', async () => {
		media(false);
		serve();
		open({}, 'en');
		await ready();
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Calendar');
		expect(screen.getByTestId('doctor-calendar-heading')).toHaveTextContent('November 2026');
		expect(screen.getByTestId('doctor-calendar-month')).toHaveTextContent(
			'Faded days are the days you are closed.'
		);
	});
});
