import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { appointmentDaysAway } from '$shared/lib/appointment-when';
import { addCalendarDays, formatCalendarDay } from '$shared/lib/calendar-day';
import { formatClock, readZonedParts, zonedDay } from '$shared/lib/format';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';

/*
 * Wave 7: the ONE place that writes a day or an hour of the backoffice. Every day is the platform's (Greece, D-118) and
 * «today» the server's, whatever the device; an end is told by the LAST day it is still in force, never by the day after.
 */

type Locale = SupportedLocale;
type Moment = string | number | null;

/** An instant as milliseconds, `null` for none and for a text that is no instant. */
function read(moment: Moment): number | null {
	const at = typeof moment === 'string' ? Date.parse(moment) : moment;
	return at !== null && Number.isFinite(at) ? at : null;
}

/** The day of an instant in Greece (`YYYY-MM-DD`), whatever the zone of the device. */
export const staffDayOf = (at: number): string => zonedDay(at, PLATFORM_TIME_ZONE);
/** Today in Greece, on the server's clock. */
export const staffToday = (now: number): string => staffDayOf(now);
const sameYear = (day: string, today: string) => day.slice(0, 4) === today.slice(0, 4);

/** «10/1/2027» (in English «Jan 10, 2027», where 10/1 reads two ways) for a calendar day; `''` for a day that is none. */
export function staffCalendarDay(day: string, locale: Locale): string {
	return (
		formatCalendarDay(day, locale, {
			day: 'numeric',
			month: locale === 'el' ? 'numeric' : 'short',
			year: 'numeric'
		}) ?? ''
	);
}

/** «10/1/2027» for the day of an instant; `''` for none. */
export function staffDay(moment: Moment, locale: Locale): string {
	const at = read(moment);
	return at === null ? '' : staffCalendarDay(staffDayOf(at), locale);
}

/** «23/12» in this year and with its year in any other: a row has little room. */
export function staffShortDay(moment: Moment, now: number, locale: Locale): string {
	const at = read(moment);
	if (at === null) return '';
	const day = staffDayOf(at);
	if (!sameYear(day, staffDayOf(now))) return staffCalendarDay(day, locale);
	return (
		formatCalendarDay(day, locale, {
			day: 'numeric',
			month: locale === 'el' ? 'numeric' : 'short'
		}) ?? ''
	);
}

/** The last moment something that ends at `moment` is still in force: an end at midnight belongs to the day before. */
const lastMoment = (moment: Moment) => {
	const at = read(moment);
	return at === null ? null : at - 1;
};

/** The last day (`YYYY-MM-DD`) something that ends at `moment` is still in force; `''` for no instant. */
export function staffLastCalendarDay(moment: Moment): string {
	const at = lastMoment(moment);
	return at === null ? '' : staffDayOf(at);
}

/** The same last day as the pages write it: «10/1/2027», and «10/1» in a row. */
export const staffLastDay = (moment: Moment, locale: Locale) =>
	staffDay(lastMoment(moment), locale);
export const staffShortLastDay = (moment: Moment, now: number, locale: Locale) =>
	staffShortDay(lastMoment(moment), now, locale);

/** «σήμερα», «αύριο», «σε 7 ημέρες»: how far the last day of an end is; `null` once it is past. */
export function staffEndsWord(moment: Moment, now: number, locale: Locale): string | null {
	const at = lastMoment(moment);
	const days =
		at === null ? null : appointmentDaysAway(new Date(at).toISOString(), now, PLATFORM_TIME_ZONE);
	if (days === null) return null;
	if (days === 0) return m.backoffice_when_today({}, { locale });
	if (days === 1) return m.backoffice_when_tomorrow({}, { locale });
	return m.backoffice_when_in_days({ count: days }, { locale });
}

/** «3 Νοεμβρίου», with the year when it is not this one. */
export function staffLongCalendarDay(day: string, now: number, locale: Locale): string {
	return (
		formatCalendarDay(day, locale, {
			day: 'numeric',
			month: 'long',
			...(sameYear(day, staffDayOf(now)) ? {} : { year: 'numeric' as const })
		}) ?? ''
	);
}

/** The same for the day of an instant; `null` for none. */
export function staffLongDay(moment: Moment, now: number, locale: Locale): string | null {
	const at = read(moment);
	return at === null ? null : staffLongCalendarDay(staffDayOf(at), now, locale) || null;
}

/** «Σάββατο 26 Δεκεμβρίου»: a day with its name, for a page that opens with it. */
export function staffWeekday(moment: Moment, locale: Locale): string {
	const at = read(moment);
	return at === null
		? ''
		: (formatCalendarDay(staffDayOf(at), locale, {
				weekday: 'long',
				day: 'numeric',
				month: 'long'
			}) ?? '');
}

/** «14:32»; `''` for no instant. */
export function staffClock(moment: Moment): string {
	const at = read(moment);
	if (at === null) return '';
	const { hour, minute } = readZonedParts(at, PLATFORM_TIME_ZONE);
	return formatClock(hour * 60 + minute) ?? '';
}

type DayWords = (inputs: { time: string }, options: { locale: Locale }) => string;

/** The days near today that have a word of their own, by how many days away they are. */
const NEAR_DAYS: readonly { away: number; words: DayWords }[] = [
	{ away: 0, words: m.backoffice_team_when_today },
	{ away: -1, words: m.backoffice_team_when_yesterday },
	{ away: 1, words: m.backoffice_team_when_tomorrow },
	{ away: 2, words: m.backoffice_team_when_day_after }
];

/**
 * «σήμερα στις 09:12», «χθες στις 17:30», «αύριο στις 16:20», else «στις 3 Νοεμβρίου, 09:12»: a moment inside a line;
 * `null` for no instant.
 */
export function staffWhen(moment: Moment, now: number, locale: Locale): string | null {
	const at = read(moment);
	const date = staffLongDay(at, now, locale);
	const time = staffClock(at);
	if (at === null || !date || !time) return null;
	const near = NEAR_DAYS.find(
		({ away }) => staffDayOf(at) === zonedDay(now, PLATFORM_TIME_ZONE, away)
	);
	return near
		? near.words({ time }, { locale })
		: m.backoffice_team_when_date({ date, time }, { locale });
}

/**
 * The last moment of a calendar day in Greece, as the instant the server keeps (`expiresAt`): the midnight that follows
 * less a millisecond, summer or winter time alike; `null` for a day the calendar lacks.
 */
export function staffDayEnd(day: string): string | null {
	const next = addCalendarDays(day, 1);
	if (!next) return null;
	const guess = Date.parse(`${next}T00:00:00Z`);
	let start = guess;
	// Twice: the second pass settles a midnight that a change of the clocks moved.
	for (let pass = 0; pass < 2; pass += 1) {
		const parts = readZonedParts(start, PLATFORM_TIME_ZONE);
		start -= Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) - guess;
	}
	return new Date(start - 1).toISOString();
}
