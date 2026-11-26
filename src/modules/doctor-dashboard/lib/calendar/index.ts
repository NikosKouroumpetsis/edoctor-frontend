import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import {
	doctorAppointmentStatusPill,
	type AppointmentStatusPill
} from '$shared/lib/appointment-status';
import {
	addCalendarDays,
	calendarDayStripLabels,
	formatCalendarDay
} from '$shared/lib/calendar-day';
import { formatClock, readZonedParts, zonedDay } from '$shared/lib/format';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { DoctorAppointmentFacts } from '$modules/doctor-dashboard/api/appointments';
import type { DoctorHoursRange } from '$modules/doctor-dashboard/api/availability';
import type {
	DoctorBusyFacts,
	DoctorCalendarDayFacts,
	DoctorCalendarProvider,
	DoctorCalendarVisitState
} from '$modules/doctor-dashboard/api/calendar';
import { DOCTOR_DAY_MINUTES } from '$modules/doctor-dashboard/config';
import { doctorHoursDayName, doctorRangesText } from '$modules/doctor-dashboard/lib/hours';
import type { DoctorCalendarView } from '$modules/doctor-dashboard/lib/paths';
import { zonedDayStart } from '$modules/doctor-dashboard/lib/today';

/*
 * Wave 5.3 · screen 90 «Ημερολόγιο» (U-236.1, D-W53-81 … 84; `64-switch/sw.js` `cl*`): the calendar's rules as pure
 * functions — the days a view shows, the instants of its reads, its title, the month's cells, a day's hours and items,
 * and where each block of the week and the day stands. Every day is Athens' (U-109); «today» the server's (D-118).
 */

const HOUR = 60;
/** The week's and the day's hours, 08:00 to 21:00 (`sw.js` `CL_FROM` / `CL_TO`), widened to hold what falls outside. */
export const DOCTOR_CALENDAR_FROM = 8 * HOUR;
export const DOCTOR_CALENDAR_TO = 21 * HOUR;
/** A month's grid holds at most six weeks (`sw.js` `clMonth`). */
const MONTH_CELLS = 42;
const WEEK = 7;
/** An appointment without an end or a length is drawn half an hour long (the server's default step). */
const DEFAULT_LENGTH = 30;

type Locale = SupportedLocale;

/** The server's «today» on Athens' calendar. */
export function doctorCalendarToday(now: number): string {
	return zonedDay(now, PLATFORM_TIME_ZONE);
}

