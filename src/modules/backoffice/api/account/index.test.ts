import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import { forgetStaffSession } from '$modules/backoffice/api/client';
import {
	changeMyStaffPassword,
	confirmMyPhoneReplacement,
	endMyOtherStaffSessions,
	endMyStaffSession,
	mapMyStaffSessions,
	mapRecoveryCodes,
	mapStaffAccount,
	mapStaffPhoneSetup,
	readStaffAccountFailure,
	readStaffLockMinutes,
	renewMyRecoveryCodes,
	startMyPhoneReplacement
} from '.';
import {
	SAMPLE_CODES,
	SAMPLE_SECRET,
	sampleMemberId,
	sampleSessionId,
	sampleTeamServer
} from '$modules/backoffice/api/team/team.sample';

beforeEach(forgetStaffSession);
afterEach(() => vi.unstubAllGlobals());

describe('backoffice::api::account · the answers read field by field (U-65.6)', () => {
	it('who I am: the masked address, the second step, the codes left; what is not told is none', () => {
		expect(
			mapStaffAccount({
				tenantUserId: sampleMemberId(1),
				role: 'ADMIN',
				firstName: ' Ελένη ',
				lastName: '',
				loginEmailMasked: 'e***i@example.gr',
				secondStepSince: '2026-11-03T09:00:00.000Z',
				recoveryCodesLeft: 0
			})
		).toEqual({
			tenantUserId: sampleMemberId(1),
			role: 'ADMIN',
			firstName: 'Ελένη',
			lastName: null,
			maskedEmail: 'e***i@example.gr',
			secondStepSince: Date.parse('2026-11-03T09:00:00.000Z'),
			recoveryCodesLeft: 0
		});
		expect(mapStaffAccount({ tenantUserId: 'x' })).toBeNull();
		expect(mapStaffAccount({ tenantUserId: sampleMemberId(1), role: 'DOCTOR' })).toMatchObject({
			role: null,
			recoveryCodesLeft: null
		});
	});

	it('(negative) a key, an address or a code out of its shape is no answer; the eight codes are all or none', () => {
		const setup = {
			ticket: 't',
			secret: SAMPLE_SECRET,
			otpauthUri: 'otpauth://totp/eDoctor?secret=x'
		};
		expect(mapStaffPhoneSetup(setup)).toEqual(setup);
		expect(mapStaffPhoneSetup({ ...setup, otpauthUri: 'https://example.test' })).toBeNull();
		expect(mapStaffPhoneSetup({ ...setup, secret: '<b>' })).toBeNull();
		expect(mapStaffPhoneSetup({ ...setup, ticket: '' })).toBeNull();
		expect(mapRecoveryCodes({ recoveryCodes: SAMPLE_CODES })).toEqual(SAMPLE_CODES);
		expect(mapRecoveryCodes({ recoveryCodes: SAMPLE_CODES.slice(1) })).toBeNull();
		expect(mapRecoveryCodes({ recoveryCodes: [...SAMPLE_CODES.slice(1), 'x'] })).toBeNull();
		expect(mapMyStaffSessions({})).toBeNull();
	});
});

describe('backoffice::api::account · the calls', () => {
	it('each write is ONE request with the contract’s path and body', async () => {
		const server = sampleTeamServer();
		vi.stubGlobal('fetch', vi.fn(server.fetch));
		await endMyStaffSession(sampleSessionId(2));
		await endMyOtherStaffSessions();
		await changeMyStaffPassword({ currentPassword: 'old one 12345', newPassword: 'new one 12345' });
		const setup = await startMyPhoneReplacement('123456');
		expect(setup.secret).toBe(SAMPLE_SECRET);
		expect(await confirmMyPhoneReplacement(setup.ticket, '654321')).toEqual(SAMPLE_CODES);
		expect(await renewMyRecoveryCodes('4F7K-2QXM')).toEqual(SAMPLE_CODES);
		expect(server.writes().map(({ method, path, body }) => [method, path, body])).toEqual([
			['POST', `/auth/sessions/me/${sampleSessionId(2)}/end`, {}],
			['POST', '/auth/staff/me/sessions/end-others', {}],
			[
				'POST',
				'/auth/staff/me/password',
				{ currentPassword: 'old one 12345', newPassword: 'new one 12345' }
			],
			['POST', '/auth/staff/me/second-step/replace/start', { code: '123456' }],
			[
				'POST',
				'/auth/staff/me/second-step/replace/confirm',
				{ ticket: 'ticket-of-the-new-phone', code: '654321' }
			],
			['POST', '/auth/staff/me/recovery-codes', { code: '4F7K-2QXM' }]
		]);
	});

	it('🔴 only `EC401` ends the session: a wrong password, a wrong code and an old ticket are `401` too', () => {
		const refusal = (status: number, code?: string) =>
			readStaffAccountFailure(new ApiError('Refused', status, '/x', code));
		expect(refusal(401, 'EC401')).toBe('session');
		expect(refusal(401, 'EC412')).toBe('wrong-password');
		expect(refusal(401, 'EC011')).toBe('wrong-code');
		expect(refusal(401, 'EC010')).toBe('stale-ticket');
		expect(refusal(403, 'USER_LOCKED')).toBe('locked');
		expect(refusal(403, 'EC403')).toBe('forbidden');
		// The session renewed itself at the same moment: nothing was cut, another press goes through.
		expect(refusal(403, 'EC015')).toBe('unknown');
		expect(refusal(404)).toBe('gone');
		expect(refusal(422)).toBe('invalid');
		expect(refusal(429)).toBe('rate-limited');
		expect(refusal(0)).toBe('unknown');
	});

	it('how long the lock lasts, in whole minutes; none when the server does not say', () => {
		const locked = (retryAfterSeconds?: number) =>
			readStaffLockMinutes(
				new ApiError(
					'Refused',
					403,
					'/x',
					'USER_LOCKED',
					retryAfterSeconds === undefined ? undefined : { retryAfterSeconds }
				)
			);
		expect(locked(841)).toBe(15);
		expect(locked(20)).toBe(1);
		expect(locked()).toBeNull();
		expect(readStaffLockMinutes(new Error('x'))).toBeNull();
	});
});
