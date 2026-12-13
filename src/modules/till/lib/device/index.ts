import { m } from '$paraglide/messages.js';
import type { TillDevice, TillDeviceStationPrinter } from '$modules/till/api/devices';
import type { TillCardProvider, TillWebEcrTerminal } from '$modules/till/api/terminals';
import { TILL_BROWSER_STATION_NAME, TILL_DEVICE_NAME_MAX_LENGTH } from '$modules/till/config';
import { isTillDeviceIdle, tillDeviceWhen } from '$modules/till/lib/devices';
import type { TillOffice } from '$modules/till/lib/offices';
import { tillPaymentProviderName } from '$modules/till/lib/pay-methods';
import { tillWebEcrBankLine, tillWebEcrTitle } from '$modules/till/lib/webecr';

/*
 * Wave 6.3 · screen 125 «Η συσκευή» (U-301; D-W63-0A, 20 … 27; `review/wave6/print.js` `devicePage`, `sheet` `name` /
 * `office` / `rm` / `rmblock`): the page's words and rules — pure, no runes. One device of the office: this browser's own
 * station, or another device / computer (read here, changed on itself where it must be: its printer, its card).
 */

type Locale = 'el' | 'en';

// No character of control, C0 or C1 (the server's `PlainTextPolicy` refuses them in a name).
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001F\u007F-\u009F]/gu;
// 🔴 D-W62-BB · D-W63-26: the names this browser's station asked for — «edoctor web», «edoctor web (2)» … (the hint's).
const BROWSER_NAME = new RegExp(`^${TILL_BROWSER_STATION_NAME}(?: \\(\\d{1,3}\\))?$`, 'u');

/**
 * 🔴 D-W63-0A · D-W63-23 (`print.js` `meId`): this browser's own station among the office's devices — the one its memory
 * names in the office, else the browser's station that carries its device key; `null` none (it has not joined yet).
 */
export function tillBrowserDeviceOf(
	devices: readonly TillDevice[],
	stationId: string | null,
	deviceKey: string | null
): TillDevice | null {
	const remembered = stationId ? devices.find((device) => device.id === stationId) : undefined;
	if (remembered) return remembered;
	const keyed = deviceKey
		? devices.find((device) => device.browser && device.deviceKey === deviceKey)
		: undefined;
	return keyed ?? null;
}

/**
 * 🔴 D-W63-26 · U-301.1 (`print.js` `eye`): the small line over the name — «Αυτός ο υπολογιστής» («Αυτός ο browser» on a
 * phone or a tablet) for this browser's own station, else «Συσκευή».
 */
export function tillDeviceEyebrow(me: boolean, handheld: boolean, locale: Locale): string {
	const options = { locale };
	if (!me) return m.till_device_eyebrow({}, options);
	return handheld
		? m.till_devices_this_browser({}, options)
		: m.till_devices_this_computer({}, options);
}

/** 🔴 D-W63-26 (`print.js` `osName`): «iOS», «Android», else none (a computer is said by its own line). */
function systemName(device: TillDevice, locale: Locale): string | null {
	const options = { locale };
	if (device.system === 'ios') return m.till_device_system_ios({}, options);
	return device.system === 'android' ? m.till_device_system_android({}, options) : null;
}

/**
 * 🔴 D-W63-26 (`print.js` `lead`): the line under the name — this browser «{browser} · σε χρήση τώρα» («Chrome σε Mac»: its
 * own user agent, never sent); another computer «Υπολογιστής · τελευταία χρήση {πότε}» (124's words); a device «{σύστημα} ·
 * τελευταία χρήση {πότε}», «… · δεν έχει χρησιμοποιηθεί από {ημερομηνία}» after 30 days; never used, its system alone.
 */
