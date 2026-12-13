import { isUuid } from '$shared/lib/ids';
import { readInstant } from '$shared/lib/instant';
import type {
	TillDevice,
	TillDeviceChange,
	TillDeviceLastPrint,
	TillDevicePaper,
	TillDevicePrinter,
	TillDevicePrintersView,
	TillDeviceStationPrinter,
	TillDeviceSystem,
	TillDeviceUpdateBody,
	TillDevicesView
} from './types';

// An office has a few devices; a longer list is broken, cut here (121's bound). A device's name has its bound on a write
// (D-W63-0M: 1–60) but an older one may be longer, so the page keeps its first 120 characters (121's); a printer's name 40
// on a write (D-W63-0M), the first 120 of an older one. More printers than a device holds is a broken count.
const MAX_DEVICES = 50;
const MAX_NAME = 120;
const MAX_PRINTERS = 99;
// 🔴 D-W63-0A: a device key as the server writes it (`w63-b2` §3); anything else is none.
const DEVICE_KEY = /^[a-z0-9-]{6,64}$/u;

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

/** A name of the server trimmed, its first 120 characters, else none. */
function nameOf(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const text = value.trim();
	return text ? text.slice(0, MAX_NAME).trim() : null;
}

/** 🔴 U-298.4: the server's `58` is the 57 mm roll, `80` the 80 mm; anything else the page does not know. */
function paperOf(value: unknown): TillDevicePaper | null {
	if (value === '58') return 57;
	return value === '80' ? 80 : null;
}

/** 🔴 D-W63-07 · D-W63-08: the main printer by its name and paper — nothing of its address is ever read. */
function printerOf(value: unknown): TillDevicePrinter | null {
	const printer = record(value);
	const label = nameOf(printer?.label);
	return label ? { label, paper: paperOf(printer?.paperWidth) } : null;
}

/** 🔴 D-W63-06: the last print by its instant and outcome — an instant that is none, or an unknown outcome, is none. */
function lastPrintOf(value: unknown): TillDeviceLastPrint | null {
	const last = record(value);
	const at = readInstant(last?.at);
	if (!at || (last?.outcome !== 'PRINTED' && last?.outcome !== 'FAILED')) return null;
	return { at, failed: last.outcome === 'FAILED' };
}

function countOf(value: unknown): number {
	return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
		? Math.min(value, MAX_PRINTERS)
		: 0;
}

/** 🔴 D-W63-26: the systems the page names (`print.js` `osName`); a computer's or another is none. */
function systemOf(value: unknown): TillDeviceSystem {
	return value === 'ios' || value === 'android' ? value : null;
}

/**
 * 🔴 D-W63-11 · U-65.6 (screen 124, `w63-b1` §3): one office's devices field by field, in the server's order — a station
 * without an id or a name is none, a second with the same id none; a browser's station by its type or its `web`; the
 * booleans only as booleans, the instants only as whole instants; 🔴 D-W63-0A the device key only in the server's
 * pattern, and «Τυπώνει αποδείξεις» as the ONE switch of its kind. The push id, the doctor and the office are never kept.
 * A broken answer is an office without devices.
 */
export function mapTillDevices(view: TillDevicesView | null | undefined): TillDevice[] {
	const entries = Array.isArray(view) ? view.slice(0, MAX_DEVICES) : [];
	const devices: TillDevice[] = [];
	for (const entry of entries as unknown[]) {
		const station = record(entry);
		const id = station?.id;
		const name = nameOf(station?.stationName);
		if (typeof id !== 'string' || !isUuid(id) || !name) continue;
		if (devices.some((known) => known.id === id)) continue;
		const printer = printerOf(station?.defaultPrinter);
		const browser = station?.stationType === 'BROWSER_CLIENT' || station?.platform === 'web';
		const key = station?.deviceKey;
		devices.push({
			id,
			name,
			browser,
			system: browser ? null : systemOf(station?.platform),
			deviceKey: typeof key === 'string' && DEVICE_KEY.test(key) ? key : null,
			printsReceipts: browser
				? station?.browserColorPrintEnabled === true
				: station?.thermalPrintEnabled === true,
			printer,
			printers: Math.max(countOf(station?.printerCount), printer ? 1 : 0),
			lastSeenAt: readInstant(station?.lastSeenAt),
			lastPrint: lastPrintOf(station?.lastPrint),
			printerAttention: station?.printerAttention === true
		});
	}
	return devices;
}

/**
 * 🔴 D-W63-26 · D-W63-08 · U-169 (screen 125, `w63-b1` §3): a device's printers field by field — a printer without an id or
 * a name is none, a second with the same id none; the main one first (the server's `isDefault`; none marked: the first),
 * its paper as the page writes it, its last print only when it FAILED with a whole instant. Its MAC and its IP are never
 * read (dropped before the cache). A broken answer is a device without printers.
 */
export function mapTillDevicePrinters(
	view: TillDevicePrintersView | null | undefined
): TillDeviceStationPrinter[] {
	const entries = Array.isArray(view) ? view.slice(0, MAX_PRINTERS) : [];
	const printers: TillDeviceStationPrinter[] = [];
	for (const entry of entries as unknown[]) {
		const printer = record(entry);
		const id = printer?.id;
		const label = nameOf(printer?.label);
		if (typeof id !== 'string' || !isUuid(id) || !label) continue;
		if (printers.some((known) => known.id === id)) continue;
		printers.push({
			id,
			label,
			paper: paperOf(printer?.paperWidth),
			main: printer?.isDefault === true,
			failedAt: printer?.lastPrintOutcome === 'FAILED' ? readInstant(printer?.lastPrintAt) : null
		});
	}
	const main = printers.findIndex((printer) => printer.main);
	const first = main < 0 ? 0 : main;
	return printers
		.map((printer, index) => ({ ...printer, main: index === first }))
		.sort((a, b) => Number(b.main) - Number(a.main));
}

/**
 * 🔴 D-W63-26 (screen 125): one press as the device's `PATCH` — the name trimmed, or its ONE switch of its kind
 * (`browserColorPrintEnabled` of a browser, `thermalPrintEnabled` of a device); the office always.
 */
export function toTillDeviceUpdateBody(
	officeId: string,
	change: TillDeviceChange
): TillDeviceUpdateBody {
	if (change.kind === 'name') return { officeId, stationName: change.name.trim() };
	return change.browser
		? { officeId, browserColorPrintEnabled: change.on }
		: { officeId, thermalPrintEnabled: change.on };
}
