import { queryOptions } from '@tanstack/svelte-query';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import { isFinalDoctorRefusal } from '$modules/doctor-dashboard/api/appointments';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import { getDoctorAccount, getDoctorLicences } from './endpoints';
import type { DoctorAccountFacts, DoctorLicenceFacts } from './types';

/** Read each time a page opens it; one more try, never after a refusal that is an answer (401 / 403 / 404). */
const PAGE_READ = {
	staleTime: 0,
	retry: (failures: number, error: unknown) => !isFinalDoctorRefusal(error) && failures < 1,
	meta: personalQueryMeta
} as const;

/**
 * 🔴 D-W53-107.2 · U-65.6: the account of screen 94, in the browser only (a doctor's read, with the cookies), personal
 * (gone at a sign-out). A refusal (`401`, `403` no licence) is an answer; an answer that is no account a failed read.
 */
export function doctorAccountQuery() {
	return queryOptions({
		queryKey: doctorDashboardQueryKeys.accountView(),
		queryFn: async ({ signal }): Promise<DoctorAccountFacts> => {
			const read = await getDoctorAccount(signal);
			if (!read) throw new ApiError('Not the doctor account', 0, '/doctor/profile/account');
			return read;
		},
		...PAGE_READ
	});
}

/** 🔴 D-W53-106.1: the doctor's own licences, newest start first; an answer that is no list a failed read. */
export function doctorLicencesQuery() {
	return queryOptions({
		queryKey: doctorDashboardQueryKeys.accountLicences(),
		queryFn: async ({ signal }): Promise<DoctorLicenceFacts[]> => {
			const read = await getDoctorLicences(signal);
			if (!read) throw new ApiError('Not the doctor licences', 0, '/doctor/me/licences');
			return read;
		},
		...PAGE_READ
	});
}
