import { ApiError } from '$shared/lib/http';
import type { DoctorAccountFailure } from './types';

// The backend's codes of a refused code, the same the sign-in reads (`modules/auth/lib/failures`, the precedent of
// `modules/appointments/api/phone/failure.ts`: a module never imports another).
const INVALID_CODES = ['EC011', 'EC010'];
const LOCKED_CODES = ['USER_LOCKED', 'EC008'];
const STALE_CODES = ['EC007', 'EC009'];
// The server's own marks inside a refusal's message (`w53-b9` §Β.5), each a whole word.
const EXPIRES_PAST = /\bDOCTOR_LIABILITY_EXPIRES_IN_PAST\b/u;
const EXPIRES_TOO_FAR = /\bDOCTOR_LIABILITY_EXPIRES_TOO_FAR\b/u;
const SEND_FAILED = /\bDOCTOR_NOTIFICATION_EMAIL_SEND_FAILED\b/u;

/**
 * 🔴 D-W53-108.5 / 108.6 (`w53-b9` §Β.5 / §Β.11): why a write of «Λογαριασμός γιατρού» was refused. A wrong or spent code is
 * a `401` too: it is read by its code first, and every other `401` is a session that ended. Then the bound (429), the
 * code that could not leave, the insurance's end, a contract the server will not keep (`contract`: the caller says when
 * a refusal is of the contract's write), a version of the terms not in force (400), an address the server will not take
 * (422); else nobody decided (no licence, no network).
 */
export function readDoctorAccountFailure(
	error: unknown,
	write: 'email' | 'liability' | 'contract' | 'terms' | 'other' = 'other'
): DoctorAccountFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	const code = error.errorCode ?? '';
	if (LOCKED_CODES.includes(code)) return 'locked';
	if (STALE_CODES.includes(code)) return 'stale-code';
	if (INVALID_CODES.includes(code)) return 'invalid-code';
	if (error.status === 401) return 'session';
	if (error.status === 429) return 'rate-limited';
	if (SEND_FAILED.test(error.message)) return 'send-failed';
	if (EXPIRES_PAST.test(error.message)) return 'expires-past';
	if (EXPIRES_TOO_FAR.test(error.message)) return 'expires-too-far';
	if (write === 'contract' && (error.status === 422 || error.status === 413)) return 'contract';
	if (write === 'terms' && error.status === 400) return 'terms-version';
	if (write === 'email' && (error.status === 422 || error.status === 400)) return 'invalid-email';
	return 'unknown';
}