/** 0 for a Monday … 6 for a Sunday (the calendar's weeks start on Monday). */
function weekdayOf(day: string): number {
	return (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
}

const plus = (day: string, days: number) => addCalendarDays(day, days) ?? day;

/** The Monday of the week a day is in. */
export function doctorCalendarMonday(day: string): string {
	return plus(day, -weekdayOf(day));
}

/** The seven days of the week a day is in, Monday first. */
export function doctorCalendarWeekDays(day: string): string[] {
	const monday = doctorCalendarMonday(day);
	return Array.from({ length: WEEK }, (_, index) => plus(monday, index));
}

/**
 * The month's grid (`sw.js` `clMonth`): from the Monday of the week of the 1st, whole weeks to the one of the month's
 * last day — four to six weeks.
 */
export function doctorCalendarMonthDays(day: string): string[] {
	const month = day.slice(0, 7);
	const cells: string[] = [];
	for (let at = doctorCalendarMonday(`${month}-01`); cells.length < MONTH_CELLS; at = plus(at, 1)) {
		cells.push(at);
		if (cells.length % WEEK === 0 && plus(at, 1).slice(0, 7) !== month && cells.length >= 28) break;
	}
	return cells;
}

/** The days a view shows: the month's grid, the week, the day — its first and its last, both inside. */
export function doctorCalendarRange(
	view: DoctorCalendarView,
	day: string
): { firstDay: string; lastDay: string; days: string[] } {
	const days =
		view === 'month'
			? doctorCalendarMonthDays(day)
			: view === 'week'
				? doctorCalendarWeekDays(day)
				: [day];
	return { firstDay: days[0] ?? day, lastDay: days.at(-1) ?? day, days };
}

/**
 * The instants of a range of days on Athens' clock (summer and winter time alike): `from` the first day's midnight,
 * `until` the midnight after the last (the busy times', outside), `to` the millisecond before it (the appointments',
 * both ends kept by the server).
 */
export function doctorCalendarInstants(
	firstDay: string,
	lastDay: string
): { from: string; to: string; until: string } {
	const from = zonedDayStart(firstDay, PLATFORM_TIME_ZONE);
	const until = zonedDayStart(plus(lastDay, 1), PLATFORM_TIME_ZONE);
	return {
		from: new Date(from).toISOString(),
		to: new Date(until - 1).toISOString(),
		until: new Date(until).toISOString()
	};
}

/**
 * «‹ ›» (`sw.js` `cl-prev` / `cl-next`): the month before or after (its 1st), the week (seven days), the day.
 */
export function shiftDoctorCalendarDay(
	view: DoctorCalendarView,
	day: string,
	direction: 1 | -1
): string {
	if (view === 'week') return plus(day, direction * WEEK);
	if (view === 'day') return plus(day, direction);
	const year = Number(day.slice(0, 4));
	const month = Number(day.slice(5, 7)) - 1 + direction;
	return new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
}

const capital = (text: string, locale: Locale) =>
	text ? text.charAt(0).toLocaleUpperCase(locale) + text.slice(1) : text;

/** A day's whole name («Δευτέρα 16 Νοεμβρίου»), and « · σήμερα» on the server's today (`sw.js` `clDayPanel`). */
export function doctorCalendarDayTitle(day: string, today: string, locale: Locale): string {
	const name = doctorHoursDayName(day, locale);
	return day === today ? m.doctor_calendar_day_today({ day: name }, { locale }) : name;
}

/**
 * The title between «‹ ›» (`sw.js` `calPage`): «Νοέμβριος 2026»; «16–22 Νοεμβρίου», «30 Νοεμβρίου – 6 Δεκεμβρίου» across
 * two months; «Δευτέρα 16 Νοεμβρίου».
 */
export function doctorCalendarTitle(view: DoctorCalendarView, day: string, locale: Locale): string {
	if (view === 'day') return doctorHoursDayName(day, locale);
	if (view === 'month') {
		return capital(
			formatCalendarDay(day, locale, { month: 'long', year: 'numeric' }) ?? '',
			locale
		);
	}
	const first = doctorCalendarMonday(day);
	const last = plus(first, WEEK - 1);
	// The language's own way of writing two days of one month, or of two (`Intl`'s range, at UTC midnight: a day has no zone).
	return new Intl.DateTimeFormat(locale, {
		day: 'numeric',
		month: 'long',
		timeZone: 'UTC'
	}).formatRange(new Date(`${first}T00:00:00Z`), new Date(`${last}T00:00:00Z`));
}

/** «Δευ Τρί Τετ Πέμ Παρ Σάβ Κυρ» over the month's grid, in the language. */
export function doctorCalendarWeekdayHeads(locale: Locale): string[] {
	return doctorCalendarWeekDays('2026-11-16').map(
		(day) => formatCalendarDay(day, locale, { weekday: 'short' }) ?? ''
	);
}

/** «Δευ 16» over a column of the week (`sw.js` `shortDay`). */
export function doctorCalendarShortDay(day: string, locale: Locale): string {
	return calendarDayStripLabels(day, locale).weekdayDay;
}

/** «10:00» of an instant on Athens' clock. */
function clockOf(instant: string): string {
	const at = Date.parse(instant);
	if (!Number.isFinite(at)) return '';
	const { hour, minute } = readZonedParts(at, PLATFORM_TIME_ZONE);
	return formatClock(hour * HOUR + minute) ?? '';
}

/** The minute of its day an instant stands at on Athens' clock, measured from that day's midnight (a 23 / 25 h day too). */
function minuteOfDay(instant: number, day: string): number {
	return Math.round((instant - zonedDayStart(day, PLATFORM_TIME_ZONE)) / 60_000);
}

/** 🔴 D-W53-81: a day is closed when no office of the read is `OPEN` (the switch never closes one, D-W53-80.1). */
export function isDoctorCalendarDayClosed(facts: DoctorCalendarDayFacts | undefined): boolean {
	return facts ? !facts.offices.some((office) => office.state === 'OPEN') : false;
}

/** The state an appointment is drawn in: kept dark, a request in the accent, done grey, every closed one struck. */
export type DoctorCalendarTone = DoctorCalendarVisitState | 'canceled';

/** 🔴 D-W53-76 / 81: the status' tone — `booked` and `checked_in` kept, `pending` a request, the five closed struck. */
export function doctorCalendarToneOf(status: DoctorAppointmentFacts['status']): DoctorCalendarTone {
	switch (status) {
		case 'booked':
		case 'checked_in':
			return 'confirmed';
		case 'pending':
			return 'request';
		case 'completed':
			return 'completed';
		default:
			return 'canceled';
	}
}

/** One busy time cut to one day: its minutes of that day, whether it fills it, and its calendar. */
export type DoctorCalendarBusy = {
	start: number;
	end: number;
	allDay: boolean;
	provider: DoctorCalendarProvider;
};

/** 🔴 D-W53-75: the busy times that touch a day, each cut to it (a trip of three days is three whole days). */
export function doctorCalendarBusyOf(
	busy: readonly DoctorBusyFacts[],
	day: string
): DoctorCalendarBusy[] {
	const dayStart = zonedDayStart(day, PLATFORM_TIME_ZONE);
	const dayEnd = zonedDayStart(plus(day, 1), PLATFORM_TIME_ZONE);
	const length = Math.round((dayEnd - dayStart) / 60_000);
	return busy
		.flatMap((entry) => {
			const from = Math.max(Date.parse(entry.startTime), dayStart);
			const until = Math.min(Date.parse(entry.endTime), dayEnd);
			if (!(until > from)) return [];
			const start = minuteOfDay(from, day);
			const end = Math.min(minuteOfDay(until, day), DOCTOR_DAY_MINUTES);
			const whole = start === 0 && minuteOfDay(until, day) >= length;
			return [{ start, end, allDay: entry.allDay || whole, provider: entry.provider }];
		})
		.sort((a, b) => a.start - b.start);
}

/** The words of a connected calendar («Google Calendar», «Microsoft Outlook»). */
export function doctorCalendarProviderName(
	provider: DoctorCalendarProvider,
	locale: Locale
): string {
	return provider === 'GOOGLE'
		? m.doctor_onboarding_calendar_google({}, { locale })
		: m.doctor_onboarding_calendar_microsoft({}, { locale });
}

/** The calendar the busy times of a range come from (the first one's), `null` with none. */
export function doctorCalendarProviderOf(
	busy: readonly DoctorBusyFacts[]
): DoctorCalendarProvider | null {
	return busy[0]?.provider ?? null;
}

/** One cell of the month (`sw.js` `clMonth` `cell`): its day and what it says. */
export type DoctorCalendarCell = {
	date: string;
	number: number;
	/** A day of the month before or after (fainter). */
	other: boolean;
	today: boolean;
	selected: boolean;
	past: boolean;
	closed: boolean;
	/** From 950 (`.w-clchip`): «10:00 Αντωνίου», at most three, with their state. */
	chips: { key: string; text: string; state: DoctorCalendarVisitState }[];
	/** «+2 ακόμη»: the appointments not canceled beyond the three. */
	more: number;
	busy: boolean;
	/** Below 950 (`.w-cldots`): the states of the first three, never a canceled one. */
	dots: DoctorCalendarVisitState[];
	/** Its whole name for assistive tech («Δευτέρα 16 Νοεμβρίου, 3 ραντεβού, κλειστά»). */
	label: string;
};

/** 🔴 D-W53-81 · U-236.1: the month's cell of one day, from the server's sum of it and the busy times of the range. */
export function buildDoctorCalendarCell(input: {
	date: string;
	month: string;
	today: string;
	selected: string;
	facts: DoctorCalendarDayFacts | undefined;
	busy: readonly DoctorBusyFacts[];
	locale: Locale;
}): DoctorCalendarCell {
	const { date, facts, locale } = input;
	const options = { locale };
	const closed = isDoctorCalendarDayClosed(facts);
	const first = facts?.first ?? [];
	const total = facts ? facts.counts.confirmed + facts.counts.request + facts.counts.completed : 0;
	const label = [
		doctorHoursDayName(date, locale),
		total > 0 ? m.doctor_calendar_cell_count({ count: total }, options) : null,
		closed ? m.doctor_calendar_cell_closed({}, options) : null
	]
		.filter(Boolean)
		.join(', ');
	return {
		date,
		number: Number(date.slice(8)),
		other: date.slice(0, 7) !== input.month,
		today: date === input.today,
		selected: date === input.selected,
		past: date < input.today,
		closed,
		chips: first.map((visit, index) => ({
			key: `${visit.startTime}-${index}`,
			text: [clockOf(visit.startTime), visit.lastName].filter(Boolean).join(' '),
			state: visit.state
		})),
		more: Math.max(0, total - first.length),
		busy: doctorCalendarBusyOf(input.busy, date).length > 0,
		dots: first.map((visit) => visit.state),
		label
	};
}

/** An office the calendar names: its id, its street («Λεωφ. Κηφισίας 120») and whether it has hours (89's week). */
export type DoctorCalendarOffice = { id: string; title: string; hasHours: boolean };

/**
 * 🔴 D-W53-85.6 (`sw.js` `clOffices`, the application's `pickDoctorCalendarOffices`): the offices a day shows — the one
 * chosen, else each with hours or with an appointment in what the view reads (an office with neither has nothing to say).
 */
export function pickDoctorCalendarOffices(
	offices: readonly DoctorCalendarOffice[],
	officeId: string | null,
	appointments: readonly Pick<DoctorAppointmentFacts, 'officeId'>[]
): DoctorCalendarOffice[] {
	return officeId !== null
		? offices.filter((office) => office.id === officeId)
		: offices.filter(
				(office) =>
					office.hasHours || appointments.some((appointment) => appointment.officeId === office.id)
			);
}

/**
 * One office's line of a day (`sw.js` `clHoursLines`): its street (with two offices or more), its hours or why none, and
 * whether it has hours at all (D-W53-85.7: «Αλλαγή» of one without opens its hours, not one day).
 */
export type DoctorCalendarHoursLine = {
	officeId: string;
	title: string | null;
	text: string;
	open: boolean;
	hasHours: boolean;
};

/**
 * 🔴 D-W53-81 · 85.6 · U-236.1 (`sw.js` `clWhy`, the application's `buildDoctorCalendarHoursLines`): a day's hours for
 * each office shown — «09:00–17:00», else «Διακοπές», «Κλειστά» (an office the day does not name is closed) or «Χωρίς
 * ώρες» for an office without hours; the street only when the doctor has two offices or more.
 */
export function buildDoctorCalendarHours(input: {
	facts: DoctorCalendarDayFacts | undefined;
	offices: readonly DoctorCalendarOffice[];
	named: boolean;
	locale: Locale;
}): DoctorCalendarHoursLine[] {
	const options = { locale: input.locale };
	return input.offices.map((office) => {
		const day = input.facts?.offices.find((entry) => entry.officeId === office.id);
		const open = day?.state === 'OPEN' && day.ranges.length > 0;
		return {
			officeId: office.id,
			title: input.named ? office.title : null,
			text: open
				? doctorRangesText(day.ranges)
				: day?.state === 'VACATION'
					? m.doctor_hours_vacation({}, options)
					: office.hasHours
						? m.doctor_hours_closed({}, options)
						: m.doctor_hours_without({}, options),
			open,
			hasHours: office.hasHours
		};
	});
}

/**
 * The line under a day of the phone's week (`sw.js` `clWeekList`): «Λεωφ. Κηφισίας 120: 09:00–17:00 · Πατησίων 45:
 * 17:00–21:00», else «Κλειστά». 🔴 D-W53-85.4: each street the line names (a doctor of two offices or more, the day's
 * lines' rule), even with one office open — «Ερμού 81: 09:00–17:00».
 */
export function doctorCalendarHoursSummary(
	lines: readonly DoctorCalendarHoursLine[],
	locale: Locale
): string {
	const open = lines.filter((line) => line.open);
	if (open.length === 0) return m.doctor_hours_closed({}, { locale });
	return open.map((line) => (line.title ? `${line.title}: ${line.text}` : line.text)).join(' · ');
}

/** One row of a day's list (`sw.js` `clItem` / `clBusyItem`): an appointment, or a busy time without a title. */
export type DoctorCalendarItem =
	| {
			kind: 'appointment';
			id: string;
			start: number;
			time: string;
			name: string;
			meta: string;
			tone: DoctorCalendarTone;
			pill: AppointmentStatusPill | null;
	  }
	| { kind: 'busy'; key: string; start: number; time: string; line: string };

/** Who comes: the relative when it is for one, else the person as booked (the 66's card). */
function visitorOf(item: DoctorAppointmentFacts): string {
	return ((item.relative ? item.relative.name : item.patientName) ?? '').trim();
}

/** «Επίσκεψη · 30΄ · Λεωφ. Κηφισίας 120» (`sw.js` `clItem`): the office only while every office shows and there are two. */
function metaOf(item: DoctorAppointmentFacts, showOffice: boolean, locale: Locale): string {
	const minutes = item.service?.durationInMinutes;
	const office = showOffice
		? (item.office?.translated.find((entry) => entry.language === locale)?.line ??
			item.office?.line ??
			null)
		: null;
	return [
		item.service?.title ?? null,
		minutes && minutes > 0 ? m.doctor_service_duration({ minutes }, { locale }) : null,
		office
	]
		.filter(Boolean)
		.join(' · ');
}

/** 🔴 D-W51-29: who closed it — the side that canceled a `canceled` one, that refused a `rejected` one. */
const closedByOf = (item: DoctorAppointmentFacts) =>
	item.status === 'rejected' ? item.rejectedBy : item.canceledBy;

/**
 * 🔴 D-W53-81: the pill of a row — «Αίτημα» warm, «Ολοκληρώθηκε» neutral, a closed one in the doctor's words of 67
 * (who canceled it, «Δεν ήρθε», «Έληξε χωρίς απάντηση»); a kept one none.
 */
function pillOf(item: DoctorAppointmentFacts, tone: DoctorCalendarTone, locale: Locale) {
	if (tone === 'confirmed') return null;
	const pill = doctorAppointmentStatusPill(item.status, closedByOf(item), locale);
	return {
		label: pill.label,
		tone: tone === 'request' ? ('warning' as const) : ('muted' as const)
	};
}

/** The appointments of one day of Athens' calendar (the day its start falls on, the server's own rule). */
export function doctorCalendarAppointmentsOf(
	appointments: readonly DoctorAppointmentFacts[],
	day: string
): DoctorAppointmentFacts[] {
	return appointments
		.filter((item) => zonedDay(Date.parse(item.startTime), PLATFORM_TIME_ZONE) === day)
		.sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime) || a.id.localeCompare(b.id));
}