export function tillDeviceLead(
	device: TillDevice,
	me: boolean,
	browserLabel: string,
	now: number,
	locale: Locale
): string {
	const options = { locale };
	if (me) return m.till_device_lead_now({ system: browserLabel }, options);
	const when = device.lastSeenAt ? tillDeviceWhen(device.lastSeenAt, now, locale) : '';
	const idle = device.lastSeenAt ? isTillDeviceIdle(device.lastSeenAt, now) : false;
	if (device.browser) {
		if (!when) return m.till_device_computer({}, options);
		return idle
			? m.till_devices_computer_idle({ date: when }, options)
			: m.till_devices_computer_used({ when }, options);
	}
	const system = systemName(device, locale);
	if (!when) return system ?? '';
	if (!system) {
		return idle
			? m.till_devices_idle({ date: when }, options)
			: m.till_devices_used({ when }, options);
	}
	return idle
		? m.till_device_lead_idle({ system, date: when }, options)
		: m.till_device_lead_used({ system, when }, options);
}

/**
 * 🔴 D-W63-26 (`print.js` `err`, the 122's warm note): the line of «Ο εκτυπωτής δεν απάντησε» for a device whose printer
 * needs a look — «Στην τελευταία απόδειξη, {πότε}. Ελέγξτε τη συσκευή: …» (the web is never the device itself: no «Δοκιμαστική
 * απόδειξη»), with the latest failed print of its printers, else of its main one; `null` none needed.
 */
export function tillDeviceFailedLine(
	device: TillDevice,
	printers: readonly TillDeviceStationPrinter[] | null,
	now: number,
	locale: Locale
): string | null {
	if (!device.printerAttention || device.browser) return null;
	const instants = (printers ?? [])
		.map((printer) => printer.failedAt)
		.filter((at): at is string => at !== null);
	if (device.lastPrint?.failed) instants.push(device.lastPrint.at);
	const latest = instants.sort((a, b) => Date.parse(b) - Date.parse(a))[0];
	const when = latest ? tillDeviceWhen(latest, now, locale) : '';
	const options = { locale };
	return when
		? m.till_device_failed_other({ when }, options)
		: m.till_device_failed_other_undated({}, options);
}

/** 🔴 D-W62-BB · D-W63-26: a browser's station still called «edoctor web» («(2)» …) — the page asks for a name that says where. */
export function isTillDeviceDefaultName(device: TillDevice): boolean {
	return device.browser && BROWSER_NAME.test(device.name);
}

/**
 * 🔴 D-W63-26 (`print.js` `name`): the line under «Όνομα» — the hint for a browser still called «edoctor web»; else where the
 * name shows: a computer «Έτσι φαίνεται στη λίστα συσκευών.», a device «… και στην «Πληρωμή» του υπολογιστή.».
 */
export function tillDeviceNameLine(device: TillDevice, locale: Locale): string {
	const options = { locale };
	if (isTillDeviceDefaultName(device)) return m.till_device_name_hint({}, options);
	return device.browser
		? m.till_device_name_lead_browser({}, options)
		: m.till_device_name_lead_device({}, options);
}

/** 🔴 D-W63-20 · U-65.6: the name as typed — no character of control, 60 code points at most (the server's own bounds). */
export function tillDeviceNameTyped(raw: string): string {
	return [...raw.replace(CONTROL, '')].slice(0, TILL_DEVICE_NAME_MAX_LENGTH).join('');
}

/** Why a name is refused before it is sent: none typed, or another device of the office has it (no case). */
export type TillDeviceNameProblem = 'required' | 'taken';

/**
 * 🔴 D-W63-0M · D-W63-20 (`print.js` `nameErr`): a name's first problem — none (only spaces) «Γράψτε ένα όνομα.», the name of
 * another active device of the office without regard to case «Υπάρχει ήδη …»; `null` none. The server says the last word.
 */
export function tillDeviceNameProblem(
	typed: string,
	device: TillDevice,
	devices: readonly TillDevice[]
): TillDeviceNameProblem | null {
	const name = tillDeviceNameTyped(typed).trim();
	if (!name) return 'required';
	const folded = name.toLocaleLowerCase('el');
	const taken = devices.some(
		(other) => other.id !== device.id && other.name.toLocaleLowerCase('el') === folded
	);
	return taken ? 'taken' : null;
}

/** 🔴 D-W63-26: a name's problem in the page's words. */
export function tillDeviceNameProblemText(problem: TillDeviceNameProblem, locale: Locale): string {
	return problem === 'required'
		? m.till_device_name_required({}, { locale })
		: m.till_device_name_taken({}, { locale });
}

