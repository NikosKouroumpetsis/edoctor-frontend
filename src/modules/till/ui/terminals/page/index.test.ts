import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import Harness from '$modules/till/ui/settings/page/till-settings.harness.svelte';

/*
 * Wave 6.2 · screen 121 «Τερματικά καρτών» (card w62-w2; U-291; D-W62-28, 2C, 2D, 2E; `review/wave6/sale.js` `terminalsBody`,
 * `tmSheet`, `tmAct`, `q21=…`): the section of the third group of «Ρυθμίσεις ταμείου», inside its page. The server stubbed
 * at `fetch` (the contract's envelopes, `w62-b2` §4 / §5), its state kept here so a write changes what is read next;
 * made-up offices, devices, TIDs and names (the seed's of `w62-b2` §8, none of a person).
 */

const SEAT = '0199c000-0000-7000-8000-000000000101';
const SECOND = '0199c000-0000-7000-8000-000000000102';
const THIRD = '0199c000-0000-7000-8000-000000000103';
const IPHONE = '0199c000-0000-7000-8000-0000000000a1';
const SUNMI = '0199c000-0000-7000-8000-0000000000a2';
const SAMSUNG = '0199c000-0000-7000-8000-0000000000a3';
const CASHIER = '0199c000-0000-7000-8000-0000000000a4';
const CARD_TERMINALS = '/erp-financial-settings/office/card-terminals';
const WEBECR = '/erp-financial-settings/doctor/webecr-terminals';
const IRIS = '/erp-financial-settings/office/iris-settings';
const WORLDLINE = '/erp-financial-settings/doctor/worldline-doctor-settings';
const stationCard = (id: string) => `/erp-financial-settings/office/stations/${id}/card`;
const ANDROID = ['viva', 'worldline', 'nexi', 'nbg', 'epay'];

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

type Station = {
	id: string;
	name: string;
	platform: string;
	providers: string[];
	card: { provider: string; tid: string } | null;
	cardWorks: boolean;
	stopsIris: boolean;
};
type CardView = {
	officeId: string;
	stations: Station[];
	iris: { provider: string | null; configured: boolean; options: string[] };
	worldline: {
		required: boolean;
		missing: boolean;
		account: { login: string; dccSupport: boolean } | null;
	};
};
const station = (
	id: string,
	name: string,
	card: Station['card'],
	extra: Partial<Station> = {}
): Station => ({
	id,
	name,
	platform: 'android',
	providers: ANDROID,
	card,
	cardWorks: card !== null,
	stopsIris: false,
	...extra
});
/** The seat of `demo-doctor-three-offices` (`w62-b2` §8): four devices, IRIS through Viva, WebECR «Ρεσεψιόν». */
const SEAT_VIEW = (): CardView => ({
	officeId: SEAT,
	stations: [
		station(CASHIER, 'Ταμείο ιατρείου', { provider: 'viva', tid: 'SEEDVIVA0001' }),
		station(
			IPHONE,
			'iPhone 15',
			{ provider: 'viva', tid: '16004533' },
			{ platform: 'ios', providers: ['viva'] }
		),
		station(SUNMI, 'Sunmi V3H', { provider: 'viva', tid: '16004521' }),
		station(SAMSUNG, 'Samsung Galaxy A54', null)
	],
	iris: { provider: 'viva', configured: true, options: ['viva', 'webecr'] },
	worldline: { required: false, missing: false, account: null }
});
/** The second office: no device, nothing to go through. */
const SECOND_VIEW = (): CardView => ({
	officeId: SECOND,
	stations: [],
	iris: { provider: null, configured: false, options: [] },
	worldline: { required: false, missing: false, account: null }
});
// D-W62-3C (round 2 of card w62-w3): a terminal's name is the doctor's `label` (as the seed writes it); the bank's
// `friendlyName` is never one — here a different word, never shown.
const terminal = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
	id,
	doctorId: '0199c000-0000-7000-8000-0000000000d1',
	nspType: 'mellon',
	acquirerType: 'worldline',
	bankTerminalId: '87654321',
	internalTerminalId: null,
	apiKeyMasked: '****9a1f',
	label: name,
	friendlyName: 'POS ΤΡΑΠΕΖΑΣ',
	merchant: null,
	terminalType: null,
	isEnabled: true,
	locked: false,
	currentBatchNumber: null,
	isTaCAccepted: true,
	taCAcceptanceDatetime: null,
	provisioned: true,
	provisionedAt: '2026-11-12T10:00:00.000Z',
	lastProvisionErrorCode: null,
	links: [{ officeId: SEAT, stationId: null }],
	createdAt: '2026-11-12T10:00:00.000Z',
	updatedAt: '2026-11-12T10:00:00.000Z',
	...extra
});
const RECEPTION = terminal('0199c000-0000-7000-8000-0000000000e1', 'Ρεσεψιόν');
const WAITING = terminal('0199c000-0000-7000-8000-0000000000e2', 'Ιατρείο 2', {
	acquirerType: 'nexi',
	bankTerminalId: '55018822',
	provisioned: false,
	provisionedAt: null
});

type Reply = { status: number; body: unknown };
type Server = {
	branches?: unknown[];
	views?: Record<string, CardView>;
	webEcr?: Record<string, unknown[]>;
	cardRead?: Reply;
	remove?: Reply;
	/** The IRIS's `PATCH` answer (404: nothing stored yet ⇒ the page sends a `POST`). */
	irisPatch?: Reply;
	worldline?: Reply;
};
type Call = { method: string; path: string; search: Record<string, string>; body: unknown };

const ok = (data: unknown, status = 200): Reply => ({
	status,
	body: { status: 'success', message: '', data }
});
const refused = (status: number, errorMessage: string, errorCode: string): Reply => ({
	status,
	body: { errorCode, errorMessage }
});

