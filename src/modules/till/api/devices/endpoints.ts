import {
	httpSessionDelete,
	httpSessionGet,
	httpSessionPatch,
	httpSessionPost
} from '$shared/lib/http';
import { TILL_STATIONS_PATH } from '$modules/till/api/stations';
import { mapTillDevicePrinters, mapTillDevices, toTillDeviceUpdateBody } from './map';
import type {
	TillDevice,
	TillDeviceChange,
	TillDeviceMoveBody,
	TillDevicePrintersView,
	TillDeviceRemoveBody,
	TillDeviceStationPrinter,
	TillDeviceWriteView,
	TillDevicesView
} from './types';

/** `/erp-print-station/office/stations/<id>` — one device (its server id, escaped). */
const devicePath = (stationId: string) => `${TILL_STATIONS_PATH}/${encodeURIComponent(stationId)}`;

/**
 * 🔴 D-W63-11 (screen 124, `w63-b1` §3): the devices of ONE office of the session's own doctor, the most recent use first,
 * each with its printers summed up — a read only (the server writes no «last use» for it, D-W63-03), with the cookies;
 * nothing in the request names a doctor.
 */
export async function getTillDevices(
	officeId: string,
	signal?: AbortSignal
): Promise<TillDevice[]> {
	return mapTillDevices(
		await httpSessionGet<TillDevicesView>(TILL_STATIONS_PATH, { params: { officeId }, signal })
	);
}

/**
 * 🔴 D-W63-26 · D-W63-08 (screen 125): the printers of ONE device of the office (read only on the web: a printer is
 * connected on the device itself) — their MAC and IP dropped by the mapper, never in the cache.
 */
export async function getTillDevicePrinters(
	stationId: string,
	officeId: string,
	signal?: AbortSignal
): Promise<TillDeviceStationPrinter[]> {
	return mapTillDevicePrinters(
		await httpSessionGet<TillDevicePrintersView>(`${devicePath(stationId)}/printers`, {
			params: { officeId },
			signal
		})
	);
}

/**
 * 🔴 D-W63-26 (screen 125): one press of the device's page — its name («Αλλαγή»; 409 `PRINT_STATION_NAME_TAKEN` for a name
 * of another device of the office) or «Τυπώνει αποδείξεις»; nothing of the answer is kept.
 */
export async function updateTillDevice(
	stationId: string,
	officeId: string,
	change: TillDeviceChange
): Promise<void> {
	await httpSessionPatch<TillDeviceWriteView>(devicePath(stationId), {
		body: toTillDeviceUpdateBody(officeId, change)
	});
}

/**
 * 🔴 D-W63-0A (screen 125 «Ιατρείο»): the device cuts receipts in another office of the doctor's — refused (409, nothing
 * changed) when it has a station there already, its name is taken there, or a card payment on it waits for a decision.
 */
export async function moveTillDevice(
	stationId: string,
	officeId: string,
	toOfficeId: string
): Promise<void> {
	const body: TillDeviceMoveBody = { officeId, toOfficeId };
	await httpSessionPost<TillDeviceWriteView>(`${devicePath(stationId)}/move`, { body });
}

/**
 * 🔴 U-255 · D-W63-26 «Αφαίρεση συσκευής» (screen 125, another device only): `DELETE` (an archive, its printers and its card
 * with it) — refused while a card payment on it waits for a decision (409 with the payment's ids).
 */
export async function removeTillDevice(stationId: string, officeId: string): Promise<void> {
	const body: TillDeviceRemoveBody = { officeId };
	await httpSessionDelete<TillDeviceWriteView>(devicePath(stationId), { body });
}
