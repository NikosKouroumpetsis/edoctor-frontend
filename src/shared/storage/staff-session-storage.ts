import { browser } from '$app/env';
import { staffActivityStorageKey, staffRenewalStorageKey } from '$shared/config/env';

/** The memory's shape version: a value of another shape is no memory. */
export const STAFF_INSTANT_MEMORY_VERSION = 1;

// How far ahead of this clock an instant may stand (another tab wrote it a moment ago); further is no instant of ours.
const FUTURE_TOLERANCE_MS = 5_000;

/** 🔴 U-65.6: a stored instant, checked — a whole number of the right version, never one of the future. */
export function sanitizeStaffInstant(value: unknown, now: number): number | null {
	if (!value || typeof value !== 'object') return null;
	const { v, at } = value as Record<string, unknown>;
	if (v !== STAFF_INSTANT_MEMORY_VERSION) return null;
	return typeof at === 'number' && Number.isInteger(at) && at > 0 && at <= now + FUTURE_TOLERANCE_MS
		? at
		: null;
}

/** The instant a stored text holds; none for no text or one not written here. */
function parseInstant(text: string | null, now: number): number | null {
	if (!text) return null;
	try {
		return sanitizeStaffInstant(JSON.parse(text), now);
	} catch {
		return null;
	}
}

function readInstant(key: string, now: number): number | null {
	if (!browser) return null;
	try {
		return parseInstant(window.localStorage.getItem(key), now);
	} catch {
		return null;
	}
}

function writeInstant(key: string, at: number) {
	if (!browser) return;
	try {
		window.localStorage.setItem(key, JSON.stringify({ v: STAFF_INSTANT_MEMORY_VERSION, at }));
	} catch {
		return;
	}
}

function forgetInstant(key: string) {
	if (!browser) return;
	try {
		window.localStorage.removeItem(key);
	} catch {
		return;
	}
}

/** When somebody last moved in a backoffice tab of this browser; none on a failure (the tab's own memory goes on). */
export const readStaffActivity = (now: number) => readInstant(staffActivityStorageKey, now);

/** Somebody moved here now: the other tabs learn it (`storage`), and one keeps the other alive. */
export const writeStaffActivity = (at: number) => writeInstant(staffActivityStorageKey, at);

/** The session ended: no instant of it stays. */
export const forgetStaffActivity = () => forgetInstant(staffActivityStorageKey);

/**
 * The movement another tab wrote, as its own event carries it: by the time it is heard the memory may already be empty. A
 * memory that was emptied (that tab's session ended) is no movement and says nothing about this one.
 */
export function readStaffActivityEvent(event: StorageEvent, now: number): number | null {
	return event.key === staffActivityStorageKey ? parseInstant(event.newValue, now) : null;
}

/** When the session of the team was last given new cookies in this browser, by any tab, before or after a reload. */
export const readStaffRenewal = (now: number) => readInstant(staffRenewalStorageKey, now);
export const writeStaffRenewal = (at: number) => writeInstant(staffRenewalStorageKey, at);
export const forgetStaffRenewal = () => forgetInstant(staffRenewalStorageKey);
