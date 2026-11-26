import { queryOptions } from '@tanstack/svelte-query';
import type { ApiResponseData } from '$shared/lib/api-client';
import { httpSessionGet, resolveMediaUrl } from '$shared/lib/http';
import { isUuid } from '$shared/lib/ids';
import { personalQueryMeta } from '$shared/query';
import { isFinalDoctorRefusal } from '$modules/doctor-dashboard/api/appointments';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';

type OfficesView = ApiResponseData<'listDoctorProfileOffices', 200>;
type OfficeItemView = OfficesView[number];

/** A day of the week as the server names it (`Weekday`). */
export type DoctorOfficeWeekday =
	| 'monday'
	| 'tuesday'
	| 'wednesday'
	| 'thursday'
	| 'friday'
	| 'saturday'
	| 'sunday';

/** One day of an office's usual week: its hours as `HH:mm` on the office's clock (Athens), merged by the server. */
export type DoctorOfficeHoursDay = {
	weekday: DoctorOfficeWeekday;
	intervals: { from: string; to: string }[];
};

/**
 * 🔴 D-W53-14 · D-W53-22 (screen 86, U-231): one office as its card shows it — the server's id, «Κύριο» (`isPrimary`:
 * the first one added, U-231.2), the street and its number, the postal code, the town and the floor of its Greek text,
 * its first photo, its Google place (the same-address rule of D-W53-13) and its usual week. Nothing else of the office
 * is kept (U-65.6).
 */
export type DoctorOfficeCardFacts = {
	id: string;
	isPrimary: boolean;
	street: string;
	streetNumber: string;
	/** The postal code as stored (digits). */
	postalCode: string;
	city: string;
	/** `0` the ground floor, below it a basement; `null` none. */
	floor: number | null;
	/** The first photo's address, or `null`: an icon then. */
	photoUrl: string | null;
	googlePlaceId: string | null;
	/** Only the days with hours, from Monday; empty ⇒ «Χωρίς ώρες». */
	weeklyHours: DoctorOfficeHoursDay[];
};

const WEEKDAYS: readonly DoctorOfficeWeekday[] = [
	'monday',
	'tuesday',
	'wednesday',
	'thursday',
	'friday',
	'saturday',
	'sunday'
];
// A street, a town as the server bounds them; the floors of the registration (−1 … 20) and a margin.
const MAX_TEXT = 200;
const MAX_URL = 2048;
const MAX_FLOOR = 200;
// The server's limit is 10 (D-W53-12); a longer list is a broken answer, cut here.
const MAX_OFFICES = 50;
const MAX_INTERVALS = 24;
const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/u;
const PLACE_ID = /^[A-Za-z0-9_-]{10,300}$/u;
const DIGITS = /^\d{5}$/u;

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;
const text = (value: unknown): string | null => {
	if (typeof value !== 'string') return null;
	const read = value.trim();
	return read && read.length <= MAX_TEXT ? read : null;
};

/** U-65.6: a stored picture's address a page may draw — the API's own path or an `http(s)` address; else none. */
function photoOf(image: unknown): string | null {
	const view = record(image);
	for (const candidate of [view?.smSizeUrl, view?.mediumSizeUrl, view?.lgSizeUrl]) {
		if (typeof candidate !== 'string') continue;
		const trimmed = candidate.trim();
		if (!trimmed || trimmed.length > MAX_URL || /\s/u.test(trimmed)) continue;
		const own = trimmed.startsWith('/') && !trimmed.startsWith('//');
		if (own || /^https?:\/\/[^/]/iu.test(trimmed)) return resolveMediaUrl(trimmed);
	}
	return null;
}