/**
 * 🔴 D-W53-81 · U-236.1 (`sw.js` `clDayPanel`): a day's rows by their hour — every appointment of the day (a closed one
 * too, struck) and every busy time («Απασχολημένοι · 15:00–16:00 · Google Calendar», «Όλη την ημέρα» for a whole day).
 */
export function buildDoctorCalendarItems(input: {
	day: string;
	appointments: readonly DoctorAppointmentFacts[];
	busy: readonly DoctorBusyFacts[];
	showOffice: boolean;
	locale: Locale;
}): DoctorCalendarItem[] {
	const { day, locale } = input;
	const visits = doctorCalendarAppointmentsOf(input.appointments, day).map(
		(item): DoctorCalendarItem => {
			const tone = doctorCalendarToneOf(item.status);
			return {
				kind: 'appointment',
				id: item.id,
				start: minuteOfDay(Date.parse(item.startTime), day),
				time: clockOf(item.startTime),
				name: visitorOf(item),
				meta: metaOf(item, input.showOffice, locale),
				tone,
				pill: pillOf(item, tone, locale)
			};
		}
	);
	const busy = doctorCalendarBusyOf(input.busy, day).map((entry, index): DoctorCalendarItem => {
		const provider = doctorCalendarProviderName(entry.provider, locale);
		const when = entry.allDay
			? m.doctor_calendar_all_day({}, { locale })
			: `${formatClock(entry.start) ?? ''}–${formatClock(entry.end % DOCTOR_DAY_MINUTES) ?? ''}`;
		return {
			kind: 'busy',
			key: `busy-${day}-${index}`,
			start: entry.start,
			time: entry.allDay ? '' : (formatClock(entry.start) ?? ''),
			line: `${when} · ${provider}`
		};
	});
	return [...visits, ...busy].sort((a, b) => a.start - b.start);
}

