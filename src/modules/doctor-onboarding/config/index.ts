import type { DoctorOnboardingDuration } from '$modules/doctor-onboarding/api/progress';
import type { DoctorOnboardingCalendarCategory } from '$modules/doctor-onboarding/types';

/**
 * The doctor's sign-up's static limits and places (wave 3 · screens 33–42), each the copy of a rule the server owns,
 * so a field never accepts what the write would refuse (the application's `doctor-onboarding/lib/validation`). The
 * server is still the judge of every one (U-65.6).
 */

/** The names (`basic-info`: 1…100), the license number (≤ 50) and the email (≤ 254), the server's schema. */
export const DOCTOR_ONBOARDING_NAME_MAX_LENGTH = 100;
export const DOCTOR_ONBOARDING_LICENSE_NUMBER_MAX_LENGTH = 50;
export const DOCTOR_ONBOARDING_EMAIL_MAX_LENGTH = 254;

/** Record §6.4: a doctor is at least 18 years old (the server's `DOCTOR_UNDER_MINIMUM_AGE`). */
export const DOCTOR_ONBOARDING_MIN_AGE_YEARS = 18;

/** The email's code: 6 digits; a new one after 60 seconds (the sign-in's cooldown, the booking's own). */
export const DOCTOR_ONBOARDING_EMAIL_CODE_LENGTH = 6;
export const DOCTOR_ONBOARDING_EMAIL_RESEND_SECONDS = 60;

/** The specialty list's search (record §6.2.4, the prototype's 60). */
export const DOCTOR_ONBOARDING_SPECIALTY_SEARCH_MAX_LENGTH = 60;

/*
 * 🔴 D-W53-03 (card w53-w1): the address's limits — the street line, the town, the postal code, the search, the town's
 * query and the maps of the location — moved to `$shared/lib/address-search` (`ADDRESS_*`): one set for the sign-up
 * and a new office of the doctor's dashboard.
 */

/**
 * 38 · a phone as people type it (the prototype's and the application's 16; the server takes up to 32) — the contact's
 * of 41 too. 🔴 D-W53-39 (card w53-w2): the office's own limits and lists — its phone, the directions (1000), the floor
 * (−1 … 20), the kinds of parking and the five ways to pay — are the shared rules of an office's facts now
 * (`$shared/lib/office-form`), one set for the sign-up and «Το ιατρείο» of the dashboard.
 */
export const DOCTOR_ONBOARDING_PHONE_MAX_LENGTH = 16;

/**
 * 39 · the price in whole euros, 1 to 9999 (four digits), and the visit's lengths the server takes, 30 first.
 * 🔴 D-W52-83 (U-212.4): the lengths are D-W52-10's ONE list — the sign-up's first service and every service of «Υπηρεσίες
 * και τιμές» (83) — up to two hours: the same as `$shared/lib/visit-length` and the server's, guarded by
 * `tests/architecture/service-rules.test.ts`.
 */
export const DOCTOR_ONBOARDING_PRICE_MAX = 9999;
export const DOCTOR_ONBOARDING_PRICE_DIGITS = 4;
export const DOCTOR_ONBOARDING_DURATIONS = [
	15, 20, 30, 45, 60, 75, 90, 105, 120
] as const satisfies readonly DoctorOnboardingDuration[];
export const DOCTOR_ONBOARDING_DEFAULT_DURATION = 30 satisfies DoctorOnboardingDuration;

/** 40 · the calendars in the prototype's order; no Apple, which is not supported. */
export const DOCTOR_ONBOARDING_CALENDAR_OPTIONS: readonly DoctorOnboardingCalendarCategory[] = [
	'GOOGLE',
	'MICROSOFT',
	'DIRECT',
	'NONE'
];

/** 41 · the optional insurance company, as the server's short text (1…120). */
export const DOCTOR_ONBOARDING_LIABILITY_COMPANY_MAX_LENGTH = 120;
/** 🔴 D-W53-108.9 (D-W53-107.8 Π4): how far ahead a policy's end may lie, in whole years from today (the server's). */
export const DOCTOR_ONBOARDING_LIABILITY_EXPIRY_MAX_YEARS = 10;

/**
 * 🔴 Ε2 (D-W3-01, U-59.1): the ONE document the sign-up asks to accept, by its code and its page (the backend's legal
 * documents publish it at this slug).
 */
export const DOCTOR_ONBOARDING_TERMS = {
	documentCode: 'DOCTOR_MARKETPLACE_TERMS',
	slug: 'doctor-marketplace-terms'
} as const;
