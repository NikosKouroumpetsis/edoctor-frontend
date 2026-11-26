import { queryOptions } from '@tanstack/svelte-query';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import { isFinalDoctorRefusal } from '$modules/doctor-dashboard/api/appointments';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import { listDoctorAvailabilities, listDoctorVacations } from './endpoints';
import type { DoctorAvailabilityFacts, DoctorVacationFacts } from './types';

/**
 * 🔴 D-W53-67 / 68 · U-65.6: the doctor's schedules, in the browser only (a doctor's read, with the cookies), personal
 * (gone at a sign-out), under the hours' root — read each time the page opens, never by itself while a page of it is
 * worked on (a focus does not undo a choice); every write reads it again. A refusal (`401`, `403` no licence) is an
 * answer: asking again changes nothing. An answer that is no list is a failed read.
 */
export function doctorAvailabilitiesQuery() {
	return queryOptions({
		queryKey: doctorDashboardQueryKeys.availabilities(),
		queryFn: async ({ signal }): Promise<DoctorAvailabilityFacts[]> => {
			const schedules = await listDoctorAvailabilities(signal);
			if (!schedules) throw new ApiError('Not a list of schedules', 0, '/availability');
			return schedules;
		},
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalDoctorRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/** 🔴 D-W53-60: the doctor's vacations, as the schedules (`doctorAvailabilitiesQuery`). */
export function doctorVacationsQuery() {
	return queryOptions({
		queryKey: doctorDashboardQueryKeys.vacations(),
		queryFn: async ({ signal }): Promise<DoctorVacationFacts[]> => {
			const vacations = await listDoctorVacations(signal);
			if (!vacations) throw new ApiError('Not a list of vacations', 0, '/availability/vacations');
			return vacations;
		},
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalDoctorRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
