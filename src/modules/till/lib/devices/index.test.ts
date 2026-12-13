import { describe, expect, it } from 'vitest';
import type { TillDevice } from '$modules/till/api/devices';
import type { TillOffice } from '$modules/till/lib/offices';
import {
	isTillDeviceIdle,
	tillDeviceAttentionLine,
	tillDevicePrinterLine,
	tillDeviceUseLine,
	tillDeviceWhen,
	tillDevicesElsewhere,
	tillDevicesLead,
	tillDevicesMeTitle,
	tillDevicesModel,
	tillDevicesOfficeOf
} from '.';

/*
 * Wave 6.3 · screen 124 «Συσκευές και εκτυπωτές» (card w63-w1; D-W63-07, 10 … 14; `print.js` `prLabel`, `line1`, `line2`,
 * `devicesBody`): the page's words and rules. The clock pinned: Friday 11 December 2026, 11:30 Athens (09:30 UTC).
 */

const NOW = Date.parse('2026-12-11T09:30:00.000Z');
const A = '0199c000-0000-7000-8000-0000000000a1';
const B = '0199c000-0000-7000-8000-0000000000a2';
const W = '0199c000-0000-7000-8000-0000000000a5';
const SEAT = '0199c000-0000-7000-8000-000000000101';
const SECOND = '0199c000-0000-7000-8000-000000000102';
const THIRD = '0199c000-0000-7000-8000-000000000103';

const device = (extra: Partial<TillDevice> = {}): TillDevice => ({
	id: A,
	name: 'Sunmi V3H',
	browser: false,
	system: 'android',
	deviceKey: null,
	printsReceipts: false,
	printer: null,
	printers: 0,
	lastSeenAt: null,
	lastPrint: null,
	printerAttention: false,
	...extra
});

const office = (id: string, title: string, till: boolean, seat = false): TillOffice => ({
	id,
	title,
	town: '115 26 Αθήνα',
	address: title,
	branch: till
		? {
				officeId: id,
				number: seat ? 0 : 1,
				taxOffice: 'Α΄ Πειραιά',
				seat,
				phone: null,
				officeOpen: true
			}
		: null
});
const OFFICES = [
	office(SEAT, 'Λεωφ. Κηφισίας 120', true, true),
	office(SECOND, 'Πατησίων 45', true),
	office(THIRD, 'Αγ. Σοφίας 10', false)
];

describe('D-W63-12 · when a device was used — the till’s one way (card w63-w1)', () => {
	it('«σήμερα 11:20», «χθες 18:40», else the day alone «12 Σεπτεμβρίου», another year with it — on the Greek clock', () => {
		expect(tillDeviceWhen('2026-12-11T09:20:00.000Z', NOW, 'el')).toBe('σήμερα 11:20');
		expect(tillDeviceWhen('2026-12-10T16:40:00.000Z', NOW, 'el')).toBe('χθες 18:40');
		expect(tillDeviceWhen('2026-09-12T07:00:00.000Z', NOW, 'el')).toBe('12 Σεπτεμβρίου');
		expect(tillDeviceWhen('2025-09-12T07:00:00.000Z', NOW, 'el')).toBe('12 Σεπτεμβρίου 2025');
		expect(tillDeviceWhen('2026-12-11T09:20:00.000Z', NOW, 'en')).toBe('today 11:20');
		expect(tillDeviceWhen('2026-12-10T16:40:00.000Z', NOW, 'en')).toBe('yesterday 18:40');
		// 22:30 UTC of the 10th is 00:30 of the 11th in Athens: today.
		expect(tillDeviceWhen('2026-12-10T22:30:00.000Z', NOW, 'el')).toBe('σήμερα 00:30');
		// A clock ahead of ours reads as today, never as a date to come.
		expect(tillDeviceWhen('2026-12-11T10:00:00.000Z', NOW, 'el')).toBe('σήμερα 12:00');
	});

	it('(negative) no instant, a broken one, a broken clock — nothing', () => {
		expect(tillDeviceWhen('', NOW, 'el')).toBe('');
		expect(tillDeviceWhen('not a date', NOW, 'el')).toBe('');
		expect(tillDeviceWhen('2026-12-11T09:20:00.000Z', Number.NaN, 'el')).toBe('');
	});

	it('🔴 D-W63-12: «για καιρό» is more than 30 days — 30 days is still a use', () => {
		expect(isTillDeviceIdle('2026-11-11T09:30:00.000Z', NOW)).toBe(false);
		expect(isTillDeviceIdle('2026-11-11T09:29:00.000Z', NOW)).toBe(true);
		expect(isTillDeviceIdle('x', NOW)).toBe(false);
	});
});

