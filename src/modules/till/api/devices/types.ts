import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';

/** `GET /erp-print-station/office/stations?officeId` as the contract writes it (`w63-b1` §3); it stays in `api/`. */
export type TillDevicesView = ApiResponseData<'listErpPrintStations', 200>;

/** 🔴 U-298.4 · D-W63-07: a thermal printer's paper as the page writes it — the server's `58` is «57 mm». */
export type TillDevicePaper = 57 | 80;

/**
 * 🔴 D-W63-07 · D-W63-08 (screen 124): a device's main printer as the list shows it — its name (the one the doctor gave it,
 * U-302.2) and its paper (`null` one the page does not know). Never its MAC or its IP (the server sends neither here).
 */
export type TillDevicePrinter = { label: string; paper: TillDevicePaper | null };

/**
 * 🔴 D-W63-06 · D-W63-12: the main printer's last print — when (the server's clock) and whether it failed. Its reason is
 * not kept: 124 says the one sentence «Ο εκτυπωτής δεν απάντησε …» (D-W63-12).
 */
export type TillDeviceLastPrint = { at: string; failed: boolean };

/** 🔴 D-W63-26 (125's lead, `print.js` `osName`): a device's system as the page names it — `null` one it does not name. */
export type TillDeviceSystem = 'ios' | 'android' | null;

/**
 * 🔴 D-W63-11 … 13 (screen 124, `w63-b1` §3): one device of the office, in the server's order (the most recent use first) —
 * its id, its name, whether it is a browser's station (`BROWSER_CLIENT`, «Εκτύπωση από τον browser»), its main printer
 * (`null` none) and how many printers it has, its last use (`null` never), its main printer's last print (`null` none yet)
 * and whether a printer of it needs a look (`printerAttention`: an active printer whose last print failed). 🔴 D-W63-0A ·
 * D-W63-26 (screen 125, `w63-b2` §3): its system, its device key (`null` an older station without one; no credential) and
 * whether it prints receipts — the server's ONE switch of it («Τυπώνει αποδείξεις»: `browserColorPrintEnabled` of a
 * browser, `thermalPrintEnabled` of a device). Nothing else is kept (U-65.6: no push id, no doctor, no office).
 */
export type TillDevice = {
	id: string;
	name: string;
	browser: boolean;
	system: TillDeviceSystem;
	deviceKey: string | null;
	printsReceipts: boolean;
	printer: TillDevicePrinter | null;
	printers: number;
	lastSeenAt: string | null;
	lastPrint: TillDeviceLastPrint | null;
	printerAttention: boolean;
};

/** `GET /erp-print-station/office/stations/{id}/printers?officeId` as the contract writes it; it stays in `api/`. */
export type TillDevicePrintersView = ApiResponseData<'listErpPrintStationPrinters', 200>;

/**
 * 🔴 D-W63-26 · D-W63-08 (screen 125, `print.js` `prSub`): one printer of a device as its page reads it — its name (the
 * doctor's, U-302.2), its paper (`null` one the page does not know), whether it is the main one (the server's
 * `isDefault`, «· κύριος» with two) and its last print when it failed (`null` none: printed, or never). Never its MAC or
 * its IP (U-169: dropped here, never in the cache).
 */
export type TillDeviceStationPrinter = {
	id: string;
	label: string;
	paper: TillDevicePaper | null;
	main: boolean;
	failedAt: string | null;
};

/** 🔴 D-W63-26: what one press of the page changes of a device — its name, or its ONE switch «Τυπώνει αποδείξεις». */
export type TillDeviceChange =
	| { kind: 'name'; name: string }
	| { kind: 'prints'; browser: boolean; on: boolean };

/** The bodies of the device's `PATCH`, `POST …/move` and `DELETE`, the contract's own (the office always; no `tenantUserId`). */
export type TillDeviceUpdateBody = ApiRequestBody<'updateErpPrintStation'>;
export type TillDeviceMoveBody = ApiRequestBody<'moveErpPrintStation'>;
export type TillDeviceRemoveBody = ApiRequestBody<'deleteErpPrintStation'>;

/** What those writes answer; nothing of it is kept (the page reads the office's devices again). */
export type TillDeviceWriteView = ApiResponseData<'updateErpPrintStation', 200>;
