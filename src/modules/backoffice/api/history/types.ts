import type { StaffRole } from '$shared/state/session';

/** What an action of the team is about: the server's words (`staff-history`, api-contract §A), closed here. */
export type StaffHistoryKind =
	| 'DOCTOR'
	| 'LICENSE'
	| 'PACKAGE'
	| 'APPOINTMENT'
	| 'PAYMENT'
	| 'TEAM'
	| 'ACCOUNT';

export type StaffHistoryAction =
	| 'TEAM_INVITED'
	| 'TEAM_INVITATION_RESENT'
	| 'TEAM_INVITATION_CANCELLED'
	| 'TEAM_JOINED'
	| 'TEAM_ROLE_CHANGED'
	| 'TEAM_SECOND_STEP_RESET'
	| 'TEAM_SIGNED_OUT'
	| 'TEAM_MEMBER_REMOVED'
	| 'DOCTOR_APPROVED'
	| 'DOCTOR_APPROVAL_WITHDRAWN'
	| 'DOCTOR_REGISTRATION_STARTED'
	| 'DOCTOR_REGISTRATION_COMPLETED'
	| 'DOCTOR_DETAILS_CHANGED'
	| 'LICENSE_GRANTED'
	| 'LICENSE_RENEWED'
	| 'LICENSE_CHANGED'
	| 'LICENSE_REVOKED'
	| 'SMS_PACKAGE_GRANTED'
	| 'SMS_PACKAGE_REVOKED'
	| 'ACCOUNT_BANNED'
	| 'ACCOUNT_UNBANNED'
	| 'ACCOUNT_DELETED';

/** What the team wrote on a doctor's own pages (screens 150, 151), a section each. */
export type StaffHistoryDoctorField =
	| 'registration'
	| 'name'
	| 'contact'
	| 'specialty'
	| 'practice-licence'
	| 'description'
	| 'photos'
	| 'cv'
	| 'languages'
	| 'networks'
	| 'services'
	| 'prices'
	| 'offices'
	| 'hours'
	| 'vacations'
	| 'insurers'
	| 'liability'
	| 'booking'
	| 'intent'
	| 'articles'
	| 'notifications';

export type StaffHistoryField =
	| StaffHistoryDoctorField
	| 'role'
	| 'approval'
	| 'marketplaceEndsAt'
	| 'paymentsEndsAt'
	| 'marketplaceState'
	| 'paymentsState'
	| 'marketplaceCost'
	| 'paymentsCost'
	| 'smsUnits'
	| 'smsExpiresAt'
	| 'accountState';

export type StaffHistorySubjectType = 'DOCTOR' | 'STAFF' | 'INVITATION' | 'ACCOUNT';

/** One change, its values as the server coded them (ISO, a word, a number as text): `lib/history` says them. */
export type StaffHistoryChange = {
	field: StaffHistoryField;
	before: string | null;
	after: string | null;
};

/**
 * One action of the team as the page may read it. `null` is a word a newer server says and this page does not know;
 * `unnamedChanges` that some of its changes were left out for the same reason. Never a code to show.
 */
export type StaffHistoryEntry = {
	id: string;
	at: string;
	kind: StaffHistoryKind | null;
	action: StaffHistoryAction | null;
	actor: { tenantUserId: string | null; name: string | null; role: StaffRole | null };
	subject: { type: StaffHistorySubjectType | null; label: string | null };
	doctorId: string | null;
	reason: string | null;
	changes: StaffHistoryChange[];
	unnamedChanges: boolean;
};

export type StaffHistoryPageFacts = { items: StaffHistoryEntry[]; nextCursor: string | null };

/** What a read of the history is narrowed to; none of them is the whole history (an admin's, a semi admin's). */
export type StaffHistoryFilter = {
	kind?: StaffHistoryKind | null;
	doctorId?: string | null;
	actorId?: string | null;
	query?: string;
};

export type StaffHistoryFailure = 'session' | 'denied' | 'missing' | 'unknown';
