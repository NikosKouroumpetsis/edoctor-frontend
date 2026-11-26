import type { ApiResponseData } from '$shared/lib/api-client';

/** `GET /doctor/profile/base` as the contract writes it (screen 91 reads its switch and its four rules); it stays in `api/`. */
export type DoctorBookingBaseView = ApiResponseData<'getDoctorProfileBase', 200>;

/** `PATCH /doctor/profile/base` as the contract answers it; it stays inside `api/`. */
export type DoctorBookingBaseAnswerView = ApiResponseData<'updateDoctorProfileBase', 200>;

/** `GET /availability/availabilities` as the contract writes it (`AvailabilityPageView`); it stays inside `api/`. */
export type DoctorOfficeRulesListView = ApiResponseData<'listAvailabilities', 200>;

/** `PATCH /availability/availabilities/:id` as the contract answers it; it stays inside `api/`. */
export type DoctorOfficeRulesAnswerView = ApiResponseData<'updateAvailability', 200>;

/** `GET /doctor/activation/readiness` as the contract writes it; it stays inside `api/`. */
export type DoctorBookingReadinessView = ApiResponseData<'getDoctorActivationReadiness', 200>;

/** «Πώς κλείνονται τα ραντεβού»: «Άμεσα» (`AUTO`) or «Με έγκριση» (`MANUAL`), the contract's own enum. */
export type DoctorConfirmationMode = 'AUTO' | 'MANUAL';

/**
 * FACTS of the doctor's own booking rules (D-W53-91, screen 91), as the base profile holds them: whether patients book
 * online (`online`, the server's `appointmentsEnabled`), «Πώς κλείνονται τα ραντεβού», the cancellation, the notice (hours)
 * and the horizon (days), each inside the server's bounds. Nothing else of the base profile is kept (no email, no phone,
 * no licence, no link).
 */
export type DoctorBookingRulesFacts = {
	online: boolean;
	mode: DoctorConfirmationMode;
	cancellationHours: number;
	noticeHours: number;
	horizonDays: number;
};

/**
 * FACTS of the rules of ONE office (D-W53-88.1, screen 91): its schedule's id (the write's), the office, and the three
 * rules the server keeps per office — each `null` «Όπως παραπάνω» (the doctor's own holds there). The horizon is the
 * doctor's alone (D-37).
 */
export type DoctorOfficeRulesFacts = {
	scheduleId: string;
	officeId: string;
	mode: DoctorConfirmationMode | null;
	cancellationHours: number | null;
	noticeHours: number | null;
};

/**
 * What «Για να δέχεστε ραντεβού λείπει» reads of the readiness (D-W53-91): the login mobile verified or not (`null` an
 * answer that does not say), and whether no office has hours (the blocker `NO_ENABLED_AVAILABILITY`, D-W53-89.2). The other
 * blockers are not the page's to say; nothing else of the answer is kept (U-65.6).
 */
export type DoctorBookingReadinessFacts = {
	phoneVerified: boolean | null;
	hoursMissing: boolean;
};

/** A write of the doctor's own rules (`PATCH /doctor/profile/base`): each field ONLY when it changed, never `null`. */
export type DoctorBookingRulesChange = Partial<DoctorBookingRulesFacts>;

/** A write of ONE office's rules (`PATCH …/availabilities/:id`): each field only when it changed, `null` «Όπως παραπάνω». */
export type DoctorOfficeRulesChange = Partial<
	Pick<DoctorOfficeRulesFacts, 'mode' | 'cancellationHours' | 'noticeHours'>
>;

/**
 * Why the server refused a write of the page (`w53-b6` §8.3): the session; the switch without a verified login mobile
 * (403 `DOCTOR_PHONE_UNVERIFIED`); another refusal of right (no licence, a schedule not the doctor's); an office of an
 * active schedule without a phone (422 `OFFICE_PHONE_REQUIRED`); a value the server will not take (422); too many writes;
 * else nobody decided.
 */
export type DoctorBookingFailure =
	| 'session'
	| 'phone-unverified'
	| 'forbidden'
	| 'office-phone-required'
	| 'invalid'
	| 'rate-limited'
	| 'unknown';
