import { describe, expect, it } from 'vitest';
import { tillQueryKeys } from '$modules/till/api/keys';
import { mapTillDevicePrinters, mapTillDevices, toTillDeviceUpdateBody } from './map';
import { tillDevicePrintersQuery, tillDevicesQuery } from './queries';

/*
 * Wave 6.3 · screen 124 (card w63-w1; D-W63-06 … 08, 11; `w63-b1` §3): one office's devices as the contract writes them
 * (`PrintStationListItemView`), read field by field. Made-up ids and names.
 */

const A = '0199c000-0000-7000-8000-0000000000a1';
const B = '0199c000-0000-7000-8000-0000000000a2';
const OFFICE = '0199c000-0000-7000-8000-000000000101';

const station = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
	id,
	doctorId: '0199c000-0000-7000-8000-0000000000d1',
	officeId: OFFICE,
	stationName: name,
	stationType: 'DEVICE_APP',
	platform: 'android',
	thermalPrintEnabled: true,
	browserColorPrintEnabled: false,
	hasActiveDefaultThermalPrinter: true,
	printCapable: true,
	pushDeviceId: 'PUSH-TOKEN',
	lastSeenAt: '2026-12-11T09:12:00.000Z',
	archivedAt: null,
	createdAt: '2026-11-20T10:00:00.000Z',
	updatedAt: '2026-11-20T10:00:00.000Z',
	defaultPrinter: {
		label: 'Ενσωματωμένος εκτυπωτής',
		connectionType: 'BLUETOOTH',
		paperWidth: '58'
	},
	printerCount: 1,
	lastPrint: { at: '2026-12-11T09:02:00.000Z', outcome: 'FAILED', reason: 'NO_RESPONSE' },
	printerAttention: true,
	deviceKey: 'seed-sunmi-v3h',
	...extra
});