/** The hours a week's or a day's grid draws: 08:00 – 21:00, widened by whole hours to hold what falls outside. */
export function doctorCalendarSpan(minutes: readonly { start: number; end: number }[]): {
	from: number;
	to: number;
} {
	let from = DOCTOR_CALENDAR_FROM;
	let to = DOCTOR_CALENDAR_TO;
	for (const entry of minutes) {
		from = Math.min(from, Math.floor(Math.max(0, entry.start) / HOUR) * HOUR);
		to = Math.max(to, Math.ceil(Math.min(DOCTOR_DAY_MINUTES, entry.end) / HOUR) * HOUR);
	}
	return { from, to };
}

/** The hours along the grid's side («08:00» … «21:00»), each at its share of the height. */
export function doctorCalendarRail(span: {
	from: number;
	to: number;
}): { label: string; top: number }[] {
	const rows: { label: string; top: number }[] = [];
	for (let at = span.from; at <= span.to; at += HOUR) {
		rows.push({ label: formatClock(at % DOCTOR_DAY_MINUTES) ?? '24:00', top: share(at, span) });
	}
	return rows;
}

/** A minute's place down the grid, as a share (0–100) of its height. */
function share(minute: number, span: { from: number; to: number }): number {
	const clamped = Math.min(Math.max(minute, span.from), span.to);
	return ((clamped - span.from) / (span.to - span.from)) * 100;
}

