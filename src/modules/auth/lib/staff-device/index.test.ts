import { afterEach, describe, expect, it, vi } from 'vitest';
import { staffDeviceStorageKey } from '$shared/config/env';
import { forgetStaffDevice, isStaffDevice, rememberStaffDevice } from '.';

afterEach(() => {
	vi.restoreAllMocks();
	window.localStorage.clear();
});

describe('modules/auth lib/staff-device (wave 7.1, screen 140)', () => {
	it('keeps a mark alone, never who; a sign-out forgets it', () => {
		expect(isStaffDevice()).toBe(false);
		rememberStaffDevice();
		expect(isStaffDevice()).toBe(true);
		expect(window.localStorage.getItem(staffDeviceStorageKey)).toBe('1');
		forgetStaffDevice();
		expect(isStaffDevice()).toBe(false);
	});

	it('(negative) anything else under the key, or no storage at all, is no mark', () => {
		window.localStorage.setItem(staffDeviceStorageKey, '{"role":"ADMIN"}');
		expect(isStaffDevice()).toBe(false);
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('blocked');
		});
		expect(isStaffDevice()).toBe(false);
	});
});
