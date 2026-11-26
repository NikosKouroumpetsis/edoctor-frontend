import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import {
	createDoctorOffice,
	doctorOfficeCardsQuery,
	listDoctorOfficeCards,
	mapDoctorOfficeCards,
	readDoctorNewOfficeFailure
} from '.';
import {
	SAMPLE_OFFICE_A,
	SAMPLE_OFFICE_B,
	SAMPLE_OFFICE_C,
	sampleOfficeItem,
	sampleOffices
} from './offices.sample';

afterEach(() => vi.unstubAllGlobals());

const ok = (data: unknown, status = 200) =>
	new Response(JSON.stringify({ status: 'success', message: '', data }), { status });

describe('D-W53-21 · the second mapper of the offices: the cards of screen 86', () => {
	it('🔴 D-W53-14 · D-W53-22: each card by the server’s id — «Κύριο», the street and number, the postal code, the town and the floor of its Greek text, the first photo, the Google place and the usual week; nothing else', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => ok(sampleOffices()))
		);
		expect(await listDoctorOfficeCards()).toEqual([
			{
				id: SAMPLE_OFFICE_A,
				isPrimary: true,
				street: 'Λεωφ. Κηφισίας',
				streetNumber: '120',
				postalCode: '11526',
				city: 'Αθήνα',
				floor: 2,
				photoUrl: 'https://media.example.test/offices/a1-sm.jpg',
				googlePlaceId: 'ChIJsampleKifisias120',
				weeklyHours: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'].map((weekday) => ({
					weekday,
					intervals: [{ from: '09:00', to: '17:00' }]
				}))
			},
			{
				id: SAMPLE_OFFICE_B,
				isPrimary: false,
				street: 'Πατησίων',
				streetNumber: '45',
				postalCode: '10681',
				city: 'Αθήνα',
				floor: 1,
				photoUrl: null,
				googlePlaceId: null,
				weeklyHours: []
			}
		]);
	});

	it('U-65.6 (negative): an id that is no server id, no street or town, a script for a photo, a day or an hour of no shape, a second «Κύριο», an office twice — each left out', () => {
		const cards = mapDoctorOfficeCards([
			sampleOfficeItem({
				id: 'x',
				street: 'Ερμού',
				streetNumber: '1',
				city: 'Αθήνα',
				postalCode: '10563'
			}),
			sampleOfficeItem({
				id: SAMPLE_OFFICE_A,
				street: ' ',
				streetNumber: '1',
				city: 'Αθήνα',
				postalCode: '10563'
			}),
			sampleOfficeItem({
				id: SAMPLE_OFFICE_B,
				street: 'Ερμού',
				streetNumber: '1',
				city: 'Αθήνα',
				postalCode: '105 63x',
				isPrimary: true,
				googlePlaceId: '<script>',
				coverUrl: 'javascript:alert(1)',
				weeklyHours: [
					{ weekday: 'funday', intervals: [{ from: '09:00', to: '10:00' }] },
					{ weekday: 'monday', intervals: [{ from: '9:00', to: '10:00' }] },
					{ weekday: 'tuesday', intervals: [{ from: '12:00', to: '11:00' }] },
					{ weekday: 'friday', intervals: [{ from: '10:00', to: '13:00' }] },
					{ weekday: 'friday', intervals: [{ from: '14:00', to: '18:00' }] }
				]
			}),
			sampleOfficeItem({
				id: SAMPLE_OFFICE_C,
				street: 'Πατησίων',
				streetNumber: '45',
				city: 'Αθήνα',
				postalCode: '10681',
				isPrimary: true,
				floor: 1.5
			}),
			sampleOfficeItem({
				id: SAMPLE_OFFICE_B,
				street: 'Διπλό',
				streetNumber: '2',
				city: 'Αθήνα',
				postalCode: '10563'
			})
		] as never);
		expect(cards.map((card) => card.id)).toEqual([SAMPLE_OFFICE_B, SAMPLE_OFFICE_C]);
		expect(cards[0]).toMatchObject({
			isPrimary: true,
			postalCode: '',
			photoUrl: null,
			googlePlaceId: null,
			weeklyHours: [{ weekday: 'friday', intervals: [{ from: '10:00', to: '13:00' }] }]
		});
		// One «Κύριο» at most: the first the server marks.
		expect(cards[1]).toMatchObject({ isPrimary: false, floor: null });
		expect(mapDoctorOfficeCards(null)).toEqual([]);
		expect(mapDoctorOfficeCards('x' as never)).toEqual([]);
	});

	it('read once a visit, personal, beside the filter’s key; a refusal is an answer (no retry)', () => {
		const options = doctorOfficeCardsQuery();
		expect(options.queryKey).toEqual(['doctor-dashboard', 'office-cards']);
		expect(options.meta).toBeDefined();
		const retry = options.retry as (failures: number, error: unknown) => boolean;
		expect(retry(0, new ApiError('licence', 403, '/doctor/profile/offices'))).toBe(false);
		expect(retry(0, new ApiError('down', 503, '/doctor/profile/offices'))).toBe(true);
	});
});

