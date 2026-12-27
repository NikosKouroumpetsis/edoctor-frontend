import { ApiError } from '$shared/lib/http';
import { isOwnAccountRefusal } from '$modules/backoffice/api/refusal';
import type { StaffPackagesFailure } from './types';

const BY_STATUS: Record<number, StaffPackagesFailure> = {
	400: 'invalid',
	401: 'session',
	403: 'forbidden',
	404: 'gone',
	409: 'conflict',
	422: 'invalid',
	429: 'rate-limited'
};

/**
 * Why a read or a write of the SMS packages was refused, from its status — and, for the two 409 of the reservation
 * (`Idempotency-Key`), from the word the server writes at the end of its message; anything else, nobody decided.
 */
export function readStaffPackagesFailure(error: unknown): StaffPackagesFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	if (isOwnAccountRefusal(error)) return 'own-account';
	if (error.status === 409) {
		if (error.message.includes('IDEMPOTENCY_IN_PROGRESS')) return 'in-progress';
		if (error.message.includes('IDEMPOTENCY_KEY_REUSED')) return 'key-reused';
	}
	return BY_STATUS[error.status] ?? 'unknown';
}
