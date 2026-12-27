import { queryOptions } from '@tanstack/svelte-query';
import { staffQueryDefaults } from '$modules/backoffice/api/client';
import { backofficeQueryKeys } from '$modules/backoffice/api/keys';
import { listStaffTeam, readStaffMember } from './endpoints';

/** Screen 142 · the members and the open invitations. */
export function staffTeamQuery() {
	return queryOptions({
		...staffQueryDefaults,
		queryKey: backofficeQueryKeys.team(),
		queryFn: ({ signal }) => listStaffTeam(signal)
	});
}

/** Screen 142 · one member whole. */
export function staffMemberQuery(tenantUserId: string) {
	return queryOptions({
		...staffQueryDefaults,
		queryKey: backofficeQueryKeys.member(tenantUserId),
		queryFn: ({ signal }) => readStaffMember(tenantUserId, signal)
	});
}
