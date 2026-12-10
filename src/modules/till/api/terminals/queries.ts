import { queryOptions } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { getTillCardTerminals, getTillWebEcrTerminals } from './endpoints';

/**
 * 🔴 D-W62-28 (screens 121 and 120's line of «Κάρτα»): ONE office's devices, IRIS and Worldline account — under
 * `terminals()` (a write of «Τερματικά καρτών» reads it again), read each time the page opens, personal (gone at a
 * sign-out); one more try, never after a refusal that is an answer (`401`, `403`, `404`).
 */
export function tillCardTerminalsQuery(officeId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.cardTerminals(officeId),
		queryFn: ({ signal }) => getTillCardTerminals(officeId, signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/** 🔴 D-W62-2C (screen 121): ONE office's WebECR terminals, the same way, under `terminals()`. */
export function tillWebEcrTerminalsQuery(officeId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.webEcrOf(officeId),
		queryFn: ({ signal }) => getTillWebEcrTerminals(officeId, signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
