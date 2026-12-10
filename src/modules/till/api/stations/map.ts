import { isUuid } from '$shared/lib/ids';
import { TILL_BROWSER_STATION_NAME } from '$modules/till/config';
import type { TillStationCreateBody, TillStationView } from './types';

/** 🔴 D-W62-BB: the name this browser's station asks for — «edoctor web», then «(2)», «(3)» while the office holds it. */
export function tillBrowserStationName(attempt: number): string {
	return attempt === 0
		? TILL_BROWSER_STATION_NAME
		: `${TILL_BROWSER_STATION_NAME} (${attempt + 1})`;
}

/**
 * 🔴 D-W62-BB (screen 112): this browser as a station of the till in one office — `BROWSER_CLIENT` on `web`, printing from
 * the browser (the server's «τυπώνει»), its name and a one-time claim code; nothing of the person or of the computer.
 */
export function toTillBrowserStationBody(
	officeId: string,
	stationName: string,
	claimCode: string
): TillStationCreateBody {
	return {
		officeId,
		stationName,
		stationType: 'BROWSER_CLIENT',
		platform: 'web',
		browserColorPrintEnabled: true,
		claimCode
	};
}

/** The new station's id alone (U-65.6: a server id), or `null` for an answer that is none. */
export function mapTillStationId(view: TillStationView | null | undefined): string | null {
	const id =
		typeof view === 'object' && view !== null ? (view as Record<string, unknown>).id : null;
	return typeof id === 'string' && isUuid(id) ? id : null;
}