/** The server of the page: each office's devices kept here (a write changes them), every call kept. */
function serve(server: Server) {
	const calls: Call[] = [];
	const views: Record<string, CardView> = server.views ?? {
		[SEAT]: SEAT_VIEW(),
		[SECOND]: SECOND_VIEW()
	};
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
			if (path === '/doctor/activation/readiness') reply = ok({ blockers: [] });
			if (path === '/erp-issuer/branches') {
				reply = ok(server.branches ?? [branchRow(SEAT, 0), branchRow(SECOND, 1)]);
			}
			if (path === CARD_TERMINALS && views[search.officeId]) {
				reply = server.cardRead ?? ok(views[search.officeId]);
			}
			if (path === WEBECR) {
				reply = ok(
					server.webEcr?.[search.officeId] ?? (search.officeId === SEAT ? [RECEPTION] : [])
				);
			}
			const removed = /^\/erp-financial-settings\/office\/stations\/([^/]+)\/card$/u.exec(path);
			if (removed && method === 'DELETE') {
				reply = server.remove ?? ok({ stationId: removed[1], card: null, irisStopped: false });
				const view = views[body.officeId];
				const gone = view?.stations.find((entry) => entry.id === removed[1]);
				if (reply.status === 200 && view && gone) {
					if (gone.stopsIris) view.iris = { ...view.iris, provider: null, configured: false };
					gone.card = null;
					gone.cardWorks = false;
					gone.stopsIris = false;
				}
			}
			if (path === IRIS && (method === 'PATCH' || method === 'POST')) {
				reply = method === 'PATCH' ? (server.irisPatch ?? ok({})) : ok({}, 201);
				const view = views[body.officeId];
				if (reply.status < 300 && view) {
					const provider = body.paymentServiceProvider ?? null;
					view.iris = { ...view.iris, provider, configured: provider !== null };
				}
			}
			if (path === WORLDLINE && (method === 'POST' || method === 'PATCH')) {
				reply = server.worldline ?? ok({}, method === 'POST' ? 201 : 200);
				if (reply.status < 300) {
					for (const view of Object.values(views)) {
						const login = body.login ? 'n***w' : (view.worldline.account?.login ?? 'n***w');
						view.worldline = {
							...view.worldline,
							missing: false,
							account: { login, dccSupport: body.dccSupport === true }
						};
					}
				}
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

function open({
	server = {},
	wide = false,
	till = 'ACTIVE',
	places = PLACES,
	terminalsOffice = null
}: {
	server?: Server;
	wide?: boolean;
	till?: 'ACTIVE' | 'EXPIRED';
	places?: TillOfficePlace[] | null;
	terminalsOffice?: string | null;
} = {}) {
	media(wide);
	const calls = serve(server);
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	const toasts = new ToastState();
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
	const onWrite = vi.fn();
	render(Harness, {
		props: {
			client,
			session,
			standing,
			toasts,
			section: 'terminals' as const,
			places,
			terminalsOffice,
			onWrite
		}
	});
	return { calls, toasts, onWrite, expire, client };
}

const user = () => userEvent.setup({ delay: null });
const words = (element: Element | null | undefined) =>
	element?.textContent?.replace(/\s+/gu, ' ').trim() ?? '';
const ready = async (office = SEAT) => {
	const body = await screen.findByTestId('till-terminals-body', {}, { timeout: 2000 });
	await waitFor(() => expect(body).toHaveAttribute('data-office', office));
	return body;
};
/** Each row of a list: its name · its line. */
const rowsOf = (list: string) =>
	within(screen.getByTestId(list))
		.getAllByRole('listitem')
		.map((row) =>
			['[data-slot="till-terminals-row-label"]', '[data-slot="till-terminals-row-line"]']
				.map((slot) => words(row.querySelector(slot)))
				.join(' · ')
		);
const deviceRow = (name: string) =>
	screen
		.getAllByTestId('till-terminals-device')
		.find((row) => row.textContent?.includes(name)) as HTMLElement;
/** A device's facts in its window: each label with its value. */
const factsOf = (dialog: HTMLElement) =>
	Array.from(within(dialog).getByTestId('till-terminals-device-facts').querySelectorAll('dt')).map(
		(label) => [words(label), words(label.nextElementSibling)]
	);
const writes = (calls: Call[]) => calls.filter((call) => call.method !== 'GET');
const reads = (calls: Call[], path: string) => calls.filter((call) => call.path === path);

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('«Τερματικά καρτών» — the page (wave 6.2 · screen 121, D-W62-28)', () => {
	// Rewrites «… «Τερματικά WebECR 1» read only … no «Νέο τερματικό WebECR»» by D-W62-38 (card w62-w3, screen 122, the end of
	// D-W62-2C): each WebECR row is the link of its page with «›», and «Νέο τερματικό WebECR» stands under them.
	it('🔴 D-W62-28 · D-W62-38 · D-W62-2E · D-W62-2H (`121-terminals/shots/w-tm-1440.png`, `m-tm.png`): below 950 a page — «‹» to the list, the title and its line, the box «Ιατρείο», «Συσκευές 4» in the order they were registered with their cards, the line of where a card is set, «Τερματικά WebECR 1» each the link of its page (122) and «Νέο τερματικό WebECR», «IRIS μέσω Viva», the last line with «Τρόποι πληρωμής»; no bar, no «Αυτή η συσκευή»', async () => {
		const { calls } = open();
		const body = await ready();
		expect(screen.getByTestId('till-terminals-back')).toHaveAttribute(
			'href',
			'/doctor/till-settings'
		);
		const page = screen.getByTestId('till-terminals');
		expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent('Τερματικά καρτών');
		expect(page).toHaveTextContent(
			'Από πού περνούν η κάρτα και το IRIS. Κάθε ιατρείο έχει τα δικά του.'
		);
		expect(words(screen.getByTestId('till-terminals-office'))).toBe('Ιατρείο Λεωφ. Κηφισίας 120');
		expect(screen.queryByTestId('till-terminals-none')).toBeNull();
		expect(
			words(within(screen.getByTestId('till-terminals-devices')).getByRole('heading', { level: 3 }))
		).toBe('Συσκευές 4');
		expect(rowsOf('till-terminals-devices-list')).toEqual([
			'Ταμείο ιατρείου · Viva · TID SEEDVIVA0001',
			'iPhone 15 · Viva · TID 16004533',
			'Sunmi V3H · Viva · TID 16004521',
			'Samsung Galaxy A54 · Χωρίς κάρτα'
		]);
		expect(screen.getByTestId('till-terminals-devices-foot')).toHaveTextContent(
			'Η κάρτα μιας συσκευής ορίζεται στην ίδια τη συσκευή, γιατί εκεί ελέγχεται ότι υπάρχει η εφαρμογή του παρόχου.'
		);
		for (const row of screen.getAllByTestId('till-terminals-device')) {
			expect(within(row).getByRole('button')).toHaveAttribute('aria-haspopup', 'dialog');
			expect(row.querySelector('[data-icon="chevron-forward"]')).not.toBeNull();
			expect(within(row).getByRole('button').className).not.toMatch(/hover:(?:bg|text)-/u);
		}
		const ecr = screen.getByTestId('till-terminals-webecr');
		expect(words(within(ecr).getByRole('heading', { level: 3 }))).toBe('Τερματικά WebECR 1');
		expect(ecr).toHaveTextContent(
			'Το τερματικό της τράπεζας στον πάγκο. Η πληρωμή στέλνεται σε αυτό από το eDoctor, και από τον υπολογιστή.'
		);
		expect(rowsOf('till-terminals-webecr-list')).toEqual([
			'Ρεσεψιόν · Worldline · TID 87654321 · ενεργό'
		]);
		// 🔴 D-W62-38: a WebECR terminal is the link of its page (122, with this office in its search), «›» at its end; «Νέο
		// τερματικό WebECR» under the rows, the link of Step 1 for this office. No button, no colour under the pointer.
		expect(within(ecr).queryByRole('button')).toBeNull();
		const link = within(screen.getByTestId('till-terminals-webecr-row')).getByRole('link');
		expect(link).toHaveAttribute(
			'href',
			`/doctor/till-settings/terminals/webecr/${RECEPTION.id}?office=${SEAT}`
		);
		expect(link.querySelector('[data-icon="chevron-forward"]')).not.toBeNull();
		expect(link.className).not.toMatch(/hover:(?:bg|text)-/u);
		const fresh = screen.getByTestId('till-terminals-webecr-new');
		expect(fresh).toHaveTextContent('Νέο τερματικό WebECR');
		expect(fresh).toHaveAttribute(
			'href',
			`/doctor/till-settings/terminals/webecr/new?office=${SEAT}`
		);
		expect(rowsOf('till-terminals-iris').at(0)).toBe(
			'IRIS μέσω Viva · Ο ασθενής σκανάρει το QR στη συσκευή ή στο τερματικό αυτού του παρόχου.'
		);
		expect(
			screen.getByTestId('till-terminals-iris-row').querySelector('button')
		).not.toBeDisabled();
		expect(screen.queryByTestId('till-terminals-worldline')).toBeNull();
		expect(screen.getByTestId('till-terminals-foot')).toHaveTextContent(
			'Η κάρτα και το IRIS μπαίνουν στην «Πληρωμή» από τους «Τρόπους πληρωμής».'
		);
		expect(screen.getByTestId('till-terminals-pay')).toHaveTextContent('Τρόποι πληρωμής');
		expect(screen.getByTestId('till-terminals-pay')).toHaveAttribute(
			'href',
			`/doctor/till-settings/pay?office=${SEAT}`
		);
		// 🔴 D-W62-2E: nothing of the application's «Αυτή η συσκευή» or 123; no bar.
		expect(body).not.toHaveTextContent(/Αυτή η συσκευή|Κάρτα σε αυτή τη συσκευή/u);
		expect(screen.queryByRole('button', { name: 'Αποθήκευση' })).toBeNull();
		// U-169: no key's mask of a WebECR terminal. 🔴 D-W62-3C: never the bank's name of one.
		expect(document.body).not.toHaveTextContent('9a1f');
		expect(document.body).not.toHaveTextContent('POS ΤΡΑΠΕΖΑΣ');
		expect(reads(calls, CARD_TERMINALS).map((call) => call.search)).toEqual([{ officeId: SEAT }]);
		expect(reads(calls, WEBECR).map((call) => call.search)).toEqual([{ officeId: SEAT }]);
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 U-215.3 · U-217 (`w-tm-1440.png`): from 950 the page beside the list — its row the current one, no «‹»', async () => {
		open({ wide: true });
		await ready();
		expect(screen.getByTestId('till-settings-terminals')).toHaveAttribute('aria-current', 'page');
		expect(screen.getByTestId('till-terminals-back').parentElement).toHaveClass('split:hidden');
	});

	// Rewrites «… no WebECR section …» by D-W62-38 (card w62-w3, the end of D-W62-2C; `w-o2-1440.png`): «Τερματικά WebECR 0»
	// with its line and «Νέο τερματικό WebECR» for this office, under the note.
	it('🔴 D-W62-28 · D-W62-38 (`q21=o2`, `w-o2-1440.png`): an office that takes no card — «Το ιατρείο δεν δέχεται ακόμη κάρτα» with what it needs, «Συσκευές 0», «Τερματικά WebECR 0» with «Νέο τερματικό WebECR», the IRIS row takes no press («Χρειάζεται πρώτα …»)', async () => {
		const { calls } = open({ terminalsOffice: SECOND });
		await ready(SECOND);
		const note = screen.getByTestId('till-terminals-none');
		expect(note).toHaveTextContent('Το ιατρείο δεν δέχεται ακόμη κάρτα');
		expect(note).toHaveTextContent(
			'Χρειάζεται μία συσκευή με εφαρμογή πληρωμών (Viva, Worldline, Nexi, NBG Pay, epay) ή ένα τερματικό WebECR της τράπεζας. Η συσκευή παίρνει κάρτα από τη δική της ρύθμιση.'
		);
		expect(
			words(within(screen.getByTestId('till-terminals-devices')).getByRole('heading', { level: 3 }))
		).toBe('Συσκευές 0');
		expect(screen.queryByTestId('till-terminals-devices-list')).toBeNull();
		expect(
			words(within(screen.getByTestId('till-terminals-webecr')).getByRole('heading', { level: 3 }))
		).toBe('Τερματικά WebECR 0');
		expect(screen.queryByTestId('till-terminals-webecr-list')).toBeNull();
		expect(screen.getByTestId('till-terminals-webecr-new')).toHaveAttribute(
			'href',
			`/doctor/till-settings/terminals/webecr/new?office=${SECOND}`
		);
		expect(rowsOf('till-terminals-iris')).toEqual([
			'IRIS: κανένας πάροχος · Χρειάζεται πρώτα συσκευή με κάρτα ή τερματικό WebECR.'
		]);
		const iris = screen.getByTestId('till-terminals-iris-row').querySelector('button');
		expect(iris).toBeDisabled();
		await user().click(iris as HTMLElement);
		expect(screen.queryByTestId('till-terminals-iris-dialog')).toBeNull();
		expect(screen.getByTestId('till-terminals-pay')).toHaveAttribute(
			'href',
			`/doctor/till-settings/pay?office=${SECOND}`
		);
		expect(reads(calls, CARD_TERMINALS).at(-1)?.search).toEqual({ officeId: SECOND });
	});

	it('🔴 D-W62-28 (`q21=one`, `m-one.png`): one office — no box, the lead without «Κάθε ιατρείο …»', async () => {
		open({ places: [PLACES[0]], server: { branches: [branchRow(SEAT, 0)] } });
		await ready();
		expect(screen.queryByTestId('till-terminals-office')).toBeNull();
		const page = screen.getByTestId('till-terminals');
		expect(page).toHaveTextContent('Από πού περνούν η κάρτα και το IRIS.');
		expect(page).not.toHaveTextContent('Κάθε ιατρείο έχει τα δικά του.');
	});

	it('🔴 D-W62-1G (`q21=pick`, `m-pick.png`): the box opens 102’s window — every office, «έδρα» for the seat; another office is its address, in place of this one', async () => {
		open();
		await ready();
		await user().click(screen.getByTestId('till-terminals-office'));
		const dialog = await screen.findByTestId('till-terminals-offices');
		expect(words(dialog)).toContain('Λεωφ. Κηφισίας 120');
		expect(words(dialog)).toContain('Πατησίων 45');
		await user().click(within(dialog).getAllByRole('radio')[1]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(
			`/doctor/till-settings/terminals?office=${SECOND}`,
			{
				replaceState: true,
				keepFocus: true
			}
		);
	});

	it('🔴 D-W62-1G: an office without a till — 102’s note «Αυτό το ιατρείο δεν έχει ταμείο» with «Έδρα και ιατρεία», nothing of its terminals read', async () => {
		const third: TillOfficePlace = {
			id: THIRD,
			title: 'Αγ. Σοφίας 10',
			town: '546 22 Θεσσαλονίκη',
			address: 'Αγ. Σοφίας 10'
		};
		const { calls } = open({ places: [...PLACES, third], terminalsOffice: THIRD });
		const body = await ready(THIRD);
		expect(body).toHaveAttribute('data-no-till', 'true');
		const note = screen.getByTestId('till-terminals-no-till');
		expect(note).toHaveTextContent('Αυτό το ιατρείο δεν έχει ταμείο');
		expect(screen.getByTestId('till-terminals-to-offices')).toHaveAttribute(
			'href',
			'/doctor/till-settings/offices'
		);
		expect(screen.queryByTestId('till-terminals-devices')).toBeNull();
		expect(screen.queryByTestId('till-terminals-foot')).toBeNull();
		expect(reads(calls, CARD_TERMINALS)).toEqual([]);
		expect(reads(calls, WEBECR)).toEqual([]);
	});

	it('a read without an answer says so, with «Δοκιμάστε ξανά» — and asks again', async () => {
		const { calls } = open({ server: { cardRead: { status: 500, body: {} } } });
		const error = await screen.findByTestId('till-terminals-error', {}, { timeout: 2000 });
		expect(error).toHaveTextContent('Δεν μπορέσαμε να φορτώσουμε τη σελίδα.');
		const before = reads(calls, CARD_TERMINALS).length;
		await user().click(screen.getByTestId('till-terminals-retry'));
		await waitFor(() => expect(reads(calls, CARD_TERMINALS).length).toBe(before + 1));
	});
});

describe('«Τερματικά καρτών» — a device and its card (wave 6.2 · screen 121, D-W62-2E, D-W62-27, U-255)', () => {
	it('🔴 D-W62-2E (`q21=dev`, `w-dev-1440.png`): a device opens its window — its name, «Πάροχος Viva · TID … · Λειτουργικό Android», «Αλλάζει από την ίδια τη συσκευή: …», «Αφαίρεση κάρτας από τη συσκευή» underlined, «Κλείσιμο»', async () => {
		open();
		await ready();
		await user().click(within(deviceRow('Sunmi V3H')).getByRole('button'));
		const dialog = await screen.findByTestId('till-terminals-device-dialog');
		expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent('Sunmi V3H');
		expect(factsOf(dialog)).toEqual([
			['Πάροχος', 'Viva'],
			['TID', '16004521'],
			['Λειτουργικό', 'Android']
		]);
		expect(within(dialog).getByTestId('till-terminals-device-how')).toHaveTextContent(
			'Αλλάζει από την ίδια τη συσκευή: «Ρυθμίσεις ταμείου» › «Τερματικά καρτών» › «Αυτή η συσκευή».'
		);
		const remove = within(dialog).getByTestId('till-terminals-device-remove');
		expect(remove).toHaveTextContent('Αφαίρεση κάρτας από τη συσκευή');
		expect(remove.querySelector('span')?.className).toMatch(/\bunderline\b/u);
		expect(remove.querySelector('span')?.className).toMatch(/\btext-accent\b/u);
		await user().click(within(dialog).getByTestId('till-terminals-device-close'));
		await waitFor(() => expect(screen.queryByTestId('till-terminals-device-dialog')).toBeNull());
	});

	it('🔴 D-W62-2E (`q21=devnone`, `m-devnone.png`): a device without a card — «Κάρτα Χωρίς κάρτα», how it takes one, NO removal', async () => {
		open();
		await ready();
		await user().click(within(deviceRow('Samsung Galaxy A54')).getByRole('button'));
		const dialog = await screen.findByTestId('till-terminals-device-dialog');
		expect(factsOf(dialog)).toEqual([
			['Κάρτα', 'Χωρίς κάρτα'],
			['Λειτουργικό', 'Android']
		]);
		expect(within(dialog).getByTestId('till-terminals-device-how')).toHaveTextContent(
			'Για να πάρει κάρτα, ανοίξτε το eDoctor σε αυτή τη συσκευή. Εκεί: «Ρυθμίσεις ταμείου» › «Τερματικά καρτών» › «Αυτή η συσκευή».'
		);
		expect(within(dialog).queryByTestId('till-terminals-device-remove')).toBeNull();
	});

	it('🔴 U-255 · D-W62-27 (`q21=rm`, `m-rm.png`): «Αφαίρεση κάρτας από τη συσκευή» asks first — «Αφαίρεση της κάρτας από το «Sunmi V3H»;» with what stops and stays; «Αφαίρεση» ⇒ ONE `DELETE` with the office, «Η κάρτα αφαιρέθηκε από το «Sunmi V3H».», the page read again, `onWrite`', async () => {
		const { calls, toasts, onWrite } = open();
		await ready();
		await user().click(within(deviceRow('Sunmi V3H')).getByRole('button'));
		await user().click(await screen.findByTestId('till-terminals-device-remove'));
		const dialog = await screen.findByTestId('till-terminals-remove-dialog');
		expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Αφαίρεση της κάρτας από το «Sunmi V3H»;'
		);
		expect(within(dialog).getByTestId('till-terminals-remove-body')).toHaveTextContent(
			'Η συσκευή δεν θα παίρνει πια κάρτα μέσω Viva. Μένει στο ιατρείο και κόβει αποδείξεις με τους άλλους τρόπους.'
		);
		expect(within(dialog).getByTestId('till-terminals-remove-body')).not.toHaveTextContent(
			'σταματά κι αυτό'
		);
		expect(writes(calls)).toEqual([]);
		const before = reads(calls, CARD_TERMINALS).length;
		await user().click(within(dialog).getByTestId('till-terminals-remove-confirm'));
		await waitFor(() =>
			expect(toasts.current?.message).toBe('Η κάρτα αφαιρέθηκε από το «Sunmi V3H».')
		);
		expect(writes(calls)).toEqual([
			{ method: 'DELETE', path: stationCard(SUNMI), search: {}, body: { officeId: SEAT } }
		]);
		expect(reads(calls, CARD_TERMINALS).length).toBeGreaterThan(before);
		await waitFor(() =>
			expect(rowsOf('till-terminals-devices-list')[2]).toBe('Sunmi V3H · Χωρίς κάρτα')
		);
		expect(onWrite).toHaveBeenCalled();
		await waitFor(() => expect(screen.queryByTestId('till-terminals-remove-dialog')).toBeNull());
	});

	it('🔴 D-W62-27 (`q21=rmiris`, `m-rmiris.png`): the last device of the IRIS’s provider — «Το IRIS γίνεται μέσω Viva· σταματά κι αυτό.»; done, the IRIS reads «κανένας πάροχος»', async () => {
		const view = SEAT_VIEW();
		view.stations = [
			station(IPHONE, 'iPhone 15', { provider: 'nexi', tid: '70012894' }),
			station(SUNMI, 'Sunmi V3H', { provider: 'viva', tid: '16004521' }, { stopsIris: true })
		];
		view.iris = { provider: 'viva', configured: true, options: ['viva', 'nexi'] };
		open({ server: { views: { [SEAT]: view, [SECOND]: SECOND_VIEW() } } });
		await ready();
		await user().click(within(deviceRow('Sunmi V3H')).getByRole('button'));
		await user().click(await screen.findByTestId('till-terminals-device-remove'));
		const dialog = await screen.findByTestId('till-terminals-remove-dialog');
		expect(within(dialog).getByTestId('till-terminals-remove-body')).toHaveTextContent(
			'Η συσκευή δεν θα παίρνει πια κάρτα μέσω Viva. Μένει στο ιατρείο και κόβει αποδείξεις με τους άλλους τρόπους. Το IRIS γίνεται μέσω Viva· σταματά κι αυτό.'
		);
		await user().click(within(dialog).getByTestId('till-terminals-remove-confirm'));
		await waitFor(() =>
			expect(rowsOf('till-terminals-iris')).toEqual([
				'IRIS: κανένας πάροχος · Κανένας· το IRIS δεν φαίνεται στην «Πληρωμή».'
			])
		);
	});

	it('U-255.2 (negative): «Άκυρο» of the question — nothing sent, the card stays', async () => {
		const { calls } = open();
		await ready();
		await user().click(within(deviceRow('Sunmi V3H')).getByRole('button'));
		await user().click(await screen.findByTestId('till-terminals-device-remove'));
		await user().click(await screen.findByTestId('till-terminals-remove-cancel'));
		await waitFor(() => expect(screen.queryByTestId('till-terminals-remove-dialog')).toBeNull());
		expect(writes(calls)).toEqual([]);
		expect(rowsOf('till-terminals-devices-list')[2]).toBe('Sunmi V3H · Viva · TID 16004521');
	});

	it.each([
		[
			'429 — its bound',
			refused(429, 'Too Many Requests', 'EC429'),
			'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'
		],
		[
			'404 (another device took it off) — read again, not saved',
			refused(404, 'Not found', 'EC404'),
			'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
		],
		[
			'403 (an ended licence) — not saved',
			refused(403, 'Doctor PAYMENTS license must be active before ERP module access.', 'EC403'),
			'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
		],
		[
			'500 / no network — not saved',
			{ status: 500, body: {} },
			'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
		]
	] as const)('a refused removal: %s; never the server’s words', async (_, remove, toast) => {
		const { toasts } = open({ server: { remove } });
		await ready();
		await user().click(within(deviceRow('Sunmi V3H')).getByRole('button'));
		await user().click(await screen.findByTestId('till-terminals-device-remove'));
		await user().click(await screen.findByTestId('till-terminals-remove-confirm'));
		await waitFor(() => expect(toasts.current?.message).toBe(toast));
		expect(document.body).not.toHaveTextContent(/license|Not found|Too Many|EC4/u);
	});

	it('401 — the session ends', async () => {
		const { expire } = open({ server: { remove: refused(401, 'Unauthorized', 'EC401') } });
		await ready();
		await user().click(within(deviceRow('Sunmi V3H')).getByRole('button'));
		await user().click(await screen.findByTestId('till-terminals-device-remove'));
		await user().click(await screen.findByTestId('till-terminals-remove-confirm'));
		await waitFor(() => expect(expire).toHaveBeenCalled());
	});

	it('U-65.6 (negative): markup in a device’s or a terminal’s name stays words — nothing drawn as HTML', async () => {
		const view = SEAT_VIEW();
		view.stations = [
			station(SUNMI, '<img src=x onerror=alert(1)>', { provider: 'viva', tid: '1234' })
		];
		open({
			server: {
				views: { [SEAT]: view, [SECOND]: SECOND_VIEW() },
				webEcr: { [SEAT]: [terminal(RECEPTION.id, '<b>bold</b>')] }
			}
		});
		const body = await ready();
		expect(rowsOf('till-terminals-devices-list')).toEqual([
			'<img src=x onerror=alert(1)> · Viva · TID 1234'
		]);
		expect(rowsOf('till-terminals-webecr-list')[0]).toContain('<b>bold</b>');
		expect(body.querySelector('img, b')).toBeNull();
	});
});

describe('«Τερματικά καρτών» — WebECR and the IRIS (wave 6.2 · screen 121, D-W62-2C, D-W62-28)', () => {
	it('🔴 D-W62-2C (`q21=ecrwait`, `m-ecrwait.png`): a terminal that waits for its code — «… · περιμένει κωδικό ενεργοποίησης» in the error’s colour; «Τερματικά WebECR 2»', async () => {
		open({ server: { webEcr: { [SEAT]: [RECEPTION, WAITING] } } });
		await ready();
		const ecr = screen.getByTestId('till-terminals-webecr');
		expect(words(within(ecr).getByRole('heading', { level: 3 }))).toBe('Τερματικά WebECR 2');
		expect(rowsOf('till-terminals-webecr-list')).toEqual([
			'Ρεσεψιόν · Worldline · TID 87654321 · ενεργό',
			'Ιατρείο 2 · Nexi · TID 55018822 · περιμένει κωδικό ενεργοποίησης'
		]);
		const rows = screen.getAllByTestId('till-terminals-webecr-row');
		expect(rows[1]).toHaveAttribute('data-state', 'waiting');
		expect(rows[1]).toHaveAttribute('data-warned', 'true');
		expect(rows[1].querySelector('[data-slot="till-terminals-row-line"]')).toHaveClass(
			'text-danger-text'
		);
		expect(rows[0]).not.toHaveAttribute('data-warned');
	});

	it('🔴 D-W62-28 (`q21=iris`, `w-iris-1440.png`): the IRIS’s window — «Το IRIS γίνεται μέσω», its line, Viva (its devices), «Τερματικό WebECR» («Ρεσεψιόν»), «Κανένας», the reminder of «IRIS από απόσταση»; another ⇒ stored at once (`PATCH`), «Αποθηκεύτηκε. Το IRIS γίνεται μέσω τερματικού WebECR.», the window closes, the page read again', async () => {
		const { calls, toasts, onWrite } = open();
		await ready();
		await user().click(
			screen.getByTestId('till-terminals-iris-row').querySelector('button') as HTMLElement
		);
		const dialog = await screen.findByTestId('till-terminals-iris-dialog');
		expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Το IRIS γίνεται μέσω'
		);
		expect(within(dialog).getByTestId('till-terminals-iris-dialog-lead')).toHaveTextContent(
			'Ένας πάροχος για όλο το ιατρείο. Η «Πληρωμή» ανοίγει το QR στη συσκευή ή στο τερματικό του.'
		);
		const radios = within(dialog).getAllByRole('radio');
		expect(radios.map((radio) => words(radio))).toEqual([
			'Viva Ταμείο ιατρείου, iPhone 15, Sunmi V3H',
			'Τερματικό WebECR «Ρεσεψιόν»',
			'Κανένας Το IRIS δεν φαίνεται στην «Πληρωμή».'
		]);
		expect(radios[0]).toHaveAttribute('aria-checked', 'true');
		expect(within(dialog).getByTestId('till-terminals-iris-dialog-note')).toHaveTextContent(
			'Για πληρωμή χωρίς τον ασθενή στο ιατρείο υπάρχει το «IRIS από απόσταση» στους «Τρόπους πληρωμής», χωρίς τερματικό.'
		);
		await user().click(radios[1]);
		await waitFor(() =>
			expect(toasts.current?.message).toBe('Αποθηκεύτηκε. Το IRIS γίνεται μέσω τερματικού WebECR.')
		);
		expect(writes(calls)).toEqual([
			{
				method: 'PATCH',
				path: IRIS,
				search: {},
				body: { officeId: SEAT, paymentServiceProvider: 'webecr' }
			}
		]);
		await waitFor(() =>
			expect(rowsOf('till-terminals-iris')[0]).toMatch(/^IRIS μέσω τερματικού WebECR · /u)
		);
		await waitFor(() => expect(screen.queryByTestId('till-terminals-iris-dialog')).toBeNull());
		expect(onWrite).toHaveBeenCalled();
	});

	it('🔴 D-W62-28 (`q21=irisnone`): «Κανένας» — `PATCH` with `null`; nothing stored yet (404) ⇒ the same as a `POST`; «Αποθηκεύτηκε. Το IRIS δεν φαίνεται στην «Πληρωμή».»', async () => {
		const { calls, toasts } = open({ server: { irisPatch: refused(404, 'Not found', 'EC404') } });
		await ready();
		await user().click(
			screen.getByTestId('till-terminals-iris-row').querySelector('button') as HTMLElement
		);
		const dialog = await screen.findByTestId('till-terminals-iris-dialog');
		await user().click(within(dialog).getAllByRole('radio')[2]);
		await waitFor(() =>
			expect(toasts.current?.message).toBe('Αποθηκεύτηκε. Το IRIS δεν φαίνεται στην «Πληρωμή».')
		);
		expect(writes(calls).map((call) => [call.method, call.path, call.body])).toEqual([
			['PATCH', IRIS, { officeId: SEAT, paymentServiceProvider: null }],
			['POST', IRIS, { officeId: SEAT, paymentServiceProvider: null }]
		]);
		await waitFor(() =>
			expect(rowsOf('till-terminals-iris')).toEqual([
				'IRIS: κανένας πάροχος · Κανένας· το IRIS δεν φαίνεται στην «Πληρωμή».'
			])
		);
	});

	it('🔴 D-W62-28 (negative): a provider the office lost meanwhile (422 `IRIS_PROVIDER_NOT_IN_OFFICE`) — read again, «Η αλλαγή δεν αποθηκεύτηκε…», never the server’s words', async () => {
		const { toasts } = open({
			server: {
				irisPatch: refused(422, 'Validation Error: IRIS_PROVIDER_NOT_IN_OFFICE:webecr', 'EC422')
			}
		});
		await ready();
		await user().click(
			screen.getByTestId('till-terminals-iris-row').querySelector('button') as HTMLElement
		);
		const dialog = await screen.findByTestId('till-terminals-iris-dialog');
		await user().click(within(dialog).getAllByRole('radio')[1]);
		await waitFor(() =>
			expect(toasts.current?.message).toBe(
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			)
		);
		expect(document.body).not.toHaveTextContent(/IRIS_PROVIDER|Validation/u);
	});
});

describe('«Τερματικά καρτών» — the Worldline account (wave 6.2 · screen 121, D-W62-28, U-169)', () => {
	const withWorldline = (account: CardView['worldline']['account']) => {
		const view = SEAT_VIEW();
		view.stations[3] = station(
			SAMSUNG,
			'Samsung Galaxy A54',
			{ provider: 'worldline', tid: '30551207' },
			{ cardWorks: account !== null }
		);
		view.worldline = { required: true, missing: account === null, account };
		return { views: { [SEAT]: view, [SECOND]: SECOND_VIEW() } };
	};

	it('🔴 D-W62-28 (`q21=wl`, `w-wl-1440.png`): a device with Worldline and no account — its line «… · λείπει ο λογαριασμός Worldline» and «Λογαριασμός Worldline» «Λείπει. …», both in the error’s colour', async () => {
		open({ server: withWorldline(null) });
		await ready();
		expect(rowsOf('till-terminals-devices-list')[3]).toBe(
			'Samsung Galaxy A54 · Worldline · TID 30551207 · λείπει ο λογαριασμός Worldline'
		);
		expect(deviceRow('Samsung Galaxy A54')).toHaveAttribute('data-warned', 'true');
		const section = screen.getByTestId('till-terminals-worldline');
		expect(within(section).getByRole('heading', { level: 3 })).toHaveTextContent(
			'Λογαριασμός Worldline'
		);
		expect(rowsOf('till-terminals-worldline')).toEqual([
			'Worldline · για όλα τα ιατρεία · Λείπει. Η κάρτα μέσω Worldline δεν δουλεύει χωρίς αυτόν.'
		]);
		expect(screen.getByTestId('till-terminals-worldline-row')).toHaveAttribute(
			'data-warned',
			'true'
		);
	});

	it('🔴 D-W62-28 (`q21=wlsheet`, `wlerr`): the window — the name EMPTY, hidden as typed, «Όπως το βάζετε …», DCC off; «Αποθήκευση» without a name ⇒ «Γράψτε το όνομα χρήστη του λογαριασμού Worldline.», nothing sent', async () => {
		const { calls } = open({ server: withWorldline(null) });
		await ready();
		await user().click(
			within(screen.getByTestId('till-terminals-worldline-row')).getByRole('button')
		);
		const dialog = await screen.findByTestId('till-terminals-worldline-dialog');
		expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Λογαριασμός Worldline'
		);
		expect(dialog).toHaveTextContent(
			'Ένας για όλα τα ιατρεία σας. Τον δίνει η Worldline μαζί με την εφαρμογή πληρωμών.'
		);
		const field = within(dialog).getByLabelText('Όνομα χρήστη Worldline') as HTMLInputElement;
		expect(field.value).toBe('');
		expect(field).toHaveAttribute('type', 'password');
		expect(field).toHaveAttribute('autocomplete', 'new-password');
		expect(dialog).toHaveTextContent('Όπως το βάζετε στην εφαρμογή της Worldline.');
		expect(within(dialog).getByRole('switch')).toHaveAttribute('aria-checked', 'false');
		expect(dialog).toHaveTextContent('Μετατροπή νομίσματος για ξένες κάρτες (DCC)');
		expect(dialog).toHaveTextContent(
			'Ο ασθενής με ξένη κάρτα πληρώνει στο νόμισμά του, αν το θέλει.'
		);
		await user().click(within(dialog).getByTestId('till-terminals-worldline-save'));
		expect(dialog).toHaveTextContent('Γράψτε το όνομα χρήστη του λογαριασμού Worldline.');
		expect(field).toHaveAttribute('aria-invalid', 'true');
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W62-28 · U-169: the first account — the name typed and DCC ⇒ ONE `POST`; «Αποθηκεύτηκε. Η κάρτα μέσω Worldline δουλεύει σε όλα τα ιατρεία.»; the window closes and the field is empty; the name never in the cache, the address or the page', async () => {
		const { calls, toasts, client } = open({ server: withWorldline(null) });
		await ready();
		await user().click(
			within(screen.getByTestId('till-terminals-worldline-row')).getByRole('button')
		);
		const dialog = await screen.findByTestId('till-terminals-worldline-dialog');
		// A pasted tab (a character of control) leaves nothing behind (U-65.6).
		const field = within(dialog).getByLabelText('Όνομα χρήστη Worldline');
		await user().click(field);
		await user().paste('synthetic.wl\tuser');
		await user().click(within(dialog).getByRole('switch'));
		await user().click(within(dialog).getByTestId('till-terminals-worldline-save'));
		await waitFor(() =>
			expect(toasts.current?.message).toBe(
				'Αποθηκεύτηκε. Η κάρτα μέσω Worldline δουλεύει σε όλα τα ιατρεία.'
			)
		);
		expect(writes(calls)).toEqual([
			{
				method: 'POST',
				path: WORLDLINE,
				search: {},
				body: { login: 'synthetic.wluser', dccSupport: true }
			}
		]);
		await waitFor(() => expect(screen.queryByTestId('till-terminals-worldline-dialog')).toBeNull());
		await waitFor(() =>
			expect(rowsOf('till-terminals-worldline')).toEqual([
				'Worldline · για όλα τα ιατρεία · n***w · μετατροπή νομίσματος ανοιχτή'
			])
		);
		expect(
			JSON.stringify(
				client
					.getQueryCache()
					.getAll()
					.map((query) => query.state.data)
			)
		).not.toContain('synthetic.wluser');
		expect(
			JSON.stringify(
				client
					.getMutationCache()
					.getAll()
					.map((m) => m.state.variables)
			)
		).not.toContain('synthetic.wluser');
		expect(vi.mocked(goto).mock.calls.flat().join(' ')).not.toContain('synthetic');
		expect(document.body).not.toHaveTextContent('synthetic.wluser');
	});

	it('🔴 D-W62-28 · U-169 (`q21=wlok`, `m-wlok.png`): with an account — the server’s mask and DCC on its line; its window says «Τώρα: {κρυμμένο}. Γράψτε νέο για να αλλάξει.», the field empty; DCC alone ⇒ `PATCH` without a name', async () => {
		const { calls } = open({
			server: withWorldline({ login: 'd***s@example.gr', dccSupport: false })
		});
		await ready();
		expect(rowsOf('till-terminals-worldline')).toEqual([
			'Worldline · για όλα τα ιατρεία · d***s@example.gr · μετατροπή νομίσματος κλειστή'
		]);
		expect(rowsOf('till-terminals-devices-list')[3]).toBe(
			'Samsung Galaxy A54 · Worldline · TID 30551207'
		);
		await user().click(
			within(screen.getByTestId('till-terminals-worldline-row')).getByRole('button')
		);
		const dialog = await screen.findByTestId('till-terminals-worldline-dialog');
		expect(dialog).toHaveTextContent('Τώρα: d***s@example.gr. Γράψτε νέο για να αλλάξει.');
		expect(
			(within(dialog).getByLabelText('Όνομα χρήστη Worldline') as HTMLInputElement).value
		).toBe('');
		await user().click(within(dialog).getByRole('switch'));
		await user().click(within(dialog).getByTestId('till-terminals-worldline-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0]).toEqual({
			method: 'PATCH',
			path: WORLDLINE,
			search: {},
			body: { dccSupport: true }
		});
	});

	it('🔴 D-W62-28 (negative): a refused save (409 made elsewhere, 429) — the page’s words under the field, read again, what was typed stays; never the server’s words', async () => {
		const { calls } = open({
			server: {
				...withWorldline(null),
				worldline: refused(409, 'Already exist: ERP Worldline settings', 'EC415')
			}
		});
		await ready();
		await user().click(
			within(screen.getByTestId('till-terminals-worldline-row')).getByRole('button')
		);
		const dialog = await screen.findByTestId('till-terminals-worldline-dialog');
		const field = within(dialog).getByLabelText('Όνομα χρήστη Worldline') as HTMLInputElement;
		await user().type(field, 'synthetic.user');
		const before = reads(calls, CARD_TERMINALS).length;
		await user().click(within(dialog).getByTestId('till-terminals-worldline-save'));
		await waitFor(() =>
			expect(dialog).toHaveTextContent(
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			)
		);
		expect(reads(calls, CARD_TERMINALS).length).toBeGreaterThan(before);
		expect(field.value).toBe('synthetic.user');
		expect(document.body).not.toHaveTextContent(/Already exist|EC415/u);
	});
});