/** Where a block stands in its column: its top and its height, each a share (0–100) of the column. */
export type DoctorCalendarPlace = { top: number; height: number };

function place(
	start: number,
	end: number,
	span: { from: number; to: number }
): DoctorCalendarPlace {
	const top = share(start, span);
	return { top, height: Math.max(0, share(end, span) - top) };
}

/** One column of the week or the day (`sw.js` `clGrid` `col`): its open hours, busy times, appointments, «now». */
export type DoctorCalendarColumn = {
	date: string;
	closed: boolean;
	open: DoctorCalendarPlace[];
	busy: (DoctorCalendarPlace & { key: string })[];
	blocks: (DoctorCalendarPlace & {
		id: string;
		tone: DoctorCalendarTone;
		label: string;
		detail: string;
	})[];
	/** 🔴 D-W53-83: the accent line of «now», on the server's today alone. */
	now: number | null;
};

/** The minutes of one appointment on its day: its start, and its end, its length, or half an hour. */
function minutesOf(item: DoctorAppointmentFacts, day: string): { start: number; end: number } {
	const start = minuteOfDay(Date.parse(item.startTime), day);
	const end = item.endTime ? minuteOfDay(Date.parse(item.endTime), day) : Number.NaN;
	const length = item.service?.durationInMinutes;
	const fallback = start + (length && length > 0 ? length : DEFAULT_LENGTH);
	return { start, end: Number.isFinite(end) && end > start ? end : fallback };
}

