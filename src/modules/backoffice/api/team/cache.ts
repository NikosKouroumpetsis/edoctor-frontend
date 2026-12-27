import type { QueryClient } from '@tanstack/svelte-query';
import { backofficeQueryKeys } from '$modules/backoffice/api/keys';
import type { StaffInvitationFacts, StaffMemberDetailFacts, StaffTeamFacts } from './types';

const rewriteTeam = (client: QueryClient, rewrite: (team: StaffTeamFacts) => StaffTeamFacts) =>
	client.setQueryData<StaffTeamFacts>(backofficeQueryKeys.team(), (held) =>
		held ? rewrite(held) : held
	);

/** A member as the server now keeps it, in the card and in the list held, before the reads that follow. */
export function keepStaffMember(client: QueryClient, member: StaffMemberDetailFacts): void {
	client.setQueryData(backofficeQueryKeys.member(member.tenantUserId), member);
	rewriteTeam(client, (team) => ({
		...team,
		members: team.members.map((held) =>
			held.tenantUserId === member.tenantUserId
				? { ...held, role: member.role, secondStepSince: member.secondStepSince }
				: held
		)
	}));
}

/** A member who is no longer in the team leaves the list held; the card is read again only if somebody opens it. */
export function forgetStaffMember(client: QueryClient, tenantUserId: string): void {
	rewriteTeam(client, (team) => ({
		...team,
		members: team.members.filter((held) => held.tenantUserId !== tenantUserId)
	}));
	void client.invalidateQueries({
		queryKey: backofficeQueryKeys.member(tenantUserId),
		refetchType: 'none'
	});
}

/** An invitation as the server now keeps it: a new one first in the list held, one sent again where it stands. */
export function keepStaffInvitation(client: QueryClient, invitation: StaffInvitationFacts): void {
	const { invitationId } = invitation;
	rewriteTeam(client, (team) => ({
		...team,
		invitations: team.invitations.some((held) => held.invitationId === invitationId)
			? team.invitations.map((held) => (held.invitationId === invitationId ? invitation : held))
			: [invitation, ...team.invitations]
	}));
}

/** An invitation that was cancelled leaves the list held. */
export function forgetStaffInvitation(client: QueryClient, invitationId: string): void {
	rewriteTeam(client, (team) => ({
		...team,
		invitations: team.invitations.filter((held) => held.invitationId !== invitationId)
	}));
}

/** After a write: the list and the history from the server again (each member's card reads itself when it is open). */
export async function rereadStaffTeam(client: QueryClient): Promise<void> {
	await Promise.all([
		client.invalidateQueries({ queryKey: backofficeQueryKeys.team(), exact: true }),
		client.invalidateQueries({ queryKey: backofficeQueryKeys.history() })
	]);
}
