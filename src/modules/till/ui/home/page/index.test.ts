import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { DoctorStanding } from '$shared/state/doctor-standing';
import Harness from './till-home.harness.svelte';

/*
 * Wave 6.1 · screen 96 «Ταμείο», the tab's home (card w61-w11; D-W61-B5 … B9, U-251.3, U-245.7): the server stubbed at
 * `fetch` (the contract's envelopes, `w61-b11` §4), made-up values only — names of nobody, ids tied to no doctor, a synthetic
 * tax number. The clock is the prototype's day, Saturday 14 November 2026, 12:40 in Athens.
 */

const NOW = Date.parse('2026-11-14T10:40:00.000Z');
const A = '0199a0d0-0000-7000-8000-0000000000b1';
const B = '0199a0d0-0000-7000-8000-0000000000b2';
const id = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const place = (officeId: string, title: string, town: string) => ({
	id: officeId,
	title,
	town,
	address: `${title}, ${town}`
});
const ONE = [place(A, 'Κηφισίας 120', '115 26 Αθήνα')];
const TWO = [...ONE, place(B, 'Πατησίων 45', '104 34 Αθήνα')];

const series = (abbreviation: string, number: number) => ({
	sourceErpDocumentSeriesId: id(900),
	abbreviation,
	series: abbreviation,
	number,
	myDataType: '11.2'
});
const doc = (n: number, extra: Record<string, unknown> = {}) => ({
	id: id(n),
	officeId: A,
	issueDate: '2026-11-14T10:20:00.000Z',
	status: 'COMPLETED',
	transmissionStatus: 'CONFIRMED',
	transmissionStep: 'NONE',
	needsAttention: false,
	needsAttentionReason: null,
	netAmountInCents: 6000,
	vatAmountInCents: 0,
	totalAmountInCents: 6000,
	delayedProcessCode: null,
	createdAt: '2026-11-14T10:19:00.000Z',
	documentSeries: series('ΑΠΥ-Α', n),
	counterpart: null,
	mark: null,
	paymentMethod: 'cash',
	appointmentId: null,
	...extra
});

type Office = { officeId: string; branchExists: boolean; activeSeriesCount: number };
type Server = {
	blockers?: string[];
	offices?: Office[];
	readinessStatus?: number;
	items?: number;
	menu?: unknown[];
	sales?: { rows: unknown[]; documents: number; total: number };
	pending?: unknown[];
	cart?: unknown;
	receipts?: unknown[];
	appointments?: unknown[];
	billed?: string[];
	blocked?: boolean;
};
type Call = { method: string; path: string; search: Record<string, string> };

const DAY_SALES = {
	rows: [
		{ day: '2026-11-14', paymentMethod: 'cash', documents: 2, totalAmountInCents: 8000 },
		{ day: '2026-11-14', paymentMethod: 'iris', documents: 1, totalAmountInCents: 3000 },
		{ day: '2026-11-14', paymentMethod: 'pos', documents: 1, totalAmountInCents: 6000 }
	],
	documents: 4,
	total: 17000
};
const PENDING = [
	{
		...doc(5, { documentSeries: series('ΑΠΥ-Α', 5), totalAmountInCents: 2000 }),
		category: 'rejected',
		nextAction: 'CORRECT',
		lastError: { code: 'X', message: 'λείπει ο Τ.Κ. του πελάτη', at: null }
	},
	{
		...doc(7, { issueDate: null, createdAt: '2026-11-14T10:31:00.000Z', totalAmountInCents: 4000 }),
		category: 'awaitingDevice',
		nextAction: 'WAIT',
		lastError: null
	}
];
const CART = {
	id: id(800),
	status: 'ACTIVE',
	counterpart: null,
	lines: [{ description: 'Ιατρική επίσκεψη' }, { description: 'Ιατρική πράξη' }],
	totals: { totalAmountInCents: 10000 }
};
const RECEIPTS = [
	doc(4, {
		counterpart: { name: 'Βασιλική Θεοδώρου', taxNumber: '800000014' },
		paymentMethod: 'pos'
	}),
	doc(3, { issueDate: '2026-11-14T09:45:00.000Z', totalAmountInCents: 4000 })
];
const APPOINTMENT = {
	id: id(600),
	status: 'completed',
	startTime: '2026-11-14T07:00:00.000Z',
	bookedForType: 'SELF',
	finalTotalAmount: 60,
	patientSnapshot: { firstName: 'Σοφία', lastName: 'Ρήγα', email: 'patient@seed.edoctor.test' },
	relativeSnapshot: null,
	serviceLines: [{ serviceTitleSnapshot: 'Επίσκεψη', isActive: true }]
};
/** «Μια κανονική μέρα» (`w61-b11` §4, `demo-doctor-active`): both licences, one office with its till and series. */
const NORMAL_DAY: Server = {
	offices: [{ officeId: A, branchExists: true, activeSeriesCount: 2 }],
	items: 6,
	sales: DAY_SALES,
	pending: PENDING,
	cart: CART,
	receipts: RECEIPTS,
	appointments: [APPOINTMENT],
	billed: []
};

