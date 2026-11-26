import { httpSessionGet, httpSessionPatch } from '$shared/lib/http';
import {
	mapDoctorBookingReadiness,
	mapDoctorBookingRules,
	mapDoctorOfficeRules,
	toDoctorBookingRulesBody,
	toDoctorOfficeRulesBody
} from './map';
import type {
	DoctorBookingBaseAnswerView,
	DoctorBookingBaseView,
	DoctorBookingReadinessFacts,
	DoctorBookingReadinessView,
	DoctorBookingRulesChange,
	DoctorBookingRulesFacts,
	DoctorOfficeRulesAnswerView,
	DoctorOfficeRulesChange,
	DoctorOfficeRulesFacts,
	DoctorOfficeRulesListView
} from './types';

const BASE_PATH = '/doctor/profile/base';
const SCHEDULES = '/availability/availabilities';
const READINESS = '/doctor/activation/readiness';

/**
 * D-W53-91 (screen 91): the doctor's own booking rules of the session's doctor, read from the base profile (`no-store`,
 * with the cookies). Nothing in the request names a doctor (the backoffice's `tenantUserId` is never sent). `undefined`
 * for an answer that is no base profile.
 */
export async function getDoctorBookingRules(
	signal?: AbortSignal
): Promise<DoctorBookingRulesFacts | undefined> {
	return mapDoctorBookingRules(await httpSessionGet<DoctorBookingBaseView>(BASE_PATH, { signal }));
}

/**
 * 🔴 D-W53-88.1 / 91: the existing `PATCH /doctor/profile/base` with ONLY the fields that changed (never the links, the
 * licence or a `tenantUserId`); the server checks each against its bounds. The rules as it now keeps them.
 */
export async function updateDoctorBookingRules(
	change: DoctorBookingRulesChange
): Promise<DoctorBookingRulesFacts | undefined> {
	return mapDoctorBookingRules(
		await httpSessionPatch<DoctorBookingBaseAnswerView>(BASE_PATH, {
			body: toDoctorBookingRulesBody(change)
		})
	);
}

/** D-W53-88.1: the rules of the doctor's schedules (`GET /availability/availabilities`, the session's own); `null` no list. */
export async function listDoctorOfficeRules(
	signal?: AbortSignal
): Promise<DoctorOfficeRulesFacts[] | null> {
	return mapDoctorOfficeRules(
		await httpSessionGet<DoctorOfficeRulesListView>(SCHEDULES, { signal })
	);
}

/**
 * 🔴 D-W53-88.1: `PATCH /availability/availabilities/:id` of ONE office's schedule with only the rules that changed, `null`
 * «Όπως παραπάνω». Nothing else of the schedule travels.
 */
export async function updateDoctorOfficeRules(
	scheduleId: string,
	change: DoctorOfficeRulesChange
): Promise<void> {
	await httpSessionPatch<DoctorOfficeRulesAnswerView>(
		`${SCHEDULES}/${encodeURIComponent(scheduleId)}`,
		{ body: toDoctorOfficeRulesBody(change) }
	);
}

/** D-W53-91: what is missing for online bookings, from the readiness of the session's own doctor (with the cookies). */
export async function getDoctorBookingReadiness(
	signal?: AbortSignal
): Promise<DoctorBookingReadinessFacts> {
	return mapDoctorBookingReadiness(
		await httpSessionGet<DoctorBookingReadinessView>(READINESS, { signal })
	);
}
