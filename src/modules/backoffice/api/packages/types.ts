/**
 * FACTS of one SMS package of a doctor (screen 148): its units, what is left, when it was given and by whom, when it ends
 * (`null` never), the team's note, and when and by whom it was taken back (`null` never).
 */
export type StaffSmsPackageFacts = {
	id: string;
	units: number;
	remaining: number;
	grantedAt: string;
	expiresAt: string | null;
	revokedAt: string | null;
	note: string | null;
	grantedByName: string | null;
	revokedByName: string | null;
};

/** What the team gives: whole units, the last day (`YYYY-MM-DD`, Greece; `null` no end) and a note of its own. */
export type StaffSmsPackageGrant = {
	units: number;
	until: string | null;
	note: string | null;
};

/** The SMS a line is (the ones a doctor's package pays for, `NOTIFICATION_TEMPLATES`). */
export type StaffSmsTemplate =
	| 'APPOINTMENT_CONFIRMED_PATIENT'
	| 'APPOINTMENT_RESCHEDULED_PATIENT'
	| 'APPOINTMENT_REJECTED_PATIENT'
	| 'APPOINTMENT_EXPIRED_PATIENT'
	| 'APPOINTMENT_CANCELED_BY_DOCTOR_PATIENT'
	| 'APPOINTMENT_REMINDER_PATIENT'
	| 'APPOINTMENT_REQUESTED_DOCTOR'
	| 'APPOINTMENT_CANCELED_BY_PATIENT_DOCTOR'
	| 'ERP_RECEIPT_PATIENT';

/** How a line ended. */
export type StaffSmsStatus = 'SENT' | 'FAILED' | 'SKIPPED';

/** Why an SMS never left, the reasons the page has words for (`NOTIFICATION_SKIP_REASONS`). */
export type StaffSmsSkipReason =
	| 'NO_SMS_UNITS'
	| 'DOCTOR_PHONE_UNVERIFIED'
	| 'RECIPIENT_ADDRESS_MISSING'
	| 'SMS_SUBJECT_DAILY_LIMIT'
	| 'SMS_PATIENT_DAILY_LIMIT'
	| 'RECIPIENT_OPTED_OUT'
	| 'REMINDER_EXPIRED';

/**
 * One line of where the units went: what was sent (`null` a kind this build does not name), to whom as the server hides
 * it (`***78`), how it ended and — for one that never left — why, the units it cost and when.
 */
export type StaffSmsLedgerEntryFacts = {
	id: string;
	template: StaffSmsTemplate | null;
	recipient: string | null;
	status: StaffSmsStatus;
	reason: StaffSmsSkipReason | null;
	units: number;
	sentAt: string;
};

/** One page of the lines, newest first, and the next page's cursor (`null` none). */
export type StaffSmsLedgerPageFacts = {
	items: StaffSmsLedgerEntryFacts[];
	nextCursor: string | null;
};

/**
 * Why the packages refused: the session ended, no right, gone, changed first by somebody else, the same press still being
 * written (`in-progress`), a press whose key was already another's (`key-reused`), a field, too many, else.
 */
export type StaffPackagesFailure =
	| 'session'
	| 'forbidden'
	| 'own-account'
	| 'gone'
	| 'conflict'
	| 'in-progress'
	| 'key-reused'
	| 'invalid'
	| 'rate-limited'
	| 'unknown';
