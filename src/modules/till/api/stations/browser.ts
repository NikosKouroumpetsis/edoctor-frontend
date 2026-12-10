import { ApiError } from '$shared/lib/http';
import { newUuid } from '$shared/lib/ids';
import { readTillStation, writeTillStation } from '$shared/storage/till-station-storage';
import { TILL_BROWSER_STATION_NAME_TRIES } from '$modules/till/config';
import { createTillBrowserStation } from './endpoints';
import { tillBrowserStationName } from './map';

/** A name the office already holds: the server's own sentence (`VALIDATION_ERROR`, 422), never guessed from a status. */
function isNameTaken(error: unknown): boolean {
	return error instanceof ApiError && error.message.includes('stationName must be unique');
}

/**
 * 🔴 D-W62-D6 · EI (114 «Δοκιμάστε ξανά»): the station this browser remembers in one office, READ only — `null` none. The
 * ONE place that reads this browser's station (D-W62-EI: no copy in a page).
 */
export function readTillBrowserStation(officeId: string): string | null {
	return readTillStation(officeId);
}

/**
 * 🔴 D-W62-BB · E1 · EI (112's payment, 115's «Στείλτε ξανά» / «Ξανά»): this browser's station in one office — the one it
 * remembers, else a new `BROWSER_CLIENT` («edoctor web», then «(2)» … while the office holds the name), remembered by the
 * office's id alone; `null` when no name was free. The ONE place that writes it (D-W62-EI: no copy in a page).
 */
export async function ensureTillBrowserStation(officeId: string): Promise<string | null> {
	const remembered = readTillStation(officeId);
	if (remembered) return remembered;
	for (let attempt = 0; attempt < TILL_BROWSER_STATION_NAME_TRIES; attempt += 1) {
		try {
			const station = await createTillBrowserStation(
				officeId,
				tillBrowserStationName(attempt),
				newUuid()
			);
			if (station) writeTillStation(officeId, station);
			return station;
		} catch (error) {
			if (!isNameTaken(error)) throw error;
		}
	}
	return null;
}
