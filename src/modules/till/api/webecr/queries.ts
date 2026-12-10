import { queryOptions } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	getTillWebEcrDoctorTerminals,
	getTillWebEcrRoutes,
	getTillWebEcrTerminal
} from './endpoints';

// The banks of the environment change with a deploy, never with a write of the doctor's.
const ROUTES_STALE_MS = 10 * 60_000;

/** 🔴 D-W62-3A (screen 122): the banks the environment routes — personal (a session's read), one more try at most. */
export function tillWebEcrRoutesQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.webEcrRoutes(),
		queryFn: ({ signal }) => getTillWebEcrRoutes(signal),
		staleTime: ROUTES_STALE_MS,
		refetchOnWindowFocus: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W62-38 (screen 122): ONE terminal under `terminals()` (a write of 121 or 122 reads it again), read each time its
 * page opens, personal; never again after a refusal that is an answer (`401`, `403`, `404`).
 */
export function tillWebEcrTerminalQuery(terminalId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.webEcrOne(terminalId),
		queryFn: ({ signal }) => getTillWebEcrTerminal(terminalId, signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/** 🔴 D-W62-30 (screen 122): the doctor's every terminal, the same way, under `terminals()`. */
export function tillWebEcrDoctorTerminalsQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.webEcrAll(),
		queryFn: ({ signal }) => getTillWebEcrDoctorTerminals(signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
