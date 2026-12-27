/** Where the account of a lookup stands as a doctor (`api-contract.md` §Η.3). */
export type StaffRegistrationState = 'no-doctor' | 'in-progress' | 'completed';

/** The account an email or a mobile belongs to: whose it is, and the doctor it already has, if any. */
export type StaffRegistrationAccount = {
	tenantUserId: string;
	name: string | null;
	doctorId: string | null;
	state: StaffRegistrationState;
};

/**
 * Why a lookup or a start was refused, as facts: the session ended, not this member's to do, no account with these words,
 * words that are neither an email nor a mobile, a banned account, the sign-up locked, too many tries; else `unknown`.
 */
export type StaffRegistrationFailure =
	| 'session'
	| 'forbidden'
	| 'missing'
	| 'invalid'
	| 'banned'
	| 'locked'
	| 'rate-limited'
	| 'unknown';
