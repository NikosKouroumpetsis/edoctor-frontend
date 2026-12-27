import { describe, expect, it } from 'vitest';
import { ApiError } from '$shared/lib/http';
import { mapStaffRegistrationAccount, readStaffRegistrationFailure } from '.';

/* Wave 7.2 · screen 150: what a lookup may answer. Made-up accounts only. */

const ID = '0193f000-0000-7000-8000-00000000000a';
const DOCTOR = '0193d000-0000-7000-8000-00000000000a';

describe('the account of a lookup', () => {
	it('an account without a doctor, and one with a sign-up or a doctor already', () => {
		expect(
			mapStaffRegistrationAccount({
				tenantUserId: ID,
				name: ' Νίκος Αλεξίου ',
				doctorId: null,
				state: 'no-doctor'
			})
		).toEqual({ tenantUserId: ID, name: 'Νίκος Αλεξίου', doctorId: null, state: 'no-doctor' });
		expect(
			mapStaffRegistrationAccount({
				tenantUserId: ID,
				name: '',
				doctorId: DOCTOR,
				state: 'in-progress'
			})
		).toEqual({ tenantUserId: ID, name: null, doctorId: DOCTOR, state: 'in-progress' });
	});

	it('an answer that names no account, an unknown state, or a doctor with no id is none', () => {
		for (const view of [
			null,
			[],
			{},
			{ tenantUserId: 'x', doctorId: null, state: 'no-doctor' },
			{ tenantUserId: ID, doctorId: null, state: 'other' },
			{ tenantUserId: ID, doctorId: null, state: 'completed' },
			{ tenantUserId: ID, doctorId: '../team', state: 'in-progress' }
		]) {
			expect(mapStaffRegistrationAccount(view)).toBeNull();
		}
	});

	it('the refusals, by their status and the server’s code', () => {
		const reason = (status: number, message = 'x') =>
			readStaffRegistrationFailure(new ApiError(message, status, '/x'));
		expect(reason(404)).toBe('missing');
		expect(reason(422)).toBe('invalid');
		expect(reason(403, 'ON_BEHALF_NOT_ALLOWED')).toBe('forbidden');
		expect(reason(403, 'Doctor registration is locked')).toBe('locked');
		expect(reason(409, 'ACCOUNT_BANNED')).toBe('banned');
		expect(reason(429)).toBe('rate-limited');
		expect(reason(0)).toBe('unknown');
	});
});
