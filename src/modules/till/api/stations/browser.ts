import { newUuid } from '$shared/lib/ids';
import {
	ensureTillDeviceKey,
	forgetTillStation,
	moveTillStation,
	readTillDeviceKey,
	readTillStation,
	writeTillStation
} from '$shared/storage/till-station-storage';
import { readTillDeviceFailure } from '$modules/till/api/failure';
import { TILL_BROWSER_STATION_NAME_TRIES } from '$modules/till/config';
import { createTillBrowserStation, findTillStationOfKey } from './endpoints';
import { tillBrowserStationName } from './map';

/**
 * 🔴 D-W62-D6 · EI (114 «Δοκιμάστε ξανά»): the station this browser remembers in one office, READ only — `null` none. The
 * ONE place that reads this browser's station (D-W62-EI: no copy in a page).
 */
export function readTillBrowserStation(officeId: string): string | null {
	return readTillStation(officeId);
}

/** 🔴 D-W63-0A: this browser's device key, READ only (`null` before its first station: nothing is made on opening). */
export function readTillBrowserKey(): string | null {
	return readTillDeviceKey();
}

/**
 * 🔴 D-W62-BB · E1 · EI · D-W63-0A (112's payment, 115's «Στείλτε ξανά» / «Ξανά»): this browser's station in one office — the
 * one it remembers, else a new `BROWSER_CLIENT` with its device key («edoctor web», then «(2)» … while the office holds the
 * name: the server's code `PRINT_STATION_NAME_TAKEN`, never its words), else — the key holds a station there already
 * (`PRINT_STATION_DEVICE_IN_OFFICE`) — that station, found in the office's list by the key; remembered by the office's id
 * alone; `null` when no name was free. The ONE place that writes it (D-W62-EI: no copy in a page).
 */
export async function ensureTillBrowserStation(officeId: string): Promise<string | null> {
	const remembered = readTillStation(officeId);
	if (remembered) return remembered;
	const station = await joinTillOffice(officeId, ensureTillDeviceKey());
	if (station) writeTillStation(officeId, station);
	return station;
}

/**
 * 🔴 D-W62-BB · D-W63-0A: a new `BROWSER_CLIENT` of this browser in one office — «edoctor web», «(2)» … while the name is
 * taken; the station its key holds there already when the server says so; `null` when no name was free.
 */
async function joinTillOffice(officeId: string, deviceKey: string | null): Promise<string | null> {
	for (let attempt = 0; attempt < TILL_BROWSER_STATION_NAME_TRIES; attempt += 1) {
		try {
			return await createTillBrowserStation(
				officeId,
				tillBrowserStationName(attempt),
				newUuid(),
				deviceKey
			);
		} catch (error) {
			const reason = readTillDeviceFailure(error);
			if (reason === 'device-in-office' && deviceKey) {
				return findTillStationOfKey(officeId, deviceKey);
			}
			if (reason !== 'name-taken') throw error;
		}
	}
	return null;
}

/**
 * 🔴 D-W63-23 · D-W62-BI: this browser's station in one office is gone (removed from another device) — forgotten, so the
 * next press that writes makes it again (D-W63-10); the other offices and the key stay.
 */
export function forgetTillBrowserStation(officeId: string) {
	forgetTillStation(officeId);
}

/**
 * 🔴 D-W63-0A · D-W63-23 (125 «Ιατρείο»): this browser's own station now cuts receipts in another office — the memory moves
 * with it (the old office forgotten, the new one remembered); a station that is not the one remembered changes nothing.
 */
export function moveTillBrowserStation(
	fromOfficeId: string,
	toOfficeId: string,
	stationId: string
) {
	moveTillStation(fromOfficeId, toOfficeId, stationId);
}
