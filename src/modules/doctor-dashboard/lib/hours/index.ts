import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { appointmentDayTime } from '$shared/lib/appointment-when';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { formatClock, zonedDay } from '$shared/lib/format';
import {
	DOCTOR_WEEKDAYS,
	type DoctorAvailabilityFacts,
	type DoctorAvailabilityFailure,
	type DoctorDateChangeFacts,
	type DoctorHoursRange,
	type DoctorOutsideAppointmentFacts,
	type DoctorVacationFacts,
	type DoctorWeek,
	type DoctorWeekday
} from '$modules/doctor-dashboard/api/availability';
import type { DoctorOfficeCardFacts } from '$modules/doctor-dashboard/api/offices';
import {
	DOCTOR_DAY_MINUTES,
	DOCTOR_HOURS_PICK_MINUTES,
	DOCTOR_HOURS_RANGE_LIMIT,
	DOCTOR_VACATION_MAX_DAYS
} from '$modules/doctor-dashboard/config';
import { doctorOfficeTitle } from '$modules/doctor-dashboard/lib/offices';
import { zonedDayStart } from '$modules/doctor-dashboard/lib/today';

type Locale = 'el' | 'en';

const DAY_MS = 86_400_000;
// A Monday (16/11/2026): the week's names as the language writes them, «Δευτέρα» … «Κυριακή».
const A_MONDAY = Date.UTC(2026, 10, 16);
// `sw.js` `hr-day` / `hr-exnew` / `hr-radd`: a day opened closed starts 09:00–17:00, «Άλλες ώρες» 09:00–13:00, a range
// added starts an hour after the last one ends (at most 23:00) and lasts three hours (at most 24:00).
const DAY_START: DoctorHoursRange = { start: 540, end: 1020 };
const OTHER_START: DoctorHoursRange = { start: 540, end: 780 };
const ADDED_AFTER_MINUTES = 60;
const ADDED_SPAN_MINUTES = 180;
const ADDED_LATEST_MINUTE = 1380;

/** «09:00» of a minute of the day on the 24-hour clock, «24:00» the day's end (U-235.1). */
export function doctorHoursClock(minute: number): string {
	return minute === DOCTOR_DAY_MINUTES ? '24:00' : (formatClock(minute) ?? '');
}

/** «09:00–13:00, 17:00–20:00»: a day's ranges in one line; `''` none. */
export function doctorRangesText(ranges: readonly DoctorHoursRange[]): string {
	return ranges
		.map((range) => `${doctorHoursClock(range.start)}–${doctorHoursClock(range.end)}`)
		.join(', ');
}

/** A day's whole name in the language («Δευτέρα», «Monday»). */
export function doctorWeekdayName(weekday: DoctorWeekday, locale: Locale): string {
	const day = new Date(A_MONDAY + DOCTOR_WEEKDAYS.indexOf(weekday) * DAY_MS)
		.toISOString()
		.slice(0, 10);
	return formatCalendarDay(day, locale, { weekday: 'long' }) ?? weekday;
}

/** 🔴 D-W53-00 · U-235.1: the hours a range picks from — every 5 minutes, 00:00 … 24:00, on the 24-hour clock. */
export function doctorHoursTimeOptions(): { value: string; label: string }[] {
	const options: { value: string; label: string }[] = [];
	for (let minute = 0; minute <= DOCTOR_DAY_MINUTES; minute += DOCTOR_HOURS_PICK_MINUTES) {
		options.push({ value: String(minute), label: doctorHoursClock(minute) });
	}
	return options;
}

/** Today on Athens' calendar (U-109), `YYYY-MM-DD`. */
export function doctorHoursToday(now: number): string {
	return zonedDay(now, PLATFORM_TIME_ZONE);
}

/** The instant a day of Athens' calendar starts, as the server reads a period's day (D-W53-65). */
export function doctorHoursDayStart(day: string): string {
	return new Date(zonedDayStart(day, PLATFORM_TIME_ZONE)).toISOString();
}

/** «Πέμπτη 31 Δεκεμβρίου»: a day of Athens' calendar in the language, its first letter capital (`sw.js` `dName`). */
export function doctorHoursDayName(day: string, locale: Locale): string {
	const text = formatCalendarDay(day, locale, { weekday: 'long', day: 'numeric', month: 'long' });
	return text ? text.charAt(0).toLocaleUpperCase(locale) + text.slice(1) : day;
}

/** Why a day's ranges cannot be saved (`sw.js` `hrRangeErr`): a start not before its end, or two that overlap. */
export type DoctorRangesError = 'order' | 'overlap';

