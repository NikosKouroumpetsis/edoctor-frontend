import { afterEach, describe, expect, it, vi } from 'vitest';
import { tillStationStorageKey } from '$shared/config/env';
import { forgetTillOffice, writeTillOffice } from './till-office-storage';
import {
	ensureTillDeviceKey,
	forgetTillStation,
	forgetTillStations,
	moveTillStation,
	readTillDeviceKey,
	readTillStation,
	sanitizeTillDeviceKey,
	sanitizeTillStations,
	writeTillStation
} from './till-station-storage';

const OFFICE = '0199a0d0-0000-7000-8000-0000000000b1';
const OTHER = '0199a0d0-0000-7000-8000-0000000000b2';
const STATION = '0199a0d0-0000-7000-8000-0000000000e1';
const SECOND = '0199a0d0-0000-7000-8000-0000000000e2';

afterEach(() => {
	window.localStorage.clear();
	vi.restoreAllMocks();
});

describe('🔴 D-W62-BB: this browser’s station of the till, by office (wave 6.2, screen 112)', () => {
	it('keeps the two ids and its version alone, per office, under its own env-scoped key; a sign-out forgets it with the office', () => {
		expect(readTillStation(OFFICE)).toBeNull();
		writeTillStation(OFFICE, STATION);
		writeTillStation(OTHER, SECOND);
		expect(tillStationStorageKey).toMatch(/^edoctor\.[a-z]+\.till-station\.v1$/u);
		expect(JSON.parse(window.localStorage.getItem(tillStationStorageKey) ?? 'null')).toEqual({
			v: 1,
			stations: { [OFFICE]: STATION, [OTHER]: SECOND }
		});
		expect(readTillStation(OFFICE)).toBe(STATION);
		expect(readTillStation(OTHER)).toBe(SECOND);
		writeTillOffice(OFFICE);
		forgetTillOffice();
		expect(readTillStation(OFFICE)).toBeNull();
		expect(window.localStorage.getItem(tillStationStorageKey)).toBeNull();
		writeTillStation(OFFICE, STATION);
		forgetTillStations();
		expect(window.localStorage.getItem(tillStationStorageKey)).toBeNull();
	});

	it('U-65.6 (negative): a value not written here is no memory — another version, a name, markup, a list, an id that is none', () => {
		for (const value of [
			'<script>',
			STATION,
			JSON.stringify({ v: 2, stations: { [OFFICE]: STATION } }),
			JSON.stringify({ v: 1, stations: { [OFFICE]: 'Υπολογιστής ρεσεψιόν' } }),
			JSON.stringify({ v: 1, stations: { 'Κηφισίας 120': STATION } }),
			JSON.stringify({ v: 1, stations: { [OFFICE]: `${STATION}<img src=x onerror=alert(1)>` } }),
			JSON.stringify({ v: 1, stations: [STATION] }),
			JSON.stringify({ v: 1 })
		]) {
			window.localStorage.setItem(tillStationStorageKey, value);
			expect(readTillStation(OFFICE), value).toBeNull();
		}
		expect(sanitizeTillStations(null)).toEqual({});
		const many = Object.fromEntries(
			Array.from({ length: 51 }, (_, index) => [
				`0199a0d0-0000-7000-8000-${String(index).padStart(12, '0')}`,
				STATION
			])
		);
		expect(sanitizeTillStations({ v: 1, stations: many })).toEqual({});
	});

	it('(negative) nothing but two server ids is ever written; a storage that refuses keeps nothing and throws nothing', () => {
		writeTillStation(OFFICE, 'edoctor web');
		writeTillStation('Κηφισίας 120', STATION);
		expect(window.localStorage.getItem(tillStationStorageKey)).toBeNull();
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('QuotaExceededError');
		});
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('SecurityError');
		});
		expect(() => writeTillStation(OFFICE, STATION)).not.toThrow();
		expect(readTillStation(OFFICE)).toBeNull();
	});
});

