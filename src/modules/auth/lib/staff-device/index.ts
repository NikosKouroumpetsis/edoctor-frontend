import { browser } from '$app/env';
import { staffDeviceStorageKey } from '$shared/config/env';

const MARK = '1';

/**
 * Screen 140: whether a member of the team signed in on this browser and has not signed out. It opens nothing — the server
 * alone says who is of the team. It only says whether `GET /auth/staff/me` goes before everything else, so a patient's and
 * a doctor's page load ask exactly what they asked before.
 */
export function isStaffDevice(): boolean {
	if (!browser) return false;
	try {
		return window.localStorage.getItem(staffDeviceStorageKey) === MARK;
	} catch {
		return false;
	}
}

export function rememberStaffDevice() {
	if (!browser) return;
	try {
		window.localStorage.setItem(staffDeviceStorageKey, MARK);
	} catch {
		return;
	}
}

/** A sign-out, or an answer that the account is not of the team: the browser forgets. */
export function forgetStaffDevice() {
	if (!browser) return;
	try {
		window.localStorage.removeItem(staffDeviceStorageKey);
	} catch {
		return;
	}
}
