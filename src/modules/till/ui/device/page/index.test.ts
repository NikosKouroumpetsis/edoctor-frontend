import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { tillStationStorageKey } from '$shared/config/env';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { readTillOffice, writeTillOffice } from '$shared/storage/till-office-storage';
import { readTillStation, writeTillStation } from '$shared/storage/till-station-storage';
import { ToastState } from '$shared/ui/molecules/toast';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import Harness from '$modules/till/ui/settings/page/till-settings.harness.svelte';

/*
 * Wave 6.3 · screen 125 «Η συσκευή» (card w63-w2; U-301, U-255, U-292.1; D-W63-0A, 20 … 27; `review/wave6/print.js`
 * `devicePage`, `sheet`, `q25=…`, `d25=…`): one device of the office, inside «Ρυθμίσεις ταμείου». The server stubbed at
 * `fetch` (the contract's envelopes and codes, `w63-b2`), the browser's user agent and memory set here; the clock pinned
 * (Friday 11 December 2026, 11:30 Athens); made-up offices, devices, printers and terminals (the seed's of `w63-b2` §8).
 */

const NOW = Date.parse('2026-12-11T09:30:00.000Z');
const SEAT = '0199c000-0000-7000-8000-000000000101';
const SECOND = '0199c000-0000-7000-8000-000000000102';
const IPHONE = '0199c000-0000-7000-8000-0000000000a1';
const SUNMI = '0199c000-0000-7000-8000-0000000000a2';
const SAMSUNG = '0199c000-0000-7000-8000-0000000000a3';
const WEB = '0199c000-0000-7000-8000-0000000000a5';
const LENOVO = '0199c000-0000-7000-8000-0000000000a7';
const PRINTER = '0199c000-0000-7000-8000-0000000000b1';
const ECR = '0199c000-0000-7000-8000-0000000000f1';
const CART = '0199c000-0000-7000-8000-0000000000c1';
const ATTEMPT = '0199c000-0000-7000-8000-0000000000c2';
const KEY = 'aaaaaaaa-0000-4000-8000-000000000001';
const STATIONS = '/erp-print-station/office/stations';
const station = (id: string) => `${STATIONS}/${id}`;

const MAC_CHROME =
	'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const IPHONE_SAFARI =
	'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

const PLACES: TillOfficePlace[] = [
	{
		id: SEAT,
		title: 'Λεωφ. Κηφισίας 120',
		town: '115 26 Αθήνα',
		address: 'Λεωφ. Κηφισίας 120, 115 26 Αθήνα'
	},
	{ id: SECOND, title: 'Πατησίων 45', town: '106 81 Αθήνα', address: 'Πατησίων 45, 106 81 Αθήνα' }
];

const branchRow = (officeId: string, branch: number) => ({
	id: `0199c000-0000-7000-8000-00000000040${branch}`,
	officeId,
	branch,
	taxOffice: 'Α΄ Πειραιά',
	isHq: branch === 0,
	telephoneNumber: null,
	others: null,
	createdAt: '2026-11-27T18:00:00.000Z',
	updatedAt: '2026-11-27T18:00:00.000Z',
	officeOpen: true
});

/** One station of the list as the contract writes it (`PrintStationListItemView`). */
const row = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
	id,
	doctorId: '0199c000-0000-7000-8000-0000000000d1',
	officeId: SEAT,
	stationName: name,
	stationType: 'DEVICE_APP',
	platform: 'android',
	thermalPrintEnabled: false,
	browserColorPrintEnabled: false,
	hasActiveDefaultThermalPrinter: false,
	printCapable: false,
	pushDeviceId: 'PUSH-TOKEN-NEVER-SHOWN',
	deviceKey: null,
	lastSeenAt: null,
	archivedAt: null,
	createdAt: '2026-11-20T10:00:00.000Z',
	updatedAt: '2026-11-20T10:00:00.000Z',
	defaultPrinter: null,
	printerCount: 0,
	lastPrint: null,
	printerAttention: false,
	...extra
});