describe('D-W63-07 · D-W63-12 · a device’s row (card w63-w1)', () => {
	it('🔴 D-W63-07 (`prLabel`, `line1`): the printer’s name with its paper — «57 mm» for the server’s `58`; «· και {ν} ακόμη»; none «Χωρίς εκτυπωτή»; a browser «Εκτύπωση από τον browser»', () => {
		const sunmi = device({ printer: { label: 'Ενσωματωμένος εκτυπωτής', paper: 57 }, printers: 1 });
		expect(tillDevicePrinterLine(sunmi, 'el')).toBe('Ενσωματωμένος εκτυπωτής 57 mm');
		expect(
			tillDevicePrinterLine(
				device({ printer: { label: 'Εκτυπωτής Bluetooth', paper: 80 }, printers: 3 }),
				'el'
			)
		).toBe('Εκτυπωτής Bluetooth 80 mm · και 2 ακόμη');
		expect(
			tillDevicePrinterLine(device({ printer: { label: 'PT-210', paper: 80 }, printers: 2 }), 'en')
		).toBe('PT-210 80 mm · and 1 more');
		expect(
			tillDevicePrinterLine(device({ printer: { label: 'X', paper: null }, printers: 1 }), 'el')
		).toBe('X');
		expect(tillDevicePrinterLine(device(), 'el')).toBe('Χωρίς εκτυπωτή');
		expect(tillDevicePrinterLine(device({ browser: true }), 'el')).toBe('Εκτύπωση από τον browser');
		expect(tillDevicePrinterLine(device({ browser: true }), 'en')).toBe('Prints from the browser');
		// U-298: no word of a kind is added to the doctor's name of it.
		expect(tillDevicePrinterLine(sunmi, 'el')).not.toMatch(/Bluetooth|ενσωματωμ.*ενσωματωμ/u);
	});

	it('🔴 D-W63-12 (`used`, `line2`): «Τελευταία χρήση {πότε}» / «Δεν έχει χρησιμοποιηθεί από {ημερομηνία}»; a browser’s station «Υπολογιστής · …»; never used, no line', () => {
		expect(tillDeviceUseLine(device({ lastSeenAt: '2026-12-11T09:20:00.000Z' }), NOW, 'el')).toBe(
			'Τελευταία χρήση σήμερα 11:20'
		);
		expect(tillDeviceUseLine(device({ lastSeenAt: '2026-09-12T07:00:00.000Z' }), NOW, 'el')).toBe(
			'Δεν έχει χρησιμοποιηθεί από 12 Σεπτεμβρίου'
		);
		expect(
			tillDeviceUseLine(
				device({ browser: true, lastSeenAt: '2026-12-11T08:12:00.000Z' }),
				NOW,
				'el'
			)
		).toBe('Υπολογιστής · τελευταία χρήση σήμερα 10:12');
		expect(
			tillDeviceUseLine(
				device({ browser: true, lastSeenAt: '2026-09-12T07:00:00.000Z' }),
				NOW,
				'el'
			)
		).toBe('Υπολογιστής · δεν έχει χρησιμοποιηθεί από 12 Σεπτεμβρίου');
		expect(tillDeviceUseLine(device({ lastSeenAt: '2026-12-10T16:40:00.000Z' }), NOW, 'en')).toBe(
			'Last used yesterday 18:40'
		);
		expect(tillDeviceUseLine(device(), NOW, 'el')).toBeNull();
		expect(tillDeviceUseLine(device({ lastSeenAt: 'x' }), NOW, 'el')).toBeNull();
	});

	it('🔴 D-W63-12 (`print.js:137-141`): a printer that needs a look — «Ο εκτυπωτής δεν απάντησε στην τελευταία απόδειξη, {πότε}.»; without a failed print of the main printer, the sentence without its time', () => {
		const failed = device({
			printerAttention: true,
			lastPrint: { at: '2026-12-11T09:02:00.000Z', failed: true }
		});
		expect(tillDeviceAttentionLine(failed, NOW, 'el')).toBe(
			'Ο εκτυπωτής δεν απάντησε στην τελευταία απόδειξη, σήμερα 11:02.'
		);
		expect(tillDeviceAttentionLine(failed, NOW, 'en')).toBe(
			'The printer did not answer the last receipt, today 11:02.'
		);
		const second = device({
			printerAttention: true,
			lastPrint: { at: '2026-12-11T09:02:00.000Z', failed: false }
		});
		expect(tillDeviceAttentionLine(second, NOW, 'el')).toBe(
			'Ο εκτυπωτής δεν απάντησε στην τελευταία απόδειξη.'
		);
		expect(tillDeviceAttentionLine(device({ printerAttention: true }), NOW, 'el')).toBe(
			'Ο εκτυπωτής δεν απάντησε στην τελευταία απόδειξη.'
		);
	});
});

