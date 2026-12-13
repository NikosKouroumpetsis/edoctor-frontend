import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { writeTillOffice } from '$shared/storage/till-office-storage';
import { tillStationStorageKey } from '$shared/config/env';
import { writeTillStation } from '$shared/storage/till-station-storage';
import { ToastState } from '$shared/ui/molecules/toast';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import Harness from '$modules/till/ui/settings/page/till-settings.harness.svelte';

/*
 * Wave 6.3 · screen 124 «Συσκευές και εκτυπωτές» (card w63-w1; U-300, U-301.1; D-W63-10 … 15; `review/wave6/print.js`
 * `devicesBody`, `q24=…`): the section of the fourth group of «Ρυθμίσεις ταμείου», inside its page. The server stubbed at
 * `fetch` (the contract's envelopes, `w63-b1` §3), the browser's user agent and its memory set here; the clock pinned
 * (Friday 11 December 2026, 11:30 Athens); made-up offices, devices and printers (the seed's of `w63-b1` §6, none of a
 * person).
 */

const NOW = Date.parse('2026-12-11T09:30:00.000Z');
const SEAT = '0199c000-0000-7000-8000-000000000101';
const SECOND = '0199c000-0000-7000-8000-000000000102';
const THIRD = '0199c000-0000-7000-8000-000000000103';
const IPHONE = '0199c000-0000-7000-8000-0000000000a1';
const SUNMI = '0199c000-0000-7000-8000-0000000000a2';
const SAMSUNG = '0199c000-0000-7000-8000-0000000000a3';
const CASHIER = '0199c000-0000-7000-8000-0000000000a4';
const WEB = '0199c000-0000-7000-8000-0000000000a5';
const OTHER_WEB = '0199c000-0000-7000-8000-0000000000a6';
const LENOVO = '0199c000-0000-7000-8000-0000000000a7';
const STATIONS = '/erp-print-station/office/stations';

const MAC_CHROME =
	'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const IPHONE_SAFARI =
	'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const ANDROID_CHROME =
	'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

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
const station = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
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

/** The seat of `demo-doctor-three-offices` (`w63-b1` §6), in the server's order: the most recent use first. */
const SEAT_DEVICES = () => [
	station(IPHONE, 'iPhone 15', { platform: 'ios', lastSeenAt: '2026-12-11T09:27:00.000Z' }),
	station(SUNMI, 'Sunmi V3H', {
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
	station(SAMSUNG, 'Samsung Galaxy A54', {
		lastSeenAt: '2026-12-10T16:40:00.000Z',
		defaultPrinter: { label: 'Εκτυπωτής Bluetooth', connectionType: 'BLUETOOTH', paperWidth: '80' },
		printerCount: 2,
		lastPrint: { at: '2026-12-10T16:40:00.000Z', outcome: 'PRINTED', reason: null }
	}),
	station(OTHER_WEB, 'edoctor web (2)', {
		stationType: 'BROWSER_CLIENT',
		platform: 'web',
		browserColorPrintEnabled: true,
		lastSeenAt: '2026-12-05T08:00:00.000Z'
	}),
	station(CASHIER, 'Ταμείο ιατρείου')
];
/** The second office: the Lenovo, not used since 12 September. */
const SECOND_DEVICES = () => [
	station(LENOVO, 'Lenovo Tab M10', {
		officeId: SECOND,
		lastSeenAt: '2026-09-12T07:00:00.000Z'
	})
];
/** This browser's own station in the seat («edoctor web»). */
const OWN_WEB = station(WEB, 'edoctor web', {
	stationType: 'BROWSER_CLIENT',
	platform: 'web',
	browserColorPrintEnabled: true,
	lastSeenAt: '2026-12-11T08:12:00.000Z'
});

type Reply = { status: number; body: unknown };
type Server = {
	branches?: unknown[];
	devices?: Record<string, unknown>;
	devicesRead?: Reply;
};
type Call = { method: string; path: string; search: Record<string, string> };

const ok = (data: unknown, status = 200): Reply => ({
	status,
	body: { status: 'success', message: '', data }
});

/** The server of the page: each office's devices, every call kept. */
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
			calls.push({ method, path, search });
			let reply: Reply = { status: 404, body: {} };
			if (path === '/doctor/activation/readiness') reply = ok({ blockers: [] });
			if (path === '/erp-issuer/branches') {
				reply = ok(server.branches ?? [branchRow(SEAT, 0), branchRow(SECOND, 1)]);
			}
			if (path === STATIONS && method === 'GET' && devices[search.officeId] !== undefined) {
				reply = server.devicesRead ?? ok(devices[search.officeId]);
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

/** This browser's user agent (and touch points: an iPad asks for the desktop's pages). */
function agent(userAgent: string, maxTouchPoints = 0) {
	Object.defineProperty(window.navigator, 'userAgent', {
		configurable: true,
		get: () => userAgent
	});
	Object.defineProperty(window.navigator, 'maxTouchPoints', {
		configurable: true,
		get: () => maxTouchPoints
	});
}

function open({
	server = {},
	wide = false,
	till = 'ACTIVE',
	places = PLACES,
	devicesOffice = null,
	userAgent = MAC_CHROME
}: {
	server?: Server;
	wide?: boolean;
	till?: 'ACTIVE' | 'EXPIRED';
	places?: TillOfficePlace[] | null;
	devicesOffice?: string | null;
	userAgent?: string;
} = {}) {
	media(wide);
	agent(userAgent);
	const calls = serve(server);
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	const expire = vi.fn();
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
			toasts: new ToastState(),
			section: 'devices' as const,
			places,
			devicesOffice
		}
	});
	return { calls, expire };
}