describe('🔴 D-W63-11 · one office’s devices, field by field (card w63-w1)', () => {
	// Widened by D-W63-0A · D-W63-26 (card w63-w2, screen 125): each device also keeps its system, its device key and its ONE
	// switch «Τυπώνει αποδείξεις» of its kind.
	it('🔴 D-W63-07 · D-W63-06: the name, the main printer by its name and paper (`58` ⇒ 57 mm), the count, the last use, the last print and whether a printer needs a look — in the server’s order', () => {
		expect(
			mapTillDevices([
				station(A, 'Sunmi V3H'),
				station(B, 'edoctor web', {
					stationType: 'BROWSER_CLIENT',
					platform: 'web',
					browserColorPrintEnabled: true,
					thermalPrintEnabled: false,
					defaultPrinter: null,
					printerCount: 0,
					lastSeenAt: null,
					lastPrint: null,
					printerAttention: false,
					deviceKey: null
				})
			] as never)
		).toEqual([
			{
				id: A,
				name: 'Sunmi V3H',
				browser: false,
				system: 'android',
				deviceKey: 'seed-sunmi-v3h',
				printsReceipts: true,
				printer: { label: 'Ενσωματωμένος εκτυπωτής', paper: 57 },
				printers: 1,
				lastSeenAt: '2026-12-11T09:12:00.000Z',
				lastPrint: { at: '2026-12-11T09:02:00.000Z', failed: true },
				printerAttention: true
			},
			{
				id: B,
				name: 'edoctor web',
				browser: true,
				system: null,
				deviceKey: null,
				printsReceipts: true,
				printer: null,
				printers: 0,
				lastSeenAt: null,
				lastPrint: null,
				printerAttention: false
			}
		]);
		const eighty = mapTillDevices([
			station(A, 'Samsung', {
				defaultPrinter: { label: 'PT-210', connectionType: 'NETWORK', paperWidth: '80' },
				printerCount: 2,
				lastPrint: { at: '2026-12-10T16:40:00.000Z', outcome: 'PRINTED', reason: null }
			})
		] as never);
		expect(eighty[0].printer).toEqual({ label: 'PT-210', paper: 80 });
		expect(eighty[0].printers).toBe(2);
		expect(eighty[0].lastPrint).toEqual({ at: '2026-12-10T16:40:00.000Z', failed: false });
	});

	it('(negative) U-65.6 · D-W63-08: nothing of the push id, the doctor, the office, a MAC or an IP is kept, even when an answer carries it', () => {
		const [kept] = mapTillDevices([
			station(A, 'Sunmi V3H', {
				defaultPrinter: {
					label: 'Ενσωματωμένος εκτυπωτής',
					connectionType: 'BLUETOOTH',
					paperWidth: '58',
					macAddress: '00:11:22:33:44:55',
					ipAddress: '192.168.1.50'
				}
			})
		] as never);
		const text = JSON.stringify(kept);
		expect(text).not.toContain('PUSH-TOKEN');
		expect(text).not.toContain('00:11:22');
		expect(text).not.toContain('192.168');
		expect(text).not.toContain(OFFICE);
		expect(text).not.toContain('0199c000-0000-7000-8000-0000000000d1');
	});

	it('(negative) U-65.6: a row without an id or a name, a second with the same id, an unknown paper or outcome, a broken instant or count — none of it', () => {
		expect(mapTillDevices(null)).toEqual([]);
		expect(mapTillDevices({ stations: [] } as never)).toEqual([]);
		expect(
			mapTillDevices([
				station('x', 'Χωρίς id'),
				station(A, '   '),
				{ id: A },
				'x',
				station(A, 'Πρώτο'),
				station(A, 'Δεύτερο με το ίδιο id')
			] as never).map((device) => device.name)
		).toEqual(['Πρώτο']);
		const [odd] = mapTillDevices([
			station(A, 'x'.repeat(300), {
				defaultPrinter: { label: 'A4 γραφείου', connectionType: 'SYSTEM', paperWidth: 'A4' },
				printerCount: -3,
				lastSeenAt: '2026-12-11',
				lastPrint: { at: '2026-12-11T09:02:00.000Z', outcome: 'MAYBE' },
				printerAttention: 'true'
			})
		] as never);
		expect(odd.name).toHaveLength(120);
		expect(odd.printer).toEqual({ label: 'A4 γραφείου', paper: null });
		// A main printer counts once even when a broken count says none.
		expect(odd.printers).toBe(1);
		expect(odd.lastSeenAt).toBeNull();
		expect(odd.lastPrint).toBeNull();
		expect(odd.printerAttention).toBe(false);
	});

	it('the read: ONE office under `devices()` (what changes a device makes every list old), personal, again at the front', () => {
		const options = tillDevicesQuery(OFFICE);
		expect(options.queryKey).toEqual(['till', 'devices', OFFICE]);
		expect(options.queryKey.slice(0, 2)).toEqual(tillQueryKeys.devices());
		expect(options.meta).toEqual({ personal: true });
		expect(options.refetchOnWindowFocus).toBe('always');
	});

	it('🔴 D-W63-0A (negative) U-65.6: a device key only in the server’s pattern; a browser’s «Τυπώνει» is its colour print, a device’s its thermal one', () => {
		const [ios, upper, web] = mapTillDevices([
			station(A, 'iPhone 15', {
				platform: 'ios',
				deviceKey: '<img src=x>',
				thermalPrintEnabled: false
			}),
			station(B, 'Samsung', { deviceKey: 'ABCDEF-1234' }),
			station('0199c000-0000-7000-8000-0000000000a3', 'edoctor web', {
				stationType: 'BROWSER_CLIENT',
				platform: 'web',
				thermalPrintEnabled: true,
				browserColorPrintEnabled: false,
				deviceKey: 'aaaaaaaa-0000-4000-8000-000000000001'
			})
		] as never);
		expect(ios).toMatchObject({ system: 'ios', deviceKey: null, printsReceipts: false });
		expect(upper.deviceKey).toBeNull();
		expect(web).toMatchObject({
			browser: true,
			system: null,
			deviceKey: 'aaaaaaaa-0000-4000-8000-000000000001',
			printsReceipts: false
		});
	});
});

