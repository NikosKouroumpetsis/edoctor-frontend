/**
 * 🔴 Screen 72's «Ενημέρωση» (D-W51-70, U-197.1): what the doctor's own switches say of a confirmed appointment — the
 * SMS to the patient (`smsPatientConfirmed`, «SMS επιβεβαίωσης»). Nothing else of the settings is kept.
 */
export type DoctorSmsSettingsFacts = { confirmed: boolean };

/** What is left of the doctor's SMS packages (whole units, never below 0). */
export type DoctorSmsBalanceFacts = { remaining: number };

/** 🔴 D-W53-104.3 (screen 93): the four SMS to the patient, each the doctor's own switch (`PUT /notification/settings/me`). */
export type DoctorSmsSwitch =
	| 'confirmed'
	| 'rescheduled'
	| 'rejectedOrExpired'
	| 'canceledByDoctor';

/**
 * 🔴 D-W53-104.3 · U-65.6: «SMS προς τους ασθενείς σας» as the page reads them — the four switches, the reminder's hours
 * (only hours the server offers) and the hours it offers (`reminderOffsetOptionsHours`, D-W53-102.7). The doctor's two
 * SMS to himself are the centre's cells (`DOCTOR_*`, screen 59's rows): not kept here.
 */
export type DoctorSmsSwitchesFacts = Record<DoctorSmsSwitch, boolean> & {
	/** The hours before the visit the reminder leaves, ascending; `[]` none. */
	reminderHours: number[];
	/** The hours the server takes, ascending (3 and 24 by default). */
	reminderOptions: number[];
};

/** 🔴 D-W53-104.6: ONE press, ONE field of the patch (a switch, or the reminder's whole new set). */
export type DoctorSmsSwitchesChange =
	| { field: DoctorSmsSwitch; on: boolean }
	| { field: 'reminderHours'; hours: number[] };

/**
 * One package of the doctor's (D-W53-102.2, `SmsPackageView`): its units, what is left, when it was granted, when it
 * ends (`null` never) and when the team took it back (`null` never) — never who gave it or the team's note.
 */
export type DoctorSmsPackageFacts = {
	id: string;
	units: number;
	remaining: number;
	grantedAt: string;
	expiresAt: string | null;
	revokedAt: string | null;
};

/**
 * 🔴 D-W53-104.3 / 104.4: the doctor's SMS account (`GET /notification/sms-packages/me`) — the units left (the active
 * packages' sum), the active packages, EVERY package (newest grant first: the history's «+N μονάδες») and this month's
 * SMS and units (counted in Athens, D-W53-102.8).
 */
export type DoctorSmsAccountFacts = {
	remaining: number;
	active: DoctorSmsPackageFacts[];
	packages: DoctorSmsPackageFacts[];
	sentThisMonth: number;
	unitsThisMonth: number;
};

/** The SMS a line of the history is (the closed list of `w53-b8` §7: the ones the doctor's package pays for). */
export type DoctorSmsTemplateKey =
	| 'APPOINTMENT_CONFIRMED_PATIENT'
	| 'APPOINTMENT_RESCHEDULED_PATIENT'
	| 'APPOINTMENT_REJECTED_PATIENT'
	| 'APPOINTMENT_EXPIRED_PATIENT'
	| 'APPOINTMENT_CANCELED_BY_DOCTOR_PATIENT'
	| 'APPOINTMENT_REMINDER_PATIENT'
	| 'APPOINTMENT_REQUESTED_DOCTOR'
	| 'APPOINTMENT_CANCELED_BY_PATIENT_DOCTOR'
	| 'ERP_RECEIPT_PATIENT';

/** How a line ended (`SmsLedgerStatus`). */
export type DoctorSmsStatus = 'SENT' | 'FAILED' | 'SKIPPED';

/**
 * 🔴 D-W53-102.1 · U-169: one line of the history as the page reads it — what was sent (`null`: a kind this page does not
 * name, «SMS»), to whom as the server hides it (`***78`, `null` an answer that is no mask), how it ended, the units it
 * cost and when. Never why it was not sent (the provider's words stay with the team).
 */
export type DoctorSmsLedgerEntryFacts = {
	id: string;
	template: DoctorSmsTemplateKey | null;
	recipient: string | null;
	status: DoctorSmsStatus;
	units: number;
	sentAt: string;
};

/** One page of the history, newest first, and the next page's cursor (`null` none). */
export type DoctorSmsLedgerPageFacts = {
	items: DoctorSmsLedgerEntryFacts[];
	nextCursor: string | null;
};

/** Why a write of the SMS was refused: the session (401), the bound of writes (429), a value refused (422), else. */
export type DoctorSmsFailure = 'session' | 'rate-limited' | 'invalid' | 'unknown';
