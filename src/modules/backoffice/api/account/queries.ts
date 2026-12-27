import { queryOptions } from '@tanstack/svelte-query';
import { staffQueryDefaults } from '$modules/backoffice/api/client';
import { backofficeQueryKeys } from '$modules/backoffice/api/keys';
import { listMyStaffSessions, readMyStaffAccount } from './endpoints';

/** Screen 144 · who I am, with my second step and the codes of need left. */
export function staffAccountQuery() {
	return queryOptions({
		...staffQueryDefaults,
		queryKey: backofficeQueryKeys.staffMe(),
		queryFn: ({ signal }) => readMyStaffAccount(signal)
	});
}

/** Screen 144 · the devices I am signed in from. */
export function staffSessionsQuery() {
	return queryOptions({
		...staffQueryDefaults,
		queryKey: backofficeQueryKeys.sessions(),
		queryFn: ({ signal }) => listMyStaffSessions(signal)
	});
}
