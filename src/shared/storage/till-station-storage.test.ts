import { afterEach, describe, expect, it, vi } from 'vitest';
import { tillStationStorageKey } from '$shared/config/env';
import { forgetTillOffice, writeTillOffice } from './till-office-storage';
import {
	forgetTillStations,
	readTillStation,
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
