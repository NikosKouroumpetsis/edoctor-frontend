import { m } from '$paraglide/messages.js';
import { officeFloorValue } from '$shared/lib/office';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';

/*
 * 🔴 D-W53-39 (card w53-w2): the rules of an office's own facts as a doctor writes them — the sign-up's screen 38 and
 * the pages of «Το ιατρείο» (screen 87) — moved out of the sign-up so ONE code serves both (the contract's
 * «Shared-First Placement»; a module never imports another). Each is the copy of a rule the server owns; the server
 * stays the judge of every one (U-65.6).
 */

/** A phone as people type it (the application's 16; the server takes up to 32). */
export const OFFICE_PHONE_MAX_LENGTH = 16;
/** «Πώς θα έρθετε», up to 1000 (U-68.2, U-74.2). */
export const OFFICE_GETTING_THERE_MAX_LENGTH = 1000;
/** The floor from the basement (−1) to the 20th, the ground floor first (D-W3-26). */
export const OFFICE_FLOOR = { min: -1, max: 20, start: 0 } as const;

/** The kinds of parking under «Parking», the server's own enum. */
export type OfficeParkingKind = 'PRIVATE' | 'PUBLIC_NEARBY' | 'STREET';
/** 🔴 U-111.2: the office's own five ways to pay, never an online one. */
export type OfficePaymentOption = 'CASH' | 'CARD' | 'IRIS' | 'STUDENT_CARD' | 'UNEMPLOYMENT_CARD';

/** The kinds of parking in the server's order (P-B3 review §5 Σ-22). */
export const OFFICE_PARKING_KINDS: readonly OfficeParkingKind[] = [
	'PRIVATE',
	'PUBLIC_NEARBY',
	'STREET'
];

/** 🔴 U-111.2: the five ways in the prototype's order. */
export const OFFICE_PAYMENT_OPTIONS: readonly OfficePaymentOption[] = [
	'CASH',
	'CARD',
	'IRIS',
	'STUDENT_CARD',
	'UNEMPLOYMENT_CARD'
];

/** The amenities of an office, the server's `amenities` group one to one. */
export type OfficeAmenities = {
	parking: boolean;
	parkingKinds: OfficeParkingKind[];
	disabilityAccess: boolean;
	accessibleToilet: boolean;
	accessibleParking: boolean;
	elevator: boolean;
	nearPublicTransport: boolean;
};

/** The cards of the amenities, by the field each one sets. */
export type OfficeAmenityChoice =
	| 'parking'
	| 'disabilityAccess'
	| 'elevator'
	| 'nearPublicTransport';

const CHOICES: readonly OfficeAmenityChoice[] = [
	'parking',
	'disabilityAccess',
	'elevator',
	'nearPublicTransport'
];

/** An office with none of them. */
export const NO_OFFICE_AMENITIES: OfficeAmenities = {
	parking: false,
	parkingKinds: [],
	disabilityAccess: false,
	accessibleToilet: false,
	accessibleParking: false,
	elevator: false,
	nearPublicTransport: false
};

/** An office or contact phone (the prototype's rule, the application's): 10 to 16 digits and spaces, an optional `+`. */
export function isValidOfficePhone(value: string): boolean {
	return /^\+?[0-9 ]{10,16}$/u.test(value.trim());
}

/** The directions to the office as they are kept and sent: cut at 1000 (U-68.2), whatever a paste brought. */
export function keepGettingThere(value: string): string {
	return value.slice(0, OFFICE_GETTING_THERE_MAX_LENGTH);
}

/**
 * 🔴 D-W3-26: the floor a page starts on and sends — the server's, or the ground floor (0) when it has none (`null`) or
 * one outside the schema; the shared `Stepper` always gets a number.
 */
export function officeFloorOf(serverFloor: number | null | undefined): number {
	return typeof serverFloor === 'number' &&
		Number.isInteger(serverFloor) &&
		serverFloor >= OFFICE_FLOOR.min &&
		serverFloor <= OFFICE_FLOOR.max
		? serverFloor
		: OFFICE_FLOOR.start;
}

/**
 * Ε6 (the server's `OFFICE_AMENITY_PARENT_MISSING`): a detail never stands without its parent — no parking kind without
 * parking, no accessible toilet or parking space without step-free access, no elevator on the ground floor.
 */
export function withOfficeAmenityParents(values: OfficeAmenities, floor: number): OfficeAmenities {
	return {
		...values,
		parkingKinds: values.parking ? [...values.parkingKinds] : [],
		accessibleToilet: values.disabilityAccess && values.accessibleToilet,
		accessibleParking: values.disabilityAccess && values.accessibleParking,
		elevator: floor !== 0 && values.elevator
	};
}

/** The cards chosen now, in their order (the elevator only off the ground floor). */
export function officeAmenityChoicesOf(
	values: OfficeAmenities,
	floor: number
): OfficeAmenityChoice[] {
	return CHOICES.filter((choice) => values[choice] && (choice !== 'elevator' || floor !== 0));
}

