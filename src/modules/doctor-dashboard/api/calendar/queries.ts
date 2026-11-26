import { queryOptions } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { isFinalDoctorRefusal } from '$modules/doctor-dashboard/api/appointments';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import { listDoctorBusyWindows, listDoctorCalendarDays } from './endpoints';
import type { DoctorBusyRequest, DoctorCalendarDaysRequest } from './types';

/**
 * 🔴 D-W53-83 · U-65.6: the days of the range the calendar shows (the month's grid, the week, the day), for every office
 * or the one chosen — in the browser only, personal (gone at a sign-out), under the calendar's root (every write of an
 * appointment and «Αλλαγή» of a day read it again); read again when the page comes back to the front. A refusal (`401`,
 * `403`) is an answer: asking again changes nothing.
 */
export function doctorCalendarDaysQuery(request: DoctorCalendarDaysRequest) {
	return queryOptions({
		queryKey: doctorDashboardQueryKeys.calendarDays(
			request.firstDay,
			request.lastDay,
			request.officeId
		),
		queryFn: ({ signal }) => listDoctorCalendarDays(request, signal),
		staleTime: 0,
		refetchOnWindowFocus: 'always',
		retry: (failures, error) => !isFinalDoctorRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/** 🔴 D-W53-75 / 83: the busy times of the same range, as the days (`doctorCalendarDaysQuery`). */
export function doctorBusyWindowsQuery(request: DoctorBusyRequest) {
	return queryOptions({
		queryKey: doctorDashboardQueryKeys.calendarBusy(request.from, request.to),
		queryFn: ({ signal }) => listDoctorBusyWindows(request, signal),
		staleTime: 0,
		refetchOnWindowFocus: 'always',
		retry: (failures, error) => !isFinalDoctorRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
