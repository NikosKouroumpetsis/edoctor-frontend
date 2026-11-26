import { isUuid } from '$shared/lib/ids';
import { DOCTOR_DAY_MINUTES } from '$modules/doctor-dashboard/config';
import type { DoctorHoursRange } from '$modules/doctor-dashboard/api/availability';
import type {
	DoctorBusyFacts,
	DoctorBusyWindowsView,
	DoctorCalendarDayFacts,
	DoctorCalendarDaysView,
	DoctorCalendarOfficeState,
	DoctorCalendarProvider,
	DoctorCalendarVisitState
} from './types';

// Bounds of a broken answer: the server's 62 days, its first three of a day, ten offices of a doctor, a day more ranges
// than any real one, a surname as long as any real one, more busy times than two months hold.
const MAX_DAYS = 62;
const MAX_FIRST = 3;
const MAX_OFFICES = 10;
const MAX_RANGES = 24;
const MAX_NAME = 120;
const MAX_COUNT = 10_000;
const MAX_BUSY = 2000;
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/u;

const VISIT_STATES: readonly DoctorCalendarVisitState[] = ['confirmed', 'request', 'completed'];
const OFFICE_STATES: readonly DoctorCalendarOfficeState[] = ['OPEN', 'CLOSED', 'VACATION'];
const PROVIDERS: readonly DoctorCalendarProvider[] = ['GOOGLE', 'MICROSOFT'];

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

/** A real day of the calendar `YYYY-MM-DD` (`2026-02-31` is none). */
function calendarDay(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const match = DAY.exec(value);
	if (!match) return null;
	const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
	return date.toISOString().slice(0, 10) === value ? value : null;
}

const instant = (value: unknown): string | null =>
	typeof value === 'string' && value.length <= 64 && !Number.isNaN(Date.parse(value))
		? new Date(Date.parse(value)).toISOString()
		: null;
const count = (value: unknown): number =>
	typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_COUNT
		? value
		: 0;
const minute = (value: unknown): number | null =>
	typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= DOCTOR_DAY_MINUTES
		? value
		: null;
const oneOf = <Word extends string>(words: readonly Word[], value: unknown): Word | null =>
	words.find((word) => word === value) ?? null;

/** A surname as text, trimmed and bounded; anything else (none, a number, a very long one) is no name. */
function surname(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const read = value.trim();
	return read && read.length <= MAX_NAME ? read : null;
}

function ranges(value: unknown): DoctorHoursRange[] {
	return list(value)
		.slice(0, MAX_RANGES)
		.flatMap((entry) => {
			const range = record(entry);
			const start = minute(range?.startMinute);
			const end = minute(range?.endMinute);
			return start !== null && end !== null && start < end ? [{ start, end }] : [];
		});
}

/**
 * 🔴 D-W53-76 · U-65.6: one day field by field — a day the calendar lacks is no day; the counts whole numbers from 0; the
 * first three each with an instant and a state of the three (`null` surname without one, never another field of the
 * person); every office a server id with a state of the three, its hours only when `OPEN` (an office named twice is
 * once). Nothing else of the answer is kept.
 */
export function mapDoctorCalendarDay(view: unknown): DoctorCalendarDayFacts | null {
	const row = record(view);
	const date = calendarDay(row?.date);
	if (!row || !date) return null;
	const counts = record(row.appointments);
	const first = list(row.firstAppointments)
		.slice(0, MAX_FIRST)
		.flatMap((entry) => {
			const visit = record(entry);
			const startTime = instant(visit?.startTime);
			const state = oneOf(VISIT_STATES, visit?.state);
			return startTime && state ? [{ startTime, lastName: surname(visit?.lastName), state }] : [];
		});
	const seen = new Set<string>();
	const offices = list(row.offices)
		.slice(0, MAX_OFFICES)
		.flatMap((entry) => {
			const office = record(entry);
			const officeId = typeof office?.officeId === 'string' ? office.officeId.toLowerCase() : '';
			const state = oneOf(OFFICE_STATES, office?.state);
			if (!isUuid(officeId) || !state || seen.has(officeId)) return [];
			seen.add(officeId);
			return [{ officeId, state, ranges: state === 'OPEN' ? ranges(office?.intervals) : [] }];
		});
	return {
		date,
		counts: {
			confirmed: count(counts?.confirmed),
			request: count(counts?.request),
			completed: count(counts?.completed),
			canceled: count(counts?.canceled)
		},
		first,
		offices
	};
}

/** The days of a range in the server's order, at most its 62, each day once; an answer that is no list is none. */
export function mapDoctorCalendarDays(
	view: DoctorCalendarDaysView | null | undefined
): DoctorCalendarDayFacts[] {
	const seen = new Set<string>();
	return list(view)
		.slice(0, MAX_DAYS)
		.flatMap((entry) => {
			const day = mapDoctorCalendarDay(entry);
			if (!day || seen.has(day.date)) return [];
			seen.add(day.date);
			return [day];
		});
}

/**
 * 🔴 D-W53-75 · U-65.6: the busy times field by field — two instants, the end after the start, the whole-day flag, a
 * provider of the contract's two; nothing else of the answer (a title, an event's id, an account) is ever kept.
 */
export function mapDoctorBusyWindows(
	view: DoctorBusyWindowsView | null | undefined
): DoctorBusyFacts[] {
	return list(view)
		.slice(0, MAX_BUSY)
		.flatMap((entry) => {
			const busy = record(entry);
			const startTime = instant(busy?.startTime);
			const endTime = instant(busy?.endTime);
			const provider = oneOf(PROVIDERS, busy?.provider);
			if (!startTime || !endTime || !provider || Date.parse(endTime) <= Date.parse(startTime)) {
				return [];
			}
			return [{ startTime, endTime, allDay: busy?.isAllDay === true, provider }];
		});
}