describe('D-W53-11 · «Προσθήκη ιατρείου»: the one write of a new office', () => {
	it('🔴 D-W53-11: `POST /doctor/profile/offices` with the address group alone and the cookies; the 201 is the new office as a card', async () => {
		const calls: { url: string; init: RequestInit }[] = [];
		vi.stubGlobal(
			'fetch',
			vi.fn(async (url: string, init: RequestInit) => {
				calls.push({ url, init });
				return ok(
					sampleOfficeItem({
						id: SAMPLE_OFFICE_C,
						street: 'Κηφισίας',
						streetNumber: '220',
						city: 'Χαλάνδρι',
						postalCode: '15231'
					}),
					201
				);
			})
		);
		const address = {
			streetLine: 'Κηφισίας 220',
			postalCode: '152 31',
			city: 'Χαλάνδρι',
			latitude: 38.027,
			longitude: 23.799,
			externalPlace: null
		};
		const card = await createDoctorOffice(address);
		expect(card).toMatchObject({ id: SAMPLE_OFFICE_C, street: 'Κηφισίας', isPrimary: false });
		expect(new URL(calls[0].url).pathname).toMatch(/\/doctor\/profile\/offices$/u);
		expect(calls[0].init.method).toBe('POST');
		expect(calls[0].init.credentials).toBe('include');
		expect(JSON.parse(String(calls[0].init.body))).toEqual({ address });
	});

	it('🔴 D-W53-12 · D-W53-13 · U-183.5: each refusal by its reason — the limit, the same address, the body, the licence, the rate, the session, else', () => {
		const refusal = (status: number, message: string) => new ApiError(message, status, '/x');
		expect(
			readDoctorNewOfficeFailure(refusal(409, 'Already exist: DOCTOR_OFFICE_LIMIT_REACHED'))
		).toBe('limit');
		expect(
			readDoctorNewOfficeFailure(refusal(409, 'Already exist: DOCTOR_OFFICE_ADDRESS_TAKEN'))
		).toBe('taken');
		expect(readDoctorNewOfficeFailure(refusal(409, 'Already exist: x'))).toBe('unknown');
		expect(readDoctorNewOfficeFailure(refusal(422, 'OFFICE_POINT_OUTSIDE_GREECE'))).toBe('invalid');
		expect(
			readDoctorNewOfficeFailure(refusal(403, 'Doctor licence is required before profile updates'))
		).toBe('forbidden');
		expect(readDoctorNewOfficeFailure(refusal(429, 'x'))).toBe('rate-limited');
		expect(readDoctorNewOfficeFailure(refusal(401, 'x'))).toBe('session');
		expect(readDoctorNewOfficeFailure(refusal(500, 'x'))).toBe('unknown');
		expect(readDoctorNewOfficeFailure('x')).toBe('unknown');
	});
});
