import { afterEach, describe, expect, it, vi } from 'vitest';
import { staffActivityStorageKey, staffRenewalStorageKey } from '$shared/config/env';
import {
	forgetStaffActivity,
	forgetStaffRenewal,
	readStaffActivity,
	readStaffActivityEvent,
	readStaffRenewal,
	sanitizeStaffInstant,
	writeStaffActivity,
	writeStaffRenewal
} from './staff-session-storage';

const NOW = Date.parse('2026-12-26T08:00:00Z');

afterEach(() => {
	window.localStorage.clear();
	vi.restoreAllMocks();
});

describe('the two instants of the team’s session (wave 7.1, screen 141)', () => {
	it.each([
		[
			'the last movement',
			staffActivityStorageKey,
			readStaffActivity,
			writeStaffActivity,
			forgetStaffActivity
		],
		[
			'the last renewal',
			staffRenewalStorageKey,
			readStaffRenewal,
			writeStaffRenewal,
			forgetStaffRenewal
		]
	] as const)(
		'%s: one instant and its version alone, under its own env-scoped key; the end of the session forgets it',
		(_name, key, read, write, forget) => {
			expect(read(NOW)).toBeNull();
			write(NOW);
			expect(key).toMatch(/^edoctor\.[a-z]+\.staff-(?:activity|renewal)\.v1$/u);
			expect(JSON.parse(window.localStorage.getItem(key) ?? 'null')).toEqual({ v: 1, at: NOW });
			expect(window.localStorage).toHaveLength(1);
			expect(read(NOW + 60_000)).toBe(NOW);
			forget();
			expect(window.localStorage.getItem(key)).toBeNull();
		}
	);

	it('🔴 U-65.6 (negative): anything not written here is no instant — a word, another version, a fraction, the future', () => {
		for (const value of [
			null,
			NOW,
			{ at: NOW },
			{ v: 2, at: NOW },
			{ v: 1, at: `${NOW}` },
			{ v: 1, at: NOW + 0.5 },
			{ v: 1, at: 0 },
			{ v: 1, at: NOW + 3_600_000 }
		]) {
			expect(sanitizeStaffInstant(value, NOW), JSON.stringify(value)).toBeNull();
		}
		window.localStorage.setItem(staffActivityStorageKey, '<script>');
		expect(readStaffActivity(NOW)).toBeNull();
	});

	it('🔴 m2: another tab’s movement is read from its event; a memory it emptied, or another key, is no movement', () => {
		const event = (key: string, newValue: string | null) =>
			readStaffActivityEvent(new StorageEvent('storage', { key, newValue }), NOW);
		expect(event(staffActivityStorageKey, JSON.stringify({ v: 1, at: NOW - 5 }))).toBe(NOW - 5);
		expect(event(staffActivityStorageKey, null)).toBeNull();
		expect(event(staffActivityStorageKey, 'x')).toBeNull();
		expect(event(staffRenewalStorageKey, JSON.stringify({ v: 1, at: NOW }))).toBeNull();
	});

	it('(negative) a storage that refuses keeps nothing and throws nothing', () => {
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('QuotaExceededError');
		});
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('SecurityError');
		});
		expect(() => writeStaffActivity(NOW)).not.toThrow();
		expect(readStaffActivity(NOW)).toBeNull();
		expect(readStaffRenewal(NOW)).toBeNull();
	});
});