/** What the grid of some days must hold: every appointment and busy time of them (the span widens to them). */
export function doctorCalendarGridMinutes(input: {
	days: readonly string[];
	appointments: readonly DoctorAppointmentFacts[];
	busy: readonly DoctorBusyFacts[];
}): { start: number; end: number }[] {
	return input.days.flatMap((day) => [
		...doctorCalendarAppointmentsOf(input.appointments, day).map((item) => minutesOf(item, day)),
		...doctorCalendarBusyOf(input.busy, day)
			.filter((entry) => !entry.allDay)
			.map((entry) => ({ start: entry.start, end: entry.end }))
	]);
}

/** The visitor's surname, the last of their names («Γιώργος Αντωνίου» ⇒ «Αντωνίου»). */
const surnameOf = (name: string) => name.split(/\s+/u).at(-1) ?? name;

/**
 * 🔴 D-W53-81 · U-236.1 (`sw.js` `clGrid`): one column — the open hours of the offices shown (closed: the whole column
 * hatched), the busy times, each appointment by its hour and length («10:00 Αντωνίου» in the week, the whole name and
 * «Επίσκεψη · Λεωφ. Κηφισίας 120» in the day), and «now» on the server's today.
 */
export function buildDoctorCalendarColumn(input: {
	date: string;
	facts: DoctorCalendarDayFacts | undefined;
	appointments: readonly DoctorAppointmentFacts[];
	busy: readonly DoctorBusyFacts[];
	span: { from: number; to: number };
	today: string;
	now: number;
	week: boolean;
	showOffice: boolean;
	locale: Locale;
}): DoctorCalendarColumn {
	const { date, span, locale } = input;
	const ranges: DoctorHoursRange[] = (input.facts?.offices ?? []).flatMap((office) =>
		office.state === 'OPEN' ? office.ranges : []
	);
	const open = ranges
		.filter((range) => range.end > span.from && range.start < span.to)
		.map((range) => place(range.start, range.end, span));
	const busy = doctorCalendarBusyOf(input.busy, date).map((entry, index) => ({
		key: `busy-${date}-${index}`,
		...place(entry.allDay ? span.from : entry.start, entry.allDay ? span.to : entry.end, span)
	}));
	const blocks = doctorCalendarAppointmentsOf(input.appointments, date)
		.map((item) => {
			const tone = doctorCalendarToneOf(item.status);
			const { start, end } = minutesOf(item, date);
			const name = visitorOf(item);
			const service = item.service?.title ?? null;
			const office = input.showOffice
				? (item.office?.translated.find((entry) => entry.language === locale)?.line ??
					item.office?.line ??
					null)
				: null;
			return {
				id: item.id,
				tone,
				label: [clockOf(item.startTime), input.week ? surnameOf(name) : name]
					.filter(Boolean)
					.join(' '),
				detail: input.week ? '' : [service, office].filter(Boolean).join(' · '),
				...place(start, end, span)
			};
		})
		// A closed one under the kept ones of its hour (they are drawn after it).
		.sort((a, b) => Number(b.tone === 'canceled') - Number(a.tone === 'canceled'));
	const nowMinute = date === input.today ? minuteOfDay(input.now, date) : null;
	return {
		date,
		closed: isDoctorCalendarDayClosed(input.facts),
		open,
		busy,
		blocks,
		now:
			nowMinute !== null && nowMinute >= span.from && nowMinute <= span.to
				? share(nowMinute, span)
				: null
	};
}