export function doctorRangesError(ranges: readonly DoctorHoursRange[]): DoctorRangesError | null {
	if (ranges.some((range) => !(range.start < range.end))) return 'order';
	const sorted = [...ranges].sort((a, b) => a.start - b.start);
	return sorted.some((range, index) => index > 0 && range.start < sorted[index - 1].end)
		? 'overlap'
		: null;
}

export function doctorRangesErrorText(error: DoctorRangesError, locale: Locale): string {
	return error === 'order'
		? m.doctor_hours_order({}, { locale })
		: m.doctor_hours_overlap({}, { locale });
}

/** The ranges as the server keeps them: in order of their start. */
export function sortDoctorRanges(ranges: readonly DoctorHoursRange[]): DoctorHoursRange[] {
	return [...ranges].sort((a, b) => a.start - b.start).map((range) => ({ ...range }));
}

/** `sw.js` `hr-radd`: the range «Προσθήκη διαστήματος» adds after the last one; none when six are there. */
export function addDoctorRange(ranges: readonly DoctorHoursRange[]): DoctorHoursRange[] {
	if (ranges.length >= DOCTOR_HOURS_RANGE_LIMIT) return ranges.map((range) => ({ ...range }));
	const last = ranges[ranges.length - 1];
	const start = Math.min(
		last ? last.end + ADDED_AFTER_MINUTES : DAY_START.start,
		ADDED_LATEST_MINUTE
	);
	return [
		...ranges.map((range) => ({ ...range })),
		{ start, end: Math.min(start + ADDED_SPAN_MINUTES, DOCTOR_DAY_MINUTES) }
	];
}

/** A day opened from the week (`sw.js` `hr-day`): its ranges, or 09:00–17:00 to start from when it is closed. */
export function doctorDayStartRanges(ranges: readonly DoctorHoursRange[]): DoctorHoursRange[] {
	return ranges.length > 0 ? sortDoctorRanges(ranges) : [{ ...DAY_START }];
}

/** «Άλλες ώρες» opened anew (`sw.js` `hr-exnew`): 09:00–13:00. */
export function doctorOtherStartRanges(): DoctorHoursRange[] {
	return [{ ...OTHER_START }];
}

export function emptyDoctorWeek(): DoctorWeek {
	return Object.fromEntries(
		DOCTOR_WEEKDAYS.map((weekday): [DoctorWeekday, DoctorHoursRange[]] => [weekday, []])
	) as DoctorWeek;
}

/**
 * 🔴 U-235.1 (`sw.js` `commit` of `hrDay`): the week after a day's save — the day and every day of «Ίδιες ώρες σε άλλες
 * ημέρες» take its ranges (in order), or none when it is closed; the other days stay as they are.
 */
export function doctorWeekWith(
	week: DoctorWeek,
	days: readonly DoctorWeekday[],
	ranges: readonly DoctorHoursRange[] | null
): DoctorWeek {
	const next = Object.fromEntries(
		DOCTOR_WEEKDAYS.map((weekday) => [weekday, week[weekday].map((range) => ({ ...range }))])
	) as DoctorWeek;
	for (const weekday of days) next[weekday] = ranges ? sortDoctorRanges(ranges) : [];
	return next;
}

/** Whether a week has one hour at least (the switch's rule, D-W53-64). */
export function doctorWeekHasHours(week: DoctorWeek): boolean {
	return DOCTOR_WEEKDAYS.some((weekday) => week[weekday].length > 0);
}

/** Whether two days hold the same ranges. */
export function sameDoctorRanges(
	a: readonly DoctorHoursRange[],
	b: readonly DoctorHoursRange[]
): boolean {
	return (
		a.length === b.length &&
		a.every((range, i) => range.start === b[i].start && range.end === b[i].end)
	);
}

/** How many days a vacation holds, the first and the last inside; 0 for a last day before the first. */
export function doctorVacationDayCount(firstDay: string, lastDay: string): number {
	const first = Date.parse(`${firstDay}T00:00:00Z`);
	const last = Date.parse(`${lastDay}T00:00:00Z`);
	if (Number.isNaN(first) || Number.isNaN(last) || last < first) return 0;
	return Math.round((last - first) / DAY_MS) + 1;
}

/** Why a vacation cannot be saved (`sw.js` `hr-save`): turned round, longer than 60 days, no office ticked. */
export type DoctorVacationError = 'order' | 'long' | 'none';

export function doctorVacationError(input: {
	firstDay: string;
	lastDay: string;
	officeIds: readonly string[];
}): DoctorVacationError | null {
	const days = doctorVacationDayCount(input.firstDay, input.lastDay);
	if (days < 1) return 'order';
	if (days > DOCTOR_VACATION_MAX_DAYS) return 'long';
	return input.officeIds.length === 0 ? 'none' : null;
}

