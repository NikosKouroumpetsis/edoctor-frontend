import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';
import { ApiError, httpSessionPost } from '$shared/lib/http';
import { mapDoctorOfficeCard, type DoctorOfficeCardFacts } from './cards';

type CreateBody = ApiRequestBody<'createDoctorProfileOffice'>;
type CreatedView = ApiResponseData<'createDoctorProfileOffice', 201>;

/**
 * 🔴 D-W53-11 (U-231): the address of a new office — the `address` group of the registration, the same body: one
 * street line the server splits, the town, the postal code, the point under the pin, and Google's place when the
 * address came from a suggestion (its id, whether the pin moved, the server's proof as it came). A typed address, or
 * the device's point, has no place.
 */
export type DoctorNewOfficeAddress = CreateBody['address'];

/**
 * Why a new office was refused: 🔴 D-W53-12 the limit (`DOCTOR_OFFICE_LIMIT_REACHED`), 🔴 D-W53-13 the same address
 * (`DOCTOR_OFFICE_ADDRESS_TAKEN`), the body (422, a point outside Greece too), the licence (403, U-183.5), the rate
 * (429), the session (401), else.
 */
export type DoctorNewOfficeFailure =
	| 'limit'
	| 'taken'
	| 'invalid'
	| 'forbidden'
	| 'rate-limited'
	| 'session'
	| 'unknown';

/** The server's refusal of a new office, as one of its reasons (its codes travel in the message, w53-b1). */
export function readDoctorNewOfficeFailure(error: unknown): DoctorNewOfficeFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	const { status, message } = error;
	if (status === 401) return 'session';
	if (status === 429) return 'rate-limited';
	if (status === 409) {
		if (message.includes('DOCTOR_OFFICE_LIMIT_REACHED')) return 'limit';
		if (message.includes('DOCTOR_OFFICE_ADDRESS_TAKEN')) return 'taken';
		return 'unknown';
	}
	if (status === 422) return 'invalid';
	if (status === 403) return 'forbidden';
	return 'unknown';
}

/**
 * `POST /doctor/profile/offices` (D-W53-11): ONE write, with the cookies; the new office as a card (201), `null` for an
 * answer that is none. The body holds the address alone (the support's `tenantUserId` is never the doctor's).
 */
export async function createDoctorOffice(
	address: DoctorNewOfficeAddress
): Promise<DoctorOfficeCardFacts | null> {
	const body: CreateBody = { address };
	return mapDoctorOfficeCard(
		await httpSessionPost<CreatedView>('/doctor/profile/offices', { body })
	);
}
