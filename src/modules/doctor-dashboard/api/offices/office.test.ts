import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import {
	changeDoctorOffice,
	deleteDoctorOffice,
	doctorOfficePhotoSource,
	doctorOfficeQuery,
	getDoctorOffice,
	mapDoctorOfficeDetail,
	readDoctorOfficeChangeFailure,
	readDoctorOfficeDeleteFailure
} from '.';
import { readDoctorPhotoFailure } from '$modules/doctor-dashboard/api/images';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import {
	SAMPLE_IMAGE_1,
	SAMPLE_IMAGE_2,
	SAMPLE_OFFICE_A,
	sampleOfficeDetail,
	sampleOfficeImage
} from './offices.sample';

afterEach(() => vi.unstubAllGlobals());

const ok = (data: unknown, status = 200) =>
	new Response(JSON.stringify({ status: 'success', message: '', data }), { status });

/** The one call the page made: its method, its address (the path of the API) and its body. */
function served(data: unknown, status = 200) {
	const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () =>
		ok(data, status)
	);
	vi.stubGlobal('fetch', fetch);
	return () => {
		const [url, init] = fetch.mock.calls[0];
		return {
			method: init?.method,
			path: new URL(url).pathname.replace(/^\/api\/v1/u, ''),
			body: init?.body ? JSON.parse(String(init.body)) : undefined,
			credentials: init?.credentials
		};
	};
}

describe('screen 87 · one office (D-W53-31)', () => {
	it('🔴 D-W53-31 · D-W53-40: the card of 86 and every field of the page — the phone, the directions, the point, the amenities, the five ways, the photos in their order — and the three facts', async () => {
		const call = served(sampleOfficeDetail());
		const office = await getDoctorOffice(SAMPLE_OFFICE_A);
		expect(call()).toMatchObject({
			method: 'GET',
			path: `/doctor/profile/offices/${SAMPLE_OFFICE_A}`,
			credentials: 'include'
		});
		expect(office).toMatchObject({
			card: { id: SAMPLE_OFFICE_A, isPrimary: true, street: 'Λεωφ. Κηφισίας', streetNumber: '120' },
			bookable: true,
			upcomingAppointments: 4,
			activeAppointments: 4,
			phone: '+302106924410',
			gettingThere: 'Είσοδος από την Κηφισίας, δίπλα στο φαρμακείο.',
			latitude: 37.99,
			longitude: 23.76,
			amenities: {
				parking: true,
				parkingKinds: ['PUBLIC_NEARBY'],
				disabilityAccess: true,
				accessibleToilet: true,
				accessibleParking: false,
				elevator: true,
				nearPublicTransport: true
			},
			paymentOptions: ['CASH', 'CARD', 'IRIS']
		});
		expect(office?.images.map((image) => image.id)).toEqual([SAMPLE_IMAGE_1, SAMPLE_IMAGE_2]);
		expect(office?.images[0].alt).toEqual({
			el: 'Ιατρείο, φωτογραφία 1',
			en: 'Office, photo 1'
		});
	});

	it('U-65.6 (negative): a count that is no whole number reads 0; a phone past 32, a point out of range, an online way, a parking kind of no name, a non-true amenity are left out; the directions are cut at 1000; no card ⇒ no office', () => {
		const broken = sampleOfficeDetail({
			upcomingAppointments: -1,
			activeAppointments: 1.5,
			phone: `+30${'1'.repeat(40)}`,
			gettingThere: `<img src=x onerror=alert(1)>${'α'.repeat(1200)}`,
			paymentOptions: ['ONLINE_CARD', 'CASH', 'CASH', 'x'],
			amenities: { parking: 'yes', parkingKinds: ['GARAGE', 'STREET'], elevator: 1 }
		});
		broken.office.latitude = 120;
		const office = mapDoctorOfficeDetail(broken as never);
		expect(office).toMatchObject({
			upcomingAppointments: 0,
			activeAppointments: 0,
			phone: null,
			latitude: null,
			paymentOptions: ['CASH']
		});
		expect(office?.amenities).toMatchObject({
			parking: false,
			parkingKinds: ['STREET'],
			elevator: false
		});
		expect(office?.gettingThere).toHaveLength(1000);
		expect(mapDoctorOfficeDetail({ ...sampleOfficeDetail(), office: null } as never)).toBeNull();
		expect(mapDoctorOfficeDetail(null)).toBeNull();
	});

	it('personal, read when its page opens, never by itself while worked on; a refusal is an answer (no retry); an answer that is no office is a failed read', async () => {
		const query = doctorOfficeQuery(SAMPLE_OFFICE_A);
		expect(query.queryKey).toEqual(doctorDashboardQueryKeys.office(SAMPLE_OFFICE_A));
		expect(query.meta).toBe(personalQueryMeta);
		expect(query.staleTime).toBe(0);
		expect(query.refetchOnWindowFocus).toBe(false);
		const retry = query.retry as (failures: number, error: unknown) => boolean;
		expect(retry(0, new ApiError('x', 403, '/'))).toBe(false);
		expect(retry(0, new ApiError('x', 401, '/'))).toBe(false);
		expect(retry(0, new ApiError('x', 503, '/'))).toBe(true);
		served('not an office');
		const signal = new AbortController().signal;
		await expect(
			(query.queryFn as (context: { signal: AbortSignal }) => Promise<unknown>)({ signal })
		).rejects.toBeInstanceOf(ApiError);
	});
});

