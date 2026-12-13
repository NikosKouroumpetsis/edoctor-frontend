import { browser } from '$app/environment';
import { tillStationStorageKey } from '$shared/config/env';
import { isUuid, newUuid } from '$shared/lib/ids';

/** The memory's shape version: a value of another shape is no memory. */
export const TILL_STATION_MEMORY_VERSION = 1;

// The offices one browser keeps a station for; more is a tampered value, read as none.
const MAX_OFFICES = 50;
// 🔴 D-W63-0A: the browser's device key as the server takes it (`PRINT_STATION_DEVICE_KEY_PATTERN`, `w63-b2` §3).
const DEVICE_KEY = /^[a-z0-9-]{6,64}$/u;

type TillStations = Record<string, string>;
type TillStationMemory = { stations: TillStations; key: string | null };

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

/**
 * 🔴 D-W63-0A · U-65.6: the device key kept with the stations, checked — only the server's own pattern of the right
 * version counts; anything else (another shape, markup, a longer text) is none.
 */
export function sanitizeTillDeviceKey(value: unknown): string | null {
	if (!value || typeof value !== 'object') return null;
	const stored = value as Record<string, unknown>;
	if (stored.v !== TILL_STATION_MEMORY_VERSION) return null;
	return typeof stored.key === 'string' && DEVICE_KEY.test(stored.key) ? stored.key : null;
}

/** Every station this browser remembers and its device key (the browser only; none on a failure). */
function readMemory(): TillStationMemory {
	if (!browser) return { stations: {}, key: null };
	try {
		const stored = window.localStorage.getItem(tillStationStorageKey);
		if (!stored) return { stations: {}, key: null };
		const value: unknown = JSON.parse(stored);
		return { stations: sanitizeTillStations(value), key: sanitizeTillDeviceKey(value) };
	} catch {
		return { stations: {}, key: null };
	}
}

/** The memory as one value — the stations and the key together, or nothing when both are gone. */
function writeMemory(memory: TillStationMemory) {
	if (!browser || Object.keys(memory.stations).length > MAX_OFFICES) return;
	try {
		if (Object.keys(memory.stations).length === 0 && !memory.key) {
			window.localStorage.removeItem(tillStationStorageKey);
			return;
		}
		window.localStorage.setItem(
			tillStationStorageKey,
			JSON.stringify({
				v: TILL_STATION_MEMORY_VERSION,
				stations: memory.stations,
				...(memory.key ? { key: memory.key } : {})
			})
		);
	} catch {
		return;
	}
}

/** 🔴 D-W62-BB: this browser's station in one office, or none (nothing on the server, nothing read on opening). */
export function readTillStation(officeId: string): string | null {
	if (!isUuid(officeId)) return null;
	return readMemory().stations[officeId] ?? null;
}

/** 🔴 D-W62-BB: the station this browser became in one office with its first payment — the two ids alone. */
export function writeTillStation(officeId: string, stationId: string) {
	if (!browser || !isUuid(officeId) || !isUuid(stationId)) return;
	const memory = readMemory();
	writeMemory({ ...memory, stations: { ...memory.stations, [officeId]: stationId } });
}

/** 🔴 D-W63-23: this browser forgets its station in ONE office (the others and the key stay). */
export function forgetTillStation(officeId: string) {
	if (!browser || !isUuid(officeId)) return;
	const memory = readMemory();
	if (!(officeId in memory.stations)) return;
	const stations = { ...memory.stations };
	delete stations[officeId];
	writeMemory({ ...memory, stations });
}

/**
 * 🔴 D-W63-0A · D-W63-23: this browser's own station moved to another office (125) — the old office forgotten, the new one
 * remembered with the same station; nothing changes for a station that is not the one remembered in the old office.
 */
export function moveTillStation(fromOfficeId: string, toOfficeId: string, stationId: string) {
	if (!browser || !isUuid(fromOfficeId) || !isUuid(toOfficeId) || !isUuid(stationId)) return;
	const memory = readMemory();
	if (memory.stations[fromOfficeId] !== stationId) return;
	const stations = { ...memory.stations, [toOfficeId]: stationId };
	delete stations[fromOfficeId];
	writeMemory({ ...memory, stations });
}

/** 🔴 D-W63-0A: this browser's device key, READ only — `null` before its first station (nothing is made on opening). */
export function readTillDeviceKey(): string | null {
	return readMemory().key;
}

/**
 * 🔴 D-W63-0A: this browser's device key for a station it is about to become — the one it keeps, else a new random one
 * (no credential: a v4 UUID, nothing of the person or of the computer), kept with the stations; `null` in a storage that
 * refuses it (the station is made without one).
 */
export function ensureTillDeviceKey(): string | null {
	if (!browser) return null;
	const memory = readMemory();
	if (memory.key) return memory.key;
	const key = newUuid().toLowerCase();
	writeMemory({ ...memory, key });
	return readMemory().key;
}

/** A sign-out: the browser forgets its stations and its device key with the account (the till's office's way, D-W61-B5). */
export function forgetTillStations() {
	if (!browser) return;
	try {
		window.localStorage.removeItem(tillStationStorageKey);
	} catch {
		return;
	}
}
