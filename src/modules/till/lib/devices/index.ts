import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { formatClock, readZonedParts, zonedDay } from '$shared/lib/format';
import type { TillDevice } from '$modules/till/api/devices';
import { TILL_DEVICE_IDLE_DAYS } from '$modules/till/config';
import type { TillOffice } from '$modules/till/lib/offices';
import { tillSeriesOfficeOf } from '$modules/till/lib/series';

/*
 * Wave 6.3 · screen 124 «Συσκευές και εκτυπωτές» (U-300; D-W63-07, 10 … 14; `review/wave6/print.js` `devicesBody`, `row`,
 * `prLabel`, `line1`, `line2`): the page's words and rules — pure, no runes. «Αυτός ο υπολογιστής» first (the browser's own
 * station in the office, or the browser itself before it joins), then the office's other devices in the server's order.
 */

type Locale = 'el' | 'en';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 🔴 D-W63-12 ({πότε}): «σήμερα 11:20», «χθες 18:40», else the day alone «12 Σεπτεμβρίου» (another year «12 Σεπτεμβρίου
 * 2025») — the till's ONE way of saying when a device was used or printed (124 now, 125 and 129 after it), on the platform's
 * clock (D-118; an instant a wrong clock puts ahead reads as today, 101's `tillWhen` way); `''` for no instant.
 */
export function tillDeviceWhen(instant: string, now: number, locale: Locale): string {
	const at = Date.parse(instant);
	if (!Number.isFinite(at) || !Number.isFinite(now)) return '';
	const day = zonedDay(at, PLATFORM_TIME_ZONE);
	const today = zonedDay(now, PLATFORM_TIME_ZONE);
	const parts = readZonedParts(at, PLATFORM_TIME_ZONE);
	const options = { locale };
	const time = formatClock(parts.hour * 60 + parts.minute) ?? '';
	if (day >= today) return m.till_devices_when_today({ time }, options);
	if (day === zonedDay(now, PLATFORM_TIME_ZONE, -1)) {
		return m.till_devices_when_yesterday({ time }, options);
	}
	const sameYear = parts.year === readZonedParts(now, PLATFORM_TIME_ZONE).year;
	return (
		formatCalendarDay(
			day,
			locale,
			sameYear
				? { day: 'numeric', month: 'long' }
				: { day: 'numeric', month: 'long', year: 'numeric' }
		) ?? ''
	);
}

/**
 * 🔴 D-W63-07 · D-W63-12 (`print.js` `prLabel`, `line1`): where a device prints — a browser's station «Εκτύπωση από τον
 * browser»; none «Χωρίς εκτυπωτή»; else its main printer's name with its paper («Ενσωματωμένος εκτυπωτής 57 mm») and «· και
 * {ν} ακόμη» with more. The name is the doctor's (U-302.2): no word of a kind is added to it (U-298).
 */
export function tillDevicePrinterLine(device: TillDevice, locale: Locale): string {
	const options = { locale };
	if (device.browser) return m.till_devices_browser_print({}, options);
	if (!device.printer) return m.till_devices_no_printer({}, options);
	const { label, paper } = device.printer;
	const printer = paper ? m.till_devices_printer({ name: label, paper }, options) : label;
	return device.printers > 1
		? m.till_devices_printer_more({ printer, count: device.printers - 1 }, options)
		: printer;
}

/** 🔴 D-W63-12: a device not used for more than 30 days (`TILL_DEVICE_IDLE_DAYS`) — «Δεν έχει χρησιμοποιηθεί από …». */
export function isTillDeviceIdle(lastSeenAt: string, now: number): boolean {
	const at = Date.parse(lastSeenAt);
	return Number.isFinite(at) && now - at > TILL_DEVICE_IDLE_DAYS * DAY_MS;
}

/**
 * 🔴 D-W63-12 (`print.js` `used`, `line2`): when a device was last used — «Τελευταία χρήση {πότε}» / «Δεν έχει χρησιμοποιηθεί
 * από {ημερομηνία}», a browser's station «Υπολογιστής · τελευταία χρήση {πότε}» / «Υπολογιστής · δεν έχει χρησιμοποιηθεί από
 * {ημερομηνία}»; never used, no line (`null`).
 */
export function tillDeviceUseLine(device: TillDevice, now: number, locale: Locale): string | null {
	if (!device.lastSeenAt) return null;
	const when = tillDeviceWhen(device.lastSeenAt, now, locale);
	if (!when) return null;
	const options = { locale };
	const idle = isTillDeviceIdle(device.lastSeenAt, now);
	if (device.browser) {
		return idle
			? m.till_devices_computer_idle({ date: when }, options)
			: m.till_devices_computer_used({ when }, options);
	}
	return idle
		? m.till_devices_idle({ date: when }, options)
		: m.till_devices_used({ when }, options);
}

/**
 * 🔴 D-W63-12 (`print.js` `err`, `.q-req`): a printer that needs a look — «Ο εκτυπωτής δεν απάντησε στην τελευταία απόδειξη,
 * {πότε}.» with the main printer's failed print; a printer whose failure the list does not date (a second printer, `w63-b1`
 * §13.4) the sentence without its time.
 */
export function tillDeviceAttentionLine(device: TillDevice, now: number, locale: Locale): string {
	const options = { locale };
	const when = device.lastPrint?.failed ? tillDeviceWhen(device.lastPrint.at, now, locale) : '';
	return when
		? m.till_devices_printer_failed({ when }, options)
		: m.till_devices_printer_failed_undated({}, options);
}

/** A row's second line — muted, or the error's colour for a printer that needs a look (`print.js` `.y-seen`, `.q-req`). */
export type TillDeviceDetail = { text: string; danger: boolean };

/**
 * One row of the page (`print.js` `row`): its station's id (`null` this browser before it joins), its name, where it
 * prints (or the office it issues receipts in) and its second line (`null` none). 🔴 D-W63-25: a row with an id opens its
 * device's page (125, «›»); this browser before it joins opens nothing.
 */
export type TillDeviceRow = {
	id: string | null;
	name: string;
	line: string;
	detail: TillDeviceDetail | null;
};

/** What the page shows of the office: «Αυτός ο υπολογιστής», the other devices, and the words when there are none. */
export type TillDevicesModel = {
	me: TillDeviceRow;
	/** This browser issues receipts in another office of the doctor's (the 96's, D-W63-13). */
	elsewhere: boolean;
	others: TillDeviceRow[];
	empty: string;
};

/**
 * 🔴 D-W63-10 · D-W63-13 · D-W63-14 (`print.js` `devicesBody`): the office's devices as the page shows them —
 * - «Αυτός ο υπολογιστής» first: this browser's station in the office (its memory, `stationId`) with its name, «Εκτύπωση από
 *   τον browser» and the browser under it («Chrome σε Mac»); else, while this browser issues receipts in another office
 *   (the 96's, `elsewhere`), the browser with «Κόβει αποδείξεις στο ιατρείο {ιατρείο}»; else (it has not joined yet: nothing is
 *   written on opening, D-W61-B5) the browser with «Εκτύπωση από τον browser» and no second line;
 * - then every other device in the server's order (the most recent use first), each with where it prints and when it was
 *   last used, a printer that needs a look in the error's colour in that line's place;
 * - none: «Καμία άλλη συσκευή[ σε αυτό το ιατρείο].», or «Καμία συσκευή σε αυτό το ιατρείο.» when this browser is elsewhere.
 */
export function tillDevicesModel(input: {
	devices: readonly TillDevice[];
	stationId: string | null;
	elsewhere: string | null;
	browserLabel: string;
	many: boolean;
	now: number;
	locale: Locale;
}): TillDevicesModel {
	const { devices, browserLabel, now, locale } = input;
	const options = { locale };
	const own = input.stationId
		? (devices.find((device) => device.id === input.stationId) ?? null)
		: null;
	const attention = (device: TillDevice): TillDeviceDetail | null =>
		device.printerAttention
			? { text: tillDeviceAttentionLine(device, now, locale), danger: true }
			: null;
	let me: TillDeviceRow;
	if (own) {
		me = {
			id: own.id,
			name: own.name,
			line: tillDevicePrinterLine(own, locale),
			detail: attention(own) ?? { text: browserLabel, danger: false }
		};
	} else if (input.elsewhere) {
		me = {
			id: null,
			name: browserLabel,
			line: m.till_devices_other_office({ office: input.elsewhere }, options),
			detail: null
		};
	} else {
		me = {
			id: null,
			name: browserLabel,
			line: m.till_devices_browser_print({}, options),
			detail: null
		};
	}
	const others = devices
		.filter((device) => device !== own)
		.map((device): TillDeviceRow => {
			const used = tillDeviceUseLine(device, now, locale);
			return {
				id: device.id,
				name: device.name,
				line: tillDevicePrinterLine(device, locale),
				detail: attention(device) ?? (used ? { text: used, danger: false } : null)
			};
		});
	const elsewhere = !own && input.elsewhere !== null;
	const empty = elsewhere
		? m.till_devices_none_here({}, options)
		: input.many
			? m.till_devices_none_other_here({}, options)
			: m.till_devices_none_other({}, options);
	return { me, elsewhere, others, empty };
}

/** 🔴 D-W63-13 · U-301.1: «Αυτός ο browser» on a phone or a tablet (iPhone, iPad, Android), else «Αυτός ο υπολογιστής». */
export function tillDevicesMeTitle(handheld: boolean, locale: Locale): string {
	return handheld
		? m.till_devices_this_browser({}, { locale })
		: m.till_devices_this_computer({}, { locale });
}

/** The lead under the title — with two offices or more «… σε αυτό το ιατρείο, …» (`print.js` `head`). */
export function tillDevicesLead(many: boolean, locale: Locale): string {
	return many ? m.till_devices_lead_many({}, { locale }) : m.till_devices_lead({}, { locale });
}

/**
 * 🔴 D-W63-13 · U-65.6: the office the page shows — the one its address names when it is the doctor's; else the office
 * this browser's till works in (the 96's, its memory) while it is his with a till; else 102's first (the seat with its till,
 * the first with a till, the first).
 */
export function tillDevicesOfficeOf(
	requested: string | null,
	deviceOffice: string | null,
	offices: readonly TillOffice[]
): TillOffice | null {
	const named = requested ? offices.find((office) => office.id === requested) : undefined;
	if (named) return named;
	const own = deviceOffice
		? offices.find((office) => office.id === deviceOffice && office.branch)
		: undefined;
	return own ?? tillSeriesOfficeOf(null, offices);
}

/**
 * 🔴 D-W63-13 (`print.js` `meOffice`): the office this browser issues receipts in when it is ANOTHER of the doctor's offices
 * with a till than the one shown (the 96's, its memory) — its street, for «Κόβει αποδείξεις στο ιατρείο {ιατρείο}»; `null`
 * the same office, none, or one that is not his.
 */
export function tillDevicesElsewhere(
	shown: TillOffice,
	deviceOffice: string | null,
	offices: readonly TillOffice[]
): string | null {
	if (!deviceOffice || deviceOffice === shown.id) return null;
	return offices.find((office) => office.id === deviceOffice && office.branch)?.title ?? null;
}
