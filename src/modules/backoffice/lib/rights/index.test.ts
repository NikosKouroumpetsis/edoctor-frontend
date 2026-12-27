import { describe, expect, it } from 'vitest';
import { canManageTeam, canReadAllHistory, canRevoke } from '.';

describe('backoffice/lib/rights (wave 7, the rights of the team)', () => {
	it.each([
		['ADMIN', true, true, true],
		['SEMI_ADMIN', false, true, true],
		['SUPPORT', false, false, false]
	] as const)('%s: team %s, whole history %s, revoke %s', (role, team, history, revoke) => {
		expect(canManageTeam(role)).toBe(team);
		expect(canReadAllHistory(role)).toBe(history);
		expect(canRevoke(role)).toBe(revoke);
	});

	it('🔴 (negative) nobody of the team, or a role this site does not know, has no right at all', () => {
		for (const role of [null, undefined, 'PATIENT', 'DOCTOR', 'admin', ''] as never[]) {
			expect(canManageTeam(role)).toBe(false);
			expect(canReadAllHistory(role)).toBe(false);
			expect(canRevoke(role)).toBe(false);
		}
	});
});
