import { describe, expect, it } from 'vitest';
import { ApiError } from '$shared/lib/http';
import { formatSetupKey, normalizeRecoveryCode, readSecondStepFailure } from '.';

const refusal = (status: number, code?: string, details?: Record<string, string | number>) =>
	new ApiError('x', status, '/auth/second-step/verify', code, details);

describe('modules/auth lib/second-step (wave 7.1, screen 140)', () => {
	it('a wrong answer and a dead ticket are both `401`: only the server’s code tells them apart', () => {
		expect(readSecondStepFailure(refusal(401, 'EC011'))).toEqual({ kind: 'wrong' });
		expect(readSecondStepFailure(refusal(401, 'EC010'))).toEqual({ kind: 'expired' });
		expect(readSecondStepFailure(refusal(401))).toEqual({ kind: 'unknown' });
	});

	it('a lock says how long, in whole minutes; the whole lock when the refusal does not say', () => {
		const locked = (seconds?: number) =>
			readSecondStepFailure(
				refusal(403, 'USER_LOCKED', seconds === undefined ? {} : { retryAfterSeconds: seconds })
			);
		expect(locked(880)).toEqual({ kind: 'locked', minutes: 15 });
		expect(locked(61)).toEqual({ kind: 'locked', minutes: 2 });
		expect(locked(3)).toEqual({ kind: 'locked', minutes: 1 });
		expect(locked()).toEqual({ kind: 'locked', minutes: 15 });
	});

	it('no network, a busy server and anything else each have their own words', () => {
		expect(readSecondStepFailure(refusal(0))).toEqual({ kind: 'network' });
		expect(readSecondStepFailure(refusal(429))).toEqual({ kind: 'rate-limited' });
		expect(readSecondStepFailure(refusal(500))).toEqual({ kind: 'unknown' });
		expect(readSecondStepFailure(new TypeError('x'))).toEqual({ kind: 'unknown' });
	});

	it('the key is read in fours', () => {
		expect(formatSetupKey('JBSWY3DPEHPK3PXP')).toBe('JBSW Y3DP EHPK 3PXP');
		expect(formatSetupKey('')).toBe('');
	});

	it('a recovery code is taken without its dash, in lower case or with spaces; anything else is none', () => {
		for (const typed of ['4F7K-2QXM', '4f7k2qxm', ' 4f7k 2qxm ', '4F7K–2QXM']) {
			expect(normalizeRecoveryCode(typed), typed).toBe('4F7K-2QXM');
		}
		for (const typed of ['', '4F7K', '4F7K-2QXM-1', '4F7K_2QXM', 'κωδικός!']) {
			expect(normalizeRecoveryCode(typed), typed).toBeNull();
		}
	});
});