/** One row of «Εκτύπωση»: a printer's name over its line (muted). */
export type TillDevicePrintRow = { id: string; label: string; line: string };

/**
 * 🔴 D-W63-26 · U-302.1 (`print.js` `where`, `prSub`): «Εκτύπωση» on the web — a computer «Από τον browser» with its line; a
 * device without a printer «Χωρίς εκτυπωτή» · «Συνδέεται από την ίδια τη συσκευή, …»; a device's printers read only, the
 * main one first, «Χαρτί {πλάτος} mm[ · κύριος] · αλλάζει από την ίδια τη συσκευή.» («· κύριος» only with two or more).
 */
export function tillDevicePrintRows(
	device: TillDevice,
	printers: readonly TillDeviceStationPrinter[],
	locale: Locale
): TillDevicePrintRow[] {
	const options = { locale };
	if (device.browser) {
		return [
			{
				id: 'browser',
				label: m.till_device_browser({}, options),
				line: m.till_device_browser_line({}, options)
			}
		];
	}
	if (printers.length === 0) {
		return [
			{
				id: 'none',
				label: m.till_devices_no_printer({}, options),
				line: m.till_device_no_printer_line({}, options)
			}
		];
	}
	const two = printers.length > 1;
	return printers.map((printer) => {
		const main = two && printer.main;
		const paper = printer.paper
			? main
				? m.till_device_paper_main({ paper: printer.paper }, options)
				: m.till_device_paper({ paper: printer.paper }, options)
			: null;
		return {
			id: printer.id,
			label: printer.label,
			line: paper
				? m.till_device_changes_there({ line: paper }, options)
				: m.till_device_changes_there_alone({}, options)
		};
	});
}

/**
 * 🔴 D-W63-26 · U-301.1 (`print.js` `sw`): whether «Τυπώνει αποδείξεις» shows — always for a browser, for a device only with
 * a printer — and its line now: a browser on «Η «Εκτύπωση» της «Πληρωμής» ανοίγει …», off «Κλειστό· … σε αυτόν τον
 * υπολογιστή.» («… browser.» on this browser on a phone); a device on / off with the computer's payments.
 */
export function tillDevicePrintsLine(
	device: TillDevice,
	on: boolean,
	me: boolean,
	handheld: boolean,
	locale: Locale
): string {
	const options = { locale };
	if (device.browser) {
		if (on) return m.till_device_prints_browser_on({}, options);
		return me && handheld
			? m.till_device_prints_browser_off({}, options)
			: m.till_device_prints_computer_off({}, options);
	}
	return on ? m.till_device_prints_on({}, options) : m.till_device_prints_off({}, options);
}

/** 🔴 D-W63-26: «Τυπώνει αποδείξεις» shows for a browser always, for a device with a printer only (U-301). */
export function tillDevicePrintsShown(device: TillDevice): boolean {
	return device.browser || device.printers > 0;
}

/**
 * 🔴 D-W63-26 (`print.js` `card`): another device's card, read only — «{πάροχος} · TID {TID}» or «Χωρίς κάρτα»; a browser
 * has no card (none).
 */
export function tillDeviceCardLine(
	device: TillDevice,
	card: { provider: TillCardProvider; tid: string } | null,
	locale: Locale
): string | null {
	if (device.browser) return null;
	const options = { locale };
	return card
		? m.till_terminals_card_line(
				{ provider: tillPaymentProviderName(card.provider), tid: card.tid },
				options
			)
		: m.till_terminals_no_card({}, options);
}

/** One box of «Τερματικά WebECR»: the terminal's id, its name and its bank's line. */
export type TillDeviceWebEcrChoice = { value: string; label: string; detail: string };

/** 🔴 D-W63-26 · U-292.1 (`print.js` `ecrSec`): the office's WebECR terminals as boxes — their name and «{τράπεζα} · TID …». */
export function tillDeviceWebEcrChoices(
	terminals: readonly TillWebEcrTerminal[],
	locale: Locale
): TillDeviceWebEcrChoice[] {
	return terminals.map((terminal) => ({
		value: terminal.id,
		label: tillWebEcrTitle(terminal, locale),
		detail: tillWebEcrBankLine(terminal.acquirer, terminal.tid, locale)
	}));
}