describe('🔴 D-W63-26 · D-W63-08 · one device’s printers and its writes (card w63-w2, screen 125)', () => {
	const P1 = '0199c000-0000-7000-8000-0000000000b1';
	const P2 = '0199c000-0000-7000-8000-0000000000b2';
	const printer = (id: string, label: string, extra: Record<string, unknown> = {}) => ({
		id,
		stationId: A,
		label,
		connectionType: 'BLUETOOTH',
		macAddress: '00:11:22:33:44:55',
		ipAddress: '192.168.1.50',
		paperWidth: '58',
		enabled: true,
		isDefault: false,
		lastPrintAt: null,
		lastPrintOutcome: null,
		lastPrintFailureReason: null,
		archivedAt: null,
		createdAt: '2026-11-20T10:00:00.000Z',
		updatedAt: '2026-11-20T10:00:00.000Z',
		...extra
	});

	it('D-W63-26: the main one first, each by its name and paper, its failed last print alone — never its MAC or its IP (U-169)', () => {
		const printers = mapTillDevicePrinters([
			printer(P2, 'PT-210', { paperWidth: '80' }),
			printer(P1, 'Ενσωματωμένος εκτυπωτής', {
				isDefault: true,
				lastPrintAt: '2026-12-11T09:02:00.000Z',
				lastPrintOutcome: 'FAILED',
				lastPrintFailureReason: 'NO_RESPONSE'
			})
		] as never);
		expect(printers).toEqual([
			{
				id: P1,
				label: 'Ενσωματωμένος εκτυπωτής',
				paper: 57,
				main: true,
				failedAt: '2026-12-11T09:02:00.000Z'
			},
			{ id: P2, label: 'PT-210', paper: 80, main: false, failedAt: null }
		]);
		const text = JSON.stringify(printers);
		expect(text).not.toContain('00:11:22');
		expect(text).not.toContain('192.168');
		expect(text).not.toContain('NO_RESPONSE');
	});

	it('(negative) U-65.6: none marked main ⇒ the first; a printed last print, a broken one, no id or name, a second id — none of it', () => {
		const printers = mapTillDevicePrinters([
			printer('x', 'Χωρίς id'),
			printer(P1, '  '),
			printer(P2, 'PT-210', {
				lastPrintAt: '2026-12-11T09:02:00.000Z',
				lastPrintOutcome: 'PRINTED'
			}),
			printer(P2, 'Ξανά το ίδιο'),
			printer(P1, 'Δεύτερος', {
				lastPrintAt: '2026-12-11',
				lastPrintOutcome: 'FAILED',
				paperWidth: 'A4'
			})
		] as never);
		expect(printers).toEqual([
			{ id: P2, label: 'PT-210', paper: 57, main: true, failedAt: null },
			{ id: P1, label: 'Δεύτερος', paper: null, main: false, failedAt: null }
		]);
		expect(mapTillDevicePrinters(null)).toEqual([]);
		expect(mapTillDevicePrinters({ printers: [] } as never)).toEqual([]);
	});

	it('D-W63-26: a press as the `PATCH` — the name trimmed, or the ONE switch of its kind; the office always', () => {
		expect(
			toTillDeviceUpdateBody(OFFICE, { kind: 'name', name: '  Υπολογιστής ρεσεψιόν ' })
		).toEqual({
			officeId: OFFICE,
			stationName: 'Υπολογιστής ρεσεψιόν'
		});
		expect(toTillDeviceUpdateBody(OFFICE, { kind: 'prints', browser: true, on: false })).toEqual({
			officeId: OFFICE,
			browserColorPrintEnabled: false
		});
		expect(toTillDeviceUpdateBody(OFFICE, { kind: 'prints', browser: false, on: true })).toEqual({
			officeId: OFFICE,
			thermalPrintEnabled: true
		});
	});

	it('the read: ONE device’s printers under `devices()`, personal', () => {
		const options = tillDevicePrintersQuery(A, OFFICE);
		expect(options.queryKey.slice(0, 2)).toEqual(tillQueryKeys.devices());
		expect(options.queryKey).toEqual(['till', 'devices', 'printers', A, OFFICE]);
		expect(options.meta).toEqual({ personal: true });
	});
});