describe('screen 87 · a change of one office (D-W53-30)', () => {
	it('🔴 D-W53-30: ONE `PATCH` with the groups given, nothing else (no `tenantUserId`), the office as it now reads', async () => {
		const call = served(sampleOfficeDetail({ phone: '+302101234567' }));
		const office = await changeDoctorOffice(SAMPLE_OFFICE_A, {
			details: { phone: '+302101234567', floor: 3, gettingThere: null }
		});
		expect(call()).toEqual({
			method: 'PATCH',
			path: `/doctor/profile/offices/${SAMPLE_OFFICE_A}`,
			body: { details: { phone: '+302101234567', floor: 3, gettingThere: null } },
			credentials: 'include'
		});
		expect(office?.phone).toBe('+302101234567');
	});

	it('w53-b2 §7.5 · the refusals as reasons: the same address, the phone that cannot go, a phone of another form, a point outside Greece, the body, the licence, the rate, the session', () => {
		const refusal = (status: number, message: string) => new ApiError(message, status, '/');
		expect(
			readDoctorOfficeChangeFailure(refusal(409, 'Already exist: DOCTOR_OFFICE_ADDRESS_TAKEN'))
		).toBe('taken');
		expect(
			readDoctorOfficeChangeFailure(refusal(409, 'Already exist: DOCTOR_OFFICE_PHONE_REQUIRED'))
		).toBe('phone-required');
		expect(
			readDoctorOfficeChangeFailure(
				refusal(422, 'Validation failed fields: phone must be +30 and 10 digits.')
			)
		).toBe('phone');
		expect(
			readDoctorOfficeChangeFailure(refusal(422, 'Validation Error: OFFICE_POINT_OUTSIDE_GREECE'))
		).toBe('outside-greece');
		expect(readDoctorOfficeChangeFailure(refusal(422, 'Validation failed fields: floor'))).toBe(
			'invalid'
		);
		expect(readDoctorOfficeChangeFailure(refusal(403, 'Forbidden'))).toBe('forbidden');
		expect(readDoctorOfficeChangeFailure(refusal(429, 'Too many'))).toBe('rate-limited');
		expect(readDoctorOfficeChangeFailure(refusal(401, 'x'))).toBe('session');
		expect(readDoctorOfficeChangeFailure(refusal(409, 'Already exist: OTHER'))).toBe('unknown');
		expect(readDoctorOfficeChangeFailure(new Error('x'))).toBe('unknown');
	});
});

describe('screen 87 · deleting an office (D-W53-32)', () => {
	it('🔴 D-W53-32: ONE `DELETE` with the empty body the route reads', async () => {
		const call = served(null);
		await deleteDoctorOffice(SAMPLE_OFFICE_A);
		expect(call()).toEqual({
			method: 'DELETE',
			path: `/doctor/profile/offices/${SAMPLE_OFFICE_A}`,
			body: {},
			credentials: 'include'
		});
	});

	it('🔴 U-233.2 · D-W53-32: the only office, the appointments not over (how many, only as a whole number the server names), the rest', () => {
		expect(
			readDoctorOfficeDeleteFailure(new ApiError('Already exist: DOCTOR_OFFICE_LAST', 409, '/'))
		).toEqual({ reason: 'last' });
		expect(
			readDoctorOfficeDeleteFailure(
				new ApiError('Already exist: DOCTOR_OFFICE_HAS_ACTIVE_APPOINTMENTS', 409, '/', 'EC415', {
					count: 2
				})
			)
		).toEqual({ reason: 'active', count: 2 });
		for (const count of [0, -1, 1.5, '2', null]) {
			expect(
				readDoctorOfficeDeleteFailure(
					new ApiError('DOCTOR_OFFICE_HAS_ACTIVE_APPOINTMENTS', 409, '/', 'EC415', {
						count
					} as never)
				),
				String(count)
			).toEqual({ reason: 'active', count: null });
		}
		expect(readDoctorOfficeDeleteFailure(new ApiError('Forbidden', 403, '/'))).toEqual({
			reason: 'forbidden'
		});
		expect(readDoctorOfficeDeleteFailure(new ApiError('x', 429, '/'))).toEqual({
			reason: 'rate-limited'
		});
		expect(readDoctorOfficeDeleteFailure(new ApiError('x', 401, '/'))).toEqual({
			reason: 'session'
		});
		expect(readDoctorOfficeDeleteFailure(new Error('x'))).toEqual({ reason: 'unknown' });
	});
});

