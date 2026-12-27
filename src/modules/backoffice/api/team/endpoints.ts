import { ApiError } from '$shared/lib/http';
import { isUuid } from '$shared/lib/ids';
import type { StaffRole } from '$shared/state/session';
import { staffGet, staffPatch, staffPost } from '$modules/backoffice/api/client';
import { mapStaffInvitation, mapStaffMemberDetail, mapStaffTeam, toStaffInviteBody } from './map';
import type {
	StaffInvitationFacts,
	StaffInviteBody,
	StaffMemberDetailFacts,
	StaffTeamFacts
} from './types';

const TEAM_PATH = '/auth/staff-team';

/** The path of one member or one invitation; an id that is not the server's never leaves the page. */
function rowPath(list: 'members' | 'invitations', id: string): string {
	const path = `${TEAM_PATH}/${list}`;
	if (!isUuid(id)) throw new ApiError('Not an id of the server', 404, path);
	return `${path}/${encodeURIComponent(id)}`;
}

/** An answer that is not what the contract says is a call that did not go through, never half an answer. */
function known<Facts>(facts: Facts | null, path: string): Facts {
	if (facts === null) throw new ApiError('Not the answer of the contract', 0, path);
	return facts;
}

/** The members and the open invitations (admin alone). */
export async function listStaffTeam(signal?: AbortSignal): Promise<StaffTeamFacts> {
	return known(mapStaffTeam(await staffGet<unknown>(TEAM_PATH, { signal })), TEAM_PATH);
}

/** One member whole. */
export async function readStaffMember(
	tenantUserId: string,
	signal?: AbortSignal
): Promise<StaffMemberDetailFacts> {
	const path = rowPath('members', tenantUserId);
	return known(mapStaffMemberDetail(await staffGet<unknown>(path, { signal })), path);
}

/** Another role, with the reason the history keeps. */
export async function changeStaffMemberRole(
	tenantUserId: string,
	input: { role: StaffRole; reason: string }
): Promise<StaffMemberDetailFacts> {
	const path = `${rowPath('members', tenantUserId)}/role`;
	const body = { role: input.role, reason: input.reason };
	return known(mapStaffMemberDetail(await staffPatch<unknown>(path, { body })), path);
}

/** «Μηδενισμός»: the member links a phone again at the next sign-in, and is signed out everywhere. */
export async function resetStaffMemberSecondStep(
	tenantUserId: string,
	reason: string
): Promise<StaffMemberDetailFacts> {
	const path = `${rowPath('members', tenantUserId)}/second-step/reset`;
	return known(mapStaffMemberDetail(await staffPost<unknown>(path, { body: { reason } })), path);
}

/** «Αποσύνδεση» from every device. */
export async function signStaffMemberOut(tenantUserId: string): Promise<StaffMemberDetailFacts> {
	const path = `${rowPath('members', tenantUserId)}/sign-out`;
	return known(mapStaffMemberDetail(await staffPost<unknown>(path, { body: {} })), path);
}

/** «Αφαίρεση από την ομάδα», with the reason the history keeps. */
export async function removeStaffMember(tenantUserId: string, reason: string): Promise<void> {
	await staffPost<unknown>(`${rowPath('members', tenantUserId)}/remove`, { body: { reason } });
}

/** «Αποστολή πρόσκλησης»: the server mails the link. */
export async function inviteStaffMember(input: StaffInviteBody): Promise<StaffInvitationFacts> {
	const path = `${TEAM_PATH}/invitations`;
	return known(
		mapStaffInvitation(await staffPost<unknown>(path, { body: toStaffInviteBody(input) })),
		path
	);
}

/** «Αποστολή ξανά»: the same invitation with a new link and 48 hours more; the old link stops working. */
export async function resendStaffInvitation(invitationId: string): Promise<StaffInvitationFacts> {
	const path = `${rowPath('invitations', invitationId)}/resend`;
	return known(mapStaffInvitation(await staffPost<unknown>(path, { body: {} })), path);
}

/** «Ακύρωση πρόσκλησης»: the link that was mailed stops working. */
export async function cancelStaffInvitation(invitationId: string): Promise<void> {
	await staffPost<unknown>(`${rowPath('invitations', invitationId)}/cancel`, { body: {} });
}
