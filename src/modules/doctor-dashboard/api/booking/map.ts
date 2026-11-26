import { isUuid } from '$shared/lib/ids';
import {
	DOCTOR_CANCELLATION_HOURS_RANGE,
	DOCTOR_HORIZON_DAYS_RANGE,
	DOCTOR_NOTICE_HOURS_RANGE
} from '$modules/doctor-dashboard/config';
import type {
	DoctorBookingReadinessFacts,
	DoctorBookingRulesChange,
	DoctorBookingRulesFacts,
	DoctorConfirmationMode,
	DoctorOfficeRulesChange,
	DoctorOfficeRulesFacts
} from './types';

// A doctor holds at most ten offices, one schedule each; a longer list is a broken answer, read up to this bound.
const MAX_SCHEDULES = 50;
const MAX_BLOCKERS = 64;

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;
const mode = (value: unknown): DoctorConfirmationMode | null =>
	value === 'AUTO' || value === 'MANUAL' ? value : null;
/** A whole number inside the server's own bounds, else `null`. */
const within = (value: unknown, range: { min: number; max: number }): number | null =>
	typeof value === 'number' && Number.isInteger(value) && value >= range.min && value <= range.max
		? value
		: null;

/**
 * 🔴 U-65.6 · D-W53-91: the doctor's own rules of the base profile, field by field — the switch a boolean, the mode one of
 * the two, each number a whole one inside the server's bounds (the cancellation 1–48, the notice 0–72, the horizon 7–180).
 * A save of a rule sends that rule alone, so an answer that lacks any of them, or holds one out of shape, is `undefined`
 * (a failed read): the page never shows a rule it cannot read. Nothing else of the base profile leaves `api/`.
 */
export function mapDoctorBookingRules(view: unknown): DoctorBookingRulesFacts | undefined {
	const row = record(view);
	if (!row || typeof row.appointmentsEnabled !== 'boolean') return undefined;
	const confirmation = mode(row.appointmentConfirmationMode);
	const cancellationHours = within(row.cancellationCutoffHours, DOCTOR_CANCELLATION_HOURS_RANGE);
	const noticeHours = within(row.minBookingNoticeHours, DOCTOR_NOTICE_HOURS_RANGE);
	const horizonDays = within(row.maxBookingHorizonDays, DOCTOR_HORIZON_DAYS_RANGE);
	if (!confirmation || cancellationHours === null || noticeHours === null || horizonDays === null)
		return undefined;
	return {
		online: row.appointmentsEnabled,
		mode: confirmation,
		cancellationHours,
		noticeHours,
		horizonDays
	};
}

/** One office's rule: `null` «Όπως παραπάνω»; a value out of the server's bounds or of another shape reads as `null` too. */
function officeRules(view: unknown): DoctorOfficeRulesFacts | null {
	const row = record(view);
	const scheduleId = row && typeof row.id === 'string' && isUuid(row.id) ? row.id : null;
	const officeId =
		row && typeof row.officeId === 'string' && isUuid(row.officeId) ? row.officeId : null;
	if (!row || !scheduleId || !officeId) return null;
	return {
		scheduleId,
		officeId,
		mode: mode(row.confirmationMode),
		cancellationHours: within(row.cancellationCutoffHours, DOCTOR_CANCELLATION_HOURS_RANGE),
		noticeHours: within(row.minBookingNoticeHours, DOCTOR_NOTICE_HOURS_RANGE)
	};
}

/**
 * 🔴 U-65.6 · D-W53-88.1: the rules of each office WITH a schedule (the rules live on it), field by field — a schedule
 * without a server id or an office is none, an office named twice is the first; an answer that is no list ⇒ `null`.
 */
export function mapDoctorOfficeRules(view: unknown): DoctorOfficeRulesFacts[] | null {
	if (!Array.isArray(view)) return null;
	const rules: DoctorOfficeRulesFacts[] = [];
	for (const entry of view.slice(0, MAX_SCHEDULES)) {
		const read = officeRules(entry);
		if (read && !rules.some((known) => known.officeId === read.officeId)) rules.push(read);
	}
	return rules;
}

/**
 * 🔴 D-W53-91 · U-65.6 (`w53-b6` §8.3): what is missing — the login mobile from `facts.loginPhone.verified` (never from the
 * blocker `DOCTOR_PHONE_UNVERIFIED` alone, which the server raises only with an intent or the switch on), the hours from
 * the blocker `NO_ENABLED_AVAILABILITY`. A broken answer says no mobile is missing it did not name.
 */
export function mapDoctorBookingReadiness(view: unknown): DoctorBookingReadinessFacts {
	const row = record(view);
	const verified = record(record(row?.facts)?.loginPhone)?.verified;
	const blockers = Array.isArray(row?.blockers) ? row.blockers.slice(0, MAX_BLOCKERS) : [];
	return {
		phoneVerified: typeof verified === 'boolean' ? verified : null,
		hoursMissing: blockers.some((blocker) => record(blocker)?.code === 'NO_ENABLED_AVAILABILITY')
	};
}

/**
 * 🔴 D-W53-91 (the lesson of 82: the `PATCH` with its own fields alone): the body of a save of the doctor's rules — ONLY
 * the fields that changed, each under the server's name, never `null`; nothing else of the base profile.
 */
export function toDoctorBookingRulesBody(
	change: DoctorBookingRulesChange
): Record<string, unknown> {
	const body: Record<string, unknown> = {};
	if (change.online !== undefined) body.appointmentsEnabled = change.online;
	if (change.mode !== undefined) body.appointmentConfirmationMode = change.mode;
	if (change.cancellationHours !== undefined)
		body.cancellationCutoffHours = change.cancellationHours;
	if (change.noticeHours !== undefined) body.minBookingNoticeHours = change.noticeHours;
	if (change.horizonDays !== undefined) body.maxBookingHorizonDays = change.horizonDays;
	return body;
}

/**
 * 🔴 D-W53-88.1 / 91: the body of a save of ONE office's rules — only the fields that changed, `null` «Όπως παραπάνω»; never
 * a horizon (the server has none per office) and nothing of the schedule (its week, its switch, its period).
 */
export function toDoctorOfficeRulesBody(change: DoctorOfficeRulesChange): Record<string, unknown> {
	const body: Record<string, unknown> = {};
	if (change.mode !== undefined) body.confirmationMode = change.mode;
	if (change.cancellationHours !== undefined)
		body.cancellationCutoffHours = change.cancellationHours;
	if (change.noticeHours !== undefined) body.minBookingNoticeHours = change.noticeHours;
	return body;
}