/** The amenities after the cards chosen (`chosen`): a parent let go takes its details with it (`doctor.js:291`). */
export function officeAmenitiesAfterChoice(
	values: OfficeAmenities,
	chosen: readonly string[],
	floor: number
): OfficeAmenities {
	const has = (choice: OfficeAmenityChoice) => chosen.includes(choice);
	return withOfficeAmenityParents(
		{
			...values,
			parking: has('parking'),
			disabilityAccess: has('disabilityAccess'),
			elevator: has('elevator'),
			nearPublicTransport: has('nearPublicTransport')
		},
		floor
	);
}

/** The parking kinds after one is ticked or let go, always in the server's order. */
export function toggleOfficeParkingKind(
	kinds: readonly OfficeParkingKind[],
	kind: OfficeParkingKind
): OfficeParkingKind[] {
	const next = kinds.includes(kind) ? kinds.filter((each) => each !== kind) : [...kinds, kind];
	return OFFICE_PARKING_KINDS.filter((each) => next.includes(each));
}

/** 🔴 U-111.2: only the five offered, in their order, never an online one (whatever else a list holds). */
export function officePaymentOptionsOf(options: readonly string[]): OfficePaymentOption[] {
	return OFFICE_PAYMENT_OPTIONS.filter((option) => options.includes(option));
}

type Locale = SupportedLocale;

/**
 * 🔴 U-140 · D-W53-39: the words of the amenities' cards — the sign-up's, the same for «Παροχές» of screen 87; the
 * elevator's line says the floor («Το ιατρείο είναι στον 2ο όροφο.», «… στο υπόγειο.»).
 */
export function officeAmenityWords(locale: Locale, floor: number) {
	const options = { locale };
	return {
		group: m.doctor_onboarding_amenities_group_label({}, options),
		parking: m.doctor_onboarding_amenities_parking({}, options),
		parkingHint: m.doctor_onboarding_amenities_parking_hint({}, options),
		parkingKinds: m.doctor_onboarding_amenities_parking_kind({}, options),
		parkingKind: {
			PRIVATE: m.doctor_onboarding_amenities_parking_private({}, options),
			PUBLIC_NEARBY: m.doctor_onboarding_amenities_parking_public({}, options),
			STREET: m.doctor_onboarding_amenities_parking_street({}, options)
		},
		access: m.doctor_onboarding_amenities_access({}, options),
		accessHint: m.doctor_onboarding_amenities_access_hint({}, options),
		accessMore: m.doctor_onboarding_amenities_access_more({}, options),
		accessToilet: m.doctor_onboarding_amenities_access_toilet({}, options),
		accessParking: m.doctor_onboarding_amenities_access_parking({}, options),
		elevator: m.doctor_onboarding_amenities_lift({}, options),
		elevatorHint:
			floor < 0
				? m.doctor_onboarding_amenities_lift_basement({}, options)
				: m.doctor_onboarding_amenities_lift_floor({ floor }, options),
		transit: m.doctor_onboarding_amenities_transit({}, options),
		transitHint: m.doctor_onboarding_amenities_transit_hint({}, options)
	};
}

/** 🔴 U-140 · D-W53-39: the words of the five ways (the profile's names, the sign-up's lines; the two cards have none). */
export function officePaymentWords(locale: Locale) {
	const options = { locale };
	return {
		group: m.doctor_detail_office_payment_methods({}, options),
		options: {
			CASH: {
				title: m.doctor_detail_office_payment_cash({}, options),
				description: m.doctor_onboarding_payments_cash_hint({}, options)
			},
			CARD: {
				title: m.doctor_detail_office_payment_card({}, options),
				description: m.doctor_onboarding_payments_card_hint({}, options)
			},
			IRIS: {
				title: m.doctor_detail_office_payment_iris({}, options),
				description: m.doctor_onboarding_payments_iris_hint({}, options)
			},
			STUDENT_CARD: { title: m.doctor_detail_office_payment_student_card({}, options) },
			UNEMPLOYMENT_CARD: { title: m.doctor_detail_office_payment_unemployment_card({}, options) }
		}
	};
}

/**
 * 🔴 U-140 · D-W53-39: the words of «Πώς θα σας βρουν» — the phone's name, the floor's («Όροφος», «−» / «+», each floor
 * in the profile's words: «Υπόγειο», «Ισόγειο», «3ος»), the directions' name, example and count.
 */
export function officeDetailsWords(locale: Locale) {
	const options = { locale };
	return {
		phone: m.appointments_detail_office_phone({}, options),
		floor: m.doctor_detail_office_floor({}, options),
		floorDown: m.doctor_onboarding_office_floor_down({}, options),
		floorUp: m.doctor_onboarding_office_floor_up({}, options),
		floorValue: (floor: number) => officeFloorValue(floor, locale) ?? '',
		directions: m.doctor_onboarding_office_getting_there({}, options),
		directionsPlaceholder: m.doctor_onboarding_office_getting_there_placeholder({}, options),
		directionsCount: (count: number) =>
			m.doctor_onboarding_office_getting_there_counter(
				{ count, max: OFFICE_GETTING_THERE_MAX_LENGTH },
				options
			)
	};
}