describe('«Τερματικά καρτών» with an ended licence (wave 6.2 · screen 121, D-W62-01, U-245.7)', () => {
	it('🔴 D-W62-01 (`tl=expired`, `w-expired-1440.png`): the note; every device opens its facts with NO removal; the IRIS takes no press; the Worldline window reads only (no «Αποθήκευση»); nothing written', async () => {
		const view = SEAT_VIEW();
		view.worldline = {
			required: true,
			missing: false,
			account: { login: 'd***s', dccSupport: true }
		};
		const { calls } = open({
			till: 'EXPIRED',
			server: { views: { [SEAT]: view, [SECOND]: SECOND_VIEW() } }
		});
		const body = await ready();
		expect(body).toHaveAttribute('data-readonly', 'true');
		expect(screen.getByTestId('till-section-note')).toHaveTextContent(
			'Η άδεια ταμείου έληξε στις 31 Οκτωβρίου 2026'
		);
		expect(screen.getByTestId('till-terminals-iris-row').querySelector('button')).toBeDisabled();
		await user().click(within(deviceRow('Sunmi V3H')).getByRole('button'));
		const device = await screen.findByTestId('till-terminals-device-dialog');
		expect(within(device).queryByTestId('till-terminals-device-remove')).toBeNull();
		await user().click(within(device).getByTestId('till-terminals-device-close'));
		await waitFor(() => expect(screen.queryByTestId('till-terminals-device-dialog')).toBeNull());
		await user().click(
			within(screen.getByTestId('till-terminals-worldline-row')).getByRole('button')
		);
		const dialog = await screen.findByTestId('till-terminals-worldline-dialog');
		expect(within(dialog).queryByTestId('till-terminals-worldline-save')).toBeNull();
		expect(within(dialog).getByLabelText('Όνομα χρήστη Worldline')).toBeDisabled();
		expect(within(dialog).getByRole('switch')).toBeDisabled();
		// 🔴 D-W62-01 · D-W62-38: the WebECR rows still open their page (it reads only there), no «Νέο τερματικό WebECR».
		expect(
			within(screen.getByTestId('till-terminals-webecr-row')).getByRole('link')
		).toBeInTheDocument();
		expect(screen.queryByTestId('till-terminals-webecr-new')).toBeNull();
		expect(writes(calls)).toEqual([]);
	});
});
