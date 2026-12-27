import { ApiError } from '$shared/lib/http';
import { isStaffSessionOver } from '$modules/backoffice/api/client';
import type { StaffAccountFailure } from './types';

const WRONG_PASSWORD = 'EC412';
const WRONG_CODE = 'EC011';
const LOCKED = ['USER_LOCKED', 'EC008'];
const RENEWED_MEANWHILE = 'EC015';
const STALE_TICKET = ['EC010', 'EC016', 'EC007', 'EC009'];

/**
 * Why a write of screen 144 was refused, by the server's own code. 🔴 A `401` alone says nothing: a wrong password
 * (`EC412`), a wrong code (`EC011`) and an expired ticket (`EC010`) are `401` too, so only `EC401` ends the session.
 */
export function readStaffAccountFailure(error: unknown): StaffAccountFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	const code = error.errorCode ?? '';
	if (code === WRONG_PASSWORD) return 'wrong-password';
	if (code === WRONG_CODE) return 'wrong-code';
	if (LOCKED.includes(code)) return 'locked';
	if (STALE_TICKET.includes(code)) return 'stale-ticket';
	if (isStaffSessionOver(error)) return 'session';
	// The session renewed itself at the same moment: nothing changed, and another press goes through.
	if (code === RENEWED_MEANWHILE) return 'unknown';
	if (error.status === 403) return 'forbidden';
	if (error.status === 404) return 'gone';
	if (error.status === 429) return 'rate-limited';
	return error.status === 400 || error.status === 422 ? 'invalid' : 'unknown';
}

/** How many whole minutes the lock still lasts, as the server says it; `null` when it does not. */
export function readStaffLockMinutes(error: unknown): number | null {
	const seconds = error instanceof ApiError ? error.details?.retryAfterSeconds : undefined;
	return typeof seconds === 'number' && seconds > 0 ? Math.ceil(seconds / 60) : null;
}
