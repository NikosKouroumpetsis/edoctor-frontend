import { queryOptions } from '@tanstack/svelte-query';
import type { ApiResponseData } from '$shared/lib/api-client';
import { ApiError, httpSessionGet } from '$shared/lib/http';
import {
	OFFICE_GETTING_THERE_MAX_LENGTH,
	OFFICE_PARKING_KINDS,
	officePaymentOptionsOf,
	type OfficeAmenities,
	type OfficePaymentOption
} from '$shared/lib/office-form';
import { personalQueryMeta } from '$shared/query';
import { isFinalDoctorRefusal } from '$modules/doctor-dashboard/api/appointments';
import {
	mapDoctorProfileImages,
	type DoctorProfileImageFacts
} from '$modules/doctor-dashboard/api/images';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import { mapDoctorOfficeCard, type DoctorOfficeCardFacts } from './cards';

type OfficeDetailView = ApiResponseData<'getDoctorProfileOffice', 200>;

/**
 * 🔴 D-W53-31 · D-W53-40 (screen 87, «Το ιατρείο»): ONE office of the doctor's as its page shows it — the card of the
 * list (screen 86: the street, the town, «Κύριο», the first photo, the week), and every field of its pages: the phone,
 * «Πώς θα έρθετε», the point, the amenities, the ways to pay and the photos in their order (the first the main one).
 * And the server's three facts for the page's states: whether patients can book there (`bookable`: a phone, a whole
 * address and an area — the hours are the week's), how many booked appointments start from now on (the sheet of
 * U-232.3) and how many are not over (what refuses a deletion). Nothing else of the office is kept (U-65.6).
 */
export type DoctorOfficeDetailFacts = {
	card: DoctorOfficeCardFacts;
	bookable: boolean;
	upcomingAppointments: number;
	activeAppointments: number;
	/** As stored, `+30` and ten digits since D-W53-34 (an older one with spaces still reads); `null` none. */
	phone: string | null;
	/** «Πώς θα έρθετε», the Greek text's; `null` none. */
	gettingThere: string | null;
	latitude: number | null;
	longitude: number | null;
	amenities: OfficeAmenities;
	paymentOptions: OfficePaymentOption[];
	images: DoctorProfileImageFacts[];
};

// The server's bound of a phone (32) and of the appointments a page counts (a larger number is a broken answer).
const MAX_PHONE = 32;
const MAX_COUNT = 100_000;

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

/** A count of appointments: a whole number from 0, else none (0). */
const count = (value: unknown) =>
	typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_COUNT
		? value
		: 0;

/** A coordinate inside its range, else none. */
const coordinate = (value: unknown, bound: number) =>
	typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= bound ? value : null;

/** The Greek text of the office (the page's, D-W53-14), else its first one. */
function translationOf(office: Record<string, unknown>): Record<string, unknown> | null {
	const translations = Array.isArray(office.translations) ? office.translations : [];
	const greek = translations.map(record).find((entry) => entry?.language === 'el');
	return greek ?? record(translations[0]);
}

/** The amenities as booleans (anything else is «no»), the parking kinds only the server's, each once, in order. */
function amenitiesOf(office: Record<string, unknown>): OfficeAmenities {
	const kinds = Array.isArray(office.parkingKinds) ? office.parkingKinds : [];
	return {
		parking: office.parking === true,
		parkingKinds: OFFICE_PARKING_KINDS.filter((kind) => kinds.includes(kind)),
		disabilityAccess: office.disabilityAccess === true,
		accessibleToilet: office.accessibleToilet === true,
		accessibleParking: office.accessibleParking === true,
		elevator: office.elevator === true,
		nearPublicTransport: office.nearPublicTransport === true
	};
}

/**
 * 🔴 U-65.6: the answer field by field — without the card of the list (a server id, a street and a town) it is no office
 * (`null`); a count that is no whole number reads 0; a phone past the server's bound, a point out of range, a way to
 * pay that is not one of the five (an online one) are left out; the directions are cut at their 1000.
 */
export function mapDoctorOfficeDetail(
	view: OfficeDetailView | null | undefined
): DoctorOfficeDetailFacts | null {
	const card = mapDoctorOfficeCard(view);
	const row = record(view);
	const office = record(row?.office);
	if (!card || !row || !office) return null;
	const phone = typeof office.phone === 'string' ? office.phone.trim() : '';
	const gettingThere = translationOf(office)?.gettingThere;
	const directions =
		typeof gettingThere === 'string'
			? gettingThere.trim().slice(0, OFFICE_GETTING_THERE_MAX_LENGTH)
			: '';
	return {
		card,
		bookable: row.bookable === true,
		upcomingAppointments: count(row.upcomingAppointments),
		activeAppointments: count(row.activeAppointments),
		phone: phone && phone.length <= MAX_PHONE ? phone : null,
		gettingThere: directions || null,
		latitude: coordinate(office.latitude, 90),
		longitude: coordinate(office.longitude, 180),
		amenities: amenitiesOf(office),
		paymentOptions: officePaymentOptionsOf(
			Array.isArray(office.paymentOptions)
				? office.paymentOptions.filter((way): way is string => typeof way === 'string')
				: []
		),
		images: mapDoctorProfileImages(office.images) ?? []
	};
}

const officePath = (officeId: string) => `/doctor/profile/offices/${encodeURIComponent(officeId)}`;

/** `GET /doctor/profile/offices/:id` (D-W53-31), with the cookies; `null` for an answer that is no office. */
export async function getDoctorOffice(
	officeId: string,
	signal?: AbortSignal
): Promise<DoctorOfficeDetailFacts | null> {
	return mapDoctorOfficeDetail(
		await httpSessionGet<OfficeDetailView>(officePath(officeId), { signal })
	);
}

/**
 * Screen 87: one office of the doctor's — personal (gone at a sign-out), read every time its page opens and never by
 * itself while a page of it is worked on (a focus does not undo a choice); a write reads it again. A refusal (`401`,
 * `403` an office that is not the doctor's, `404`) is an answer: asking again changes nothing. An answer that is no
 * office is a failed read.
 */
export function doctorOfficeQuery(officeId: string) {
	return queryOptions({
		queryKey: doctorDashboardQueryKeys.office(officeId),
		queryFn: async ({ signal }): Promise<DoctorOfficeDetailFacts> => {
			const office = await getDoctorOffice(officeId, signal);
			if (!office) throw new ApiError('Not an office', 0, officePath(officeId));
			return office;
		},
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalDoctorRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
