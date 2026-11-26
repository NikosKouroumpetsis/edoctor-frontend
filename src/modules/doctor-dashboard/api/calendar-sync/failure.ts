import { ApiError } from '$shared/lib/http';
import type { DoctorCalendarFailure } from './types';

/**
 * 🔴 D-W53-100.9 (`w53-b7` §Β.7): why a call of «Σύνδεση ημερολογίου» failed outside the module's own answers — the
 * session (401), the server's bound of writes (429, the shared words of a bound), a value it will not take (422), else
 * nobody decided (no right, no licence, no network). The page says it in its words; the provider's never.
 */
export function readDoctorCalendarFailure(error: unknown): DoctorCalendarFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	if (error.status === 401) return 'session';
	if (error.status === 429) return 'rate-limited';
	if (error.status === 422) return 'invalid';
	return 'unknown';
}