const SEAT_DEVICES = () => [
	row(IPHONE, 'iPhone 15', {
		platform: 'ios',
		deviceKey: 'seed-iphone-15',
		lastSeenAt: '2026-12-11T09:27:00.000Z'
	}),
	row(SUNMI, 'Sunmi V3H', {
		deviceKey: 'seed-sunmi-v3h',
		lastSeenAt: '2026-12-11T09:12:00.000Z',
		thermalPrintEnabled: true,
		defaultPrinter: {
			label: 'Ενσωματωμένος εκτυπωτής',
			connectionType: 'BLUETOOTH',
			paperWidth: '58'
		},
		printerCount: 1,
		lastPrint: { at: '2026-12-11T09:02:00.000Z', outcome: 'FAILED', reason: 'NO_RESPONSE' },
		printerAttention: true
	}),
	row(SAMSUNG, 'Samsung Galaxy A54', {
		deviceKey: 'seed-samsung-a54',
		lastSeenAt: '2026-12-10T16:40:00.000Z'
	}),
	row(WEB, 'edoctor web', {
		stationType: 'BROWSER_CLIENT',
		platform: 'web',
		browserColorPrintEnabled: true,
		deviceKey: KEY,
		lastSeenAt: '2026-12-11T08:12:00.000Z'
	})
];
const SECOND_DEVICES = () => [
	row(LENOVO, 'Lenovo Tab M10', {
		officeId: SECOND,
		deviceKey: 'seed-lenovo-tab-m10',
		lastSeenAt: '2026-09-12T07:00:00.000Z'
	})
];
const SUNMI_PRINTERS = () => [
	{
		id: PRINTER,
		stationId: SUNMI,
		label: 'Ενσωματωμένος εκτυπωτής',
		connectionType: 'BLUETOOTH',
		macAddress: '00:11:22:33:44:55',
		ipAddress: null,
		paperWidth: '58',
		enabled: true,
		isDefault: true,
		lastPrintAt: '2026-12-11T09:02:00.000Z',
		lastPrintOutcome: 'FAILED',
		lastPrintFailureReason: 'NO_RESPONSE',
		archivedAt: null,
		createdAt: '2026-11-20T10:00:00.000Z',
		updatedAt: '2026-11-20T10:00:00.000Z'
	}
];
const CARDS = () => ({
	stations: [
		{
			id: SUNMI,
			name: 'Sunmi V3H',
			platform: 'android',
			prints: true,
			providers: ['viva'],
			card: { provider: 'viva', tid: '16004521' },
			cardWorks: true,
			stopsIris: false
		},
		{
			id: SAMSUNG,
			name: 'Samsung Galaxy A54',
			platform: 'android',
			prints: false,
			providers: ['viva'],
			card: null,
			cardWorks: false,
			stopsIris: false
		}
	],
	iris: { provider: 'viva', configured: true, options: ['viva'] },
	worldline: { required: false, missing: false, account: null }
});
const TERMINALS = (hidden: string[] = []) => [
	{
		id: ECR,
		label: 'Ρεσεψιόν',
		acquirerType: 'worldline',
		bankTerminalId: '87654321',
		provisionedAt: '2026-11-01T09:00:00.000Z',
		isEnabled: true,
		hiddenStationIds: hidden,
		apiKeyMasked: 'SECRET-MASK'
	}
];

type Reply = { status: number; body: unknown };
type Server = {
	devices?: Record<string, unknown[]>;
	hidden?: string[];
	writes?: Reply[];
};
type Call = { method: string; path: string; search: Record<string, string>; body: unknown };

const ok = (data: unknown, status = 200): Reply => ({
	status,
	body: { status: 'success', message: '', data }
});
const refused = (status: number, errorMessage: string, details?: Record<string, unknown>) => ({
	status,
	body: {
		errorCode: status === 409 ? 'EC415' : 'EC422',
		errorMessage,
		...(details ? { details } : {})
	}
});

/** The server of the page: each office's devices, the Sunmi's printer, the cards, the WebECR terminal; every call kept. */
function serve(server: Server) {
	const calls: Call[] = [];
	const devices = server.devices ?? { [SEAT]: SEAT_DEVICES(), [SECOND]: SECOND_DEVICES() };
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const method = init?.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const search = Object.fromEntries(url.searchParams);
			const body = init?.body ? JSON.parse(String(init.body)) : undefined;
			calls.push({ method, path, search, body });
			let reply: Reply = { status: 404, body: {} };
			if (method !== 'GET') {
				reply = server.writes?.shift() ?? ok({});
			} else if (path === '/doctor/activation/readiness') {
				reply = ok({ blockers: [] });
			} else if (path === '/erp-issuer/branches') {
				reply = ok([branchRow(SEAT, 0), branchRow(SECOND, 1)]);
			} else if (path === STATIONS && devices[search.officeId] !== undefined) {
				reply = ok(devices[search.officeId]);
			} else if (path === `${station(SUNMI)}/printers`) {
				reply = ok(SUNMI_PRINTERS());
			} else if (path === '/erp-financial-settings/office/card-terminals') {
				reply = ok(CARDS());
			} else if (path === '/erp-financial-settings/doctor/webecr-terminals') {
				reply = ok(TERMINALS(server.hidden));
			}
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
	return calls;
}

