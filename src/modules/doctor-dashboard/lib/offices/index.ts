import { m } from '$paraglide/messages.js';
import {
	addressDraftOfManual,
	formatAddressLine,
	formatPostalCode,
	type AddressDraft
} from '$shared/lib/address-search';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { officeFloorLine, officePhoneLabel } from '$shared/lib/office';
import {
	keepGettingThere,
	officeAmenityChoicesOf,
	officeAmenityWords,
	officeFloorOf,
	officePaymentWords,
	withOfficeAmenityParents,
	type OfficeAmenities,
	type OfficePaymentOption
} from '$shared/lib/office-form';
import type { IoniconName } from '$shared/ui/icons/ionicon';
import type {
	DoctorNewOfficeFailure,
	DoctorOfficeCardFacts,
	DoctorOfficeChange,
	DoctorOfficeChangeFailure,
	DoctorOfficeDetailFacts,
	DoctorOfficeHoursDay,
	DoctorOfficeWeekday
} from '$modules/doctor-dashboard/api/offices';

type Locale = 'el' | 'en';

const WEEK: readonly DoctorOfficeWeekday[] = [
	'monday',
	'tuesday',
	'wednesday',
	'thursday',
	'friday',
	'saturday',
	'sunday'
];
// A Monday (16/11/2026): the week's names as the language writes them, «Δευτέρα» … «Κυριακή».
const A_MONDAY = Date.UTC(2026, 10, 16);
const DAY_MS = 86_400_000;

/** A day's whole name in the language («Δευτέρα», «Monday»). */
function dayName(weekday: DoctorOfficeWeekday, locale: Locale): string {
	const day = new Date(A_MONDAY + WEEK.indexOf(weekday) * DAY_MS).toISOString().slice(0, 10);
	return formatCalendarDay(day, locale, { weekday: 'long' }) ?? weekday;
}

const rangesOf = (day: DoctorOfficeHoursDay) =>
	day.intervals.map((interval) => `${interval.from}–${interval.to}`).join(', ');

/**
 * 🔴 D-W53-22 (`64-switch/sw.js` `hrSummary`): an office's usual week in one line — the same hours every open day ⇒ the
 * days («Δευτέρα–Παρασκευή» for three or more in a row, else «Τρίτη, Πέμπτη») and the hours («09:00–17:00», each range
 * of the day after a comma); different hours ⇒ «N ημέρες την εβδομάδα». `null` for an office with no hours: the card
 * says «Χωρίς ώρες» instead.
 */
export function buildDoctorOfficeHoursLine(
	week: readonly DoctorOfficeHoursDay[],
	locale: Locale
): string | null {
	const options = { locale };
	const open = WEEK.flatMap((weekday) => week.find((day) => day.weekday === weekday) ?? []).filter(
		(day) => day.intervals.length > 0
	);
	if (open.length === 0) return null;
	const first = rangesOf(open[0]);
	if (!open.every((day) => rangesOf(day) === first)) {
		return open.length === 1
			? m.doctor_offices_days_one({}, options)
			: m.doctor_offices_days_other({ count: open.length }, options);
	}
	const positions = open.map((day) => WEEK.indexOf(day.weekday));
	const run =
		positions.length > 2 &&
		positions.every((position, index) => index === 0 || position === positions[index - 1] + 1);
	const days = run
		? `${dayName(open[0].weekday, locale)}–${dayName(open[open.length - 1].weekday, locale)}`
		: open.map((day) => dayName(day.weekday, locale)).join(', ');
	return `${days} · ${first}`;
}

/** One card of screen 86 as the page draws it. */
export type DoctorOfficeCard = {
	id: string;
	/** «Κύριο» (U-231.2: the first one added). */
	primary: boolean;
	/** «Λεωφ. Κηφισίας 120». */
	title: string;
	/** «115 26 Αθήνα · 2ος όροφος». */
	line: string;
	/** The usual week in one line, or `null`: «Χωρίς ώρες: δεν σας κλείνουν ραντεβού εδώ». */
	hours: string | null;
	photoUrl: string | null;
};

/**
 * 🔴 D-W53-22 (`sw.js` `ofCard`): the card of one office — its photo or an icon, «Κύριο», the street and number, the
 * postal code, the town and the floor («2ος όροφος», «Ισόγειο»), the week's line.
 */
