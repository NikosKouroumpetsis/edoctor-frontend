import { ApiError } from '$shared/lib/http';
import type { DoctorSmsFailure } from './types';

/**
 * 🔴 D-W53-104.6 (`w53-b8` §7): why a press of «Ειδοποιήσεις και SMS» was not kept — the session (401), the bound of writes
 * (429 `notification-settings-write`, the shared words of a bound), a value the server will not take (422: an hour it does
 * not offer), else nobody decided (no licence, no network). The page says it in its words.
 */
export function readDoctorSmsFailure(error: unknown): DoctorSmsFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	if (error.status === 401) return 'session';
	if (error.status === 429) return 'rate-limited';
	if (error.status === 422) return 'invalid';
	return 'unknown';
}
