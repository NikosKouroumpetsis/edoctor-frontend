import { ApiError } from '$shared/lib/http';
import { secondStepLockMinutes } from '$modules/auth/config/staff';

/** Why a second step was refused, in the kinds the steps tell apart. */
export type SecondStepFailure =
	| { kind: 'wrong' }
	| { kind: 'expired' }
	| { kind: 'locked'; minutes: number }
	| { kind: 'rate-limited' }
	| { kind: 'network' }
	| { kind: 'unknown' };

const EXPIRED_ERROR_CODE = 'EC010';
const WRONG_ERROR_CODE = 'EC011';
const LOCKED_ERROR_CODE = 'USER_LOCKED';

/** The minutes left of a lock from the refusal's `retryAfterSeconds`; the whole lock when it does not say. */
function lockMinutes(details: ApiError['details']): number {
	const seconds = details?.retryAfterSeconds;
	return typeof seconds === 'number' && seconds > 0
		? Math.max(1, Math.ceil(seconds / 60))
		: secondStepLockMinutes;
}

/** Reads a refusal by the server's own code: a wrong answer and a dead ticket are both `401`. */
export function readSecondStepFailure(error: unknown): SecondStepFailure {
	if (!(error instanceof ApiError)) return { kind: 'unknown' };
	if (error.status === 0) return { kind: 'network' };
	if (error.errorCode === EXPIRED_ERROR_CODE) return { kind: 'expired' };
	if (error.errorCode === LOCKED_ERROR_CODE) {
		return { kind: 'locked', minutes: lockMinutes(error.details) };
	}
	if (error.errorCode === WRONG_ERROR_CODE) return { kind: 'wrong' };
	return { kind: error.status === 429 ? 'rate-limited' : 'unknown' };
}

/** The key in groups of four, as it is read aloud and typed (`JBSW Y3DP EHPK 3PXP`). */
export function formatSetupKey(secret: string): string {
	return secret.match(/.{1,4}/gu)?.join(' ') ?? '';
}

/** `4f7k 2qxm`, `4F7K2QXM` ⇒ `4F7K-2QXM`; anything that is not eight letters or digits is no recovery code. */
export function normalizeRecoveryCode(value: string): string | null {
	const code = value.replace(/[\s\-‐-―]/gu, '').toUpperCase();
	return /^[A-Z0-9]{8}$/u.test(code) ? `${code.slice(0, 4)}-${code.slice(4)}` : null;
}