/** The usual week as data: a known day once, each interval `HH:mm`–`HH:mm` in order; anything else is left out. */
function weekOf(value: unknown): DoctorOfficeHoursDay[] {
	if (!Array.isArray(value)) return [];
	const byDay = new Map<DoctorOfficeWeekday, DoctorOfficeHoursDay>();
	for (const entry of value) {
		const day = record(entry);
		const weekday = WEEKDAYS.find((name) => name === day?.weekday);
		if (!weekday || byDay.has(weekday) || !Array.isArray(day?.intervals)) continue;
		const intervals = day.intervals.slice(0, MAX_INTERVALS).flatMap((item) => {
			const interval = record(item);
			const from = interval?.from;
			const to = interval?.to;
			return typeof from === 'string' && typeof to === 'string' && TIME.test(from) && TIME.test(to)
				? from < to
					? [{ from, to }]
					: []
				: [];
		});
		if (intervals.length > 0) byDay.set(weekday, { weekday, intervals });
	}
	return WEEKDAYS.flatMap((weekday) => byDay.get(weekday) ?? []);
}

/** The Greek text of the office (the card's, D-W53-14), else its first one. */
function translationOf(office: Record<string, unknown>): Record<string, unknown> | null {
	const translations = Array.isArray(office.translations) ? office.translations : [];
	const greek = translations.map(record).find((entry) => entry?.language === 'el');
	return greek ?? record(translations[0]);
}

/** One item of the list, or `null`: an office whose id is no server id, or with no street or town, is no card. */
function cardOf(item: OfficeItemView | null | undefined): DoctorOfficeCardFacts | null {
	const row = record(item);
	const office = record(row?.office);
	const id = text(office?.id);
	if (!row || !office || !id || !isUuid(id)) return null;
	const translation = translationOf(office);
	const street = text(translation?.street);
	const city = text(translation?.city);
	if (!street || !city) return null;
	const postal = text(office.postalCode)?.replace(/\s/gu, '') ?? '';
	const floor = translation?.floor;
	const placeId = text(office.googlePlaceId);
	return {
		id,
		isPrimary: row.isPrimary === true,
		street,
		streetNumber: text(translation?.streetNumber) ?? '',
		postalCode: DIGITS.test(postal) ? postal : '',
		city,
		floor:
			typeof floor === 'number' && Number.isInteger(floor) && Math.abs(floor) <= MAX_FLOOR
				? floor
				: null,
		photoUrl: photoOf(row.coverImage),
		googlePlaceId: placeId && PLACE_ID.test(placeId) ? placeId : null,
		weeklyHours: weekOf(row.weeklyHours)
	};
}

/**
 * 🔴 D-W53-21 (the second mapper of the offices, beside screen 67's / 72's `mapDoctorOffices`, which stays as it is):
 * the cards of screen 86 in the server's order, field by field (U-65.6) — one named twice is one, at most one
 * «Κύριο» (the first the server marks).
 */
export function mapDoctorOfficeCards(
	view: OfficesView | null | undefined
): DoctorOfficeCardFacts[] {
	const rows = Array.isArray(view) ? view.slice(0, MAX_OFFICES) : [];
	const cards: DoctorOfficeCardFacts[] = [];
	for (const row of rows) {
		const card = cardOf(row);
		if (!card || cards.some((known) => known.id === card.id)) continue;
		cards.push(cards.some((known) => known.isPrimary) ? { ...card, isPrimary: false } : card);
	}
	return cards;
}

/** One item of the list as the `POST` answers it (D-W53-11: 201, the shape of one item), or `null`. */
export function mapDoctorOfficeCard(
	item: OfficeItemView | null | undefined
): DoctorOfficeCardFacts | null {
	return cardOf(item);
}

/** `GET /doctor/profile/offices` for the session's own doctor, with the cookies, as the cards of screen 86. */
export async function listDoctorOfficeCards(
	signal?: AbortSignal
): Promise<DoctorOfficeCardFacts[]> {
	return mapDoctorOfficeCards(
		await httpSessionGet<OfficesView>('/doctor/profile/offices', { signal })
	);
}

/**
 * Screen 86: the doctor's offices as cards — personal, gone at a sign-out; read again after a new office (D-W53-21:
 * both keys of the offices); a refusal is an answer (no retry).
 */
export function doctorOfficeCardsQuery() {
	return queryOptions({
		queryKey: doctorDashboardQueryKeys.officeCards(),
		queryFn: ({ signal }) => listDoctorOfficeCards(signal),
		staleTime: 60_000,
		retry: (failures, error) => !isFinalDoctorRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