describe('screen 87 · an office’s photos as a source of screen 78’s flow (D-W53-33, D-W53-39)', () => {
	it('🔴 D-W53-33: up to 12; its list is the office’s read, under the office’s key; a write makes the office, its card and the profile old', async () => {
		const source = doctorOfficePhotoSource(SAMPLE_OFFICE_A);
		expect(source.limit).toBe(12);
		expect(source.key).toEqual(doctorDashboardQueryKeys.officeImages(SAMPLE_OFFICE_A));
		expect(source.key.slice(0, 3)).toEqual(doctorDashboardQueryKeys.office(SAMPLE_OFFICE_A));
		expect(source.written).toEqual([
			doctorDashboardQueryKeys.office(SAMPLE_OFFICE_A),
			doctorDashboardQueryKeys.officeCards(),
			doctorDashboardQueryKeys.profile()
		]);
		const query = source.query();
		expect(query.meta).toBe(personalQueryMeta);
		served(sampleOfficeDetail());
		const read = query.queryFn as unknown as (context: {
			signal: AbortSignal;
		}) => Promise<{ id: string }[]>;
		const images = await read({ signal: new AbortController().signal });
		expect(images.map((image) => image.id)).toEqual([SAMPLE_IMAGE_1, SAMPLE_IMAGE_2]);
	});

	it('the four writes at the office’s own addresses: a new one (the type’s own name, never the person’s file name), «Προσαρμογή», a deletion with the empty body, the whole order in ONE call', async () => {
		const source = doctorOfficePhotoSource(SAMPLE_OFFICE_A);
		const base = `/doctor/profile/offices/${SAMPLE_OFFICE_A}/images`;
		const file = 'data:image/png;base64,AAAA';

		const writes: { method?: string; path: string; body: unknown }[] = [];
		vi.stubGlobal(
			'fetch',
			vi.fn(async (url: string, init?: RequestInit) => {
				writes.push({
					method: init?.method,
					path: new URL(url).pathname.replace(/^\/api\/v1/u, ''),
					body: init?.body ? JSON.parse(String(init.body)) : undefined
				});
				return ok(
					init?.method === 'PUT'
						? [sampleOfficeImage(SAMPLE_IMAGE_2, 0), sampleOfficeImage(SAMPLE_IMAGE_1, 1)]
						: sampleOfficeImage(SAMPLE_IMAGE_1, 0)
				);
			})
		);
		class FakeXhr {
			method = '';
			url = '';
			status = 201;
			responseType = '';
			withCredentials = false;
			responseText = JSON.stringify({
				status: 'success',
				data: sampleOfficeImage(SAMPLE_IMAGE_1, 0)
			});
			upload: { onprogress?: unknown } = {};
			onload: (() => void) | null = null;
			onerror: (() => void) | null = null;
			ontimeout: (() => void) | null = null;
			onabort: (() => void) | null = null;
			open(method: string, url: string) {
				this.method = method;
				this.url = url;
			}
			setRequestHeader() {}
			abort() {}
			send(body: string) {
				writes.push({
					method: this.method,
					path: new URL(this.url).pathname.replace(/^\/api\/v1/u, ''),
					body: JSON.parse(body)
				});
				this.onload?.();
			}
		}
		vi.stubGlobal('XMLHttpRequest', FakeXhr);

		await source.upload(file);
		await source.replace(SAMPLE_IMAGE_1, file);
		await source.remove(SAMPLE_IMAGE_1);
		const order = await source.reorder([SAMPLE_IMAGE_2, SAMPLE_IMAGE_1]);
		expect(writes).toEqual([
			{ method: 'POST', path: base, body: { image: { file, fileName: 'photo.png' } } },
			{
				method: 'PATCH',
				path: `${base}/${SAMPLE_IMAGE_1}`,
				body: { image: { file, fileName: 'photo.png' } }
			},
			{ method: 'DELETE', path: `${base}/${SAMPLE_IMAGE_1}`, body: {} },
			{ method: 'PUT', path: `${base}/order`, body: { imageIds: [SAMPLE_IMAGE_2, SAMPLE_IMAGE_1] } }
		]);
		expect(order?.map((image) => image.id)).toEqual([SAMPLE_IMAGE_2, SAMPLE_IMAGE_1]);
	});

	it('w53-b2 §7.5: an office’s own codes read as the photos’ reasons — the 13th, the order that no longer matches, a photo the server no longer has (its 403)', () => {
		expect(
			readDoctorPhotoFailure(
				new ApiError('Already exist: DOCTOR_OFFICE_IMAGE_LIMIT_REACHED', 409, '/', 'EC415', {
					limit: 12
				})
			)
		).toBe('limit');
		expect(
			readDoctorPhotoFailure(
				new ApiError('Validation Error: DOCTOR_OFFICE_IMAGE_ORDER_MISMATCH', 422, '/')
			)
		).toBe('gone');
		expect(
			readDoctorPhotoFailure(
				new ApiError('Forbidden: office image is not accessible to this account.', 403, '/')
			)
		).toBe('gone');
		expect(
			readDoctorPhotoFailure(
				new ApiError('Forbidden: office is not accessible to this account.', 403, '/')
			)
		).toBe('forbidden');
		// The doctor's own photos keep theirs.
		expect(
			readDoctorPhotoFailure(new ApiError('Already exist: DOCTOR_IMAGE_LIMIT_REACHED', 409, '/'))
		).toBe('limit');
	});
});
