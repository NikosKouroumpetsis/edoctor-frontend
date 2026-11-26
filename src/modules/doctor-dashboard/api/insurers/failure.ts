import { ApiError } from '$shared/lib/http';
import type { DoctorInsurersFailure } from './types';

/**
 * 🔴 D-W53-54 (`w53-b3` §7.5): why a save of the insurers was refused, read from the status and — where the server
 * names no code of its own — from the code it writes at the end of its message (`DOCTOR_INSURER_NOT_IN_CATALOGUE`, as a
 * whole word). Any other `422` is a set the server will not take (out of shape, one twice). A `403` is an office that is
 * no longer the doctor's (deleted elsewhere) or no licence. Anything else is `unknown`: the page keeps the choice and
 * says the save did not happen.
 */
export function readDoctorInsurersFailure(error: unknown): DoctorInsurersFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	const { status, message } = error;
	if (status === 401) return 'session';
	if (status === 403) return 'forbidden';
	if (status === 429) return 'rate-limited';
	if (status === 422) {
		return /\bDOCTOR_INSURER_NOT_IN_CATALOGUE\b/u.test(message) ? 'not-in-catalogue' : 'invalid';
	}
	return 'unknown';
}
