import { queryOptions } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { getTillBranches, getTillHeadquarters } from './endpoints';

/**
 * 🔴 D-W61-38 · U-65.6: the tills of the doctor's offices, in the browser only (a doctor's read, with the cookies), personal
 * (gone at a sign-out); read each time its page opens and never by itself while the page is worked on (a focus does not
 * undo what is typed); one more try, never after a refusal that is an answer (`401`, `403`, `404`).
 */
export function tillBranchesQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.branches(),
		queryFn: ({ signal }) => getTillBranches(signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/** 🔴 D-W61-3D: the seat and what waits for it — the same way as the tills. */
export function tillHeadquartersQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.headquarters(),
		queryFn: ({ signal }) => getTillHeadquarters(signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