export function buildDoctorOfficeCard(
	office: DoctorOfficeCardFacts,
	locale: Locale
): DoctorOfficeCard {
	const town = [formatPostalCode(office.postalCode), office.city].filter(Boolean).join(' ');
	const floor = officeFloorLine(
		{
			street: null,
			streetNumber: null,
			city: null,
			state: null,
			floor: office.floor,
			translations: []
		},
		locale
	);
	return {
		id: office.id,
		primary: office.isPrimary,
		title: [office.street, office.streetNumber].filter(Boolean).join(' '),
		line: [town, floor].filter(Boolean).join(' · '),
		hours: buildDoctorOfficeHoursLine(office.weeklyHours, locale),
		photoUrl: office.photoUrl
	};
}

// The server's `PlainTextPolicy.clean`: control, zero-width, soft-hyphen and bidi characters go.
const INVISIBLE =
	// eslint-disable-next-line no-control-regex
	/[\u0000-\u001F\u007F-\u009F\u00AD\u061C\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/gu;
// The server's `StreetLinePolicy.split`: the LAST token is the number when it is one («74», «120Α», «12-14»).
const TRAILING_NUMBER =
	/^(.*?\S)\s+(\d+[A-Za-zΑ-Ωα-ωΆ-Ώά-ώ]?(?:\s*[-–/]\s*\d+[A-Za-zΑ-Ωα-ωΆ-Ώά-ώ]?)?)$/u;

/** The server's fold of an address's words: cleaned, no accents, no case, a final «ς» as «σ», spaces folded. */
function fold(value: string): string {
	return value
		.replace(INVISIBLE, '')
		.normalize('NFD')
		.replace(/[̀-ͯ]/gu, '')
		.trim()
		.toLowerCase()
		.replace(/\s+/gu, ' ')
		.replace(/ς/gu, 'σ');
}

/** One street line as the server keeps it: the street and its number. */
function splitStreetLine(line: string): { street: string; streetNumber: string } {
	const folded = line
		.replace(INVISIBLE, '')
		.replace(/\s+/gu, ' ')
		.trim()
		.replace(/[\s,;]+$/u, '');
	const match = TRAILING_NUMBER.exec(folded);
	if (!match) return { street: folded, streetNumber: '' };
	return { street: match[1].replace(/[\s,]+$/u, ''), streetNumber: match[2].replace(/\s+/gu, '') };
}

/** An address the doctor is about to add: its one street line, its town, and Google's place when it has one. */
export type DoctorOfficeAddressCandidate = {
	streetLine: string;
	city: string;
	placeId: string | null;
};

/**
 * 🔴 D-W53-13 · D-W53-22 (the server's `isSameAddress`, one rule on both sides): the address is one of the doctor's
 * offices already — the same Google place, or the same street, number and town once cleaned (no accents, no case, a
 * final «ς» as «σ», spaces folded). An empty street or town never matches. The server refuses it too (409).
 */
export function isDoctorOfficeAddressTaken(
	candidate: DoctorOfficeAddressCandidate,
	offices: readonly DoctorOfficeCardFacts[]
): boolean {
	const { street, streetNumber } = splitStreetLine(candidate.streetLine);
	const folded = { street: fold(street), number: fold(streetNumber), city: fold(candidate.city) };
	return offices.some((office) => {
		if (candidate.placeId !== null && candidate.placeId === office.googlePlaceId) return true;
		return (
			folded.street.length > 0 &&
			folded.city.length > 0 &&
			folded.street === fold(office.street) &&
			folded.number === fold(office.streetNumber) &&
			folded.city === fold(office.city)
		);
	});
}

/** 🔴 D-W53-22: a refusal of «Προσθήκη ιατρείου» in the page's words (the session's own ends it instead). */
export function doctorNewOfficeFailureText(
	failure: Exclude<DoctorNewOfficeFailure, 'session'>,
	limit: number,
	locale: Locale
): string {
	const options = { locale };
	switch (failure) {
		case 'limit':
			return m.doctor_offices_limit({ count: limit }, options);
		case 'taken':
			return m.doctor_new_office_taken({}, options);
		case 'rate-limited':
			return m.doctor_reason_rate_limited({}, options);
		case 'invalid':
		case 'forbidden':
		case 'unknown':
			// The 5.2 pages' own words for a write that did not go through (no new sentence of our own).
			return m.doctor_my_specializations_error_failed({}, options);
	}
}

// ── Screen 87 · «Το ιατρείο» ────────────────────────────────────────────────────────────────────────────────────────

/** 🔴 D-W53-40: the street and its number, the office's title («Λεωφ. Κηφισίας 120»). */
export function doctorOfficeTitle(card: DoctorOfficeCardFacts): string {
	return [card.street, card.streetNumber].filter(Boolean).join(' ');
}

/**
 * 🔴 D-W61-38 · D-W61-A8: one office as the till takes it (its type is the till's `TillOfficePlace`; the screens hand it
 * over) — its id, its street and number, its postal code and town, and the address its receipts print. ONE source for
 * «Ρυθμίσεις ταμείου» and «Οδηγός πρώτης ρύθμισης».
 */
export function doctorOfficePlace(card: DoctorOfficeCardFacts): {
	id: string;
	title: string;
	town: string;
	address: string;
} {
	const title = doctorOfficeTitle(card);
	const town = [formatPostalCode(card.postalCode), card.city].filter(Boolean).join(' ');
	return { id: card.id, title, town, address: [title, town].filter(Boolean).join(', ') };
}

/** 🔴 D-W53-40 (`sw.js` `ooHub`): under the title the postal code and the town, and «Κύριο ιατρείο» on the main one. */
export function doctorOfficePlaceLine(card: DoctorOfficeCardFacts, locale: Locale): string {
	const town = [formatPostalCode(card.postalCode), card.city].filter(Boolean).join(' ');
	return card.isPrimary
		? [town, m.doctor_office_primary({}, { locale })].filter(Boolean).join(' · ')
		: town;
}

/** The status box of an office (`sw.js` `ooHub`, the box of screen 77): its tone, glyph, sentence and line. */
export type DoctorOfficeStatus = {
	tone: 'done' | 'warm';
	icon: IoniconName;
	title: string;
	lines: string[];
};

/**
 * 🔴 D-W53-40 (`bookable`, D-W53-31): patients book here when the server says the office can be booked (a phone, a whole
 * address, an area) AND it has hours — «Δέχεται ραντεβού · Οι ασθενείς κλείνουν εδώ στις ώρες του.»; otherwise «Δεν σας
 * κλείνουν ραντεβού εδώ» with what to do (`sw.js`: no phone ⇒ «Βάλτε τηλέφωνο και ώρες.», a phone and no hours ⇒ «Βάλτε
 * ώρες.»); a phone and hours the server still does not book says no line of its own (no words were approved for it).
 */
export function buildDoctorOfficeStatus(
	office: DoctorOfficeDetailFacts,
	locale: Locale
): DoctorOfficeStatus {
	const options = { locale };
	const hours = office.card.weeklyHours.length > 0;
	if (office.bookable && hours) {
		return {
			tone: 'done',
			icon: 'checkmark-circle-outline',
			title: m.doctor_office_status_open({}, options),
			lines: [m.doctor_office_status_open_line({}, options)]
		};
	}
	const lines = !office.phone
		? [m.doctor_office_status_phone_hours({}, options)]
		: !hours
			? [m.doctor_office_status_hours({}, options)]
			: [];
	return {
		tone: 'warm',
		icon: 'alert-circle-outline',
		title: m.doctor_office_status_closed({}, options),
		lines
	};
}

/** The rows of an office's page, each its own page (`reach` … ) and «Ώρες», which has none on the web until 89. */
export type DoctorOfficeRowId = 'photos' | 'address' | 'reach' | 'amenities' | 'payments' | 'hours';

/** One row of «Το ιατρείο»: its glyph (`house` the amenities' own), its name, what it holds and what it lacks (pink). */
export type DoctorOfficeRow = {
	id: DoctorOfficeRowId;
	icon: IoniconName | 'house';
	label: string;
	has: string | null;
	missing: string | null;
};

/** The names of the chosen amenities, in their order («Parking, Πρόσβαση ΑμεΑ, …»); none ⇒ `null`. */
function amenitiesLine(office: DoctorOfficeDetailFacts, locale: Locale): string | null {
	const floor = officeFloorOf(office.card.floor);
	const words = officeAmenityWords(locale, floor);
	const names = {
		parking: words.parking,
		disabilityAccess: words.access,
		elevator: words.elevator,
		nearPublicTransport: words.transit
	};
	const chosen = officeAmenityChoicesOf(office.amenities, floor).map((choice) => names[choice]);
	return chosen.length > 0 ? chosen.join(', ') : null;
}

/** The names of the ways to pay, in their order («Μετρητά, Κάρτα, IRIS»); none ⇒ `null`. */
function paymentsLine(ways: readonly OfficePaymentOption[], locale: Locale): string | null {
	const words = officePaymentWords(locale);
	return ways.length > 0 ? ways.map((way) => words.options[way].title).join(', ') : null;
}

/**
 * 🔴 D-W53-40 (`sw.js` `ooRows`, U-233.1): the six rows — «Φωτογραφίες» (how many, or «Καμία φωτογραφία»), «Διεύθυνση»
 * (the whole address), «Πώς θα σας βρουν» (the phone, the floor, «Οδηγίες» when there are some; no phone ⇒ pink «Χωρίς
 * τηλέφωνο: χρειάζεται για να ανοίξουν οι ώρες»), «Παροχές» (their names, or «Καμία»), «Πληρωμές» (their names, none ⇒ pink
 * «Διαλέξτε πώς πληρώνουν οι ασθενείς») and «Ώρες» (the week's line of 86, none ⇒ pink «Χωρίς ώρες: δεν σας κλείνουν
 * ραντεβού εδώ»).
 */
export function buildDoctorOfficeRows(
	office: DoctorOfficeDetailFacts,
	locale: Locale
): DoctorOfficeRow[] {
	const options = { locale };
	const { card } = office;
	const photos = office.images.length;
	const floor = officeFloorLine(
		{
			street: null,
			streetNumber: null,
			city: null,
			state: null,
			floor: officeFloorOf(card.floor),
			translations: []
		},
		locale
	);
	const reach = [
		office.phone ? (officePhoneLabel(office.phone) ?? office.phone) : null,
		floor,
		office.gettingThere ? m.doctor_office_reach_directions({}, options) : null
	]
		.filter(Boolean)
		.join(' · ');
	const payments = paymentsLine(office.paymentOptions, locale);
	const hours = buildDoctorOfficeHoursLine(card.weeklyHours, locale);
	return [
		{
			id: 'photos',
			icon: 'camera-outline',
			label: m.doctor_office_row_photos({}, options),
			has:
				photos === 0
					? m.doctor_office_photos_none({}, options)
					: photos === 1
						? m.doctor_office_photos_one({}, options)
						: m.doctor_office_photos_other({ count: photos }, options),
			missing: null
		},
		{
			id: 'address',
			icon: 'location-outline',
			label: m.doctor_office_row_address({}, options),
			has: formatAddressLine({
				streetLine: doctorOfficeTitle(card),
				postalCode: formatPostalCode(card.postalCode),
				city: card.city
			}),
			missing: null
		},
		{
			id: 'reach',
			icon: 'call-outline',
			label: m.doctor_office_row_reach({}, options),
			has: reach || null,
			missing: office.phone ? null : m.doctor_office_reach_missing({}, options)
		},
		{
			id: 'amenities',
			icon: 'house',
			label: m.doctor_office_row_amenities({}, options),
			has: amenitiesLine(office, locale) ?? m.doctor_office_amenities_none({}, options),
			missing: null
		},
		{
			id: 'payments',
			icon: 'card-outline',
			label: m.doctor_office_row_payments({}, options),
			has: payments,
			missing: payments ? null : m.doctor_office_payments_missing({}, options)
		},
		{
			id: 'hours',
			icon: 'time-outline',
			label: m.doctor_office_row_hours({}, options),
			has: hours,
			missing: hours ? null : m.doctor_offices_no_hours({}, options)
		}
	];
}

/**
 * 🔴 D-W53-40 · U-232.3 (`sw.js` `ofSheet` `move`): «Αλλαγή διεύθυνσης;» — the appointments already booked stay at the
 * address they were booked at («Λεωφ. Κηφισίας 120»), the new one is for new bookings.
 */
export function doctorOfficeMoveText(street: string, count: number, locale: Locale): string {
	const options = { locale };
	return count === 1
		? m.doctor_office_move_body_one({ street }, options)
		: m.doctor_office_move_body_other({ street, count }, options);
}

/** 🔴 D-W53-40 (`sw.js` `ofSheet` `del`): what a deletion takes, and on the main one which becomes the main one. */
export function doctorOfficeDeleteText(
	street: string,
	nextMain: string | null,
	locale: Locale
): string {
	const options = { locale };
	const body = m.doctor_office_delete_body({ street }, options);
	return nextMain ? `${body} ${m.doctor_office_delete_next({ street: nextMain }, options)}` : body;
}

/** 🔴 D-W53-40 (`sw.js` `ofSheet` `delno`): why it is not deleted yet — its appointments that are not over. */
export function doctorOfficeActiveText(street: string, count: number, locale: Locale): string {
	const options = { locale };
	return count === 1
		? m.doctor_office_active_body_one({ street }, options)
		: m.doctor_office_active_body_other({ street, count }, options);
}

/**
 * 🔴 D-W53-40: «Αλλαγή διεύθυνσης» opens at the confirmation with the office's own address — its street line, its
 * postal code, its town, its point — and its Google place when it has one (no proof: the server keeps its own Google
 * point while the pin stays within its few metres, D-W3-33), as a suggestion's address reads.
 */
export function doctorOfficeAddressDraft(office: DoctorOfficeDetailFacts): AddressDraft {
	const { card } = office;
	return {
		...addressDraftOfManual(),
		streetLine: doctorOfficeTitle(card),
		postalCode: formatPostalCode(card.postalCode),
		city: card.city,
		latitude: office.latitude,
		longitude: office.longitude,
		placeId: card.googlePlaceId,
		source: 'google'
	};
}

/** «Πώς θα σας βρουν» as the page holds it: the phone as typed, the floor, the directions. */
export type DoctorOfficeReachValues = { phone: string; floor: number; directions: string };

/**
 * 🔴 D-W53-40 (the sign-up's `toDoctorOfficeDetailsInput`, the same rule): the `details` group — the phone already in
 * the server's form (or `null`), the floor, the directions trimmed and cut at 1000 (blank ⇒ `null`); an office brought
 * down to the ground floor with an elevator also sends its amenities with the elevator off, in the same write.
 */
export function toDoctorOfficeDetailsChange(
	values: DoctorOfficeReachValues,
	phone: string | null,
	stored: OfficeAmenities
): DoctorOfficeChange {
	const directions = keepGettingThere(values.directions.trim());
	const details = {
		phone,
		floor: values.floor,
		gettingThere: directions === '' ? null : directions
	};
	if (values.floor !== 0 || !stored.elevator) return { details };
	return { details, amenities: { ...stored, elevator: false } };
}

/** 🔴 D-W53-40: the `amenities` group — every detail with its parent (Ε6), the elevator only off the ground floor. */
export function toDoctorOfficeAmenitiesChange(
	values: OfficeAmenities,
	floor: number
): DoctorOfficeChange {
	return { amenities: withOfficeAmenityParents(values, floor) };
}

/**
 * 🔴 D-W53-40: a refusal of a page of «Το ιατρείο» in the page's words (the session's own ends it instead) — the same
 * address another office has (86's words), a phone the server does not take (the sign-up's words), a phone that cannot
 * go while the office has hours or appointments; anything else the 5.2 pages' words for a write that did not go through.
 */
export function doctorOfficeChangeFailureText(
	failure: Exclude<DoctorOfficeChangeFailure, 'session'>,
	locale: Locale
): string {
	const options = { locale };
	switch (failure) {
		case 'taken':
			return m.doctor_new_office_taken({}, options);
		case 'phone':
			return m.doctor_onboarding_office_phone_error({}, options);
		case 'phone-required':
			return m.doctor_office_phone_kept({}, options);
		case 'outside-greece':
			return m.doctor_onboarding_address_no_results({}, options);
		case 'rate-limited':
			return m.doctor_reason_rate_limited({}, options);
		case 'invalid':
		case 'forbidden':
		case 'unknown':
			return m.doctor_my_specializations_error_failed({}, options);
	}
}
