import { describe, expect, it } from 'vitest';
import type { TillDevice, TillDeviceStationPrinter } from '$modules/till/api/devices';
import type { TillWebEcrTerminal } from '$modules/till/api/terminals';
import type { TillOffice } from '$modules/till/lib/offices';
import {
	isTillDeviceDefaultName,
	tillBrowserDeviceOf,
	tillDeviceCardLine,
	tillDeviceEyebrow,
	tillDeviceFailedLine,
	tillDeviceLead,
	tillDeviceNameLine,
	tillDeviceNameProblem,
	tillDeviceNameTyped,
	tillDeviceOfficeChoices,
	tillDevicePrintRows,
	tillDevicePrintsLine,
	tillDevicePrintsShown,
	tillDeviceRemoveWords,
	tillDeviceWebEcrChoices,
	tillDeviceWebEcrFoot,
	tillDeviceWebEcrShown
} from './index';

/*
 * Wave 6.3 · screen 125 «Η συσκευή» (card w63-w2; U-301; D-W63-0A, 20 … 27; `review/wave6/print.js` `devicePage`,
 * `sheet`): the page's words and rules. The clock pinned (Friday 11 December 2026, 11:30 Athens); made-up devices.
 */

const NOW = Date.parse('2026-12-11T09:30:00.000Z');
const A = '0199c000-0000-7000-8000-0000000000a1';
const W = '0199c000-0000-7000-8000-0000000000a5';
const SEAT = '0199c000-0000-7000-8000-000000000101';
const SECOND = '0199c000-0000-7000-8000-000000000102';
const THIRD = '0199c000-0000-7000-8000-000000000103';
const KEY = 'aaaaaaaa-0000-4000-8000-000000000001';

const device = (extra: Partial<TillDevice> = {}): TillDevice => ({
	id: A,
	name: 'Sunmi V3H ρεσεψιόν',
	browser: false,
	system: 'android',
	deviceKey: 'seed-sunmi-v3h',
	printsReceipts: true,
	printer: { label: 'Ενσωματωμένος εκτυπωτής', paper: 57 },
	printers: 1,
	lastSeenAt: '2026-12-11T09:02:00.000Z',
	lastPrint: { at: '2026-12-11T09:02:00.000Z', failed: true },
	printerAttention: true,
	...extra
});
const web = (extra: Partial<TillDevice> = {}) =>
	device({
		id: W,
		name: 'edoctor web',
		browser: true,
		system: null,
		deviceKey: KEY,
		printer: null,
		printers: 0,
		lastPrint: null,
		printerAttention: false,
		lastSeenAt: '2026-12-11T08:12:00.000Z',
		...extra
	});
