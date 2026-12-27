import { isUuid } from '$shared/lib/ids';
import {
	mapStaffSessions,
	readRecoveryCodesLeft,
	readStaffInstant,
	readStaffRole,
	readStaffText
} from '$modules/backoffice/api/account';
import type {
	StaffInvitationFacts,
	StaffInvitationState,
	StaffInviteBody,
	StaffMemberDetailFacts,
	StaffMemberFacts,
	StaffTeamFacts
} from './types';

const INVITATION_STATES: readonly StaffInvitationState[] = ['PENDING', 'EXPIRED'];
/** More members or invitations than a team can have: a longer answer is cut there. */
const TEAM_CAP = 500;

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

/** One member field by field; without the server's id or an address it is no member (`null`). */
export function mapStaffMember(view: unknown): StaffMemberFacts | null {
	if (!isRecord(view)) return null;
	const { tenantUserId } = view;
	const email = readStaffText(view.email);
	if (typeof tenantUserId !== 'string' || !isUuid(tenantUserId) || !email) return null;
	return {
		tenantUserId,
		firstName: readStaffText(view.firstName),
		lastName: readStaffText(view.lastName),
		role: readStaffRole(view.role),
		email,
		secondStepSince: readStaffInstant(view.secondStepSince),
		lastSignInAt: readStaffInstant(view.lastSignInAt),
		isMe: view.isMe === true
	};
}

/**
 * One member whole, with the devices, the codes of need left and whether another account of the person stays (only when the
 * server says so); `null` for an answer that is no member.
 */
export function mapStaffMemberDetail(view: unknown): StaffMemberDetailFacts | null {
	const member = mapStaffMember(view);
	if (!member || !isRecord(view)) return null;
	return {
		...member,
		keepsAccount: view.keepsAccount === true,
		recoveryCodesLeft: readRecoveryCodesLeft(view.recoveryCodesLeft),
		sessions: mapStaffSessions(view.sessions)
	};
}

/** One invitation field by field; without the server's id, an address or a state this build can name it is none. */
export function mapStaffInvitation(view: unknown): StaffInvitationFacts | null {
	if (!isRecord(view)) return null;
	const { invitationId } = view;
	const email = readStaffText(view.email);
	const state = INVITATION_STATES.find((known) => known === view.state);
	if (typeof invitationId !== 'string' || !isUuid(invitationId) || !email || !state) return null;
	return {
		invitationId,
		firstName: readStaffText(view.firstName),
		lastName: readStaffText(view.lastName),
		email,
		role: readStaffRole(view.role),
		sentAt: readStaffInstant(view.sentAt),
		expiresAt: readStaffInstant(view.expiresAt),
		state
	};
}

/** The rows of a list, each once by its id; one out of the contract's shape stays out and the rest stands. */
function rowsOf<Row>(
	value: unknown,
	map: (entry: unknown) => Row | null,
	idOf: (row: Row) => string
): Row[] {
	const seen = new Set<string>();
	return (Array.isArray(value) ? value : []).slice(0, TEAM_CAP).flatMap((entry) => {
		const row = map(entry);
		if (!row || seen.has(idOf(row))) return [];
		seen.add(idOf(row));
		return [row];
	});
}

/** The team and its open invitations; `null` for an answer that is no team. */
export function mapStaffTeam(answer: unknown): StaffTeamFacts | null {
	if (!isRecord(answer) || !Array.isArray(answer.members)) return null;
	return {
		members: rowsOf(answer.members, mapStaffMember, (row) => row.tenantUserId),
		invitations: rowsOf(answer.invitations, mapStaffInvitation, (row) => row.invitationId)
	};
}

/** The body of an invitation: the four fields alone, trimmed; the address in small letters, as an account keeps it. */
export function toStaffInviteBody(input: StaffInviteBody): StaffInviteBody {
	return {
		email: input.email.trim().toLowerCase(),
		firstName: input.firstName.trim(),
		lastName: input.lastName.trim(),
		role: input.role
	};
}
