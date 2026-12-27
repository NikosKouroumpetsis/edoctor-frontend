import type { StaffRole } from '$shared/state/session';
import type { StaffSessionFacts } from '$modules/backoffice/api/account';

/**
 * Screen 142 · one member of the team as the list reads it (`GET /auth/staff-team`): the name in its two parts (`null`
 * for one the server does not hold), the role (`null` for one this build cannot name), the address, since when a phone
 * is linked, the last sign-in, and whether it is the person asking.
 */
export type StaffMemberFacts = {
	tenantUserId: string;
	firstName: string | null;
	lastName: string | null;
	role: StaffRole | null;
	email: string;
	secondStepSince: number | null;
	lastSignInAt: number | null;
	isMe: boolean;
};

/**
 * One member whole (`GET …/members/:id`): the codes of need left, the devices signed in now, and whether the person is a
 * doctor or a patient too (`keepsAccount`: leaving the team leaves that account open).
 */
export type StaffMemberDetailFacts = StaffMemberFacts & {
	keepsAccount: boolean;
	recoveryCodesLeft: number | null;
	sessions: StaffSessionFacts[];
};

/** An invitation nobody has answered: `EXPIRED` once its 48 hours are over. */
export type StaffInvitationState = 'PENDING' | 'EXPIRED';

export type StaffInvitationFacts = {
	invitationId: string;
	firstName: string | null;
	lastName: string | null;
	email: string;
	role: StaffRole | null;
	sentAt: number | null;
	expiresAt: number | null;
	state: StaffInvitationState;
};

export type StaffTeamFacts = { members: StaffMemberFacts[]; invitations: StaffInvitationFacts[] };

/** The body of «Νέο μέλος». */
export type StaffInviteBody = {
	email: string;
	firstName: string;
	lastName: string;
	role: StaffRole;
};

/**
 * Why a write of screen 142 was refused: the session, the role that may not, an address with an account already
 * (`taken`), a member or an invitation gone (`gone`), one that changed meanwhile (`changed`), the last admin
 * (`last-admin`), an address that is banned (`banned-email`), an email that did not leave (`mail`), a value
 * the server would not take, the rate — anything else keeps what was typed (`unknown`).
 */
export type StaffTeamFailure =
	| 'session'
	| 'forbidden'
	| 'taken'
	| 'gone'
	| 'changed'
	| 'last-admin'
	| 'banned-email'
	| 'mail'
	| 'invalid'
	| 'rate-limited'
	| 'unknown';