export function doctorVacationErrorText(error: DoctorVacationError, locale: Locale): string {
	const options = { locale };
	switch (error) {
		case 'order':
			return m.doctor_hours_vacation_order({}, options);
		case 'long':
			return m.doctor_hours_vacation_long({ count: DOCTOR_VACATION_MAX_DAYS }, options);
		case 'none':
			return m.doctor_hours_vacation_none({}, options);
	}
}

/** «Δευτέρα 15 Φεβρουαρίου – Παρασκευή 19 Φεβρουαρίου · 5 ημέρες» under a vacation's two days; `''` for none. */
export function doctorVacationSpanText(firstDay: string, lastDay: string, locale: Locale): string {
	const days = doctorVacationDayCount(firstDay, lastDay);
	if (days < 1) return '';
	const count =
		days === 1
			? m.doctor_hours_days_one({}, { locale })
			: m.doctor_hours_days_other({ count: days }, { locale });
	return `${doctorHoursDayName(firstDay, locale)} – ${doctorHoursDayName(lastDay, locale)} · ${count}`;
}

/** One row of «Αλλαγές σε ημερομηνίες»: a date with a change of its own, or a vacation. */
export type DoctorHoursChangeRow =
	| { kind: 'date'; date: string; title: string; detail: string }
	| { kind: 'vacation'; id: string; title: string; detail: string };

/**
 * 🔴 D-W53-70.6 (`sw.js` `hrHub` `exRow`): «Αλλαγές σε ημερομηνίες» of one office — the server's own dates (`CLOSED` ⇒
 * «Κλειστά» and the day, `HOURS` ⇒ «Άλλες ώρες» and the day with its hours) and the vacations that close it and have not
 * ended (with two offices or more: «όλα τα ιατρεία» / «μόνο εδώ» / «N ιατρεία»), in the order of their first day. No hour
 * is worked out here: the dates are the server's.
 */
export function buildDoctorHoursChangeRows(input: {
	dateChanges: readonly DoctorDateChangeFacts[];
	vacations: readonly DoctorVacationFacts[];
	officeId: string;
	officeCount: number;
	today: string;
	locale: Locale;
}): DoctorHoursChangeRow[] {
	const { locale } = input;
	const options = { locale };
	const dates = input.dateChanges.map((change) => ({
		at: change.date,
		row: {
			kind: 'date' as const,
			date: change.date,
			title:
				change.kind === 'CLOSED'
					? m.doctor_hours_closed({}, options)
					: m.doctor_hours_other({}, options),
			detail:
				change.kind === 'CLOSED'
					? doctorHoursDayName(change.date, locale)
					: `${doctorHoursDayName(change.date, locale)} · ${doctorRangesText(change.ranges)}`
		}
	}));
	const vacations = input.vacations
		.filter((vacation) => vacation.officeIds.includes(input.officeId))
		.filter((vacation) => vacation.lastDay >= input.today)
		.map((vacation) => {
			const span = `${doctorHoursDayName(vacation.firstDay, locale)} – ${doctorHoursDayName(vacation.lastDay, locale)}`;
			const where =
				input.officeCount < 2
					? ''
					: vacation.officeIds.length >= input.officeCount
						? m.doctor_hours_vacation_all({}, options)
						: vacation.officeIds.length === 1
							? m.doctor_hours_vacation_here({}, options)
							: m.doctor_hours_vacation_some({ count: vacation.officeIds.length }, options);
			return {
				at: vacation.firstDay,
				row: {
					kind: 'vacation' as const,
					id: vacation.id,
					title: m.doctor_hours_vacation({}, options),
					detail: where ? `${span} · ${where}` : span
				}
			};
		});
	return [...dates, ...vacations]
		.sort((a, b) => a.at.localeCompare(b.at))
		.map((entry) => entry.row);
}

/** «Κάθε 30 λεπτά» (`sw.js` `hrHub`). */
export function doctorStepText(step: number, locale: Locale): string {
	return m.doctor_hours_step_value({ minutes: step }, { locale });
}

/** «Π.χ. 09:00, 09:30, 10:00…» (`sw.js` `hrStepPage`): three starts of a 09:00 morning at the step. */
export function doctorStepExample(step: number, locale: Locale): string {
	const times = [540, 540 + step, 540 + 2 * step].map(doctorHoursClock).join(', ');
	return m.doctor_hours_step_example({ times }, { locale });
}