describe('🔴 D-W63-0A · D-W63-23: this browser’s device key and one office forgotten or moved (wave 6.3, card w63-w2)', () => {
	it('D-W63-0A: no key before its first station (nothing made on opening); then ONE random key, kept with the stations, gone at a sign-out', () => {
		expect(readTillDeviceKey()).toBeNull();
		expect(window.localStorage.getItem(tillStationStorageKey)).toBeNull();
		const key = ensureTillDeviceKey();
		expect(key).toMatch(/^[a-z0-9-]{6,64}$/u);
		expect(ensureTillDeviceKey()).toBe(key);
		expect(readTillDeviceKey()).toBe(key);
		writeTillStation(OFFICE, STATION);
		expect(JSON.parse(window.localStorage.getItem(tillStationStorageKey) ?? 'null')).toEqual({
			v: 1,
			stations: { [OFFICE]: STATION },
			key
		});
		writeTillOffice(OFFICE);
		forgetTillOffice();
		expect(readTillDeviceKey()).toBeNull();
		expect(window.localStorage.getItem(tillStationStorageKey)).toBeNull();
		expect(ensureTillDeviceKey()).not.toBe(key);
	});

	it('D-W63-23: ONE office forgotten — the others and the key stay; the last one without a key leaves no memory', () => {
		const key = ensureTillDeviceKey();
		writeTillStation(OFFICE, STATION);
		writeTillStation(OTHER, SECOND);
		forgetTillStation(OFFICE);
		expect(readTillStation(OFFICE)).toBeNull();
		expect(readTillStation(OTHER)).toBe(SECOND);
		expect(readTillDeviceKey()).toBe(key);
		forgetTillStations();
		writeTillStation(OFFICE, STATION);
		forgetTillStation(OFFICE);
		expect(window.localStorage.getItem(tillStationStorageKey)).toBeNull();
	});

	it('D-W63-0A · D-W63-23: its own station moved to another office — the old office forgotten, the new one remembered; another station changes nothing', () => {
		writeTillStation(OFFICE, STATION);
		moveTillStation(OFFICE, OTHER, SECOND);
		expect(readTillStation(OFFICE)).toBe(STATION);
		expect(readTillStation(OTHER)).toBeNull();
		moveTillStation(OFFICE, OTHER, STATION);
		expect(readTillStation(OFFICE)).toBeNull();
		expect(readTillStation(OTHER)).toBe(STATION);
		moveTillStation('Κηφισίας 120', OFFICE, STATION);
		expect(readTillStation(OFFICE)).toBeNull();
	});

	it('U-65.6 (negative): a key not written here is none — another version, markup, upper case, too short, too long, not a text', () => {
		for (const key of ['<script>', 'ABCDEF-1234', 'abc', 'a'.repeat(65), 'abc def 123', 42, null]) {
			expect(sanitizeTillDeviceKey({ v: 1, stations: {}, key }), String(key)).toBeNull();
		}
		expect(sanitizeTillDeviceKey({ v: 2, stations: {}, key: 'abcdef-1234' })).toBeNull();
		expect(sanitizeTillDeviceKey({ v: 1, stations: {}, key: 'abcdef-1234' })).toBe('abcdef-1234');
		window.localStorage.setItem(
			tillStationStorageKey,
			JSON.stringify({ v: 1, stations: { [OFFICE]: STATION }, key: '<img src=x onerror=alert(1)>' })
		);
		expect(readTillDeviceKey()).toBeNull();
		expect(readTillStation(OFFICE)).toBe(STATION);
	});

	it('(negative) a storage that refuses keeps no key and throws nothing', () => {
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('QuotaExceededError');
		});
		expect(ensureTillDeviceKey()).toBeNull();
		expect(() => forgetTillStation(OFFICE)).not.toThrow();
		expect(() => moveTillStation(OFFICE, OTHER, STATION)).not.toThrow();
	});
});
