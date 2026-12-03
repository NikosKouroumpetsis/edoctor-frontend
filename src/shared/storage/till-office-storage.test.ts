import { afterEach, describe, expect, it, vi } from 'vitest';
import { tillOfficeStorageKey } from '$shared/config/env';
import {
	forgetTillOffice,
	readTillOffice,
	sanitizeTillOffice,
	writeTillOffice
} from './till-office-storage';

const OFFICE = '0199a0d0-0000-7000-8000-0000000000b1';

afterEach(() => {
	window.localStorage.clear();
	vi.restoreAllMocks();
});

describe('🔴 U-251.3 (3) · D-W61-B5: the office this device’s till opens in (wave 6.1, screen 96)', () => {
	it('keeps the office’s id and its version alone, under its own env-scoped key; a sign-out forgets it', () => {
		writeTillOffice(OFFICE);
		expect(tillOfficeStorageKey).toMatch(/^edoctor\.[a-z]+\.till-office\.v1$/u);
		expect(JSON.parse(window.localStorage.getItem(tillOfficeStorageKey) ?? 'null')).toEqual({
			v: 1,
			officeId: OFFICE
		});
		expect(readTillOffice()).toBe(OFFICE);
		forgetTillOffice();
		expect(readTillOffice()).toBeNull();
		expect(window.localStorage.getItem(tillOfficeStorageKey)).toBeNull();
	});

	it('U-65.6 (negative): a value not written here is no memory — another version, a name, markup, no id', () => {
		for (const value of [
			'<script>',
			OFFICE,
			JSON.stringify({ v: 2, officeId: OFFICE }),
			JSON.stringify({ v: 1, officeId: 'Κηφισίας 120' }),
			JSON.stringify({ v: 1, officeId: `${OFFICE}<img src=x onerror=alert(1)>` }),
			JSON.stringify({ v: 1 }),
			JSON.stringify([OFFICE])
		]) {
			window.localStorage.setItem(tillOfficeStorageKey, value);
			expect(readTillOffice(), value).toBeNull();
		}
		expect(sanitizeTillOffice(null)).toBeNull();
		expect(sanitizeTillOffice({ v: 1, officeId: 7 })).toBeNull();
	});

	it('(negative) nothing but a server id is ever written', () => {
		writeTillOffice('Κηφισίας 120');
		writeTillOffice('');
		expect(window.localStorage.getItem(tillOfficeStorageKey)).toBeNull();
	});

	it('(negative) a storage that refuses keeps nothing and throws nothing', () => {
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('QuotaExceededError');
		});
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('SecurityError');
		});
		expect(() => writeTillOffice(OFFICE)).not.toThrow();
		expect(readTillOffice()).toBeNull();
	});
});
