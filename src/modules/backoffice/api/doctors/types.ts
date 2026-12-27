import type { ApiResponseData, DoctorOnboardingSectionView } from '$shared/lib/api-client';

/**
 * Wave 7.2 · screens 145, 146, 149 (`api-contract.md` §Δ): a doctor as the eDoctor team reads one. The licence's state is the
 * server's, never this device's clock: `expiring` ends within 30 days with no next one, `scheduled` starts later.
 */
export type StaffLicenseState = 'active' | 'expiring' | 'expired' | 'scheduled' | 'revoked';

/** The licence that speaks for one of the two kinds; none was ever given ⇒ `null`. */
export type StaffDoctorLicense = {
	state: StaffLicenseState;
	startsAt: string;
	endsAt: string;
} | null;

/** `incomplete`: the sign-up is not finished; `withdrawn`: an approval taken back. */
export type StaffDoctorApproval = 'incomplete' | 'waiting' | 'approved' | 'withdrawn';

/** The list's choices (screen 145), a closed list: `?view=` of the address and of the server. */
export type StaffDoctorsView = 'all' | 'waiting' | 'expiring' | 'expired' | 'banned';

/** One row of the list; an `approval` this build cannot name is `null` (nothing is said of it, nothing offered). */
export type StaffDoctorRow = {
	doctorId: string;
	tenantUserId: string;
	name: string | null;
	specialty: string | null;
	city: string | null;
	avatarUrl: string | null;
	approval: StaffDoctorApproval | null;
	marketplace: StaffDoctorLicense;
	payments: StaffDoctorLicense;
	banned: boolean;
	registeredAt: string | null;
	completedAt: string | null;
};

/** How many doctors each choice has, whatever is searched. */
export type StaffDoctorsCounts = Record<Exclude<StaffDoctorsView, 'all'>, number>;

export type StaffDoctorsPage = {
	items: StaffDoctorRow[];
	nextCursor: string | null;
	counts: StaffDoctorsCounts;
};

type ReadinessView = ApiResponseData<'getDoctorActivationReadiness', 200>;

/** The contract's own enums: a code the server adds breaks the total maps of words, never passes in silence. */
export type StaffDoctorBlockerCode = ReadinessView['blockers'][number]['code'];
export type StaffDoctorBlockerCapability = ReadinessView['blockers'][number]['capability'];

/** Which part of the profile an `ONBOARDING_INCOMPLETE` names (`metadata.missing`). */
export type StaffDoctorMissingPart =
	| 'doctorTranslation'
	| 'professional'
	| 'professionalTranslation';

export type StaffDoctorBlocker = {
	code: StaffDoctorBlockerCode;
	capability: StaffDoctorBlockerCapability;
	missing: StaffDoctorMissingPart | null;
};

/** What of the readiness the card needs: what the doctor asked for, what blocks, whether the profile opens in public. */
export type StaffDoctorReadiness = {
	wants: { marketplace: boolean | null; payments: boolean | null; appointments: boolean | null };
	onboardingComplete: boolean;
	/** The approval was given, whether or not the sign-up is finished. */
	adminVerified: boolean;
	publicVisible: boolean;
	marketplaceLicensed: boolean;
	paymentsLicensed: boolean;
	blockers: StaffDoctorBlocker[];
};

/** A part of the sign-up, as its own progress names it. */
export type StaffRegistrationSection = DoctorOnboardingSectionView;

export type StaffDoctorBan = { at: string | null; reason: string | null; byName: string | null };

/** The card (screen 146); `readiness` `null` when the answer carries none that can be read. */
export type StaffDoctorCard = StaffDoctorRow & {
	email: string | null;
	phone: string | null;
	notificationEmail: string | null;
	taxNumber: string | null;
	publicSlug: string | null;
	approvalInfo: { at: string | null; byName: string | null; note: string | null };
	readiness: StaffDoctorReadiness | null;
	/** What the sign-up still lacks, in its order; `null` for a finished one, and from a server that does not say. */
	registrationMissing: StaffRegistrationSection[] | null;
	ban: StaffDoctorBan | null;
};

/**
 * Why a write of the card was refused, as facts: the session ended, refused with no reason told, the account is my own
 * (`own-account`) or a member's of the team, who is removed and not banned (`team-member`) or whom only an admin changes
 * (`team-admin`), somebody else changed it first, no such doctor, words the server does not take, too many tries; `unknown` when nobody decided (an outage).
 */
export type StaffDoctorWriteFailure =
	| 'session'
	| 'forbidden'
	| 'own-account'
	| 'team-member'
	| 'team-admin'
	| 'conflict'
	| 'missing'
	| 'invalid'
	| 'rate-limited'
	| 'unknown';
