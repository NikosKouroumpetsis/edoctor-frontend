import { describe, expect, it } from 'vitest';
import { isStaffPasswordTooShort, isStaffPath, readStaffInvitationToken, readStaffNext } from '.';

describe('modules/auth lib/staff (wave 7.1, screen 140)', () => {
	it('the backoffice is its home and what is under it, in either language', () => {
		for (const path of [
			'/backoffice',
			'/backoffice/team?x=1',
			'/en/backoffice',
			'/en/backoffice/history#a'
		]) {
			expect(isStaffPath(path), path).toBe(true);
		}
		for (const path of ['/', '/backoffices', '/doctors/backoffice', '/login?next=/backoffice']) {
			expect(isStaffPath(path), path).toBe(false);
		}
	});

	it('a member goes back only inside the backoffice of this site', () => {
		expect(readStaffNext('/backoffice/team')).toBe('/backoffice/team');
		for (const next of [
			null,
			'',
			'/favorites',
			'https://evil.example/backoffice',
			'//evil.example/backoffice',
			'/backoffice/../favorites'
		]) {
			expect(readStaffNext(next), String(next)).toBeNull();
		}
	});

	it('🔴 U-65.6: a token only in the shape the server writes', () => {
		expect(readStaffInvitationToken('#AbCdEfGh_-123456')).toBe('AbCdEfGh_-123456');
		for (const hash of [
			'',
			'#',
			'#short',
			'#AbCdEfGh_-1234567',
			'#AbCdEfGh/-123456',
			'#<script>12345678'
		]) {
			expect(readStaffInvitationToken(hash), hash).toBeNull();
		}
	});

	it('12 characters are enough, of any kind', () => {
		expect(isStaffPasswordTooShort('a'.repeat(11))).toBe(true);
		expect(isStaffPasswordTooShort('a'.repeat(12))).toBe(false);
	});
});
