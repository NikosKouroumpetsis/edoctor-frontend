import { isUuid } from '$shared/lib/ids';
import { TILL_BROWSER_STATION_NAME } from '$modules/till/config';
import type { TillStationCreateBody, TillStationView, TillStationsView } from './types';

/** 🔴 D-W62-BB: the name this browser's station asks for — «edoctor web», then «(2)», «(3)» while the office holds it. */
export function tillBrowserStationName(attempt: number): string {
	return attempt === 0
		? TILL_BROWSER_STATION_NAME
		: `${TILL_BROWSER_STATION_NAME} (${attempt + 1})`;
}

/**
 * 🔴 D-W62-BB (screen 112): this browser as a station of the till in one office — `BROWSER_CLIENT` on `web`, printing from
 * the browser (the server's «τυπώνει»), its name and a one-time claim code; 🔴 D-W63-0A its device key when it keeps one
 * (the server finds the station by it, never by its name); nothing of the person or of the computer.
 */
export function toTillBrowserStationBody(
	officeId: string,
	stationName: string,
	claimCode: string,
	deviceKey: string | null = null
): TillStationCreateBody {
	return {
		officeId,
		stationName,
		stationType: 'BROWSER_CLIENT',
		platform: 'web',
		browserColorPrintEnabled: true,
		claimCode,
		...(deviceKey ? { deviceKey } : {})
	};
}

/** The new station's id alone (U-65.6: a server id), or `null` for an answer that is none. */
export function mapTillStationId(view: TillStationView | null | undefined): string | null {
	const id =
		typeof view === 'object' && view !== null ? (view as Record<string, unknown>).id : null;
	return typeof id === 'string' && isUuid(id) ? id : null;
}

/**
 * 🔴 D-W63-0A: the active station of the office that carries this browser's device key (the server keeps one per key and
 * office), by its id alone — `null` none, or an answer that is none.
 */
export function mapTillStationOfKey(
	view: TillStationsView | null | undefined,
	deviceKey: string
): string | null {
	const entries: unknown[] = Array.isArray(view) ? view : [];
	for (const entry of entries) {
		const station =
			typeof entry === 'object' && entry !== null ? (entry as Record<string, unknown>) : null;
		if (station?.deviceKey !== deviceKey) continue;
		const id = mapTillStationId(station as TillStationView);
		if (id) return id;
	}
	return null;
}