/**
 * 🔴 D-W53-70.2 (`sw.js` `perTxt`): the period in one line — the server's `openEnded` alone says «χωρίς λήξη» (never a
 * date of the client's): from today or before «Από σήμερα, χωρίς λήξη», from a day ahead «Από <day>, χωρίς λήξη»; with
 * an end «<first> – <last>». No schedule yet: «Από σήμερα, χωρίς λήξη», the way a first one is made.
 */
export function doctorPeriodText(
	schedule: Pick<DoctorAvailabilityFacts, 'from' | 'until' | 'openEnded'> | null,
	today: string,
	locale: Locale
): string {
	const options = { locale };
	if (!schedule || (schedule.openEnded && schedule.from <= today)) {
		return m.doctor_hours_period_open({}, options);
	}
	if (schedule.openEnded || !schedule.until) {
		return m.doctor_hours_period_from({ date: doctorHoursDayName(schedule.from, locale) }, options);
	}
	return m.doctor_hours_period_range(
		{
			from: doctorHoursDayName(schedule.from, locale),
			to: doctorHoursDayName(schedule.until, locale)
		},
		options
	);
}

/** The appointments a proposal leaves out: past new hours (a week, a day) or inside a vacation. */
export type DoctorOutsideKind = 'hours' | 'vacation';

/** One row of the list of appointments left out (`sw.js` `hrSheet`). */
export type DoctorOutsideRow = { id: string; when: string; who: string };

/** «2 ραντεβού είναι έξω από τις νέες ώρες» / «1 ραντεβού πέφτει στις διακοπές». */
export function doctorOutsideTitle(kind: DoctorOutsideKind, count: number, locale: Locale): string {
	const options = { locale };
	if (kind === 'vacation') {
		return count === 1
			? m.doctor_hours_outside_vacation_one({}, options)
			: m.doctor_hours_outside_vacation_other({ count }, options);
	}
	return count === 1
		? m.doctor_hours_outside_one({}, options)
		: m.doctor_hours_outside_other({ count }, options);
}

/** «Μένει κλεισμένο. …» / «Μένουν κλεισμένα. …». */
export function doctorOutsideLead(count: number, locale: Locale): string {
	return count === 1
		? m.doctor_hours_outside_lead_one({}, { locale })
		: m.doctor_hours_outside_lead_other({}, { locale });
}

/**
 * 🔴 D-W53-62 · U-235.2 (`sw.js` `hrSheet`): each appointment left out as its row — «Τετάρτη 25 Νοεμβρίου, 14:30» on
 * Athens' clock and the name the doctor's list shows; for a vacation with two offices or more also the office's street.
 */
export function buildDoctorOutsideRows(input: {
	list: readonly DoctorOutsideAppointmentFacts[];
	kind: DoctorOutsideKind;
	offices: readonly DoctorOfficeCardFacts[];
	locale: Locale;
}): DoctorOutsideRow[] {
	const { locale } = input;
	return input.list.map((appointment) => {
		const parts = appointmentDayTime(appointment.startTime, locale, PLATFORM_TIME_ZONE);
		const day = parts ? parts.day.charAt(0).toLocaleUpperCase(locale) + parts.day.slice(1) : '';
		const when = parts
			? m.doctor_hours_outside_when({ date: day, time: parts.time }, { locale })
			: '';
		const office = input.offices.find((card) => card.id === appointment.officeId);
		const street =
			input.kind === 'vacation' && input.offices.length > 1 && office
				? doctorOfficeTitle(office)
				: '';
		return {
			id: appointment.id,
			when,
			who: street ? `${appointment.patientName} · ${street}` : appointment.patientName
		};
	});
}

/** 🔴 D-W53-63 / 70.5: a refusal in the page's words (the session's ends the session instead). */
export function doctorHoursFailureText(
	failure: Exclude<DoctorAvailabilityFailure, 'session'>,
	locale: Locale
): string {
	const options = { locale };
	switch (failure) {
		case 'day-in-vacation':
			return m.doctor_hours_day_in_vacation({}, options);
		case 'hours-required':
			return m.doctor_hours_no_hours({}, options);
		case 'phone-required':
			return m.doctor_hours_no_phone({}, options);
		case 'date-in-past':
			return m.doctor_hours_past({}, options);
		case 'too-long':
			return m.doctor_hours_vacation_long({ count: DOCTOR_VACATION_MAX_DAYS }, options);
		case 'last-before-first':
			return m.doctor_hours_vacation_order({}, options);
		case 'rate-limited':
			return m.doctor_reason_rate_limited({}, options);
		default:
			return m.doctor_my_specializations_error_failed({}, options);
	}
}
