import { ApiError } from '$shared/lib/http';
import type { StaffRegistrationFailure } from './types';

/** What stands in the way of a doctor's sign-up by the team, from the status and the server's own code. */
export function readStaffRegistrationFailure(error: unknown): StaffRegistrationFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	switch (error.status) {
		case 401:
			return 'session';
		case 403:
			return /\bregistration is locked\b/u.test(error.message) ? 'locked' : 'forbidden';
		case 404:
			return 'missing';
		case 409:
			return /\bACCOUNT_BANNED\b/u.test(error.message) ? 'banned' : 'unknown';
		case 400:
		case 422:
			return 'invalid';
		case 429:
			return 'rate-limited';
		default:
			return 'unknown';
	}
}