/** 🔴 D-W63-09 · D-W63-26: the boxes ticked — every terminal the device does not hide. */
export function tillDeviceWebEcrShown(
	terminals: readonly TillWebEcrTerminal[],
	stationId: string
): string[] {
	return terminals
		.filter((terminal) => !(terminal.hiddenStations ?? []).includes(stationId))
		.map((terminal) => terminal.id);
}

/**
 * 🔴 D-W63-26 · U-301.1: the line under the boxes — «Όσα είναι επιλεγμένα φαίνονται στην «Πληρωμή» αυτής της συσκευής /
 * αυτού του υπολογιστή / αυτού του browser (this browser on a phone). Ένα νέο τερματικό …».
 */
export function tillDeviceWebEcrFoot(
	device: TillDevice,
	me: boolean,
	handheld: boolean,
	locale: Locale
): string {
	const options = { locale };
	if (!device.browser) return m.till_device_webecr_foot_device({}, options);
	return me && handheld
		? m.till_device_webecr_foot_browser({}, options)
		: m.till_device_webecr_foot_computer({}, options);
}

/**
 * 🔴 D-W63-0A · D-W63-26 (`print.js` `sheet` `office`): the offices «Κόβει αποδείξεις στο» offers — the doctor's offices with
 * a till, in their order, each «{οδός}» over «{περιοχή}[ · έδρα]»; never one where the same device has a station already
 * (`taken`), the office it is in always (chosen).
 */
export function tillDeviceOfficeChoices(
	offices: readonly TillOffice[],
	currentId: string,
	taken: readonly string[],
	locale: Locale
): TillDeviceWebEcrChoice[] {
	const options = { locale };
	return offices
		.filter((office) => office.branch && (office.id === currentId || !taken.includes(office.id)))
		.map((office) => ({
			value: office.id,
			label: office.title,
			detail: [office.town, office.branch?.seat ? m.till_series_office_seat({}, options) : '']
				.filter(Boolean)
				.join(' · ')
		}));
}

/** The words of the removal's window: the question, or «Δεν αφαιρείται ακόμη» while a card payment on it waits. */
export type TillDeviceRemoveWords = { blocked: boolean; title: string; lines: string[] };

/**
 * 🔴 U-255 · D-W63-21 · D-W63-26 (`print.js` `sheet` `rm` / `rmblock`): «Αφαίρεση του «{όνομα}»;» — it leaves the devices (a
 * device: and the computer's «Πληρωμή»), its printer(s) and its card with it, its receipts stay, «Αν κόψει ξανά απόδειξη ή
 * συνδέσει εκτυπωτή, μπαίνει πάλι στη λίστα.»; while a card payment on it waits (the server's 409): «Δεν αφαιρείται ακόμη».
 */
export function tillDeviceRemoveWords(
	device: TillDevice,
	hasCard: boolean,
	blocked: boolean,
	locale: Locale
): TillDeviceRemoveWords {
	const options = { locale };
	if (blocked) {
		return {
			blocked: true,
			title: m.till_device_blocked_title({}, options),
			lines: [m.till_device_blocked_body({}, options)]
		};
	}
	const printers = device.browser ? 0 : device.printers;
	const card = !device.browser && hasCard;
	let along: string | null = null;
	if (printers > 1) {
		along = card
			? m.till_device_remove_with_printers_card({}, options)
			: m.till_device_remove_with_printers({}, options);
	} else if (printers === 1) {
		along = card
			? m.till_device_remove_with_printer_card({}, options)
			: m.till_device_remove_with_printer({}, options);
	} else if (card) {
		along = m.till_device_remove_with_card({}, options);
	}
	const gone = device.browser
		? m.till_device_remove_gone_browser({}, options)
		: m.till_device_remove_gone_device({}, options);
	return {
		blocked: false,
		title: m.till_device_remove_title({ name: device.name }, options),
		lines: [[gone, along, m.till_device_remove_stays({}, options)].filter(Boolean).join(' ')]
	};
}
