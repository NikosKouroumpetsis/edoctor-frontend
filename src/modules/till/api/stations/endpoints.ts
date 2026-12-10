import { httpSessionPost } from '$shared/lib/http';
import { mapTillStationId, toTillBrowserStationBody } from './map';
import type { TillStationView } from './types';

export const TILL_STATIONS_PATH = '/erp-print-station/office/stations';

/**
 * 🔴 D-W62-BB (screen 112): this browser becomes a station of the till in one office, with its first payment there (never on
 * opening) — the new station's id, or `null` for an answer that is none.
 */
export async function createTillBrowserStation(
	officeId: string,
	stationName: string,
	claimCode: string
): Promise<string | null> {
	return mapTillStationId(
		await httpSessionPost<TillStationView>(TILL_STATIONS_PATH, {
			body: toTillBrowserStationBody(officeId, stationName, claimCode)
		})
	);
}