const ok = (data: unknown) => ({ status: 'success', message: '', data });

/** The server of the page: every read of the tab's home; every call kept for the spec to read. */
function serve(server: Server) {
	const calls: Call[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const search = Object.fromEntries(url.searchParams);
			calls.push({ method: init?.method ?? 'GET', path, search });
			let status = 200;
			let data: unknown = undefined;
			switch (path) {
				case '/doctor/activation/readiness':
					status = server.readinessStatus ?? 200;
					data = {
						blockers: (server.blockers ?? []).map((code) => ({
							code,
							capability: 'paymentsReady'
						})),
						facts: { payments: { setupExists: true, offices: server.offices ?? [] } }
					};
					break;
				case '/erp-item/items':
					data = { rows: [], total: server.items ?? 0 };
					break;
				case '/erp-financial-settings/office/payment-methods':
					data = { items: server.menu ?? [], profileMethods: ['cash'] };
					break;
				case '/erp-financial-document/reports/daily-payments': {
					const sales = server.sales ?? { rows: [], documents: 0, total: 0 };
					data = {
						from: '2026-11-13T22:00:00.000Z',
						to: '2026-11-14T21:59:59.999Z',
						sales: {
							rows: sales.rows,
							documents: sales.documents,
							totals: { totalAmountInCents: sales.total }
						},
						credits: { rows: [], documents: 0, totals: { totalAmountInCents: 0 } }
					};
					break;
				}
				case '/erp-financial-document/documents/pending':
					data = { counters: {}, items: server.pending ?? [] };
					break;
				case '/erp-cart/carts/active':
					data = server.cart ?? null;
					break;
				case '/erp-financial-document/documents':
					data = search.appointmentIds
						? {
								items: (server.billed ?? []).map((appointmentId, index) =>
									doc(700 + index, { appointmentId })
								),
								total: 0
							}
						: { items: server.receipts ?? [], total: (server.receipts ?? []).length };
					break;
				case '/appointment/appointments':
					data = { items: server.appointments ?? [], nextCursor: null, total: 0 };
					break;
				case '/erp-financial-settings/bundle':
					data = {
						doctor: {},
						office: null,
						health: null,
						account: { blocked: server.blocked ?? false }
					};
					break;
				default:
					status = 404;
			}
			const body = status === 200 ? ok(data) : { status: 'error', message: '' };
			return new Response(JSON.stringify(body), { status });
		})
	);
	return calls;
}

