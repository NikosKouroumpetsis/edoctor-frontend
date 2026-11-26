import { ApiError } from '$shared/lib/http';
import type { DoctorBookingFailure } from './types';

/**
 * 🔴 D-W53-91 (`w53-b6` §8.3): why a write of «Ρυθμίσεις κρατήσεων» was refused — the session (401); the switch without a
 * verified login mobile (403 with `DOCTOR_PHONE_UNVERIFIED`, a whole word of the message), any other 403 (no licence, a
 * schedule not the doctor's); 429; a 422 with `OFFICE_PHONE_REQUIRED` (an active schedule of an office without a phone),
 * any other 422 a value the server will not take; else nobody decided. The page says it in its words.
 */
export function readDoctorBookingFailure(error: unknown): DoctorBookingFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	const { status, message } = error;
	if (status === 401) return 'session';
	if (status === 403) {
		return /\bDOCTOR_PHONE_UNVERIFIED\b/u.test(message) ? 'phone-unverified' : 'forbidden';
	}
	if (status === 429) return 'rate-limited';
	if (status === 422) {
		return /\bOFFICE_PHONE_REQUIRED\b/u.test(message) ? 'office-phone-required' : 'invalid';
	}
	return 'unknown';
}
