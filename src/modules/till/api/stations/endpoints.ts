import { httpSessionGet, httpSessionPost } from '$shared/lib/http';
import { mapTillStationId, mapTillStationOfKey, toTillBrowserStationBody } from './map';
import type { TillStationView, TillStationsView } from './types';

export const TILL_STATIONS_PATH = '/erp-print-station/office/stations';

/**
 * 🔴 D-W62-BB (screen 112): this browser becomes a station of the till in one office, with its first payment there (never on
 * opening) — 🔴 D-W63-0A with its device key when it keeps one; the new station's id, or `null` for an answer that is none.
 */
export async function createTillBrowserStation(
	officeId: string,
	stationName: string,
	claimCode: string,
	deviceKey: string | null = null
): Promise<string | null> {
	return mapTillStationId(
		await httpSessionPost<TillStationView>(TILL_STATIONS_PATH, {
			body: toTillBrowserStationBody(officeId, stationName, claimCode, deviceKey)
		})
	);
}

/**
 * 🔴 D-W63-0A (`w63-b2` §3): the station this browser's device key already holds in one office (the server's 409
 * `PRINT_STATION_DEVICE_IN_OFFICE`), read from the office's list — its id, or `null` none.
 */
export async function findTillStationOfKey(
	officeId: string,
	deviceKey: string
): Promise<string | null> {
	return mapTillStationOfKey(
		await httpSessionGet<TillStationsView>(TILL_STATIONS_PATH, { params: { officeId } }),
		deviceKey
	);
}