const media = (matches: boolean) =>
	vi.stubGlobal(
		'matchMedia',
		vi.fn(() => ({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
	);

function agent(userAgent: string) {
	Object.defineProperty(window.navigator, 'userAgent', {
		configurable: true,
		get: () => userAgent
	});
}

function open({
	server = {},
	stationId = SUNMI,
	devicesOffice = SEAT,
	till = 'ACTIVE',
	userAgent = MAC_CHROME,
	wide = true
}: {
	server?: Server;
	stationId?: string;
	devicesOffice?: string | null;
	till?: 'ACTIVE' | 'EXPIRED';
	userAgent?: string;
	wide?: boolean;
} = {}) {
	media(wide);
	agent(userAgent);
	const calls = serve(server);
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	const expire = vi.fn();
	const toasts = new ToastState();
	const show = vi.spyOn(toasts, 'show');
	const session = new Session({
		status: () => 'member',
		member: () => ({ firstName: 'Ελένη' }),
		signOut: async () => undefined,
		expire
	});
	const standing = new DoctorStanding({
		facts: () => ({
			kind: 'doctor',
			notice: null,
			lastMode: 'DOCTOR',
			card: { firstName: 'Ελένη', lastName: 'Παππά', specialtyName: 'Καρδιολόγος' },
			till: { status: till, endsAt: '2026-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	render(Harness, {
		props: {
			client,
			session,
			standing,
			toasts,
			section: 'devices' as const,
			places: PLACES,
			devicesOffice,
			deviceStation: stationId
		}
	});
	return {
		calls,
		expire,
		messages: () => show.mock.calls.map(([entry]) => entry.message)
	};
}

const user = () => userEvent.setup({ delay: null });
const words = (element: Element | null | undefined) =>
	element?.textContent?.replace(/\s+/gu, ' ').trim() ?? '';
const ready = async () => {
	const body = await screen.findByTestId('till-device-body', {}, { timeout: 2000 });
	return body;
};
const writes = (calls: Call[]) => calls.filter((call) => call.method !== 'GET');
const valueOf = (testId: string) =>
	words(screen.getByTestId(testId).querySelector('[data-slot="till-device-value"]'));
const lineOf = (testId: string) =>
	words(screen.getByTestId(testId).querySelector('[data-slot="till-device-value-line"]'));

beforeEach(() => {
	vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
	vi.mocked(goto).mockClear();
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	window.localStorage.clear();
	delete (window.navigator as unknown as Record<string, unknown>).userAgent;
});

describe('«Η συσκευή» — another device (wave 6.3 · screen 125, D-W63-26)', () => {
	it('🔴 D-W63-26 (`d25=d2&q25=prerr`, `w-1440-sunmi.png`): «Συσκευή», its name, «Android · τελευταία χρήση …»; «Ο εκτυπωτής δεν απάντησε» without «Δοκιμαστική»; «Όνομα», «Ιατρείο» with «Αλλαγή»; its printer read only; «Τυπώνει αποδείξεις»; its card read only; the WebECR box; «Αφαίρεση συσκευής» — nothing written on opening', async () => {
		const { calls } = open();
		const body = await ready();
		expect(body).toHaveAttribute('data-station', SUNMI);
		expect(body).not.toHaveAttribute('data-me');
		const page = screen.getByTestId('till-device');
		expect(page).toHaveTextContent('Συσκευή');
		expect(within(page).getByRole('heading', { level: 2, name: 'Sunmi V3H' })).toBeInTheDocument();
		expect(page).toHaveTextContent('Android · τελευταία χρήση σήμερα 11:12');
		const failed = screen.getByTestId('till-device-failed');
		expect(words(failed)).toBe(
			'Ο εκτυπωτής δεν απάντησε Στην τελευταία απόδειξη, σήμερα 11:02. Ελέγξτε τη συσκευή: να είναι ανοιχτή, με χαρτί στον εκτυπωτή.'
		);
		expect(page).not.toHaveTextContent('Δοκιμαστική');
		expect(valueOf('till-device-name')).toBe('Sunmi V3H');
		expect(lineOf('till-device-name')).toBe(
			'Έτσι φαίνεται στη λίστα και στην «Πληρωμή» του υπολογιστή.'
		);
		expect(valueOf('till-device-office')).toBe('Λεωφ. Κηφισίας 120');
		expect(screen.getByTestId('till-device-rename')).toHaveTextContent('Αλλαγή');
		expect(screen.getByTestId('till-device-move')).toHaveTextContent('Αλλαγή');
		expect(words(screen.getByTestId('till-device-printer'))).toBe(
			'Ενσωματωμένος εκτυπωτής Χαρτί 57 mm · αλλάζει από την ίδια τη συσκευή.'
		);
		const prints = within(screen.getByTestId('till-device-prints')).getByRole('switch');
		expect(prints).toHaveAttribute('aria-checked', 'true');
		expect(screen.getByTestId('till-device-print')).toHaveTextContent(
			'Η «Εκτύπωση» βγαίνει εδώ, και όταν ο υπολογιστής στέλνει την πληρωμή σε αυτή τη συσκευή.'
		);
		expect(valueOf('till-device-card')).toBe('Viva · TID 16004521');
		expect(lineOf('till-device-card')).toBe(
			'Αλλάζει από την ίδια τη συσκευή, γιατί εκεί ελέγχεται η εφαρμογή του παρόχου.'
		);
		const ecr = screen.getByTestId('till-device-webecr');
		expect(within(ecr).getByRole('checkbox', { name: /Ρεσεψιόν/u })).toHaveAttribute(
			'aria-checked',
			'true'
		);
		expect(ecr).toHaveTextContent('Worldline · TID 87654321');
		expect(screen.getByTestId('till-device-webecr-foot')).toHaveTextContent(
			'Όσα είναι επιλεγμένα φαίνονται στην «Πληρωμή» αυτής της συσκευής. Ένα νέο τερματικό φαίνεται σε όλες τις συσκευές του ιατρείου.'
		);
		expect(screen.getByTestId('till-device-remove')).toHaveTextContent('Αφαίρεση συσκευής');
		// U-169 · D-W63-08: no MAC, no push id, no key's mask on the page.
		expect(document.body).not.toHaveTextContent('00:11:22');
		expect(document.body).not.toHaveTextContent('PUSH-TOKEN');
		expect(document.body).not.toHaveTextContent('SECRET-MASK');
		// 🔴 D-W63-10 · D-W61-B5: nothing written on opening.
		expect(writes(calls)).toEqual([]);
		expect(window.localStorage.length).toBe(0);
	});

	it('D-W63-26: a device without a printer — «Χωρίς εκτυπωτή», no switch; «Χωρίς κάρτα»', async () => {
		open({ stationId: SAMSUNG });
		await ready();
		expect(words(screen.getByTestId('till-device-printer'))).toBe(
			'Χωρίς εκτυπωτή Συνδέεται από την ίδια τη συσκευή, γιατί εκεί είναι το Bluetooth.'
		);
		expect(screen.queryByTestId('till-device-prints')).toBeNull();
		expect(screen.queryByTestId('till-device-failed')).toBeNull();
		expect(valueOf('till-device-card')).toBe('Χωρίς κάρτα');
	});

	it('🔴 D-W63-09 · U-292.1: a WebECR box — ONE write a press (`PUT …/hidden` unticks, `DELETE` ticks again), the office in its body', async () => {
		const { calls } = open({ server: { hidden: [SAMSUNG] }, stationId: SAMSUNG });
		await ready();
		const box = within(screen.getByTestId('till-device-webecr')).getByRole('checkbox');
		expect(box).toHaveAttribute('aria-checked', 'false');
		await user().click(box);
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0]).toMatchObject({
			method: 'DELETE',
			path: `/erp-financial-settings/doctor/webecr-terminals/${ECR}/stations/${SAMSUNG}/hidden`,
			body: { officeId: SEAT }
		});
	});

	it('🔴 D-W63-09: a ticked box unticked — `PUT …/hidden` for this device alone', async () => {
		const { calls } = open();
		await ready();
		await user().click(within(screen.getByTestId('till-device-webecr')).getByRole('checkbox'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0]).toMatchObject({
			method: 'PUT',
			path: `/erp-financial-settings/doctor/webecr-terminals/${ECR}/stations/${SUNMI}/hidden`,
			body: { officeId: SEAT }
		});
	});

	it('D-W63-26 «Τυπώνει αποδείξεις» of a device: its thermal switch, stored at once', async () => {
		const { calls } = open();
		await ready();
		await user().click(within(screen.getByTestId('till-device-prints')).getByRole('switch'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0]).toMatchObject({
			method: 'PATCH',
			path: station(SUNMI),
			body: { officeId: SEAT, thermalPrintEnabled: false }
		});
	});
});

describe('«Η συσκευή» — «Όνομα» (D-W63-20 · D-W63-26)', () => {
	it('🔴 D-W63-20 (`q25=name|namedup`, `w-1440-name.png`): «Όνομα συσκευής» with its name; none typed and another device’s (no case) said before anything is sent; the server’s 409 in the window; «Αποθηκεύτηκε.»', async () => {
		const { calls, messages } = open({
			server: {
				writes: [
					refused(
						409,
						'Already exist: PRINT_STATION_NAME_TAKEN: another active station of the doctor in this office already has this name.'
					),
					ok({})
				]
			}
		});
		await ready();
		await user().click(screen.getByTestId('till-device-rename'));
		const dialog = await screen.findByTestId('till-device-name-dialog');
		expect(dialog).toHaveTextContent('Όνομα συσκευής');
		expect(dialog).toHaveTextContent('Π.χ. «Sunmi ρεσεψιόν».');
		const field = within(dialog).getByRole('textbox') as HTMLInputElement;
		expect(field.value).toBe('Sunmi V3H');
		expect(field).toHaveAttribute('maxlength', '60');
		await user().clear(field);
		await user().click(screen.getByTestId('till-device-name-save'));
		expect(dialog).toHaveTextContent('Γράψτε ένα όνομα.');
		await user().type(field, 'IPHONE 15');
		await user().click(screen.getByTestId('till-device-name-save'));
		expect(dialog).toHaveTextContent('Υπάρχει ήδη συσκευή με αυτό το όνομα σε αυτό το ιατρείο.');
		expect(writes(calls)).toEqual([]);
		await user().clear(field);
		await user().type(field, 'Sunmi ρεσεψιόν');
		await user().click(screen.getByTestId('till-device-name-save'));
		await waitFor(() =>
			expect(dialog).toHaveTextContent('Υπάρχει ήδη συσκευή με αυτό το όνομα σε αυτό το ιατρείο.')
		);
		expect(document.body).not.toHaveTextContent('PRINT_STATION_NAME_TAKEN');
		await user().click(screen.getByTestId('till-device-name-save'));
		await waitFor(() => expect(messages()).toContain('Αποθηκεύτηκε.'));
		expect(writes(calls).map((call) => call.body)).toEqual([
			{ officeId: SEAT, stationName: 'Sunmi ρεσεψιόν' },
			{ officeId: SEAT, stationName: 'Sunmi ρεσεψιόν' }
		]);
	});

	it('U-65.6 (negative): markup is a name like any other — text, never markup', async () => {
		open({
			server: {
				devices: {
					[SEAT]: [row(SUNMI, '<img src=x onerror=alert(1)>'), ...SEAT_DEVICES().slice(2)],
					[SECOND]: []
				}
			}
		});
		await ready();
		expect(valueOf('till-device-name')).toBe('<img src=x onerror=alert(1)>');
		expect(document.querySelector('img[src="x"]')).toBeNull();
	});
});

describe('«Η συσκευή» — «Ιατρείο» (D-W63-0A · D-W63-21 · D-W63-26)', () => {
	it('🔴 D-W63-0A (`q25=office`): «Κόβει αποδείξεις στο» — the tills, never one where the device has a station already; a press moves it ⇒ «Η συσκευή κόβει πια αποδείξεις στο ιατρείο …» ⇒ its page in the new office', async () => {
		const { calls, messages } = open({ stationId: SAMSUNG });
		await ready();
		await user().click(screen.getByTestId('till-device-move'));
		const dialog = await screen.findByTestId('till-device-office-dialog');
		expect(dialog).toHaveTextContent('Κόβει αποδείξεις στο');
		expect(dialog).toHaveTextContent(
			'Οι επόμενες αποδείξεις της συσκευής βγαίνουν με τις σειρές και τα τερματικά του ιατρείου που διαλέγετε. Όσες έχουν βγει μένουν όπως είναι.'
		);
		const radios = within(dialog).getAllByRole('radio');
		expect(radios.map((radio) => words(radio))).toEqual([
			'Λεωφ. Κηφισίας 120 115 26 Αθήνα · έδρα',
			'Πατησίων 45 106 81 Αθήνα'
		]);
		await user().click(radios[1]);
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0]).toMatchObject({
			method: 'POST',
			path: `${station(SAMSUNG)}/move`,
			body: { officeId: SEAT, toOfficeId: SECOND }
		});
		await waitFor(() =>
			expect(messages()).toContain('Η συσκευή κόβει πια αποδείξεις στο ιατρείο Πατησίων 45.')
		);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(
			`/doctor/till-settings/devices/${SAMSUNG}?office=${SECOND}`,
			{ replaceState: true }
		);
	});

	it('🔴 D-W63-26 (negative): the other till holds a station of the same device (its key) — no «Αλλαγή» at all', async () => {
		open({
			stationId: SAMSUNG,
			server: {
				devices: {
					[SEAT]: SEAT_DEVICES(),
					[SECOND]: [row(LENOVO, 'Samsung', { officeId: SECOND, deviceKey: 'seed-samsung-a54' })]
				}
			}
		});
		await ready();
		await waitFor(() => expect(screen.queryByTestId('till-device-move')).toBeNull());
		expect(valueOf('till-device-office')).toBe('Λεωφ. Κηφισίας 120');
	});

	// Rewrites D-W63-21 · D-W63-26 (card w63-w2b, the live check of 11/12): a payment that waits is no longer a red line in
	// «Κόβει αποδείξεις στο» — that window closes and «Δεν αλλάζει ιατρείο ακόμη» opens, the application's way
	// (`till-station-blocked-sheet`) in the removal's shape. The other refusals of a move stay in the window (below).
	it('🔴 D-W63-21 · D-W63-26 (card w63-w2b): refused while a card payment on it waits — «Κόβει αποδείξεις στο» closes and «Δεν αλλάζει ιατρείο ακόμη» opens: why, «Η πληρωμή που περιμένει» (114) over «Κλείσιμο»; nothing moved, no line in the office’s window, nothing in the server’s words', async () => {
		const { calls, messages } = open({
			server: {
				writes: [
					refused(
						409,
						'Already exist: PRINT_STATION_AWAITS_PAYMENT: a payment on this device waits for a decision; close it first.',
						{ cartId: CART, attemptId: ATTEMPT }
					)
				]
			}
		});
		await ready();
		await user().click(screen.getByTestId('till-device-move'));
		const office = await screen.findByTestId('till-device-office-dialog');
		await user().click(within(office).getAllByRole('radio')[1]);
		const dialog = await screen.findByTestId('till-device-moveblock-dialog');
		await waitFor(() => expect(screen.queryByTestId('till-device-office-dialog')).toBeNull());
		expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Δεν αλλάζει ιατρείο ακόμη'
		);
		expect(words(within(dialog).getByTestId('till-device-moveblock-body'))).toBe(
			'Μια πληρωμή με κάρτα σε αυτή τη συσκευή περιμένει απόφαση («Δεν ολοκληρώθηκε»). Κλείστε την πρώτα, για να μη χαθεί αν πληρώθηκε.'
		);
		const payment = within(dialog).getByTestId('till-device-moveblock-payment');
		expect(payment).toHaveTextContent('Η πληρωμή που περιμένει');
		expect(payment).toHaveAttribute('href', `/doctor/till-sale/${CART}/payments/${ATTEMPT}`);
		expect(within(dialog).getByTestId('till-device-moveblock-close')).toHaveTextContent('Κλείσιμο');
		// 🔴 card w63-w2b: the old line under the offices' rows is gone for this code.
		expect(screen.queryByTestId('till-device-office-held')).toBeNull();
		expect(screen.queryByTestId('till-device-office-payment')).toBeNull();
		expect(screen.queryByTestId('till-device-office-error')).toBeNull();
		expect(writes(calls)).toHaveLength(1);
		expect(valueOf('till-device-office')).toBe('Λεωφ. Κηφισίας 120');
		expect(document.body).not.toHaveTextContent('PRINT_STATION');
		expect(messages()).toEqual([]);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
		await user().click(within(dialog).getByTestId('till-device-moveblock-close'));
		await waitFor(() => expect(screen.queryByTestId('till-device-moveblock-dialog')).toBeNull());
		expect(writes(calls)).toHaveLength(1);
		// Asked again: the offices' window opens clean (nothing of the refusal left in it).
		await user().click(screen.getByTestId('till-device-move'));
		const again = await screen.findByTestId('till-device-office-dialog');
		expect(within(again).queryByRole('alert')).toBeNull();
		expect(screen.queryByTestId('till-device-moveblock-dialog')).toBeNull();
	});

	it('D-W63-26 (card w63-w2b, negative): a payment that waits without both of the server’s ids — «Δεν αλλάζει ιατρείο ακόμη» says why with «Κλείσιμο» alone (no way to a payment it cannot name)', async () => {
		open({
			server: {
				writes: [refused(409, 'Already exist: PRINT_STATION_AWAITS_PAYMENT: a payment waits.')]
			}
		});
		await ready();
		await user().click(screen.getByTestId('till-device-move'));
		const office = await screen.findByTestId('till-device-office-dialog');
		await user().click(within(office).getAllByRole('radio')[1]);
		const dialog = await screen.findByTestId('till-device-moveblock-dialog');
		expect(dialog).toHaveTextContent('Δεν αλλάζει ιατρείο ακόμη');
		expect(within(dialog).queryByTestId('till-device-moveblock-payment')).toBeNull();
		expect(within(dialog).queryByRole('link')).toBeNull();
		expect(within(dialog).getByTestId('till-device-moveblock-close')).toHaveTextContent('Κλείσιμο');
	});

	it('🔴 D-W63-26 (card w63-w2b: the other refusals stay as they are): a name taken there — the offices’ window stays and says so under its rows; no «Δεν αλλάζει ιατρείο ακόμη»; nothing in the server’s words', async () => {
		const { messages } = open({
			server: {
				writes: [refused(409, 'Already exist: PRINT_STATION_NAME_TAKEN: another active station …')]
			}
		});
		await ready();
		await user().click(screen.getByTestId('till-device-move'));
		const dialog = await screen.findByTestId('till-device-office-dialog');
		await user().click(within(dialog).getAllByRole('radio')[1]);
		await waitFor(() =>
			expect(within(dialog).getByTestId('till-device-office-error')).toHaveTextContent(
				'Υπάρχει ήδη συσκευή με αυτό το όνομα σε αυτό το ιατρείο.'
			)
		);
		expect(screen.getByTestId('till-device-office-dialog')).toBe(dialog);
		expect(screen.queryByTestId('till-device-moveblock-dialog')).toBeNull();
		expect(document.body).not.toHaveTextContent('PRINT_STATION');
		expect(messages()).toEqual([]);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});
});

describe('«Η συσκευή» — «Αφαίρεση συσκευής» (U-255 · D-W63-21 · D-W63-26)', () => {
	it('🔴 U-255 (`q25=rm`, `w-1440-rm.png`): the question first (nothing sent), what goes with it and what stays; «Αφαίρεση» ⇒ `DELETE` with the office ⇒ «Το «…» αφαιρέθηκε.» ⇒ 124', async () => {
		const { calls, messages } = open();
		await ready();
		await user().click(screen.getByTestId('till-device-remove'));
		const dialog = await screen.findByTestId('till-device-remove-dialog');
		expect(dialog).toHaveTextContent('Αφαίρεση του «Sunmi V3H»;');
		expect(words(screen.getByTestId('till-device-remove-body'))).toBe(
			'Δεν θα φαίνεται πια στις συσκευές, ούτε στην «Πληρωμή» του υπολογιστή. Μαζί φεύγουν ο εκτυπωτής και η κάρτα της. Οι αποδείξεις που έκοψε μένουν όπως είναι. Αν κόψει ξανά απόδειξη ή συνδέσει εκτυπωτή, μπαίνει πάλι στη λίστα.'
		);
		expect(writes(calls)).toEqual([]);
		await user().click(screen.getByTestId('till-device-remove-confirm'));
		await waitFor(() => expect(messages()).toContain('Το «Sunmi V3H» αφαιρέθηκε.'));
		expect(writes(calls)).toEqual([
			expect.objectContaining({ method: 'DELETE', path: station(SUNMI), body: { officeId: SEAT } })
		]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-settings/devices?office=${SEAT}`, {
			replaceState: true
		});
	});

	it('🔴 D-W63-26 (`q25=rmblock`): a card payment on it waits — «Δεν αφαιρείται ακόμη», why, «Η πληρωμή που περιμένει» (114) over «Κλείσιμο»; nothing removed', async () => {
		const { messages } = open({
			server: {
				writes: [
					refused(
						409,
						'Already exist: PRINT_STATION_AWAITS_PAYMENT: a payment on this device waits for a decision; close it first.',
						{ cartId: CART, attemptId: ATTEMPT }
					)
				]
			}
		});
		await ready();
		await user().click(screen.getByTestId('till-device-remove'));
		await user().click(await screen.findByTestId('till-device-remove-confirm'));
		const body = await screen.findByTestId('till-device-remove-body');
		await waitFor(() => expect(body).toHaveAttribute('data-blocked', 'true'));
		const dialog = screen.getByTestId('till-device-remove-dialog');
		expect(dialog).toHaveTextContent('Δεν αφαιρείται ακόμη');
		expect(words(body)).toBe(
			'Μια πληρωμή με κάρτα σε αυτή τη συσκευή περιμένει απόφαση («Δεν ολοκληρώθηκε»). Κλείστε την πρώτα, για να μη χαθεί αν πληρώθηκε.'
		);
		expect(screen.getByTestId('till-device-remove-payment')).toHaveAttribute(
			'href',
			`/doctor/till-sale/${CART}/payments/${ATTEMPT}`
		);
		expect(screen.getByTestId('till-device-remove-close')).toHaveTextContent('Κλείσιμο');
		expect(screen.queryByTestId('till-device-remove-confirm')).toBeNull();
		expect(messages()).toEqual([]);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});
});

describe('«Η συσκευή» — this computer (D-W63-0A · D-W63-23 · D-W63-26 · U-301.1)', () => {
	it('🔴 D-W63-26 (`d25=w1`, `w-1440.png`): «Αυτός ο υπολογιστής», «Chrome σε Mac · σε χρήση τώρα», the hint of «edoctor web»; «Από τον browser» with its switch always; no card; «αυτού του υπολογιστή»; no «Αφαίρεση συσκευής»', async () => {
		writeTillStation(SEAT, WEB);
		const { calls } = open({ stationId: WEB });
		const body = await ready();
		expect(body).toHaveAttribute('data-me', 'true');
		const page = screen.getByTestId('till-device');
		expect(page).toHaveTextContent('Αυτός ο υπολογιστής');
		expect(page).toHaveTextContent('Chrome σε Mac · σε χρήση τώρα');
		expect(lineOf('till-device-name')).toBe(
			'Δώστε ένα όνομα που λέει πού είναι, π.χ. «Υπολογιστής ρεσεψιόν».'
		);
		expect(words(screen.getByTestId('till-device-printer'))).toBe(
			'Από τον browser Ανοίγει το παράθυρο εκτύπωσης του browser, συνήθως για A4.'
		);
		expect(screen.getByTestId('till-device-print')).toHaveTextContent(
			'Η «Εκτύπωση» της «Πληρωμής» ανοίγει την εκτύπωση του browser.'
		);
		expect(screen.queryByTestId('till-device-card')).toBeNull();
		expect(screen.queryByTestId('till-device-failed')).toBeNull();
		expect(screen.getByTestId('till-device-webecr-foot')).toHaveTextContent(
			'Όσα είναι επιλεγμένα φαίνονται στην «Πληρωμή» αυτού του υπολογιστή.'
		);
		expect(screen.queryByTestId('till-device-remove')).toBeNull();
		// The card read is not asked for a browser.
		expect(calls.some((call) => call.path.endsWith('/card-terminals'))).toBe(false);
		await user().click(within(screen.getByTestId('till-device-prints')).getByRole('switch'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0].body).toEqual({ officeId: SEAT, browserColorPrintEnabled: false });
	});

	it('U-301.1: on a phone — «Αυτός ο browser», «Safari σε iPhone · σε χρήση τώρα», «αυτού του browser»; found by its device key alone', async () => {
		window.localStorage.setItem(
			tillStationStorageKey,
			JSON.stringify({ v: 1, stations: {}, key: KEY })
		);
		open({ stationId: WEB, userAgent: IPHONE_SAFARI });
		await ready();
		const page = screen.getByTestId('till-device');
		expect(page).toHaveTextContent('Αυτός ο browser');
		expect(page).toHaveTextContent('Safari σε iPhone · σε χρήση τώρα');
		expect(screen.getByTestId('till-device-webecr-foot')).toHaveTextContent('αυτού του browser');
	});

	it('🔴 D-W63-0A · D-W63-23: this computer moved — its memory moves with it (the old office forgotten) and its till’s office', async () => {
		writeTillStation(SEAT, WEB);
		writeTillOffice(SEAT);
		const { calls } = open({ stationId: WEB });
		await ready();
		await user().click(screen.getByTestId('till-device-move'));
		const dialog = await screen.findByTestId('till-device-office-dialog');
		await user().click(within(dialog).getAllByRole('radio')[1]);
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		await waitFor(() => expect(readTillStation(SECOND)).toBe(WEB));
		expect(readTillStation(SEAT)).toBeNull();
		expect(readTillOffice()).toBe(SECOND);
	});

	it('🔴 D-W63-26 (negative): a computer that has a station in the other till already (its memory) — no «Αλλαγή»', async () => {
		writeTillStation(SEAT, WEB);
		writeTillStation(SECOND, LENOVO);
		open({ stationId: WEB });
		await ready();
		expect(screen.queryByTestId('till-device-move')).toBeNull();
	});
});

describe('«Η συσκευή» — an ended licence, a device not there (D-W63-26 · U-245.7)', () => {
	it('🔴 D-W63-26 (`tl=expired`): everything reads, nothing changes — no «Αλλαγή», the switch and the box disabled, no removal; nothing written', async () => {
		const { calls } = open({ till: 'EXPIRED' });
		const body = await ready();
		expect(body).toHaveAttribute('data-readonly', 'true');
		expect(screen.queryByTestId('till-device-rename')).toBeNull();
		expect(screen.queryByTestId('till-device-move')).toBeNull();
		expect(screen.queryByTestId('till-device-remove')).toBeNull();
		expect(within(screen.getByTestId('till-device-prints')).getByRole('switch')).toBeDisabled();
		expect(within(screen.getByTestId('till-device-webecr')).getByRole('checkbox')).toHaveAttribute(
			'aria-disabled',
			'true'
		);
		expect(writes(calls)).toEqual([]);
	});

	it('(negative) a device the office does not have (another’s, removed, moved) — 124 of the office, in its place', async () => {
		open({ stationId: '0199c000-0000-7000-8000-0000000000ff' });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-settings/devices?office=${SEAT}`, {
				replaceState: true
			})
		);
	});
});
