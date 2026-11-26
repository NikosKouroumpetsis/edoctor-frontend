import { queryOptions } from '@tanstack/svelte-query';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import { getDoctorInsurerOptions, getDoctorInsurers } from './endpoints';
import type { DoctorInsurerFacts, DoctorInsurerOptionFacts } from './types';

/** A refusal (`401` the session, `403` no licence, `404` no doctor) is an answer: asking again changes nothing. */
const retry = (failures: number, error: unknown) =>
	!(error instanceof ApiError && [401, 403, 404].includes(error.status)) && failures < 1;

/**
 * 🔴 D-W53-57 / 58 · U-65.6: the catalogue of insurers in the page's language, in the browser only (a doctor's read,
 * with the cookies), personal (gone at a sign-out), under the insurers' root. Never asked again by itself while the
 * page is worked on (a choice is not undone by a read that happened to come back); a refusal that says the catalogue
 * changed reads it. An answer that is no list is a failed read.
 */
export function doctorInsurerOptionsQuery(locale: string) {
	return queryOptions({
		queryKey: doctorDashboardQueryKeys.insurerOptions(locale),
		queryFn: async ({ signal }): Promise<DoctorInsurerOptionFacts[]> => {
			const options = await getDoctorInsurerOptions(locale, signal);
			if (!options) {
				throw new ApiError('Not a catalogue of insurers', 0, '/doctor/profile/insurers/options');
			}
			return options;
		},
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W53-57 / 58 · U-65.6: the insurers of the session's own doctor and their offices, in the browser only, personal,
 * under the insurers' root — read again each time the page opens (an office deleted elsewhere takes its insurers with
 * it, D-W53-55), never while it is worked on.
 */
export function doctorInsurersQuery() {
	return queryOptions({
		queryKey: doctorDashboardQueryKeys.insurerChoice(),
		queryFn: async ({ signal }): Promise<DoctorInsurerFacts[]> => {
			const insurers = await getDoctorInsurers(signal);
			if (!insurers) {
				throw new ApiError('Not a list of insurers', 0, '/doctor/profile/insurers');
			}
			return insurers;
		},
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry,
		meta: personalQueryMeta
	});
}