const printer = (extra: Partial<TillDeviceStationPrinter> = {}): TillDeviceStationPrinter => ({
	id: '0199c000-0000-7000-8000-0000000000b1',
	label: 'Ενσωματωμένος εκτυπωτής',
	paper: 57,
	main: true,
	failedAt: null,
	...extra
});
const office = (id: string, title: string, till: boolean, seat = false): TillOffice => ({
	id,
	title,
	town: '115 26 Αθήνα',
	address: `${title}, 115 26 Αθήνα`,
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

describe('«Η συσκευή» — who it is and what it says (wave 6.3 · screen 125, D-W63-0A · D-W63-26)', () => {
	it('🔴 D-W63-0A: this browser’s own station — the one its memory names in the office, else the browser’s with its device key; none else', () => {
		const list = [device(), web()];
		expect(tillBrowserDeviceOf(list, W, null)?.id).toBe(W);
		expect(tillBrowserDeviceOf(list, null, KEY)?.id).toBe(W);
		expect(tillBrowserDeviceOf(list, '0199c000-0000-7000-8000-0000000000ff', KEY)?.id).toBe(W);
		expect(tillBrowserDeviceOf(list, null, null)).toBeNull();
		// (negative) a device’s key is never this browser’s, nor a key of nobody’s.
		expect(tillBrowserDeviceOf(list, null, 'seed-sunmi-v3h')).toBeNull();
		expect(tillBrowserDeviceOf(list, null, 'bbbbbbbb-0000-4000-8000-000000000001')).toBeNull();
	});

	it('D-W63-26 · U-301.1 (`print.js` `eye`, `lead`): «Αυτός ο υπολογιστής» / «Αυτός ο browser» · «{browser} · σε χρήση τώρα»; another device «Συσκευή» · «Android · τελευταία χρήση σήμερα 11:02»; a computer «Υπολογιστής · …»; after 30 days «δεν έχει χρησιμοποιηθεί από …»', () => {
		expect(tillDeviceEyebrow(true, false, 'el')).toBe('Αυτός ο υπολογιστής');
		expect(tillDeviceEyebrow(true, true, 'el')).toBe('Αυτός ο browser');
		expect(tillDeviceEyebrow(false, true, 'el')).toBe('Συσκευή');
		expect(tillDeviceLead(web(), true, 'Chrome σε Mac', NOW, 'el')).toBe(
			'Chrome σε Mac · σε χρήση τώρα'
		);
		expect(tillDeviceLead(device(), false, 'Chrome σε Mac', NOW, 'el')).toBe(
			'Android · τελευταία χρήση σήμερα 11:02'
		);
		expect(tillDeviceLead(device({ system: 'ios' }), false, '', NOW, 'el')).toBe(
			'iOS · τελευταία χρήση σήμερα 11:02'
		);
		expect(tillDeviceLead(web(), false, 'Chrome σε Mac', NOW, 'el')).toBe(
			'Υπολογιστής · τελευταία χρήση σήμερα 10:12'
		);
		expect(
			tillDeviceLead(device({ lastSeenAt: '2026-09-12T07:00:00.000Z' }), false, '', NOW, 'el')
		).toBe('Android · δεν έχει χρησιμοποιηθεί από 12 Σεπτεμβρίου');
		expect(tillDeviceLead(device({ lastSeenAt: null }), false, '', NOW, 'el')).toBe('Android');
		expect(tillDeviceLead(web({ lastSeenAt: null }), false, '', NOW, 'el')).toBe('Υπολογιστής');
		expect(tillDeviceLead(device(), false, '', NOW, 'en')).toBe('Android · last used today 11:02');
	});

	it('D-W63-26 (`print.js` `err`): «Ο εκτυπωτής δεν απάντησε» of another device — the latest failed print of its printers; none without attention, never for a browser', () => {
		expect(
			tillDeviceFailedLine(
				device({ lastPrint: null }),
				[printer({ failedAt: '2026-12-11T09:02:00.000Z' })],
				NOW,
				'el'
			)
		).toBe(
			'Στην τελευταία απόδειξη, σήμερα 11:02. Ελέγξτε τη συσκευή: να είναι ανοιχτή, με χαρτί στον εκτυπωτή.'
		);
		expect(
			tillDeviceFailedLine(
				device({ lastPrint: null }),
				[printer(), printer({ id: 'x', main: false, failedAt: '2026-12-10T16:40:00.000Z' })],
				NOW,
				'el'
			)
		).toBe(
			'Στην τελευταία απόδειξη, χθες 18:40. Ελέγξτε τη συσκευή: να είναι ανοιχτή, με χαρτί στον εκτυπωτή.'
		);
		expect(tillDeviceFailedLine(device({ lastPrint: null }), [], NOW, 'el')).toBe(
			'Ελέγξτε τη συσκευή: να είναι ανοιχτή, με χαρτί στον εκτυπωτή.'
		);
		expect(tillDeviceFailedLine(device({ printerAttention: false }), null, NOW, 'el')).toBeNull();
		expect(tillDeviceFailedLine(web({ printerAttention: true }), null, NOW, 'el')).toBeNull();
	});
});

describe('«Όνομα» (D-W63-20 · D-W63-26, `print.js` `name`, `nameErr`)', () => {
	it('the hint for a browser still «edoctor web» (and «(2)» …); else where the name shows', () => {
		expect(isTillDeviceDefaultName(web())).toBe(true);
		expect(isTillDeviceDefaultName(web({ name: 'edoctor web (2)' }))).toBe(true);
		expect(isTillDeviceDefaultName(web({ name: 'edoctor web (2) ρεσεψιόν' }))).toBe(false);
		expect(isTillDeviceDefaultName(device({ name: 'edoctor web' }))).toBe(false);
		expect(tillDeviceNameLine(web(), 'el')).toBe(
			'Δώστε ένα όνομα που λέει πού είναι, π.χ. «Υπολογιστής ρεσεψιόν».'
		);
		expect(tillDeviceNameLine(web({ name: 'Υπολογιστής ρεσεψιόν' }), 'el')).toBe(
			'Έτσι φαίνεται στη λίστα συσκευών.'
		);
		expect(tillDeviceNameLine(device(), 'el')).toBe(
			'Έτσι φαίνεται στη λίστα και στην «Πληρωμή» του υπολογιστή.'
		);
	});

	it('D-W63-0M: none typed, another device’s of the office without regard to case (Greek too) — its own name is no problem', () => {
		const list = [device(), web(), device({ id: 'x', name: 'iPhone 15' })];
		expect(tillDeviceNameProblem('   ', device(), list)).toBe('required');
		expect(tillDeviceNameProblem('IPHONE 15', device(), list)).toBe('taken');
		expect(
			tillDeviceNameProblem('ΣΟΥΝΜΙ', web(), [...list, device({ id: 'y', name: 'σουνμι' })])
		).toBe('taken');
		expect(tillDeviceNameProblem('Sunmi V3H ρεσεψιόν', device(), list)).toBeNull();
		expect(tillDeviceNameProblem(' Υπολογιστής ρεσεψιόν ', web(), list)).toBeNull();
	});

	it('U-65.6 (negative): a control character leaves nothing; 60 code points at most (Greek, emoji)', () => {
		expect(tillDeviceNameTyped('Υπολογιστής\u0000\u0007 ρεσεψιόν\u009F')).toBe(
			'Υπολογιστής ρεσεψιόν'
		);
		expect(tillDeviceNameTyped('α'.repeat(70))).toHaveLength(60);
		expect([...tillDeviceNameTyped('🖨'.repeat(70))]).toHaveLength(60);
		expect(tillDeviceNameTyped('<img src=x onerror=alert(1)>')).toBe(
			'<img src=x onerror=alert(1)>'
		);
	});
});

describe('«Εκτύπωση», «Κάρτα», «Τερματικά WebECR» (D-W63-26 · U-292.1 · U-302.1)', () => {
	it('a computer «Από τον browser»; a device without a printer; a device’s printers read only, «· κύριος» with two', () => {
		expect(tillDevicePrintRows(web(), [], 'el')).toEqual([
			{
				id: 'browser',
				label: 'Από τον browser',
				line: 'Ανοίγει το παράθυρο εκτύπωσης του browser, συνήθως για A4.'
			}
		]);
		expect(tillDevicePrintRows(device({ printers: 0 }), [], 'el')).toEqual([
			{
				id: 'none',
				label: 'Χωρίς εκτυπωτή',
				line: 'Συνδέεται από την ίδια τη συσκευή, γιατί εκεί είναι το Bluetooth.'
			}
		]);
		expect(tillDevicePrintRows(device(), [printer()], 'el').map((row) => row.line)).toEqual([
			'Χαρτί 57 mm · αλλάζει από την ίδια τη συσκευή.'
		]);
		expect(
			tillDevicePrintRows(
				device({ printers: 2 }),
				[printer(), printer({ id: 'x', label: 'PT-210', paper: 80, main: false })],
				'el'
			).map((row) => `${row.label} | ${row.line}`)
		).toEqual([
			'Ενσωματωμένος εκτυπωτής | Χαρτί 57 mm · κύριος · αλλάζει από την ίδια τη συσκευή.',
			'PT-210 | Χαρτί 80 mm · αλλάζει από την ίδια τη συσκευή.'
		]);
		expect(tillDevicePrintRows(device(), [printer({ paper: null })], 'el')[0].line).toBe(
			'Αλλάζει από την ίδια τη συσκευή.'
		);
	});

	it('U-301: «Τυπώνει αποδείξεις» always for a browser, for a device only with a printer — and its line now', () => {
		expect(tillDevicePrintsShown(web())).toBe(true);
		expect(tillDevicePrintsShown(device())).toBe(true);
		expect(tillDevicePrintsShown(device({ printers: 0, printer: null }))).toBe(false);
		expect(tillDevicePrintsLine(web(), true, true, false, 'el')).toBe(
			'Η «Εκτύπωση» της «Πληρωμής» ανοίγει την εκτύπωση του browser.'
		);
		expect(tillDevicePrintsLine(web(), false, true, false, 'el')).toBe(
			'Κλειστό· η «Εκτύπωση» δεν φαίνεται σε αυτόν τον υπολογιστή.'
		);
		expect(tillDevicePrintsLine(web(), false, true, true, 'el')).toBe(
			'Κλειστό· η «Εκτύπωση» δεν φαίνεται σε αυτόν τον browser.'
		);
		expect(tillDevicePrintsLine(device(), true, false, false, 'el')).toBe(
			'Η «Εκτύπωση» βγαίνει εδώ, και όταν ο υπολογιστής στέλνει την πληρωμή σε αυτή τη συσκευή.'
		);
		expect(tillDevicePrintsLine(device(), false, false, false, 'el')).toBe(
			'Κλειστό· η «Εκτύπωση» δεν φαίνεται εδώ. Όταν η πληρωμή έρχεται από τον υπολογιστή, τυπώνει ο υπολογιστής.'
		);
	});

	it('another device’s card read only; none for a browser', () => {
		expect(tillDeviceCardLine(device(), { provider: 'viva', tid: '16004521' }, 'el')).toBe(
			'Viva · TID 16004521'
		);
		expect(tillDeviceCardLine(device(), null, 'el')).toBe('Χωρίς κάρτα');
		expect(tillDeviceCardLine(web(), { provider: 'viva', tid: '16004521' }, 'el')).toBeNull();
	});

	it('🔴 D-W63-09 · U-292.1: a box per terminal, ticked unless the device hides it; the line for a device / a computer / this browser on a phone', () => {
		const terminals: TillWebEcrTerminal[] = [
			{ id: 'e1', name: 'Ρεσεψιόν', acquirer: 'worldline', tid: '87654321', state: 'active' },
			{
				id: 'e2',
				name: null,
				acquirer: 'nbg',
				tid: '12345678',
				state: 'off',
				hiddenStations: [A]
			}
		];
		expect(tillDeviceWebEcrChoices(terminals, 'el')).toEqual([
			{ value: 'e1', label: 'Ρεσεψιόν', detail: 'Worldline · TID 87654321' },
			{ value: 'e2', label: 'Τερματικό 12345678', detail: 'Εθνική Τράπεζα · TID 12345678' }
		]);
		expect(tillDeviceWebEcrShown(terminals, A)).toEqual(['e1']);
		expect(tillDeviceWebEcrShown(terminals, W)).toEqual(['e1', 'e2']);
		expect(tillDeviceWebEcrFoot(device(), false, false, 'el')).toMatch(
			/^Όσα είναι επιλεγμένα φαίνονται στην «Πληρωμή» αυτής της συσκευής\. /u
		);
		expect(tillDeviceWebEcrFoot(web(), true, false, 'el')).toMatch(/αυτού του υπολογιστή\. /u);
		expect(tillDeviceWebEcrFoot(web(), true, true, 'el')).toMatch(/αυτού του browser\. /u);
		expect(tillDeviceWebEcrFoot(web(), false, true, 'el')).toMatch(/αυτού του υπολογιστή\. /u);
	});
});

describe('«Ιατρείο» and «Αφαίρεση συσκευής» (D-W63-0A · D-W63-21 · D-W63-26 · U-255)', () => {
	it('D-W63-26: the offices with a till, the one it is in chosen; never one where the same device has a station already', () => {
		const offices = [
			office(SEAT, 'Λεωφ. Κηφισίας 120', true, true),
			office(SECOND, 'Πατησίων 45', true),
			office(THIRD, 'Ερμού 10', false)
		];
		expect(tillDeviceOfficeChoices(offices, SEAT, [], 'el')).toEqual([
			{ value: SEAT, label: 'Λεωφ. Κηφισίας 120', detail: '115 26 Αθήνα · έδρα' },
			{ value: SECOND, label: 'Πατησίων 45', detail: '115 26 Αθήνα' }
		]);
		expect(tillDeviceOfficeChoices(offices, SEAT, [SECOND], 'el').map((c) => c.value)).toEqual([
			SEAT
		]);
		expect(tillDeviceOfficeChoices(offices, SEAT, [SEAT], 'el').map((c) => c.value)).toEqual([
			SEAT,
			SECOND
		]);
	});

	it('U-255 · D-W63-21: the question — what leaves with it (printer(s), card), what stays, «Αν κόψει ξανά απόδειξη ή συνδέσει εκτυπωτή …»', () => {
		expect(tillDeviceRemoveWords(device(), true, false, 'el')).toEqual({
			blocked: false,
			title: 'Αφαίρεση του «Sunmi V3H ρεσεψιόν»;',
			lines: [
				'Δεν θα φαίνεται πια στις συσκευές, ούτε στην «Πληρωμή» του υπολογιστή. Μαζί φεύγουν ο εκτυπωτής και η κάρτα της. Οι αποδείξεις που έκοψε μένουν όπως είναι. Αν κόψει ξανά απόδειξη ή συνδέσει εκτυπωτή, μπαίνει πάλι στη λίστα.'
			]
		});
		expect(tillDeviceRemoveWords(device({ printers: 2 }), false, false, 'el').lines[0]).toContain(
			'Μαζί φεύγουν οι εκτυπωτές της.'
		);
		expect(tillDeviceRemoveWords(device({ printers: 0 }), true, false, 'el').lines[0]).toContain(
			'Μαζί φεύγει η κάρτα της.'
		);
		expect(
			tillDeviceRemoveWords(device({ printers: 0 }), false, false, 'el').lines[0]
		).not.toContain('Μαζί');
		expect(tillDeviceRemoveWords(web(), true, false, 'el').lines[0]).toBe(
			'Δεν θα φαίνεται πια στις συσκευές. Οι αποδείξεις που έκοψε μένουν όπως είναι. Αν κόψει ξανά απόδειξη ή συνδέσει εκτυπωτή, μπαίνει πάλι στη λίστα.'
		);
		// 🔴 D-W63-21 (negative): the old words of opening «Ταμείο» are gone.
		expect(tillDeviceRemoveWords(device(), true, false, 'el').lines[0]).not.toContain('ανοίξει');
	});

	it('D-W63-26: a card payment on it that waits — «Δεν αφαιρείται ακόμη» and why', () => {
		expect(tillDeviceRemoveWords(device(), true, true, 'el')).toEqual({
			blocked: true,
			title: 'Δεν αφαιρείται ακόμη',
			lines: [
				'Μια πληρωμή με κάρτα σε αυτή τη συσκευή περιμένει απόφαση («Δεν ολοκληρώθηκε»). Κλείστε την πρώτα, για να μη χαθεί αν πληρώθηκε.'
			]
		});
	});
});
