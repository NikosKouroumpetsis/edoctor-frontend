import { createQuery } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { msUntilNextPlatformDay } from '$shared/lib/format-day-time';
import { readServerNow } from '$shared/lib/server-clock';
import { doctorCalendarAppointmentsQuery } from '$modules/doctor-dashboard/api/appointments';
import {
	doctorBusyWindowsQuery,
	doctorCalendarDaysQuery,
	type DoctorCalendarDayFacts
} from '$modules/doctor-dashboard/api/calendar';
import { doctorOfficeCardsQuery } from '$modules/doctor-dashboard/api/offices';
import { DOCTOR_TODAY_POLL_MS } from '$modules/doctor-dashboard/config';
import {
	doctorCalendarInstants,
	doctorCalendarRange,
	doctorCalendarToday,
	doctorCalendarWeekDays,
	pickDoctorCalendarOffices
} from '$modules/doctor-dashboard/lib/calendar';
import { doctorOfficeTitle } from '$modules/doctor-dashboard/lib/offices';
import type { DoctorCalendarState } from '$modules/doctor-dashboard/lib/paths';
import type { DoctorCalendarReadState } from '../types';

/**
 * Wave 5.3 · screen 90 «Ημερολόγιο» (D-W53-83): the module's ONE home of the page's reads.
 * - the clock is the server's (D-118), drawn again every minute and at Athens' midnight: «today», «now»'s line;
 * - the range the view shows (the month's grid, the week, the day): its days in ONE read (`calendar-days`, for every
 *   office or the one chosen) and the busy times of the connected calendar over the same instants;
 * - the appointments of the window drawn whole (the month's chosen day, the week, the day), every state;
 * - the doctor's offices (their streets, which have hours, how many): the filter, the day's lines.
 */
export function useDoctorCalendar(options: { state: () => DoctorCalendarState }) {
	let now = $state(readServerNow());
	$effect(() => {
		const tick = setInterval(() => (now = readServerNow()), DOCTOR_TODAY_POLL_MS);
		return () => clearInterval(tick);
	});
	$effect(() => {
		const timer = setTimeout(() => (now = readServerNow()), msUntilNextPlatformDay(now));
		return () => clearTimeout(timer);
	});

	const state = $derived(options.state());
	const today = $derived(doctorCalendarToday(now));
	const selected = $derived(state.date ?? today);
	const range = $derived(doctorCalendarRange(state.view, selected));
	const instants = $derived(doctorCalendarInstants(range.firstDay, range.lastDay));
	// The appointments drawn whole: the day beside / under the month, else every day the view shows.
	const windowDays = $derived(
		state.view === 'month'
			? [selected]
			: state.view === 'week'
				? doctorCalendarWeekDays(selected)
				: [selected]
	);
	const drawn = $derived(
		doctorCalendarInstants(windowDays[0] ?? selected, windowDays.at(-1) ?? selected)
	);

	const offices = createQuery(() => ({ ...doctorOfficeCardsQuery(), enabled: browser }));
	const days = createQuery(() => ({
		...doctorCalendarDaysQuery({
			firstDay: range.firstDay,
			lastDay: range.lastDay,
			officeId: state.officeId
		}),
		enabled: browser
	}));
	const busy = createQuery(() => ({
		...doctorBusyWindowsQuery({ from: instants.from, to: instants.until }),
		enabled: browser
	}));
	const appointments = createQuery(() => ({
		...doctorCalendarAppointmentsQuery({ from: drawn.from, to: drawn.to }, state.officeId),
		enabled: browser
	}));

	// 🔴 Every read's `data` and `isError` are READ every time (the library tells a result only what it saw read).
	const reads = $derived({
		offices: { data: offices.data, isError: offices.isError },
		days: { data: days.data, isError: days.isError },
		busy: { data: busy.data, isError: busy.isError },
		appointments: { data: appointments.data, isError: appointments.isError }
	});

	const view = $derived.by((): DoctorCalendarReadState => {
		const { offices: cards, days: sums } = reads;
		if ((cards.isError && !cards.data) || (sums.isError && !sums.data)) return 'failed';
		return cards.data && sums.data ? 'ready' : 'loading';
	});
	const windowState = $derived.by((): DoctorCalendarReadState => {
		const { appointments: list, busy: times } = reads;
		if ((list.isError && !list.data) || (times.isError && !times.data)) return 'failed';
		return list.data && times.data ? 'ready' : 'loading';
	});

	const cards = $derived(reads.offices.data ?? []);
	const withHours = $derived(cards.filter((card) => card.weeklyHours.length > 0));
	// 🔴 D-W53-85.6 (`sw.js` `clOffices`): the one chosen, else each office with hours or with an appointment the view reads.
	const shown = $derived(
		pickDoctorCalendarOffices(
			cards.map((card) => ({
				id: card.id,
				title: doctorOfficeTitle(card),
				hasHours: card.weeklyHours.length > 0
			})),
			state.officeId,
			reads.appointments.data?.items ?? []
		)
	);
	const facts = $derived(
		Object.fromEntries((reads.days.data ?? []).map((day) => [day.date, day])) as Record<
			string,
			DoctorCalendarDayFacts | undefined
		>
	);

	return {
		get view() {
			return view;
		},
		/** The window's reads (the appointments drawn whole, the busy times): their wait, a failure, their answer. */
		get windowState() {
			return windowState;
		},
		get now() {
			return now;
		},
		get today() {
			return today;
		},
		/** The day chosen: the address's, else the server's today. */
		get selected() {
			return selected;
		},
		/** The days the view shows (the month's grid, the week, the day). */
		get days() {
			return range.days;
		},
		/** The server's sum of one day of the range, `undefined` for a day not read. */
		factOf(date: string): DoctorCalendarDayFacts | undefined {
			return facts[date];
		},
		get busy() {
			return reads.busy.data ?? [];
		},
		get appointments() {
			return reads.appointments.data?.items ?? [];
		},
		/** The offices the day's lines name. */
		get offices() {
			return shown;
		},
		/** 🔴 D-W53-84: the filter's choices — every office with hours (the prototype's sheet). */
		get choices() {
			return withHours;
		},
		/** With two offices or more: a line names its office (`sw.js` `OFL.length > 1`). */
		get many() {
			return cards.length > 1;
		},
		/** 🔴 D-W53-85.5: the filter shows only when its list has two offices or more (never a sheet of one). */
		get filterable() {
			return withHours.length > 1;
		},
		/**
		 * 🔴 D-W53-42 (the lesson of 87): the address names an office that is not the doctor's (or no longer is) — or,
		 * D-W53-85.5, one the page has no filter to leave (fewer than two offices with hours): every office, then.
		 */
		get officeGone() {
			return (
				state.officeId !== null &&
				reads.offices.data !== undefined &&
				(!cards.some((card) => card.id === state.officeId) || withHours.length < 2)
			);
		},
		retry() {
			for (const read of [offices, days, busy, appointments]) if (read.isError) void read.refetch();
		}
	};
}

export type DoctorCalendarRead = ReturnType<typeof useDoctorCalendar>;
