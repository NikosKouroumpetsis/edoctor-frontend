import type { ApiResponseData } from '$shared/lib/api-client';
import { ApiError, httpSessionDelete, httpSessionPatch } from '$shared/lib/http';
import type { OfficeAmenities, OfficePaymentOption } from '$shared/lib/office-form';
import type { DoctorNewOfficeAddress } from './create';
import { mapDoctorOfficeDetail, type DoctorOfficeDetailFacts } from './office';

type ChangedView = ApiResponseData<'updateDoctorProfileOffice', 200>;

/**
 * 🔴 D-W53-30 (U-233.1): a change of one office — the registration's four groups, each optional, at least one: the
 * address (the same body as a new office's), the details (the phone, the floor, «Πώς θα έρθετε», all three), the
 * amenities (all of them) and the ways to pay (1 to 5). Each group replaces only its own fields. (The contract writes
 * the body as «at least one of» — a union its generated type cannot name — so the groups are named here, each the
 * registration's own: the address of a new office, the shared amenities and ways to pay.)
 */
export type DoctorOfficeChange = {
	address?: DoctorNewOfficeAddress;
	details?: { phone: string | null; floor: number | null; gettingThere: string | null };
	amenities?: OfficeAmenities;
	paymentOptions?: OfficePaymentOption[];
};

/**
 * Why a change was refused: 🔴 D-W53-13 the address another office of the doctor has (`DOCTOR_OFFICE_ADDRESS_TAKEN`),
 * 🔴 D-W53-30 the phone removed while the office has hours or appointments (`DOCTOR_OFFICE_PHONE_REQUIRED`), a phone
 * that is not «+30» and ten digits (D-W53-34), a point outside Greece (`OFFICE_POINT_OUTSIDE_GREECE`), another refusal
 * of the body (422), an office that is not the doctor's or no licence (403), the rate (429), the session (401), else.
 */
export type DoctorOfficeChangeFailure =
	| 'taken'
	| 'phone-required'
	| 'phone'
	| 'outside-greece'
	| 'invalid'
	| 'forbidden'
	| 'rate-limited'
	| 'session'
	| 'unknown';

/** The server's refusal of a change, as one of its reasons (its codes travel in the message, w53-b2 §7.5). */
export function readDoctorOfficeChangeFailure(error: unknown): DoctorOfficeChangeFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	const { status, message } = error;
	if (status === 401) return 'session';
	if (status === 429) return 'rate-limited';
	if (status === 403) return 'forbidden';
	if (status === 409) {
		if (message.includes('DOCTOR_OFFICE_ADDRESS_TAKEN')) return 'taken';
		if (message.includes('DOCTOR_OFFICE_PHONE_REQUIRED')) return 'phone-required';
		return 'unknown';
	}
	if (status === 422) {
		if (message.includes('OFFICE_POINT_OUTSIDE_GREECE')) return 'outside-greece';
		if (/\bphone must be\b/iu.test(message)) return 'phone';
		return 'invalid';
	}
	return 'unknown';
}

const officePath = (officeId: string) => `/doctor/profile/offices/${encodeURIComponent(officeId)}`;

/**
 * `PATCH /doctor/profile/offices/:id` (D-W53-30): ONE write of the groups given, with the cookies (the body holds only
 * them: the support's `tenantUserId` is never the doctor's); the office as its page now reads it, `null` for an answer
 * that is none.
 */
export async function changeDoctorOffice(
	officeId: string,
	change: DoctorOfficeChange
): Promise<DoctorOfficeDetailFacts | null> {
	const body: DoctorOfficeChange = { ...change };
	return mapDoctorOfficeDetail(await httpSessionPatch<ChangedView>(officePath(officeId), { body }));
}

/**
 * Why a deletion was refused (D-W53-32, U-233.2): the doctor's only office (`DOCTOR_OFFICE_LAST`), appointments there
 * that are not over (`DOCTOR_OFFICE_HAS_ACTIVE_APPOINTMENTS`, with how many), an office that is not the doctor's or no
 * licence (403), the rate (429), the session (401), else.
 */
export type DoctorOfficeDeleteFailure =
	| { reason: 'last' }
	| { reason: 'active'; count: number | null }
	| { reason: 'forbidden' | 'rate-limited' | 'session' | 'unknown' };

/** The server's refusal of a deletion; the number of appointments only as a whole number it names. */
export function readDoctorOfficeDeleteFailure(error: unknown): DoctorOfficeDeleteFailure {
	if (!(error instanceof ApiError)) return { reason: 'unknown' };
	const { status, message, details } = error;
	if (status === 401) return { reason: 'session' };
	if (status === 429) return { reason: 'rate-limited' };
	if (status === 403) return { reason: 'forbidden' };
	if (status === 409 && message.includes('DOCTOR_OFFICE_LAST')) return { reason: 'last' };
	if (status === 409 && message.includes('DOCTOR_OFFICE_HAS_ACTIVE_APPOINTMENTS')) {
		const named = details?.count;
		return {
			reason: 'active',
			count: typeof named === 'number' && Number.isInteger(named) && named > 0 ? named : null
		};
	}
	return { reason: 'unknown' };
}

/**
 * `DELETE /doctor/profile/offices/:id` (D-W53-32): ONE write with the cookies and the empty body the route reads (w53-w2
 * card: without one it answers 422). The office, its hours and its photos go; the next becomes the main one.
 */
export async function deleteDoctorOffice(officeId: string): Promise<void> {
	await httpSessionDelete<unknown>(officePath(officeId), { body: {} });
}
