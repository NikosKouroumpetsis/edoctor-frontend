import { ApiError } from '$shared/lib/http';
import type { DoctorPhotoFailure } from './types';

/**
 * 🔴 D-W52-29 / 30 / 31 (`w52-b2` §8) · 🔴 D-W53-33 (`w53-b2` §7.5, an office's photos): why a write of the photos was
 * refused, read from the status and — where the server names no code of its own — from the code it writes at the end of
 * its message (`DOCTOR_IMAGE_LIMIT_REACHED` / `DOCTOR_OFFICE_IMAGE_LIMIT_REACHED`, `IMAGE_TOO_SMALL`,
 * `DOCTOR_IMAGE_ORDER_MISMATCH` / `DOCTOR_OFFICE_IMAGE_ORDER_MISMATCH`) or its own words for the weight and the type of a
 * file. An office's photo the server no longer has answers 403 «office image is not accessible…»: it is `gone`, as the
 * doctor's own 404. A body the API will not even read (`413`) is a file too heavy. Anything else is `unknown`: the page
 * offers «Ξανά».
 */
export function readDoctorPhotoFailure(error: unknown): DoctorPhotoFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	const { status, message } = error;
	if (status === 401) return 'session';
	if (status === 403)
		return /office image is not accessible/iu.test(message) ? 'gone' : 'forbidden';
	if (status === 404) return 'gone';
	if (status === 413) return 'large';
	if (status === 429) return 'rate-limited';
	if (status === 409)
		return /DOCTOR_(?:OFFICE_)?IMAGE_LIMIT_REACHED/u.test(message) ? 'limit' : 'unknown';
	if (status === 422) {
		if (message.includes('IMAGE_TOO_SMALL')) return 'small';
		if (/DOCTOR_(?:OFFICE_)?IMAGE_ORDER_MISMATCH/u.test(message)) return 'gone';
		if (/file size exceeds/iu.test(message)) return 'large';
		if (/mimeType|file type is not supported/iu.test(message)) return 'type';
	}
	return 'unknown';
}
