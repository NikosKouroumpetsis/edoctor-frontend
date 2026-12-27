import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { zonedDay } from '$shared/lib/format';
import { isUuid } from '$shared/lib/ids';
import { DOCTOR_DAY_MINUTES, DOCTOR_OFFICE_LIMIT } from '$modules/doctor-dashboard/config';
import type {
	DoctorAvailabilityFacts,
	DoctorDateChangeFacts,
	DoctorHoursRange,
	DoctorOutsideAppointmentFacts,
	DoctorVacationFacts,
	DoctorWeek,
	DoctorWeekday
} from './types';

export const DOCTOR_WEEKDAYS: readonly DoctorWeekday[] = [
	'monday',
	'tuesday',
	'wednesday',
	'thursday',
	'friday',
	'saturday',
	'sunday'
];

// Bounds of a broken answer: a doctor holds at most ten offices (one schedule each), a schedule at most 400 future
// exceptions (D-W53-63); a day more ranges than any real week; a name, a service as the server bounds them.
const MAX_SCHEDULES = 50;
const MAX_DATE_CHANGES = 400;
const MAX_RANGES = 24;
const MAX_VACATIONS = 200;
const MAX_OUTSIDE = 500;
const MAX_TEXT = 200;
const MAX_SERVICES = 20;
const DAY = /^\d{4}-\d{2}-\d{2}$/u;

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;
const uuid = (value: unknown): string | null =>
	typeof value === 'string' && isUuid(value) ? value : null;
const day = (value: unknown): string | null =>
	typeof value === 'string' && DAY.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
		? value
		: null;
const text = (value: unknown): string | null => {
	if (typeof value !== 'string') return null;
	const read = value.trim();
	return read && read.length <= MAX_TEXT ? read : null;
};
const minute = (value: unknown): number | null =>
	typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= DOCTOR_DAY_MINUTES
		? value
		: null;

/** An instant's day on Athens' calendar, or `null` for no instant. */
function athensDay(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const instant = Date.parse(value);
	return Number.isNaN(instant) ? null : zonedDay(instant, PLATFORM_TIME_ZONE);
}

/** A day's ranges: each start < end inside the day, in order; anything else is left out. */
function rangesOf(value: unknown): DoctorHoursRange[] {
	if (!Array.isArray(value)) return [];
	return value
		.slice(0, MAX_RANGES)
		.flatMap((entry) => {
			const range = record(entry);
			const start = minute(range?.startMinute);
			const end = minute(range?.endMinute);
			return start !== null && end !== null && start < end ? [{ start, end }] : [];
		})
		.sort((a, b) => a.start - b.start);
}

function weekOf(value: unknown): DoctorWeek {
	const view = record(value);
	return Object.fromEntries(
		DOCTOR_WEEKDAYS.map((weekday) => [weekday, rangesOf(view?.[weekday])])
	) as DoctorWeek;
}

