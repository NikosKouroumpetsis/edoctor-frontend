import { queryOptions } from '@tanstack/svelte-query';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import { isFinalDoctorRefusal } from '$modules/doctor-dashboard/api/appointments';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import {
	getDoctorBookingReadiness,
	getDoctorBookingRules,
	listDoctorOfficeRules
} from './endpoints';
import type {
	DoctorBookingReadinessFacts,
	DoctorBookingRulesFacts,
	DoctorOfficeRulesFacts
} from './types';

/** Read each time the page opens, never by itself while a page of it is worked on (a focus does not undo a choice). */
const PAGE_READ = {
	staleTime: 0,
	refetchOnWindowFocus: false,
	refetchOnReconnect: false,
	retry: (failures: number, error: unknown) => !isFinalDoctorRefusal(error) && failures < 1,
	meta: personalQueryMeta
} as const;

/**
 * 🔴 D-W53-91 · U-65.6: the doctor's own booking rules, in the browser only (a doctor's read, with the cookies), personal
 * (gone at a sign-out), under the profile's root. A refusal (`401`, `403` no licence) is an answer. An answer that is no
 * base profile is a failed read.
 */
export function doctorBookingRulesQuery() {
	return queryOptions({
		queryKey: doctorDashboardQueryKeys.profileBooking(),
		queryFn: async ({ signal }): Promise<DoctorBookingRulesFacts> => {
			const rules = await getDoctorBookingRules(signal);
			if (!rules) throw new ApiError('Not a base profile', 0, '/doctor/profile/base');
			return rules;
		},
		...PAGE_READ
	});
}

/** 🔴 D-W53-88.1: the rules of each office with a schedule, as the doctor's own (under the hours' root). */
export function doctorOfficeRulesQuery() {
	return queryOptions({
		queryKey: doctorDashboardQueryKeys.officeBookingRules(),
		queryFn: async ({ signal }): Promise<DoctorOfficeRulesFacts[]> => {
			const rules = await listDoctorOfficeRules(signal);
			if (!rules) throw new ApiError('Not a list of schedules', 0, '/availability');
			return rules;
		},
		...PAGE_READ
	});
}

/**
 * 🔴 D-W53-91: what is missing for online bookings — read each time the page opens, and again when it comes back to the
 * front (a mobile verified or hours set in another page show at once, «Σήμερα»'s way).
 */
export function doctorBookingReadinessQuery() {
	return queryOptions({
		queryKey: doctorDashboardQueryKeys.bookingReadiness(),
		queryFn: ({ signal }): Promise<DoctorBookingReadinessFacts> =>
			getDoctorBookingReadiness(signal),
		...PAGE_READ,
		refetchOnWindowFocus: 'always'
	});
}