const user = () => userEvent.setup({ delay: null });
const words = (element: Element | null | undefined) =>
	element?.textContent?.replace(/\s+/gu, ' ').trim() ?? '';
const ready = async (office = SEAT) => {
	const body = await screen.findByTestId('till-devices-body', {}, { timeout: 2000 });
	await waitFor(() => expect(body).toHaveAttribute('data-office', office));
	await screen.findByTestId('till-devices-me', {}, { timeout: 2000 });
	return body;
};
/** Each row of a section: its name · where it prints · its second line. */
const rowsOf = (section: string) =>
	within(screen.getByTestId(section))
		.queryAllByRole('listitem')
		.map((row) =>
			[
				'[data-slot="till-devices-row-name"]',
				'[data-slot="till-devices-row-line"]',
				'[data-slot="till-devices-row-detail"]'
			]
				.map((slot) => words(row.querySelector(slot)))
				.filter(Boolean)
				.join(' · ')
		);
const heading = (section: string) =>
	words(within(screen.getByTestId(section)).getByRole('heading', { level: 3 }));
const writes = (calls: Call[]) => calls.filter((call) => call.method !== 'GET');
const reads = (calls: Call[], path: string) => calls.filter((call) => call.path === path);

beforeEach(() => {
	vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	window.localStorage.clear();
	delete (window.navigator as unknown as Record<string, unknown>).userAgent;
	delete (window.navigator as unknown as Record<string, unknown>).maxTouchPoints;
});