function dateChangesOf(value: unknown): DoctorDateChangeFacts[] {
	if (!Array.isArray(value)) return [];
	const changes: DoctorDateChangeFacts[] = [];
	for (const entry of value.slice(0, MAX_DATE_CHANGES)) {
		const change = record(entry);
		const date = day(change?.date);
		const kind = change?.kind === 'CLOSED' || change?.kind === 'HOURS' ? change.kind : null;
		if (!date || !kind || changes.some((known) => known.date === date)) continue;
		const ranges = kind === 'HOURS' ? rangesOf(change?.intervals) : [];
		if (kind === 'HOURS' && ranges.length === 0) continue;
		changes.push({ date, kind, ranges });
	}
	return changes.sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * 🔴 U-65.6 · D-W53-70.2 / 70.6: one schedule read field by field — without a server id, an office, a doctor, a step or a
 * first day it is none (`null`). Its end is a day only when the server does NOT say `openEnded` (the far constant of
 * «χωρίς λήξη» is never read as a date); the week and the «Αλλαγές σε ημερομηνίες» as the server resolved them.
 */
export function mapDoctorAvailability(view: unknown): DoctorAvailabilityFacts | null {
	const row = record(view);
	const id = uuid(row?.id);
	const officeId = uuid(row?.officeId);
	const doctorId = uuid(row?.doctorId);
	const from = athensDay(row?.availabilityFrom);
	const step = row?.slotStepMinutes;
	if (!row || !id || !officeId || !doctorId || !from) return null;
	if (typeof step !== 'number' || !Number.isInteger(step) || step < 1 || step > DOCTOR_DAY_MINUTES)
		return null;
	const openEnded = row.openEnded === true;
	const until = openEnded ? null : athensDay(row.availabilityUntil);
	if (!openEnded && !until) return null;
	return {
		id,
		officeId,
		doctorId,
		isEnabled: row.isEnabled === true,
		slotStepMinutes: step,
		from,
		until,
		openEnded,
		week: weekOf(row.scheduleAvailability),
		dateChanges: dateChangesOf(row.dateChanges)
	};
}

/** The doctor's schedules, one per office (the first the server names for an office); an answer that is no list ⇒ `null`. */
export function mapDoctorAvailabilities(view: unknown): DoctorAvailabilityFacts[] | null {
	if (!Array.isArray(view)) return null;
	const schedules: DoctorAvailabilityFacts[] = [];
	for (const entry of view.slice(0, MAX_SCHEDULES)) {
		const schedule = mapDoctorAvailability(entry);
		if (!schedule || schedules.some((known) => known.officeId === schedule.officeId)) continue;
		schedules.push(schedule);
	}
	return schedules;
}

/** `turnedOn` of a week's save (D-W53-64): only the server's `true`. */
export function readDoctorWeekTurnedOn(view: unknown): boolean {
	return record(view)?.turnedOn === true;
}

/** One vacation field by field (D-W53-60), or `null`: its id, two days in order and its offices (ids, each once). */
export function mapDoctorVacation(view: unknown): DoctorVacationFacts | null {
	const row = record(view);
	const id = uuid(row?.id);
	const firstDay = day(row?.firstDay);
	const lastDay = day(row?.lastDay);
	if (!id || !firstDay || !lastDay || lastDay < firstDay) return null;
	const offices = Array.isArray(row?.officeIds) ? row.officeIds.slice(0, DOCTOR_OFFICE_LIMIT) : [];
	const officeIds = [...new Set(offices.map(uuid).filter((office) => office !== null))];
	return { id, firstDay, lastDay, officeIds };
}

/** The vacations in the server's order (by their first day); an answer that is no list ⇒ `null`. */
export function mapDoctorVacations(view: unknown): DoctorVacationFacts[] | null {
	if (!Array.isArray(view)) return null;
	const vacations: DoctorVacationFacts[] = [];
	for (const entry of view.slice(0, MAX_VACATIONS)) {
		const vacation = mapDoctorVacation(entry);
		if (vacation && !vacations.some((known) => known.id === vacation.id)) vacations.push(vacation);
	}
	return vacations;
}

/**
 * 🔴 D-W53-62 · U-65.6: the appointments a proposal leaves out, field by field — an id, a start, an office (one that lacks
 * any is left out), the name the doctor's list shows (text, never markup) and the services. Wave 7.2: for the team the
 * server sends no name and no service, and the appointment still counts (`patientName: ''`). `null` for no list.
 */
export function mapDoctorOutsideAppointments(
	view: unknown
): DoctorOutsideAppointmentFacts[] | null {
	if (!Array.isArray(view)) return null;
	const list: DoctorOutsideAppointmentFacts[] = [];
	for (const entry of view.slice(0, MAX_OUTSIDE)) {
		const row = record(entry);
		const id = uuid(row?.id);
		const officeId = uuid(row?.officeId);
		const patientName = text(row?.patientName) ?? '';
		const startTime = typeof row?.startTime === 'string' ? row.startTime : '';
		if (!id || !officeId || Number.isNaN(Date.parse(startTime))) continue;
		if (list.some((known) => known.id === id)) continue;
		const services = Array.isArray(row?.serviceTitles) ? row.serviceTitles : [];
		list.push({
			id,
			startTime,
			officeId,
			patientName,
			serviceTitles: services
				.slice(0, MAX_SERVICES)
				.map(text)
				.filter((title) => title !== null)
		});
	}
	return list.sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
}
