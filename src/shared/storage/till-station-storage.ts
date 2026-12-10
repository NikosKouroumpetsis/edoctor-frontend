import { browser } from '$app/environment';
import { tillStationStorageKey } from '$shared/config/env';
import { isUuid } from '$shared/lib/ids';

/** The memory's shape version: a value of another shape is no memory. */
export const TILL_STATION_MEMORY_VERSION = 1;

// The offices one browser keeps a station for; more is a tampered value, read as none.
const MAX_OFFICES = 50;

type TillStations = Record<string, string>;

/**
 * 🔴 D-W62-BB · U-65.6: a stored memory of this browser's stations, checked — only pairs of server ids (UUIDs), office ⇒
 * station, of the right version count; anything else (another shape, a name, a tampered value) is no memory.
 */
export function sanitizeTillStations(value: unknown): TillStations {
	if (!value || typeof value !== 'object') return {};
	const stored = value as Record<string, unknown>;
	if (stored.v !== TILL_STATION_MEMORY_VERSION) return {};
	const stations = stored.stations;
	if (!stations || typeof stations !== 'object' || Array.isArray(stations)) return {};
	const entries = Object.entries(stations as Record<string, unknown>);
	if (entries.length > MAX_OFFICES) return {};
	return Object.fromEntries(
		entries.filter(
			(entry): entry is [string, string] =>
				isUuid(entry[0]) && typeof entry[1] === 'string' && isUuid(entry[1])
		)
	);
}

/** Every station this browser remembers (the browser only; none on a failure). */
function readAll(): TillStations {
	if (!browser) return {};
	try {
		const stored = window.localStorage.getItem(tillStationStorageKey);
		return stored ? sanitizeTillStations(JSON.parse(stored)) : {};
	} catch {
		return {};
	}
}

/** 🔴 D-W62-BB: this browser's station in one office, or none (nothing on the server, nothing read on opening). */
export function readTillStation(officeId: string): string | null {
	if (!isUuid(officeId)) return null;
	return readAll()[officeId] ?? null;
}

/** 🔴 D-W62-BB: the station this browser became in one office with its first payment — the two ids alone. */
export function writeTillStation(officeId: string, stationId: string) {
	if (!browser || !isUuid(officeId) || !isUuid(stationId)) return;
	const stations = { ...readAll(), [officeId]: stationId };
	if (Object.keys(stations).length > MAX_OFFICES) return;
	try {
		window.localStorage.setItem(
			tillStationStorageKey,
			JSON.stringify({ v: TILL_STATION_MEMORY_VERSION, stations })
		);
	} catch {
		return;
	}
}

/** A sign-out: the browser forgets its stations with the account (the till's office's way, D-W61-B5). */
export function forgetTillStations() {
	if (!browser) return;
	try {
		window.localStorage.removeItem(tillStationStorageKey);
	} catch {
		return;
	}
}
