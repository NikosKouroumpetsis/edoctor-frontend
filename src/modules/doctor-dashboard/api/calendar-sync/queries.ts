import { queryOptions } from '@tanstack/svelte-query';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import { isFinalDoctorRefusal } from '$modules/doctor-dashboard/api/appointments';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import { getDoctorCalendarState, listDoctorProviderCalendars } from './endpoints';
import type {
	DoctorCalendarStateFacts,
	DoctorCalendarSyncProvider,
	DoctorProviderCalendarsAnswer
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
 * 🔴 D-W53-100.9 · U-65.6: the doctor's connections, in the browser only (a doctor's read, with the cookies), personal
 * (gone at a sign-out). A refusal (`401`, `403` no licence) is an answer; an answer that is no state is a failed read.
 */
export function doctorCalendarStateQuery() {
	return queryOptions({
		queryKey: doctorDashboardQueryKeys.calendarSyncState(),
		queryFn: async ({ signal }): Promise<DoctorCalendarStateFacts> => {
			const state = await getDoctorCalendarState(signal);
			if (!state) throw new ApiError('Not a calendar state', 0, '/calendar-sync/connection');
			return state;
		},
		...PAGE_READ
	});
}

/**
 * 🔴 D-W53-100.6: the calendars ONE provider offers, read each time a page of the choice opens; the module's refusal is an
 * answer (the page says it or goes back to the hub), an answer of another shape a failed read.
 */
export function doctorProviderCalendarsQuery(provider: DoctorCalendarSyncProvider) {
	return queryOptions({
		queryKey: doctorDashboardQueryKeys.calendarSyncCalendars(provider),
		queryFn: async ({ signal }): Promise<DoctorProviderCalendarsAnswer> => {
			const answer = await listDoctorProviderCalendars(provider, signal);
			if (!answer) throw new ApiError('Not a list of calendars', 0, '/calendar-sync/connection');
			return answer;
		},
		...PAGE_READ
	});
}
