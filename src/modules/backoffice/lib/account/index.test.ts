import { describe, expect, it } from 'vitest';
import type { StaffSessionFacts } from '$modules/backoffice/api/account';
import { SAMPLE_TEAM_NOW } from '$modules/backoffice/api/team/team.sample';
import {
	buildStaffDeviceRows,
	readRecoveryCode,
	recoveryCodesLine,
	staffAccountFailureWords,
	staffDeviceName,
	staffPasswordProblems
} from '.';

const device = (patch: Partial<StaffSessionFacts> = {}): StaffSessionFacts => ({
	sessionId: 'x',
	current: false,
	lastActiveAt: Date.parse('2026-12-25T19:40:00.000Z'),
	system: 'IOS',
	browser: 'SAFARI',
	...patch
});

describe('backoffice::lib::account · the devices', () => {
	it('«Chrome σε Mac · τώρα» for this one, the last moment for another', () => {
		const rows = buildStaffDeviceRows(
			[device({ current: true, system: 'MACOS', browser: 'CHROME' }), device()],
			SAMPLE_TEAM_NOW,
			'el'
		);
		expect(rows.map((row) => row.line)).toEqual([
			'Chrome σε Mac · τώρα',
			'Safari σε iPhone · χθες στις 21:40'
		]);
	});

	it('one half known says that half, none known is «Άγνωστη συσκευή», no moment leaves the name alone', () => {
		expect(staffDeviceName({ system: 'WINDOWS', browser: 'OTHER' }, 'el')).toBe('Windows');
		expect(staffDeviceName({ system: 'OTHER', browser: 'EDGE' }, 'el')).toBe('Edge');
		expect(staffDeviceName({ system: 'OTHER', browser: null }, 'el')).toBe('Άγνωστη συσκευή');
		const [row] = buildStaffDeviceRows([device({ lastActiveAt: null })], SAMPLE_TEAM_NOW, 'el');
		expect(row.line).toBe('Safari σε iPhone');
	});
});

describe('backoffice::lib::account · the codes and the password', () => {
	it('how many codes of need are left', () => {
		expect(recoveryCodesLine(8, 'el')).toBe('Σας μένουν 8 από τους 8');
		expect(recoveryCodesLine(1, 'el')).toBe('Σας μένει 1 από τους 8');
		expect(recoveryCodesLine(0, 'el')).toBe('Τους χρησιμοποιήσατε όλους. Φτιάξτε καινούργιους.');
		expect(recoveryCodesLine(null, 'el')).toBeNull();
	});

	it('a code of need however it was typed; one that is not whole is none', () => {
		expect(readRecoveryCode(' 4f7k 2qxm ')).toBe('4F7K-2QXM');
		expect(readRecoveryCode('4F7K-2QXM')).toBe('4F7K-2QXM');
		expect(readRecoveryCode('4F7K-2QX')).toBeNull();
		expect(readRecoveryCode('')).toBeNull();
	});

	it('the password’s own checks before any request', () => {
		expect(staffPasswordProblems({ current: '', next: 'short' }, 'el')).toEqual({
			current: 'Γράψτε τον τωρινό κωδικό.',
			next: 'Χρειάζονται τουλάχιστον 12 χαρακτήρες.'
		});
		expect(
			staffPasswordProblems({ current: 'made up 12345', next: 'made up 12345' }, 'el').next
		).toBe('Γράψτε έναν κωδικό διαφορετικό από τον τωρινό.');
		expect(
			staffPasswordProblems({ current: 'made up 12345', next: 'another 12345' }, 'el')
		).toEqual({});
	});

	it('which code was wrong, how long the lock lasts, and no words for the session', () => {
		const words = (
			failure: Parameters<typeof staffAccountFailureWords>[0],
			minutes: number | null = null,
			means?: 'phone' | 'recovery'
		) => staffAccountFailureWords(failure, { minutes, means }, 'el');
		expect(words('wrong-code', null, 'phone')).toMatch(/Περιμένετε να αλλάξει/u);
		expect(words('wrong-code', null, 'recovery')).toMatch(/έχει ήδη χρησιμοποιηθεί/u);
		expect(words('locked', 12)).toBe('Πολλές λάθος προσπάθειες. Δοκιμάστε ξανά σε 12 λεπτά.');
		expect(words('locked', 1)).toBe('Πολλές λάθος προσπάθειες. Δοκιμάστε ξανά σε 1 λεπτό.');
		expect(words('locked')).toBe('Πολλές λάθος προσπάθειες. Δοκιμάστε ξανά σε 15 λεπτά.');
		expect(words('session')).toBeNull();
	});
});