describe('D-W63-13 · the page’s rows (card w63-w1)', () => {
	const list = [
		device({ id: A, name: 'iPhone 15', lastSeenAt: '2026-12-11T09:27:00.000Z' }),
		device({
			id: B,
			name: 'Sunmi V3H',
			printer: { label: 'Ενσωματωμένος εκτυπωτής', paper: 57 },
			printers: 1,
			lastSeenAt: '2026-12-11T09:12:00.000Z',
			lastPrint: { at: '2026-12-11T09:02:00.000Z', failed: true },
			printerAttention: true
		}),
		device({ id: W, name: 'edoctor web', browser: true, lastSeenAt: '2026-12-11T08:12:00.000Z' })
	];
	const base = {
		devices: list,
		stationId: null,
		elsewhere: null,
		browserLabel: 'Chrome σε Mac',
		many: true,
		now: NOW,
		locale: 'el' as const
	};

	it('🔴 D-W63-10: before this browser joins — the browser itself, «Εκτύπωση από τον browser», no second line; every device among the others, in the server’s order', () => {
		const model = tillDevicesModel(base);
		expect(model.me).toEqual({
			id: null,
			name: 'Chrome σε Mac',
			line: 'Εκτύπωση από τον browser',
			detail: null
		});
		expect(model.elsewhere).toBe(false);
		expect(model.others.map((row) => row.id)).toEqual([A, B, W]);
		expect(model.others[1].detail).toEqual({
			text: 'Ο εκτυπωτής δεν απάντησε στην τελευταία απόδειξη, σήμερα 11:02.',
			danger: true
		});
		expect(model.others[2].detail).toEqual({
			text: 'Υπολογιστής · τελευταία χρήση σήμερα 10:12',
			danger: false
		});
	});

	it('🔴 D-W63-13: this browser’s station (its memory) is «Αυτός ο υπολογιστής» — its name, where it prints, the browser under it; never among the others', () => {
		const model = tillDevicesModel({ ...base, stationId: W });
		expect(model.me).toEqual({
			id: W,
			name: 'edoctor web',
			line: 'Εκτύπωση από τον browser',
			detail: { text: 'Chrome σε Mac', danger: false }
		});
		expect(model.others.map((row) => row.id)).toEqual([A, B]);
		// A remembered station the office no longer has is no station: the browser itself.
		const gone = tillDevicesModel({ ...base, stationId: '0199c000-0000-7000-8000-0000000000ff' });
		expect(gone.me.id).toBeNull();
		expect(gone.others).toHaveLength(3);
	});

	it('🔴 D-W63-13: issues receipts in another office — «Κόβει αποδείξεις στο ιατρείο {ιατρείο}»; none here «Καμία συσκευή σε αυτό το ιατρείο.»', () => {
		const model = tillDevicesModel({ ...base, devices: [], elsewhere: 'Λεωφ. Κηφισίας 120' });
		expect(model.me).toEqual({
			id: null,
			name: 'Chrome σε Mac',
			line: 'Κόβει αποδείξεις στο ιατρείο Λεωφ. Κηφισίας 120',
			detail: null
		});
		expect(model.elsewhere).toBe(true);
		expect(model.empty).toBe('Καμία συσκευή σε αυτό το ιατρείο.');
		// Its own station in the office shown wins: it issues receipts here too.
		const here = tillDevicesModel({ ...base, stationId: W, elsewhere: 'Λεωφ. Κηφισίας 120' });
		expect(here.me.id).toBe(W);
		expect(here.elsewhere).toBe(false);
	});

	it('the words of none: «Καμία άλλη συσκευή σε αυτό το ιατρείο.» with two offices, «Καμία άλλη συσκευή.» with one', () => {
		expect(tillDevicesModel({ ...base, devices: [] }).empty).toBe(
			'Καμία άλλη συσκευή σε αυτό το ιατρείο.'
		);
		expect(tillDevicesModel({ ...base, devices: [], many: false }).empty).toBe(
			'Καμία άλλη συσκευή.'
		);
		expect(tillDevicesModel({ ...base, devices: [], many: false, locale: 'en' }).empty).toBe(
			'No other device.'
		);
	});

	it('🔴 U-301.1 · the title and the lead: «Αυτός ο browser» on a phone or a tablet, else «Αυτός ο υπολογιστής»; «… σε αυτό το ιατρείο …» with two offices', () => {
		expect(tillDevicesMeTitle(true, 'el')).toBe('Αυτός ο browser');
		expect(tillDevicesMeTitle(false, 'el')).toBe('Αυτός ο υπολογιστής');
		expect(tillDevicesMeTitle(false, 'en')).toBe('This computer');
		expect(tillDevicesLead(true, 'el')).toBe(
			'Οι συσκευές που κόβουν αποδείξεις σε αυτό το ιατρείο, και πού τυπώνει η καθεμία.'
		);
		expect(tillDevicesLead(false, 'el')).toBe(
			'Οι συσκευές που κόβουν αποδείξεις, και πού τυπώνει η καθεμία.'
		);
	});
});

