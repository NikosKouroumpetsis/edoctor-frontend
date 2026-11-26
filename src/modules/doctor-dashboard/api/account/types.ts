/**
 * 🔴 D-W53-106.1 (screen 94, U-240.2): a licence's kind — «Προφίλ στην αναζήτηση και online ραντεβού» (`MARKETPLACE`) or
 * «Ταμείο και αποδείξεις» (`PAYMENTS`); the closed list of the contract.
 */
export type DoctorLicenceCategory = 'MARKETPLACE' | 'PAYMENTS';

/** 🔴 D-W53-106.1: how a licence stands — «Ενεργή / Έληξε / Σε έλεγχο / Ανακλήθηκε»; a rejected one is never listed. */
export type DoctorLicenceStatus = 'ACTIVE' | 'EXPIRED' | 'PENDING' | 'REVOKED';

/** One licence of the doctor's own: its kind, its window (ISO instants) and how it stands — never a cost or a reason. */
export type DoctorLicenceFacts = {
	category: DoctorLicenceCategory;
	startsAt: string;
	endsAt: string;
	status: DoctorLicenceStatus;
};

/** 🔴 D-W53-106.4 (U-240.3): who wrote the insurance or uploaded its contract — the doctor, or the team for him. */
export type DoctorLiabilityActor = 'DOCTOR' | 'TEAM';

/** 🔴 D-W53-106.4: the contract PDF as its doctor reads it — the name, the size, when and by whom; never its bytes. */
export type DoctorLiabilityContractFacts = {
	fileName: string;
	sizeInBytes: number;
	uploadedAt: string;
	/** `null` for a word the contract does not name: the page then says nobody. */
	uploadedBy: DoctorLiabilityActor | null;
};

/**
 * 🔴 D-W53-107.2 (`GET /doctor/profile/account`) · U-169 · U-65.6: what screen 94 shows of the account, field by field.
 * - The contact email ONLY as the server hides it (`e***@example.gr`), whether it is verified, and the address that waits
 *   for its code, hidden too, with until when — never a whole address.
 * - The insurance: the answer, its company and its end, who last wrote it and when, and the contract.
 * - The doctor terms: the version in force and whether it is accepted, the last version accepted and when, and a newer
 *   version announced with the day it takes effect.
 * - What the doctor wants turned on (`activationIntent`, the registration's «Πρόσβαση»): its three answers, `null` none
 *   written — «Ταμείο και αποδείξεις» asked is `wantsPayments` (D-W53-108.11).
 */
export type DoctorAccountFacts = {
	contactEmail: {
		masked: string | null;
		verified: boolean;
		pending: { masked: string; expiresAt: string } | null;
	};
	liability: {
		insured: boolean | null;
		company: string | null;
		/** ISO instant of the policy's end, `null` none. */
		expiresAt: string | null;
		updatedAt: string | null;
		updatedBy: DoctorLiabilityActor | null;
		contract: DoctorLiabilityContractFacts | null;
	};
	terms: {
		version: string | null;
		accepted: boolean;
		acceptedVersion: string | null;
		acceptedAt: string | null;
		upcoming: { version: string; effectiveAt: string } | null;
	};
	intent: DoctorActivationIntentFacts | null;
};

/** 🔴 D-W53-108.11: the three answers of the registration's «Πρόσβαση», each only the server's `true`. */
export type DoctorActivationIntentFacts = {
	wantsMarketplace: boolean;
	wantsAppointments: boolean;
	wantsPayments: boolean;
};

/**
 * 🔴 D-W53-108.6: the insurance as «Αποθήκευση» writes it (`POST /doctor/onboarding/liability`) — the answer, and only with
 * «Ναι» the company and the end (`YYYY-MM-DD`, `''` none); never the terms (accepted once, they are not written again).
 */
export type DoctorLiabilityInput = { insured: boolean; company: string; expiresOn: string };

/** 🔴 D-W53-106.4: a contract picked on this device, read for the JSON body (`data:application/pdf;base64,…`). */
export type DoctorLiabilityContractUpload = { file: string; fileName: string };

/**
 * Why a write of screen 94 was refused, by the server's own words (`w53-b9` §Β.5):
 * - the session (`EC401` or a `401` without a code's refusal);
 * - the code: wrong (`EC011` / `EC010`), spent or expired (`EC007` / `EC009`), too many tries or the address locked
 *   (`EC008` / `USER_LOCKED`);
 * - the bound of the calls (429);
 * - the code that could not leave (`DOCTOR_NOTIFICATION_EMAIL_SEND_FAILED`), an address the server will not take (422);
 * - the insurance's end in the past or too far ahead (422 `DOCTOR_LIABILITY_EXPIRES_IN_PAST` / `…_TOO_FAR`);
 * - a contract that is no PDF of at most 10 MB (422 on the contract, 413);
 * - a version of the terms not in force (400), else nobody decided.
 */
export type DoctorAccountFailure =
	| 'session'
	| 'invalid-code'
	| 'stale-code'
	| 'locked'
	| 'rate-limited'
	| 'send-failed'
	| 'invalid-email'
	| 'expires-past'
	| 'expires-too-far'
	| 'contract'
	| 'terms-version'
	| 'unknown';