function standingOf(kind: 'doctor' | 'payments', till: 'ACTIVE' | 'EXPIRED' = 'ACTIVE') {
	return new DoctorStanding({
		facts: () => ({
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status: till, endsAt: '2026-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
}

function draw(
	server: Server,
	{
		kind = 'doctor',
		till = 'ACTIVE',
		places = ONE,
		office = null,
		onOffice = () => {},
		offline = false,
		locale = 'el'
	}: {
		kind?: 'doctor' | 'payments';
		till?: 'ACTIVE' | 'EXPIRED';
		places?: typeof TWO | null;
		office?: string | null;
		onOffice?: (officeId: string) => void;
		offline?: boolean;
		locale?: 'el' | 'en';
	} = {}
) {
	const calls = serve(server);
	const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
	const view = render(Harness, {
		props: { client, standing: standingOf(kind, till), places, office, onOffice, offline, locale }
	});
	return { calls, view, client };
}

/** The language's own spaces (a no-break one before «€») read as one. */
const words = (value: string | null | undefined) => (value ?? '').replace(/\s+/gu, ' ').trim();
const reads = (calls: Call[]) => calls.map((call) => call.path);

beforeEach(() => {
	vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('🔴 D-W61-B6 · the day (wave 6.1, screen 96)', () => {
	it('🔴 D-W61-B6 · D-W61-0A (`96-home/shots/w-ready-1440-full.png`): a normal day of both licences — the pill «Ταμείο», the day, the takings by way with their two decimals, «Θέλουν προσοχή · 2», the open receipt, «Ραντεβού χωρίς απόδειξη · 1», the latest receipts', async () => {
		draw(NORMAL_DAY);
		const takings = await screen.findByTestId('till-home-takings-total');
		await waitFor(() => expect(words(takings.textContent)).toBe('170,00 €'));
		const main = screen.getByTestId('till-home');
		expect(main).toHaveAttribute('data-view', 'day');
		expect(within(main).getByRole('tab', { name: 'Ταμείο' })).toHaveAttribute(
			'aria-selected',
			'true'
		);
		expect(within(main).getAllByRole('tab')).toHaveLength(1);
		expect(words(screen.getByTestId('till-home-date').textContent)).toBe('Σάββατο 14 Νοεμβρίου');
		expect(screen.getByText('Εισπράξεις σήμερα')).toBeInTheDocument();
		expect(words(screen.getByTestId('till-home-takings-count').textContent)).toBe('4 αποδείξεις');
		const ways = within(screen.getByTestId('till-home-takings')).getAllByRole('listitem');
		expect(ways.map((way) => way.dataset.testid)).toEqual([
			'till-home-way-cash',
			'till-home-way-pos',
			'till-home-way-iris'
		]);
		for (const [way, pieces] of [
			['cash', ['Μετρητά', '2', '80,00 €']],
			['pos', ['Κάρτα', '1', '60,00 €']],
			['iris', ['IRIS', '1', '30,00 €']]
		] as const) {
			for (const piece of pieces) {
				expect(screen.getByTestId(`till-home-way-${way}`)).toHaveTextContent(piece);
			}
		}

		const attention = await screen.findByTestId('till-home-attention');
		expect(within(attention).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Θέλουν προσοχή'
		);
		expect(screen.getByTestId('till-home-attention-count')).toHaveTextContent('2');
		const rejected = screen.getByTestId('till-home-attention-rejected');
		expect(rejected).toHaveTextContent('Η απόδειξη ΑΠΥ-Α 5 δεν διαβιβάστηκε');
		expect(rejected).toHaveTextContent('20,00 € · 12:20');
		const card = screen.getByTestId('till-home-attention-card');
		expect(card).toHaveTextContent('Πληρωμή με κάρτα σε εξέλιξη');
		expect(card).toHaveTextContent('40,00 € · 12:31');
		expect(
			within(attention)
				.getAllByRole('listitem')
				.map((item) => item.dataset.testid)
		).toEqual(['till-home-attention-rejected', 'till-home-attention-card']);
		// No words of the provider reach the page (U-65.6).
		expect(attention.textContent).not.toContain('Τ.Κ.');

		const open = await screen.findByTestId('till-home-open-card');
		expect(open).toHaveTextContent('Ιδιώτης');
		// 🔴 D-W61-BB: its lines and how many.
		expect(open).toHaveTextContent('Ιατρική επίσκεψη, Ιατρική πράξη · 2 είδη');
		expect(open).toHaveTextContent('100,00 €');

		const unbilled = await screen.findByTestId('till-home-unbilled');
		expect(
			within(unbilled).getByText('Ολοκληρώθηκαν σήμερα και δεν έχουν απόδειξη.')
		).toBeInTheDocument();
		expect(screen.getByTestId('till-home-unbilled-count')).toHaveTextContent('1');
		const visit = screen.getByTestId('till-home-unbilled-card');
		expect(visit).toHaveTextContent('09:00');
		expect(visit).toHaveTextContent('Σοφία Ρήγα');
		expect(visit).toHaveTextContent('Επίσκεψη · 60,00 €');
		expect(visit.querySelector('a, button')).toBeNull();

		const rows = within(await screen.findByTestId('till-home-latest')).getAllByTestId(
			'till-home-receipt'
		);
		expect(rows).toHaveLength(2);
		for (const [row, pieces] of [
			[rows[0], ['12:20', 'Βασιλική Θεοδώρου', 'ΑΠΥ-Α 4 · Κάρτα', '60,00 €']],
			[rows[1], ['11:45', 'Ιδιώτης', 'ΑΠΥ-Α 3 · Μετρητά', '40,00 €']]
		] as const) {
			for (const piece of pieces) expect(row).toHaveTextContent(piece);
		}
		// U-169: the customer's tax number never reaches the page.
		expect(document.body.textContent).not.toContain('800000014');
		expect(screen.queryByTestId('till-home-office')).toBeNull();
	});

	it('🔴 D-W61-B5 · D-W61-B9: nothing written on opening — every request a `GET`, the day’s reads of the office of this device', async () => {
		const { calls } = draw(NORMAL_DAY);
		await screen.findByTestId('till-home-latest');
		await screen.findByTestId('till-home-unbilled');
		expect(calls.length).toBeGreaterThan(0);
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
		expect(new Set(reads(calls))).toEqual(
			new Set([
				'/doctor/activation/readiness',
				'/erp-item/items',
				'/erp-financial-document/reports/daily-payments',
				'/erp-financial-document/documents/pending',
				'/erp-cart/carts/active',
				'/erp-financial-document/documents',
				'/appointment/appointments',
				'/erp-financial-settings/bundle'
			])
		);
		const day = calls.find(
			(call) => call.path === '/erp-financial-document/reports/daily-payments'
		);
		expect(day?.search).toEqual({ officeId: A, from: '2026-11-14', to: '2026-11-14' });
		// No station, cart, series or memory of the server's (the old till's open), no payment method's list.
		expect(reads(calls)).not.toContain('/erp-financial-settings/office/payment-methods');
		expect(calls.some((call) => /print-station|carts$|bootstrap/u.test(call.path))).toBe(false);
	});

	it('🔴 D-W61-B9 (negative): on the web nothing of 6.2 / 6.4 — no «Νέα απόδειξη», «Παραστατικά», «Διόρθωση», «Δείτε την πληρωμή», «Συνέχεια», «Απόδειξη», «Αναφορές», «Όλα τα παραστατικά»; no card or receipt is pressed', async () => {
		draw(NORMAL_DAY);
		await screen.findByTestId('till-home-latest');
		await screen.findByTestId('till-home-unbilled');
		const main = screen.getByTestId('till-home');
		for (const word of [
			'Νέα απόδειξη',
			'Παραστατικά',
			'Διόρθωση',
			'Δείτε την πληρωμή',
			'Συνέχεια',
			'Αναφορές',
			'Όλα τα παραστατικά'
		]) {
			expect(within(main).queryByText(word), word).toBeNull();
			expect(within(main).queryByRole('button', { name: word }), word).toBeNull();
		}
		expect(within(main).queryByRole('button', { name: 'Απόδειξη' })).toBeNull();
		expect(within(main).queryByRole('link', { name: 'Απόδειξη' })).toBeNull();
		// The page leads nowhere on a normal day: no link at all, the pill the one button.
		expect(within(main).queryAllByRole('link')).toEqual([]);
		expect(within(main).queryAllByRole('button')).toEqual([]);
		expect(within(main).getAllByRole('tab')).toHaveLength(1);
		for (const row of within(main).getAllByTestId('till-home-receipt')) {
			expect(row.querySelector('a, button')).toBeNull();
		}
	});

	it('🔴 D-W61-B6 (`96-home/shots/w-empty-1440.png`): the till’s licence alone, no receipt today — «0,00 €» and «Δεν έχετε κόψει απόδειξη σήμερα.»; nothing else, and no appointments read', async () => {
		const { calls } = draw(
			{ offices: [{ officeId: A, branchExists: true, activeSeriesCount: 6 }], items: 3 },
			{ kind: 'payments' }
		);
		const total = await screen.findByTestId('till-home-takings-total');
		await waitFor(() => expect(words(total.textContent)).toBe('0,00 €'));
		expect(screen.getByTestId('till-home-takings-count')).toHaveTextContent(
			'Δεν έχετε κόψει απόδειξη σήμερα.'
		);
		expect(screen.getByTestId('till-home-takings')).toHaveAttribute('data-none', 'true');
		await waitFor(() => expect(reads(calls)).toContain('/erp-financial-settings/bundle'));
		for (const section of ['attention', 'open', 'unbilled', 'latest']) {
			expect(screen.queryByTestId(`till-home-${section}`), section).toBeNull();
		}
		// «Ραντεβού χωρίς απόδειξη» is the two licences' alone: no appointment and no document by appointment is read.
		expect(reads(calls)).not.toContain('/appointment/appointments');
		expect(calls.some((call) => call.search.appointmentIds)).toBe(false);
	});

	it('U-65.6 (negative): a customer’s name, a line or a service with markup stays words — nothing drawn as HTML', async () => {
		draw({
			...NORMAL_DAY,
			cart: { ...CART, lines: [{ description: '<img src=x onerror=alert(1)>' }] },
			receipts: [
				doc(4, { counterpart: { name: '<script>alert(1)</script>', taxNumber: '800000026' } })
			]
		});
		await screen.findByTestId('till-home-open-card');
		await screen.findByTestId('till-home-latest');
		const main = screen.getByTestId('till-home');
		expect(main.querySelector('img, script')).toBeNull();
		expect(within(main).getByText('<img src=x onerror=alert(1)> · 1 είδος')).toBeInTheDocument();
		expect(within(main).getByText('<script>alert(1)</script>')).toBeInTheDocument();
	});
});

describe('🔴 D-W61-B7 · the first set-up and the provider (wave 6.1, screen 96)', () => {
	it('🔴 D-W61-B7 (`96-home/shots/w-setup-1440.png`): a till not set up — «Ρυθμίστε το ταμείο σας», «{ν} από {σ} έτοιμα», the six rows with ✓ / «Λείπει», each to its section, «Συνέχεια ρύθμισης» to the first set-up; nothing of the day read', async () => {
		const { calls } = draw({
			blockers: ['ESP_MISSING', 'ERP_SERIES_MISSING'],
			offices: [{ officeId: A, branchExists: true, activeSeriesCount: 0 }],
			items: 0,
			menu: []
		});
		const setup = await screen.findByTestId('till-home-setup');
		expect(screen.getByTestId('till-home')).toHaveAttribute('data-view', 'setup');
		expect(within(setup).getByRole('heading', { level: 1 })).toHaveTextContent('Ταμείο');
		expect(within(setup).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Ρυθμίστε το ταμείο σας'
		);
		expect(
			within(setup).getByText(
				'Για να κόψετε την πρώτη απόδειξη χρειάζονται 6 βήματα. Όσα ξέρουμε ήδη από την εγγραφή σας είναι συμπληρωμένα.'
			)
		).toBeInTheDocument();
		await waitFor(() =>
			expect(reads(calls)).toContain('/erp-financial-settings/office/payment-methods')
		);
		expect(screen.getByTestId('till-home-setup-done')).toHaveTextContent('2 από 6 έτοιμα');
		expect(screen.getByTestId('till-home-setup-progress')).toHaveAttribute('aria-valuenow', '2');
		expect(screen.getByTestId('till-home-setup-progress')).toHaveAttribute('aria-valuemax', '6');
		const rows = ['business', 'offices', 'provider', 'series', 'items', 'pay'].map((step) =>
			screen.getByTestId(`till-home-setup-${step}`)
		);
		expect(rows.map((row) => row.getAttribute('href'))).toEqual([
			'/doctor/till-settings/business',
			'/doctor/till-settings/offices',
			'/doctor/till-settings/provider',
			`/doctor/till-settings/series?office=${A}`,
			'/doctor/till-settings/items',
			'/doctor/till-setup'
		]);
		const labels = [
			'Στοιχεία επιχείρησης',
			'Έδρα και ιατρεία',
			'Σύνδεση με τον πάροχο',
			'Σειρές παραστατικών',
			'Είδη και τιμές',
			'Τρόποι πληρωμής'
		];
		rows.forEach((row, index) => {
			expect(row).toHaveTextContent(labels[index] as string);
			if (index < 2) expect(row).not.toHaveTextContent('Λείπει');
			else expect(row).toHaveTextContent(`${index + 1} ${labels[index]} Λείπει`);
		});
		expect(rows.map((row) => row.dataset.ready ?? null)).toEqual([
			'true',
			'true',
			null,
			null,
			null,
			null
		]);
		// 🔴 D-W61-BA: a done row says what is done; a missing one only «Λείπει».
		expect(screen.getByTestId('till-home-setup-business-line')).toHaveTextContent('Συμπληρωμένα');
		expect(screen.getByTestId('till-home-setup-offices-line')).toHaveTextContent('1 ιατρείο');
		for (const step of ['provider', 'series', 'items', 'pay']) {
			expect(screen.queryByTestId(`till-home-setup-${step}-line`), step).toBeNull();
		}
		expect(screen.getByTestId('till-home-setup-continue')).toHaveAttribute(
			'href',
			'/doctor/till-setup'
		);
		expect(screen.getByTestId('till-home-setup-continue')).toHaveTextContent('Συνέχεια ρύθμισης');
		expect(
			screen.getByText('Αργότερα, αν θέλετε: εκτυπωτής, αποστολή με email ή SMS, τερματικό καρτών.')
		).toBeInTheDocument();
		for (const path of [
			'/erp-financial-document/reports/daily-payments',
			'/erp-financial-document/documents/pending',
			'/erp-cart/carts/active',
			'/erp-financial-document/documents',
			'/appointment/appointments'
		]) {
			expect(reads(calls), path).not.toContain(path);
		}
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
	});

	it('🔴 D-W61-BA (`96-home/shots/m-setup.png`): every done row of the first set-up says what is done — «Συμπληρωμένα», «2 ιατρεία», «Συνδέθηκε», «Έτοιμες: φτιάχτηκαν αυτόματα», the menu’s ways in its order; no read of its own', async () => {
		const { calls } = draw(
			{
				blockers: [],
				offices: [
					{ officeId: A, branchExists: true, activeSeriesCount: 2 },
					{ officeId: B, branchExists: true, activeSeriesCount: 1 }
				],
				items: 0,
				menu: [
					{ id: id(2), officeId: A, method: 'pos', provider: 'viva', priority: 2, enabled: true },
					{ id: id(1), officeId: A, method: 'cash', provider: null, priority: 1, enabled: true },
					{ id: id(3), officeId: A, method: 'free', provider: null, priority: -1, enabled: true }
				]
			},
			{ places: TWO }
		);
		await screen.findByTestId('till-home-setup');
		await waitFor(() =>
			expect(screen.getByTestId('till-home-setup-pay')).toHaveAttribute('data-ready', 'true')
		);
		const line = (step: string) => screen.queryByTestId(`till-home-setup-${step}-line`);
		expect(line('business')).toHaveTextContent('Συμπληρωμένα');
		expect(line('offices')).toHaveTextContent('2 ιατρεία');
		expect(line('provider')).toHaveTextContent('Συνδέθηκε');
		expect(line('series')).toHaveTextContent('Έτοιμες: φτιάχτηκαν αυτόματα');
		expect(line('pay')).toHaveTextContent('Μετρητά, Κάρτα');
		expect(line('items')).toBeNull();
		expect(screen.getByTestId('till-home-setup-items')).toHaveTextContent('Λείπει');
		expect(screen.getByTestId('till-home-setup-done')).toHaveTextContent('5 από 6 έτοιμα');
		// The reads of the set-up and nothing else: the readiness, the items, the office's menu.
		expect([...new Set(reads(calls))].sort()).toEqual(
			[
				'/doctor/activation/readiness',
				'/erp-item/items',
				'/erp-financial-settings/office/payment-methods'
			].sort()
		);
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
	});

	it('🔴 D-W61-B7 · U-251.3: «Έδρα και ιατρεία» Λείπει while this office has no till; «Τρόποι πληρωμής» ✓ with a menu that offers a way', async () => {
		draw({
			blockers: ['ERP_ISSUER_MISSING'],
			offices: [],
			items: 2,
			menu: [{ id: id(1), officeId: A, method: 'cash', provider: null, priority: 1, enabled: true }]
		});
		await screen.findByTestId('till-home-setup');
		await waitFor(() =>
			expect(screen.getByTestId('till-home-setup-pay')).toHaveAttribute('data-ready', 'true')
		);
		expect(screen.getByTestId('till-home-setup-business')).not.toHaveAttribute('data-ready');
		expect(screen.getByTestId('till-home-setup-offices')).not.toHaveAttribute('data-ready');
		expect(screen.getByTestId('till-home-setup-items')).toHaveAttribute('data-ready', 'true');
		// 🔴 D-W61-BA: «2 είδη έτοιμα», the menu's one way.
		expect(screen.getByTestId('till-home-setup-items-line')).toHaveTextContent('2 είδη έτοιμα');
		expect(screen.getByTestId('till-home-setup-pay-line')).toHaveTextContent('Μετρητά');
		expect(screen.queryByTestId('till-home-setup-offices-line')).toBeNull();
	});

	it.each([
		['ESP_UNVERIFIED', false],
		[null, true]
	] as const)(
		'🔴 D-W61-B7 (state 5, `96-home/shots/w-provider-1440.png`): a set-up till whose provider needs a check (%s, blocked %s) is NOT the first set-up — the day, with «Η σύνδεση με τον πάροχο θέλει έλεγχο» and «Σύνδεση παρόχου» to screen 101',
		async (blocker, blocked) => {
			draw({ ...NORMAL_DAY, blockers: blocker ? [blocker] : [], blocked });
			const note = await screen.findByTestId('till-home-provider');
			expect(screen.getByTestId('till-home')).toHaveAttribute('data-view', 'day');
			expect(screen.queryByTestId('till-home-setup')).toBeNull();
			expect(within(note).getByText('Η σύνδεση με τον πάροχο θέλει έλεγχο')).toBeInTheDocument();
			expect(
				within(note).getByText(
					'Ο πάροχος δεν δέχεται τα στοιχεία σύνδεσης. Μέχρι να διορθωθούν, δεν εκδίδονται αποδείξεις.'
				)
			).toBeInTheDocument();
			expect(screen.getByTestId('till-home-provider-connect')).toHaveAttribute(
				'href',
				'/doctor/till-settings/provider'
			);
			expect(screen.getByTestId('till-home-provider-connect')).toHaveTextContent('Σύνδεση παρόχου');
			expect(await screen.findByTestId('till-home-takings')).toBeInTheDocument();
		}
	);

	it('(negative) a provider set up and its account free — no note', async () => {
		draw(NORMAL_DAY);
		await screen.findByTestId('till-home-latest');
		expect(screen.queryByTestId('till-home-provider')).toBeNull();
	});
});

describe('🔴 D-W61-B8 · an ended licence and no connection (wave 6.1, screen 96)', () => {
	it('🔴 D-W61-B8 · U-245.7 (`96-home/shots/w-expired-1440.png`): an ended licence — the note with its last day, its own line and «Λογαριασμός γιατρού»; the latest receipts of any day with their dates; nothing of the sale read', async () => {
		const { calls } = draw(
			{
				offices: [{ officeId: A, branchExists: true, activeSeriesCount: 6 }],
				receipts: [
					doc(112, { issueDate: '2026-10-31T09:00:00.000Z', paymentMethod: 'pos' }),
					doc(110, { issueDate: '2026-10-30T09:00:00.000Z', paymentMethod: 'iris' })
				]
			},
			{ kind: 'payments', till: 'EXPIRED' }
		);
		const note = await screen.findByTestId('till-home-expired');
		expect(screen.getByTestId('till-home')).toHaveAttribute('data-view', 'expired');
		expect(
			within(note).getByText('Η άδεια ταμείου έληξε στις 31 Οκτωβρίου 2026')
		).toBeInTheDocument();
		expect(
			within(note).getByText(
				'Βλέπετε και κατεβάζετε τις αποδείξεις και τις αναφορές σας. Δεν εκδίδετε νέες αποδείξεις. Για ανανέωση, γράψτε μας από το Κέντρο βοήθειας.'
			)
		).toBeInTheDocument();
		expect(screen.getByTestId('till-home-expired-account')).toHaveAttribute(
			'href',
			'/doctor/practice-settings/account'
		);
		const rows = within(await screen.findByTestId('till-home-latest')).getAllByTestId(
			'till-home-receipt'
		);
		expect(rows).toHaveLength(2);
		for (const [row, pieces] of [
			[rows[0], ['31 Οκτ', 'Ιδιώτης', 'ΑΠΥ-Α 112 · Κάρτα', '60,00 €']],
			[rows[1], ['30 Οκτ', 'Ιδιώτης', 'ΑΠΥ-Α 110 · IRIS', '60,00 €']]
		] as const) {
			for (const piece of pieces) expect(row).toHaveTextContent(piece);
		}
		const latest = calls.find((call) => call.path === '/erp-financial-document/documents');
		expect(latest?.search).toEqual({ officeId: A, limit: '5' });
		for (const path of [
			'/erp-item/items',
			'/erp-financial-document/reports/daily-payments',
			'/erp-financial-document/documents/pending',
			'/erp-cart/carts/active',
			'/appointment/appointments',
			'/erp-financial-settings/bundle'
		]) {
			expect(reads(calls), path).not.toContain(path);
		}
		expect(screen.queryByTestId('till-home-takings')).toBeNull();
		expect(screen.queryByTestId('till-home-setup')).toBeNull();
	});

	it('🔴 D-W61-B8 (`96-home/shots/m-offline.png`): no connection — «Δεν υπάρχει σύνδεση στο διαδίκτυο» and why, a notice of no colour', async () => {
		draw(NORMAL_DAY, { offline: true });
		const note = await screen.findByTestId('till-home-offline');
		expect(note).toHaveAttribute('data-tone', 'neutral');
		expect(within(note).getByText('Δεν υπάρχει σύνδεση στο διαδίκτυο')).toBeInTheDocument();
		expect(
			within(note).getByText(
				'Κάθε απόδειξη παίρνει τον αριθμό της από τον server, γι’ αυτό εκδίδεται μόνο με σύνδεση.'
			)
		).toBeInTheDocument();
	});

	it('a read that got no answer says so, with «Δοκιμάστε ξανά» — the offices’ too', async () => {
		const onRetryPlaces = vi.fn();
		const calls = serve({ ...NORMAL_DAY, readinessStatus: 503 });
		const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
		render(Harness, {
			props: { client, standing: standingOf('doctor'), places: ONE, onRetryPlaces }
		});
		expect(await screen.findByTestId('till-home-load-error')).toHaveTextContent(
			'Δεν μπορέσαμε να φορτώσουμε τη σελίδα.'
		);
		const before = calls.length;
		await userEvent.setup().click(screen.getByRole('button', { name: 'Δοκιμάστε ξανά' }));
		await waitFor(() => expect(calls.length).toBeGreaterThan(before));
		cleanup();
		render(Harness, {
			props: {
				client: new QueryClient(),
				standing: standingOf('doctor'),
				placesFailed: true,
				onRetryPlaces
			}
		});
		await userEvent.setup().click(await screen.findByRole('button', { name: 'Δοκιμάστε ξανά' }));
		expect(onRetryPlaces).toHaveBeenCalledTimes(1);
	});
});

describe('🔴 U-251.3 · D-W61-B5 · the office of this device (wave 6.1, screen 96)', () => {
	const two: Server = {
		...NORMAL_DAY,
		offices: [
			{ officeId: A, branchExists: true, activeSeriesCount: 6 },
			{ officeId: B, branchExists: true, activeSeriesCount: 6 }
		]
	};

	it('🔴 D-W61-B5 (`96-home/shots/w-office-1440.png`): more than one office — the office beside the day; the choice over the page writes this device’s memory alone, never the server', async () => {
		const onOffice = vi.fn();
		const { calls } = draw(two, { places: TWO, onOffice });
		const chip = await screen.findByTestId('till-home-office');
		expect(chip).toHaveTextContent('Κηφισίας 120');
		expect(chip).toHaveAccessibleName('Ιατρείο: Κηφισίας 120');
		await userEvent.setup().click(chip);
		const dialog = await screen.findByTestId('till-home-office-dialog');
		const options = within(dialog).getAllByRole('radio');
		expect(options).toHaveLength(2);
		expect(options[0]).toHaveTextContent('Κηφισίας 120');
		expect(options[0]).toHaveTextContent('115 26 Αθήνα');
		expect(options[1]).toHaveTextContent('Πατησίων 45');
		expect(options[1]).toHaveTextContent('104 34 Αθήνα');
		expect(options[0]).toHaveAttribute('aria-checked', 'true');
		const before = calls.length;
		await userEvent.setup().click(options[1] as HTMLElement);
		expect(onOffice).toHaveBeenCalledWith(B);
		expect(calls.slice(before).filter((call) => call.method !== 'GET')).toEqual([]);
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
	});

	it('🔴 U-251.3 (3): the remembered office’s day is read; one of another account counts for nothing (the first with a till)', async () => {
		const { calls } = draw(two, { places: TWO, office: B });
		await screen.findByTestId('till-home-latest');
		expect(screen.getByTestId('till-home-office')).toHaveTextContent('Πατησίων 45');
		const day = calls.filter(
			(call) => call.path === '/erp-financial-document/reports/daily-payments'
		);
		expect(day.map((call) => call.search.officeId)).toEqual([B]);
		cleanup();
		const other = draw(two, { places: TWO, office: '0199a0d0-0000-7000-8000-0000000000ff' });
		await screen.findByTestId('till-home-latest');
		expect(screen.getByTestId('till-home-office')).toHaveTextContent('Κηφισίας 120');
		expect(
			other.calls.filter((call) => call.search.officeId).every((call) => call.search.officeId === A)
		).toBe(true);
	});

	it('(negative) one office with a till of two — no choice: the till stands there', async () => {
		draw(
			{
				...NORMAL_DAY,
				offices: [
					{ officeId: A, branchExists: false, activeSeriesCount: 0 },
					{ officeId: B, branchExists: true, activeSeriesCount: 6 }
				]
			},
			{ places: TWO }
		);
		await screen.findByTestId('till-home-latest');
		expect(screen.queryByTestId('till-home-office')).toBeNull();
	});

	it('the English page: «Collected today», the receipts, «Private individual»', async () => {
		draw(NORMAL_DAY, { locale: 'en' });
		const total = await screen.findByTestId('till-home-takings-total');
		await waitFor(() => expect(words(total.textContent)).toBe('€170.00'));
		expect(screen.getByText('Collected today')).toBeInTheDocument();
		expect(screen.getByTestId('till-home-takings-count')).toHaveTextContent('4 receipts');
		expect(words(screen.getByTestId('till-home-date').textContent)).toBe('Saturday, November 14');
		expect(await screen.findByText('Need attention')).toBeInTheDocument();
	});
});
