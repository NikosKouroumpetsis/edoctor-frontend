import { browser } from '$app/environment';
import { tillOfficeStorageKey } from '$shared/config/env';
import { isUuid } from '$shared/lib/ids';
import { forgetTillStations } from './till-station-storage';

/** The memory's shape version: a value of another shape is no memory. */
export const TILL_OFFICE_MEMORY_VERSION = 1;

/**
 * 🔴 U-251.3 (3) · U-65.6 · D-W61-B5: a stored memory of the till's office, checked — only a server id (a UUID) of the
 * right version counts; anything else (another shape, a name, a tampered value) is no memory.
 */
export function sanitizeTillOffice(value: unknown): string | null {
	if (!value || typeof value !== 'object') return null;
	const stored = value as Record<string, unknown>;
	if (stored.v !== TILL_OFFICE_MEMORY_VERSION) return null;
	const officeId = stored.officeId;
	return typeof officeId === 'string' && isUuid(officeId) ? officeId : null;
}

/** The office this device's till last opened in (the browser only; nothing on a failure, nothing on the server). */
export function readTillOffice(): string | null {
	if (!browser) return null;
	try {
		const stored = window.localStorage.getItem(tillOfficeStorageKey);
		return stored ? sanitizeTillOffice(JSON.parse(stored)) : null;
	} catch {
		return null;
	}
}

/** 🔴 D-W61-B5: the office chosen on this device — its id alone, the only thing kept; a storage that refuses keeps none. */
export function writeTillOffice(officeId: string) {
	if (!browser || !isUuid(officeId)) return;
	try {
		window.localStorage.setItem(
			tillOfficeStorageKey,
			JSON.stringify({ v: TILL_OFFICE_MEMORY_VERSION, officeId })
		);
	} catch {
		return;
	}
}

/**
 * A sign-out: the device forgets the till's office with the account (the doctor mode's memory's way, D-W51-19) — and 🔴
 * D-W62-BB this browser's stations of the till with it.
 */
export function forgetTillOffice() {
	if (!browser) return;
	forgetTillStations();
	try {
		window.localStorage.removeItem(tillOfficeStorageKey);
	} catch {
		return;
	}
}