describe('«Συσκευές και εκτυπωτές» — the page (wave 6.3 · screen 124, D-W63-11 … 14)', () => {
	it('🔴 D-W63-10 · D-W63-12 · D-W63-13 · D-W63-25 (`q24=` web, `w-1440.png`): «‹» to the list, the title and its line, the box «Ιατρείο»; «Αυτός ο υπολογιστής» first — before it joins, the browser itself «Chrome σε Mac · Εκτύπωση από τον browser» and no second line, no link; «Άλλες συσκευές 5» in the server’s order, each where it prints and when it was used, each the link of its page (125); the note; nothing written', async () => {
		const { calls } = open();
		const body = await ready();
		const page = screen.getByTestId('till-devices');
		expect(
			within(page).getByRole('heading', { level: 2, name: 'Συσκευές και εκτυπωτές' })
		).toBeInTheDocument();
		expect(page).toHaveTextContent(
			'Οι συσκευές που κόβουν αποδείξεις σε αυτό το ιατρείο, και πού τυπώνει η καθεμία.'
		);
		expect(screen.getByTestId('till-devices-back')).toHaveAttribute(
			'href',
			'/doctor/till-settings'
		);
		expect(screen.getByTestId('till-devices-office')).toHaveTextContent('Λεωφ. Κηφισίας 120');
		expect(heading('till-devices-me')).toBe('Αυτός ο υπολογιστής');
		expect(rowsOf('till-devices-me')).toEqual(['Chrome σε Mac · Εκτύπωση από τον browser']);
		expect(screen.getByTestId('till-devices-me-row')).not.toHaveAttribute('data-station');
		expect(heading('till-devices-others')).toBe('Άλλες συσκευές 5');
		expect(rowsOf('till-devices-others')).toEqual([
			'iPhone 15 · Χωρίς εκτυπωτή · Τελευταία χρήση σήμερα 11:27',
			'Sunmi V3H · Ενσωματωμένος εκτυπωτής 57 mm · Ο εκτυπωτής δεν απάντησε στην τελευταία απόδειξη, σήμερα 11:02.',
			'Samsung Galaxy A54 · Εκτυπωτής Bluetooth 80 mm · και 1 ακόμη · Τελευταία χρήση χθες 18:40',
			'edoctor web (2) · Εκτύπωση από τον browser · Υπολογιστής · τελευταία χρήση 5 Δεκεμβρίου',
			'Ταμείο ιατρείου · Χωρίς εκτυπωτή'
		]);
		const sunmi = screen
			.getAllByTestId('till-devices-row')
			.find((row) => row.getAttribute('data-station') === SUNMI) as HTMLElement;
		expect(sunmi).toHaveAttribute('data-danger', 'true');
		expect(sunmi.querySelector('[data-slot="till-devices-row-detail"]')).toHaveClass(
			'text-danger-text',
			'font-medium'
		);
		expect(
			screen
				.getAllByTestId('till-devices-row')
				.filter((row) => row.hasAttribute('data-danger'))
				.map((row) => row.getAttribute('data-station'))
		).toEqual([SUNMI]);
		expect(screen.getByTestId('till-devices-foot')).toHaveTextContent(
			'Μια συσκευή μπαίνει εδώ μόνη της, την πρώτη φορά που κόβει απόδειξη ή συνδέει εκτυπωτή. Ο υπολογιστής τυπώνει από τον browser, στον εκτυπωτή του υπολογιστή· οι θερμικοί εκτυπωτές συνδέονται από το κινητό ή τη συσκευή-ταμείο, γιατί εκεί είναι το Bluetooth.'
		);
		// Rewrites «no «›», no link on a row» (D-W63-14) by D-W63-25 (card w63-w2, the end of D-W63-14): every registered
		// device opens its page (125) with «›»; this browser before it joins opens nothing; no press of another kind.
		const me = screen.getByTestId('till-devices-me');
		expect(within(me).queryAllByRole('link')).toEqual([]);
		expect(me.querySelector('[data-icon="chevron-forward"]')).toBeNull();
		const others = screen.getByTestId('till-devices-others');
		expect(within(others).queryAllByRole('button')).toEqual([]);
		expect(
			within(others)
				.getAllByRole('link')
				.map((link) => link.getAttribute('href'))
		).toEqual(
			[IPHONE, SUNMI, SAMSUNG, OTHER_WEB, CASHIER].map(
				(station) => `/doctor/till-settings/devices/${station}?office=${SEAT}`
			)
		);
		expect(others.querySelectorAll('[data-icon="chevron-forward"]')).toHaveLength(5);
		expect(body).not.toHaveTextContent('Σύνδεση εκτυπωτή');
		// U-65.6: the push id never reaches the page; D-W63-08: nor a MAC.
		expect(document.body).not.toHaveTextContent('PUSH-TOKEN');
		expect(document.body).not.toHaveTextContent('00:11:22');
		expect(reads(calls, STATIONS).map((call) => call.search)).toEqual([{ officeId: SEAT }]);
		// 🔴 D-W63-10 · D-W61-B5: nothing written on opening — no station made, no memory kept.
		expect(writes(calls)).toEqual([]);
		expect(window.localStorage.length).toBe(0);
	});

	it('🔴 D-W63-13: this browser’s station in the office (its memory) is «Αυτός ο υπολογιστής» — its name, «Εκτύπωση από τον browser», the browser under it; never among the others', async () => {
		writeTillStation(SEAT, WEB);
		open({ server: { devices: { [SEAT]: [OWN_WEB, ...SEAT_DEVICES()], [SECOND]: [] } } });
		await ready();
		expect(rowsOf('till-devices-me')).toEqual([
			'edoctor web · Εκτύπωση από τον browser · Chrome σε Mac'
		]);
		expect(screen.getByTestId('till-devices-me-row')).toHaveAttribute('data-station', WEB);
		expect(heading('till-devices-others')).toBe('Άλλες συσκευές 5');
		expect(
			screen.getAllByTestId('till-devices-row').map((row) => row.getAttribute('data-station'))
		).not.toContain(WEB);
	});

	it('🔴 U-301.1 (`124-devices/shots/w-402.png`): on a phone «Αυτός ο browser» — «Safari σε iPhone»', async () => {
		open({ userAgent: IPHONE_SAFARI });
		await ready();
		expect(heading('till-devices-me')).toBe('Αυτός ο browser');
		expect(rowsOf('till-devices-me')).toEqual(['Safari σε iPhone · Εκτύπωση από τον browser']);
	});

	it('🔴 U-301.1: Android in a hand is «Αυτός ο browser» too — «Chrome σε Android»', async () => {
		open({ userAgent: ANDROID_CHROME });
		await ready();
		expect(heading('till-devices-me')).toBe('Αυτός ο browser');
		expect(rowsOf('till-devices-me')).toEqual(['Chrome σε Android · Εκτύπωση από τον browser']);
	});

	it('🔴 D-W63-13 (`q24=o2`, `m-o2.png`): this browser issues receipts in ANOTHER office (the 96’s) — its row says «Κόβει αποδείξεις στο ιατρείο {ιατρείο}»; the Lenovo «Δεν έχει χρησιμοποιηθεί από 12 Σεπτεμβρίου»', async () => {
		writeTillOffice(SEAT);
		const { calls } = open({ devicesOffice: SECOND });
		await ready(SECOND);
		expect(screen.getByTestId('till-devices-me')).toHaveAttribute('data-elsewhere', 'true');
		expect(rowsOf('till-devices-me')).toEqual([
			'Chrome σε Mac · Κόβει αποδείξεις στο ιατρείο Λεωφ. Κηφισίας 120'
		]);
		expect(rowsOf('till-devices-others')).toEqual([
			'Lenovo Tab M10 · Χωρίς εκτυπωτή · Δεν έχει χρησιμοποιηθεί από 12 Σεπτεμβρίου'
		]);
		expect(reads(calls, STATIONS).map((call) => call.search)).toEqual([{ officeId: SECOND }]);
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W63-13: elsewhere with no device here — «Άλλες συσκευές 0», «Καμία συσκευή σε αυτό το ιατρείο.»', async () => {
		writeTillOffice(SEAT);
		open({ devicesOffice: SECOND, server: { devices: { [SEAT]: [], [SECOND]: [] } } });
		await ready(SECOND);
		expect(heading('till-devices-others')).toBe('Άλλες συσκευές 0');
		expect(screen.queryByTestId('till-devices-others-list')).toBeNull();
		expect(screen.getByTestId('till-devices-none')).toHaveTextContent(
			'Καμία συσκευή σε αυτό το ιατρείο.'
		);
	});

	it('🔴 D-W63-13: with no office in the address, the office this browser’s till works in (the 96’s) is shown', async () => {
		writeTillOffice(SECOND);
		open();
		await ready(SECOND);
		expect(screen.getByTestId('till-devices-office')).toHaveTextContent('Πατησίων 45');
		expect(rowsOf('till-devices-me')).toEqual(['Chrome σε Mac · Εκτύπωση από τον browser']);
	});

	it('🔴 D-W63-13 (`q24=alone`, `m-alone.png`): one office — no box, the lead without «σε αυτό το ιατρείο», «Καμία άλλη συσκευή.»', async () => {
		open({
			places: [PLACES[0]],
			server: { branches: [branchRow(SEAT, 0)], devices: { [SEAT]: [] } }
		});
		await ready();
		expect(screen.queryByTestId('till-devices-office')).toBeNull();
		const page = screen.getByTestId('till-devices');
		expect(page).toHaveTextContent('Οι συσκευές που κόβουν αποδείξεις, και πού τυπώνει η καθεμία.');
		expect(page).not.toHaveTextContent('σε αυτό το ιατρείο');
		expect(screen.getByTestId('till-devices-none')).toHaveTextContent('Καμία άλλη συσκευή.');
	});

	it('🔴 D-W63-13 · two offices, no other device here: «Καμία άλλη συσκευή σε αυτό το ιατρείο.»', async () => {
		open({ server: { devices: { [SEAT]: [], [SECOND]: [] } } });
		await ready();
		expect(screen.getByTestId('till-devices-none')).toHaveTextContent(
			'Καμία άλλη συσκευή σε αυτό το ιατρείο.'
		);
	});

	it('🔴 D-W62-1G (`q24=pick`, `m-pick.png`): the box opens 102’s window — every office, «έδρα» for the seat; another office is its address, in place of this one', async () => {
		open();
		await ready();
		await user().click(screen.getByTestId('till-devices-office'));
		const dialog = await screen.findByTestId('till-devices-offices');
		expect(words(dialog)).toContain('Λεωφ. Κηφισίας 120');
		expect(words(dialog)).toContain('Πατησίων 45');
		await user().click(within(dialog).getAllByRole('radio')[1]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-settings/devices?office=${SECOND}`, {
			replaceState: true,
			keepFocus: true
		});
	});

	it('🔴 U-215.3 · U-217 (`w-1440.png`): from 950 the page beside the list — its row the current one, no «‹»', async () => {
		open({ wide: true });
		await ready();
		expect(screen.getByTestId('till-settings-devices')).toHaveAttribute('aria-current', 'page');
		expect(screen.getByTestId('till-devices-back').parentElement).toHaveClass('split:hidden');
	});

	it('🔴 D-W62-1G: an office without a till — 102’s note with «Έδρα και ιατρεία», nothing of its devices read', async () => {
		const third: TillOfficePlace = {
			id: THIRD,
			title: 'Αγ. Σοφίας 10',
			town: '546 22 Θεσσαλονίκη',
			address: 'Αγ. Σοφίας 10'
		};
		const { calls } = open({ places: [...PLACES, third], devicesOffice: THIRD });
		const body = await screen.findByTestId('till-devices-body', {}, { timeout: 2000 });
		await waitFor(() => expect(body).toHaveAttribute('data-office', THIRD));
		expect(body).toHaveAttribute('data-no-till', 'true');
		expect(screen.getByTestId('till-devices-no-till')).toHaveTextContent(
			'Αυτό το ιατρείο δεν έχει ταμείο'
		);
		expect(screen.getByTestId('till-devices-to-offices')).toHaveAttribute(
			'href',
			'/doctor/till-settings/offices'
		);
		expect(screen.queryByTestId('till-devices-me')).toBeNull();
		expect(screen.queryByTestId('till-devices-foot')).toBeNull();
		expect(reads(calls, STATIONS)).toEqual([]);
	});

	it('a read without an answer says so, with «Δοκιμάστε ξανά» — and asks again', async () => {
		const { calls } = open({ server: { devicesRead: { status: 500, body: {} } } });
		const error = await screen.findByTestId('till-devices-error', {}, { timeout: 2000 });
		expect(error).toHaveTextContent('Δεν μπορέσαμε να φορτώσουμε τη σελίδα.');
		const before = reads(calls, STATIONS).length;
		await user().click(screen.getByTestId('till-devices-retry'));
		await waitFor(() => expect(reads(calls, STATIONS).length).toBe(before + 1));
	});

	it('(negative) a refusal of the session (401) ends it once', async () => {
		const { expire } = open({
			server: { devicesRead: { status: 401, body: { errorCode: 'EC401', errorMessage: 'x' } } }
		});
		await waitFor(() => expect(expire).toHaveBeenCalledTimes(1));
	});

	it('(negative) U-65.6: a forbidden office is a read without an answer — the server’s words never show', async () => {
		open({
			server: {
				devicesRead: {
					status: 403,
					body: { errorCode: 'EC403', errorMessage: 'office not owned by doctor' }
				}
			}
		});
		await screen.findByTestId('till-devices-error', {}, { timeout: 2000 });
		expect(document.body).not.toHaveTextContent('office not owned');
	});

	it('(negative) U-65.6: a name with markup is text, a broken answer is an office without devices — no row without an id or a name', async () => {
		open({
			server: {
				devices: {
					[SEAT]: [
						station(IPHONE, '<img src=x onerror=alert(1)>'),
						station('not-an-id', 'Χωρίς id'),
						station(SAMSUNG, '   '),
						{ id: SUNMI },
						'x'
					],
					[SECOND]: []
				}
			}
		});
		await ready();
		expect(rowsOf('till-devices-others')).toEqual([
			'<img src=x onerror=alert(1)> · Χωρίς εκτυπωτή'
		]);
		expect(document.querySelector('img[src="x"]')).toBeNull();
	});
});

describe('«Συσκευές και εκτυπωτές» with an ended licence (wave 6.3 · screen 124, D-W63-15, U-245.7)', () => {
	it('🔴 D-W63-15 (`tl=expired`, `m-expired.png`): the note; everything reads as it is; nothing written', async () => {
		const { calls } = open({ till: 'EXPIRED' });
		const body = await ready();
		expect(body).toHaveAttribute('data-readonly', 'true');
		expect(screen.getByTestId('till-section-note')).toHaveTextContent(
			'Η άδεια ταμείου έληξε στις 31 Οκτωβρίου 2026'
		);
		expect(heading('till-devices-others')).toBe('Άλλες συσκευές 5');
		expect(writes(calls)).toEqual([]);
	});
});

describe('«Συσκευές και εκτυπωτές» ⇒ «Η συσκευή» (wave 6.3 · card w63-w2, D-W63-0A · D-W63-25)', () => {
	it('🔴 D-W63-25: «Αυτός ο υπολογιστής» registered in the office (its memory) is the link of its page', async () => {
		writeTillStation(SEAT, WEB);
		open({ server: { devices: { [SEAT]: [OWN_WEB, ...SEAT_DEVICES()], [SECOND]: [] } } });
		await ready();
		expect(within(screen.getByTestId('till-devices-me')).getByRole('link')).toHaveAttribute(
			'href',
			`/doctor/till-settings/devices/${WEB}?office=${SEAT}`
		);
	});

	it('🔴 D-W63-0A: without a memory of the office, «Αυτός ο υπολογιστής» is the browser’s station with its device key — never another computer’s', async () => {
		const key = 'aaaaaaaa-0000-4000-8000-000000000001';
		window.localStorage.setItem(tillStationStorageKey, JSON.stringify({ v: 1, stations: {}, key }));
		open({
			server: {
				devices: {
					[SEAT]: [{ ...OWN_WEB, deviceKey: key }, ...SEAT_DEVICES()],
					[SECOND]: []
				}
			}
		});
		await ready();
		expect(screen.getByTestId('till-devices-me-row')).toHaveAttribute('data-station', WEB);
		expect(heading('till-devices-others')).toBe('Άλλες συσκευές 5');
	});

	it('🔴 D-W63-25 (`print.js` `mine`): issuing receipts in another office, «Αυτός ο υπολογιστής» opens its station’s page there', async () => {
		writeTillOffice(SEAT);
		writeTillStation(SEAT, WEB);
		open({ devicesOffice: SECOND });
		await ready(SECOND);
		expect(screen.getByTestId('till-devices-me')).toHaveAttribute('data-elsewhere', 'true');
		expect(within(screen.getByTestId('till-devices-me')).getByRole('link')).toHaveAttribute(
			'href',
			`/doctor/till-settings/devices/${WEB}?office=${SEAT}`
		);
	});
});
