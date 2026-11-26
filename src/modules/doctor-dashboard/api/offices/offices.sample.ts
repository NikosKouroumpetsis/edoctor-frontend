/**
 * Tests and stories only: items of `GET /doctor/profile/offices` as the server answers them since D-W53-14 (screen 86) —
 * made-up offices of a made-up doctor, the prototype's streets.
 */

export const SAMPLE_DOCTOR_ID = '0193d000-0000-7000-8000-0000000000d1';
export const SAMPLE_OFFICE_A = '0193d000-0000-7000-8000-0000000000a1';
export const SAMPLE_OFFICE_B = '0193d000-0000-7000-8000-0000000000a2';
export const SAMPLE_OFFICE_C = '0193d000-0000-7000-8000-0000000000a3';

type Hours = { weekday: string; intervals: { from: string; to: string }[] }[];

/** One item of the list: the link, the office with its Greek text, `isPrimary`, the cover and the usual week. */
export function sampleOfficeItem(input: {
	id: string;
	street: string;
	streetNumber: string;
	city: string;
	postalCode: string;
	floor?: number | null;
	isPrimary?: boolean;
	googlePlaceId?: string | null;
	coverUrl?: string | null;
	weeklyHours?: Hours;
}) {
	return {
		doctorOffice: {
			id: `link-${input.id}`,
			doctorId: SAMPLE_DOCTOR_ID,
			officeId: input.id,
			createdAt: '2026-01-01T10:00:00.000Z',
			updatedAt: '2026-01-01T10:00:00.000Z'
		},
		office: {
			id: input.id,
			postalCode: input.postalCode,
			latitude: 37.99,
			longitude: 23.76,
			googlePlaceId: input.googlePlaceId ?? null,
			pointSource: 'DOCTOR',
			translations: [
				{
					id: `tr-${input.id}`,
					language: 'el',
					street: input.street,
					streetNumber: input.streetNumber,
					city: input.city,
					state: input.city,
					floor: input.floor ?? null,
					description: null,
					gettingThere: null
				}
			],
			images: []
		},
		isPrimary: input.isPrimary ?? false,
		coverImage: input.coverUrl
			? {
					id: `img-${input.id}`,
					officeId: input.id,
					smSizeUrl: input.coverUrl,
					mediumSizeUrl: input.coverUrl,
					lgSizeUrl: input.coverUrl,
					priority: 0
				}
			: null,
		weeklyHours: input.weeklyHours ?? []
	};
}

const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];

/** The prototype's two offices (`sw.js` `OF_BASE`): Κηφισίας 120 with Monday–Friday 09:00–17:00, Πατησίων 45 without hours. */
export function sampleOffices() {
	return [
		sampleOfficeItem({
			id: SAMPLE_OFFICE_A,
			street: 'Λεωφ. Κηφισίας',
			streetNumber: '120',
			city: 'Αθήνα',
			postalCode: '11526',
			floor: 2,
			isPrimary: true,
			googlePlaceId: 'ChIJsampleKifisias120',
			coverUrl: 'https://media.example.test/offices/a1-sm.jpg',
			weeklyHours: WEEKDAYS.map((weekday) => ({
				weekday,
				intervals: [{ from: '09:00', to: '17:00' }]
			}))
		}),
		sampleOfficeItem({
			id: SAMPLE_OFFICE_B,
			street: 'Πατησίων',
			streetNumber: '45',
			city: 'Αθήνα',
			postalCode: '10681',
			floor: 1
		})
	];
}

export const SAMPLE_IMAGE_1 = '0193d000-0000-7000-8000-0000000000f1';
export const SAMPLE_IMAGE_2 = '0193d000-0000-7000-8000-0000000000f2';

/** One photo of an office as the server answers it (D-W53-33): three sizes and its words in two languages. */
export function sampleOfficeImage(id: string, position: number, officeId = SAMPLE_OFFICE_A) {
	return {
		id,
		officeId,
		priority: position,
		smSizeUrl: `https://media.example.test/offices/${id}-sm.webp`,
		mediumSizeUrl: `https://media.example.test/offices/${id}-md.webp`,
		lgSizeUrl: `https://media.example.test/offices/${id}-lg.webp`,
		translations: [
			{
				id: `alt-el-${id}`,
				language: 'el',
				alt: `Ιατρείο, φωτογραφία ${position + 1}`,
				metaDescription: null
			},
			{
				id: `alt-en-${id}`,
				language: 'en',
				alt: `Office, photo ${position + 1}`,
				metaDescription: null
			}
		]
	};
}

/**
 * Screen 87 (D-W53-31): `GET /doctor/profile/offices/:id` — the item of the list and every field of the office's page:
 * the prototype's «Λεωφ. Κηφισίας 120» filled (`sw.js` `OF_BASE[0]`), by default.
 */
export function sampleOfficeDetail(
	input: {
		id?: string;
		street?: string;
		streetNumber?: string;
		city?: string;
		postalCode?: string;
		floor?: number | null;
		isPrimary?: boolean;
		phone?: string | null;
		gettingThere?: string | null;
		bookable?: boolean;
		upcomingAppointments?: number;
		activeAppointments?: number;
		weeklyHours?: Hours;
		images?: unknown[];
		paymentOptions?: string[];
		amenities?: Record<string, unknown>;
		googlePlaceId?: string | null;
	} = {}
) {
	const id = input.id ?? SAMPLE_OFFICE_A;
	const item = sampleOfficeItem({
		id,
		street: input.street ?? 'Λεωφ. Κηφισίας',
		streetNumber: input.streetNumber ?? '120',
		city: input.city ?? 'Αθήνα',
		postalCode: input.postalCode ?? '11526',
		floor: input.floor === undefined ? 2 : input.floor,
		isPrimary: input.isPrimary ?? true,
		googlePlaceId:
			input.googlePlaceId === undefined ? 'ChIJsampleKifisias120' : input.googlePlaceId,
		weeklyHours:
			input.weeklyHours ??
			WEEKDAYS.map((weekday) => ({ weekday, intervals: [{ from: '09:00', to: '17:00' }] }))
	});
	const translation = {
		...item.office.translations[0],
		gettingThere:
			input.gettingThere === undefined
				? 'Είσοδος από την Κηφισίας, δίπλα στο φαρμακείο.'
				: input.gettingThere
	};
	return {
		...item,
		bookable: input.bookable ?? true,
		upcomingAppointments: input.upcomingAppointments ?? 4,
		activeAppointments: input.activeAppointments ?? 4,
		office: {
			...item.office,
			translations: [translation],
			phone: input.phone === undefined ? '+302106924410' : input.phone,
			parking: true,
			parkingKinds: ['PUBLIC_NEARBY'],
			disabilityAccess: true,
			accessibleToilet: true,
			accessibleParking: false,
			elevator: true,
			nearPublicTransport: true,
			...input.amenities,
			paymentOptions: input.paymentOptions ?? ['CASH', 'CARD', 'IRIS'],
			images: input.images ?? [
				sampleOfficeImage(SAMPLE_IMAGE_1, 0, id),
				sampleOfficeImage(SAMPLE_IMAGE_2, 1, id)
			]
		}
	};
}