describe('D-W63-13 · which office the page shows (card w63-w1)', () => {
	it('the one its address names; else this browser’s till office while it is his with a till; else the seat', () => {
		expect(tillDevicesOfficeOf(SECOND, SEAT, OFFICES)?.id).toBe(SECOND);
		expect(tillDevicesOfficeOf(null, SECOND, OFFICES)?.id).toBe(SECOND);
		expect(tillDevicesOfficeOf(null, null, OFFICES)?.id).toBe(SEAT);
		// (negative) U-65.6: another doctor's office, or an office without a till, as the browser's — the seat.
		expect(tillDevicesOfficeOf('0199c000-0000-7000-8000-000000000999', null, OFFICES)?.id).toBe(
			SEAT
		);
		expect(tillDevicesOfficeOf(null, '0199c000-0000-7000-8000-000000000999', OFFICES)?.id).toBe(
			SEAT
		);
		expect(tillDevicesOfficeOf(null, THIRD, OFFICES)?.id).toBe(SEAT);
		expect(tillDevicesOfficeOf(null, null, [])).toBeNull();
	});

	it('«elsewhere» only for ANOTHER office of his with a till', () => {
		expect(tillDevicesElsewhere(OFFICES[1], SEAT, OFFICES)).toBe('Λεωφ. Κηφισίας 120');
		expect(tillDevicesElsewhere(OFFICES[0], SEAT, OFFICES)).toBeNull();
		expect(tillDevicesElsewhere(OFFICES[0], null, OFFICES)).toBeNull();
		expect(tillDevicesElsewhere(OFFICES[0], THIRD, OFFICES)).toBeNull();
		expect(
			tillDevicesElsewhere(OFFICES[0], '0199c000-0000-7000-8000-000000000999', OFFICES)
		).toBeNull();
	});
});
