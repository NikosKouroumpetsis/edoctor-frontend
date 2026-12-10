import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { ToastState } from '$shared/ui/molecules/toast';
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

type Office = {
	officeId: string;
	branchExists: boolean;
	activeSeriesCount: number;
	// 🔴 D-W62-1E: the contract's own; left out here, the reader takes it as working (`payWorks`, Κρίσεις 5).
	workingPaymentMethodExists?: boolean;
};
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
	/** 🔴 D-W62-ED: the answers of `POST /erp-cart/carts` in turn (a status alone: a refusal), else a new receipt. */
	creates?: (number | Record<string, unknown>)[];
	/** 🔴 D-W62-ED: the payments of a document, the newest first, and the newest's page (`null`: 404). */
	attempts?: unknown[];
	attempt?: Record<string, unknown> | null;
};
type Call = {
	method: string;
	path: string;
	search: Record<string, string>;
	body?: unknown;
};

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

/** 🔴 D-W62-ED: the receipt `POST /erp-cart/carts` opens — empty, with the office's start series (the server's). */
const NEW_CART = {
	id: id(801),
	officeId: A,
	status: 'ACTIVE',
	version: 1,
	lines: [],
	totals: {
		netAmountInCents: 0,
		vatAmountInCents: 0,
		feeAmountInCents: 0,
		taxAmountInCents: 0,
		totalAmountInCents: 0
	}
};
/** 🔴 D-W62-ED: the newest payment of the card payment in «Θέλουν προσοχή» (document 7), and its page (113 / 114). */
const ATTEMPT = id(0xa1);
const RUN = {
	id: ATTEMPT,
	phase: 'UNCERTAIN',
	place: { kind: 'WEBECR', id: id(0xf1), name: 'Τερματικό ρεσεψιόν', provider: 'webecr' },
	method: 'pos',
	amountInCents: 4000,
	series: { name: null, abbreviation: 'ΑΠΥ-Α', number: 7 },
	itemCount: 1,
	customerName: null,
	delivery: { method: 'PRINT', recipientMasked: null, printsOnTarget: false },
	expiresAt: null,
	serverNow: '2026-11-14T10:40:00.000Z',
	pollIntervalMs: 2000,
	cancellable: false,
	documentId: null,
	cartId: id(800),
	outcome: 'UNCERTAIN'
};

/** The server of the page: every read of the tab's home; every call kept for the spec to read. */
function serve(server: Server) {
	const calls: Call[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const search = Object.fromEntries(url.searchParams);
			const method = init?.method ?? 'GET';
			const body = init?.body ? JSON.parse(String(init.body)) : undefined;
			calls.push({ method, path, search, ...(body ? { body } : {}) });
			let status = 200;
			let data: unknown = undefined;
			if (path === '/erp-cart/carts' && method === 'POST') {
				const next = server.creates?.shift() ?? NEW_CART;
				// 🔴 D-W62-G3 (card w62-w16): a refusal with the server's own words (`{ status, errorMessage }`).
				if (typeof next === 'object' && 'errorMessage' in next) {
					return new Response(JSON.stringify({ errorCode: 'EC415', ...next }), {
						status: Number(next.status)
					});
				}
				const reply =
					typeof next === 'number'
						? { errorCode: 'EC415', errorMessage: 'Already exist: an active cart' }
						: ok(next);
				return new Response(JSON.stringify(reply), {
					status: typeof next === 'number' ? next : 201
				});
			}
			if (path === `/erp-financial-document/payment-attempts/${ATTEMPT}`) {
				const page = server.attempt === undefined ? RUN : server.attempt;
				return new Response(JSON.stringify(page ? ok(page) : { status: 'error' }), {
					status: page ? 200 : 404
				});
			}
			switch (path) {
				case '/erp-financial-document/payment-attempts':
					data = { items: server.attempts ?? [], total: (server.attempts ?? []).length };
					break;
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
					// 🔴 D-W62-15 (card w62-w1): the office's menu with `configured` (set up unless a row says otherwise).
					data = {
						doctor: {},
						office: server.menu
							? {
									paymentMethods: server.menu.map((row) => ({
										configured: true,
										...(row as object)
									})),
									webEcrTerminals: []
								}
							: null,
						health: null,
						account: { blocked: server.blocked ?? false }
					};
					break;
				default:
					status = 404;
			}
			const reply = status === 200 ? ok(data) : { status: 'error', message: '' };
			return new Response(JSON.stringify(reply), { status });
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
	const toasts = new ToastState();
	const show = vi.spyOn(toasts, 'show');
	const view = render(Harness, {
		props: {
			client,
			standing: standingOf(kind, till),
			toasts,
			places,
			office,
			onOffice,
			offline,
			locale
		}
	});
	return {
		calls,
		view,
		client,
		writes: () => calls.filter((call) => call.method !== 'GET'),
		messages: () => show.mock.calls.map(([entry]) => entry.message)
	};
}

/** The language's own spaces (a no-break one before «€») read as one. */
const words = (value: string | null | undefined) => (value ?? '').replace(/\s+/gu, ' ').trim();
const reads = (calls: Call[]) => calls.map((call) => call.path);

beforeEach(() => {
	vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
	vi.mocked(goto).mockClear();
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
		// Rewritten by D-W62-G7 · U-270.1 (card w62-w16, screen 117): the hint says who arrived too, and each row has its
		// «Απόδειξη» (before: «Ολοκληρώθηκαν σήμερα …», a row with no press).
		expect(
			within(unbilled).getByText('Ήρθαν ή ολοκληρώθηκαν σήμερα και δεν έχουν απόδειξη.')
		).toBeInTheDocument();
		expect(screen.getByTestId('till-home-unbilled-count')).toHaveTextContent('1');
		const visit = screen.getByTestId('till-home-unbilled-card');
		expect(visit).toHaveTextContent('09:00');
		expect(visit).toHaveTextContent('Σοφία Ρήγα');
		expect(visit).toHaveTextContent('Επίσκεψη · 60,00 €');
		expect(within(visit).getByTestId('till-home-unbilled-cut')).toHaveTextContent('Απόδειξη');
		expect(visit.querySelector('a')).toBeNull();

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

	// Rewritten by D-W62-ED (card w62-w14b, round B of 115, as the card orders: D-W62-09 ends): «nothing of 6.2» — 6.2's
	// three ways in are here now («Νέα απόδειξη», «Συνέχεια», «Δείτε την πληρωμή»); nothing of 6.4 still (D-W61-B9).
	// Rewritten by D-W62-G7 · U-285.1 (card w62-w16, screen 117): the fourth way in, «Απόδειξη» of an appointment of
	// «Ραντεβού χωρίς απόδειξη» (before: no «Απόδειξη» on the page).
	it('🔴 D-W61-B9 · D-W62-ED · G7 (negative): on the web nothing of 6.4 — no «Παραστατικά», «Διόρθωση», «Αναφορές», «Όλα τα παραστατικά»; no receipt pressed; 6.2’s ways in alone: «Νέα απόδειξη» (two places by width), «Συνέχεια», «Δείτε την πληρωμή», an appointment’s «Απόδειξη»', async () => {
		draw(NORMAL_DAY);
		await screen.findByTestId('till-home-latest');
		await screen.findByTestId('till-home-unbilled');
		const main = screen.getByTestId('till-home');
		for (const word of ['Παραστατικά', 'Διόρθωση', 'Αναφορές', 'Όλα τα παραστατικά']) {
			expect(within(main).queryByText(word), word).toBeNull();
			expect(within(main).queryByRole('button', { name: word }), word).toBeNull();
		}
		expect(within(main).getAllByRole('button', { name: 'Απόδειξη' })).toHaveLength(1);
		expect(within(main).queryByRole('link', { name: 'Απόδειξη' })).toBeNull();
		expect(
			within(main)
				.getAllByRole('link')
				.map((link) => link.dataset.testid)
		).toEqual(['till-home-open-resume']);
		expect(
			within(main)
				.getAllByRole('button')
				.map((button) => button.dataset.testid)
		).toEqual([
			'till-home-new-top',
			'till-home-attention-card-open',
			'till-home-unbilled-cut',
			'till-home-new-float'
		]);
		expect(within(main).getAllByRole('tab')).toHaveLength(1);
		expect(
			within(screen.getByTestId('till-home-attention-rejected')).queryByRole('button')
		).toBeNull();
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
			offices: [
				{
					officeId: A,
					branchExists: true,
					activeSeriesCount: 0,
					workingPaymentMethodExists: false
				}
			],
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
		// Rewrites «waits for the office's menu (`…/office/payment-methods`, then its bundle)» by D-W62-1E (card w62-w1 γύρος
		// 4): «Τρόποι πληρωμής» is the readiness — no office takes payment ⇒ «Λείπει», and no menu is read for a line.
		await waitFor(() =>
			expect(screen.getByTestId('till-home-setup-done')).toHaveTextContent('2 από 6 έτοιμα')
		);
		expect(reads(calls)).not.toContain('/erp-financial-settings/bundle');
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
			// Rewrites «'/doctor/till-setup'» by D-W62-15 (card w62-w1): «Τρόποι πληρωμής» opens screen 120, this office in its
			// search.
			`/doctor/till-settings/pay?office=${A}`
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
				// Rewrites «…/office/payment-methods» by D-W62-15 (card w62-w1): the menu with `configured`, from the bundle.
				'/erp-financial-settings/bundle'
			].sort()
		);
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
	});

	// Rewrites «… «Τρόποι πληρωμής» ✓ with a menu that offers a way» (any office's menu) by D-W62-1E (card w62-w1 γύρος 4,
	// the owner's live check of `demo-doctor-payments-till-unset`): no office with a till ⇒ «Λείπει», as the server says.
	it('🔴 D-W61-B7 · U-251.3 · D-W62-1E (`demo-doctor-payments-till-unset`): no office with a till — «Έδρα και ιατρεία» and «Τρόποι πληρωμής» Λείπει, no line, no menu read, though the office’s menu works by «Μετρητά»', async () => {
		const { calls } = draw({
			blockers: ['ERP_ISSUER_MISSING', 'ERP_PAYMENT_METHOD_MISSING'],
			offices: [
				{ officeId: A, branchExists: false, activeSeriesCount: 0, workingPaymentMethodExists: true }
			],
			items: 2,
			menu: [{ id: id(1), officeId: A, method: 'cash', provider: null, priority: 1, enabled: true }]
		});
		await screen.findByTestId('till-home-setup');
		await waitFor(() =>
			expect(screen.getByTestId('till-home-setup-items')).toHaveAttribute('data-ready', 'true')
		);
		const pay = screen.getByTestId('till-home-setup-pay');
		expect(pay).toHaveTextContent('Λείπει');
		expect(pay).not.toHaveAttribute('data-ready');
		expect(pay).toHaveAttribute('href', `/doctor/till-settings/pay?office=${A}`);
		expect(screen.queryByTestId('till-home-setup-pay-line')).toBeNull();
		expect(screen.getByTestId('till-home-setup-business')).not.toHaveAttribute('data-ready');
		expect(screen.getByTestId('till-home-setup-offices')).not.toHaveAttribute('data-ready');
		// 🔴 D-W61-BA: «2 είδη έτοιμα»; «Σύνδεση με τον πάροχο» and «Είδη και τιμές» the only two done.
		expect(screen.getByTestId('till-home-setup-items-line')).toHaveTextContent('2 είδη έτοιμα');
		expect(screen.queryByTestId('till-home-setup-offices-line')).toBeNull();
		expect(screen.getByTestId('till-home-setup-done')).toHaveTextContent('2 από 6 έτοιμα');
		expect(reads(calls)).not.toContain('/erp-financial-settings/bundle');
	});

	// Rewrites «D-W62-15 (negative): only a card without a terminal and cash hidden» (this office's menu read) by D-W62-1E
	// (card w62-w1 γύρος 4): the readiness says it — an office with a till whose menu works nowhere.
	it('🔴 D-W62-1E (negative): an office with a till whose menu works nowhere (the readiness: only a card without its terminal) — «Τρόποι πληρωμής» Λείπει, no line, to screen 120 with this office', async () => {
		const { calls } = draw({
			blockers: ['ERP_ISSUER_MISSING', 'ERP_PAYMENT_METHOD_MISSING'],
			offices: [
				{ officeId: A, branchExists: true, activeSeriesCount: 6, workingPaymentMethodExists: false }
			],
			items: 2,
			menu: [
				{ method: 'pos', provider: 'viva', priority: 1, enabled: true, configured: false },
				{ method: 'cash', provider: null, priority: -1, enabled: true, configured: true }
			]
		});
		await screen.findByTestId('till-home-setup');
		await waitFor(() =>
			expect(screen.getByTestId('till-home-setup-items')).toHaveAttribute('data-ready', 'true')
		);
		const pay = screen.getByTestId('till-home-setup-pay');
		expect(pay).toHaveTextContent('Λείπει');
		expect(pay).not.toHaveAttribute('data-ready');
		expect(pay).toHaveAttribute('href', `/doctor/till-settings/pay?office=${A}`);
		expect(screen.queryByTestId('till-home-setup-pay-line')).toBeNull();
		expect(screen.getByTestId('till-home-setup-offices')).toHaveAttribute('data-ready', 'true');
		expect(reads(calls)).not.toContain('/erp-financial-settings/bundle');
	});

	it('🔴 D-W62-1E: this device’s office takes no payment, the other office with a till does — ✓, its ways from THAT office’s menu, its link to that office', async () => {
		const { calls } = draw(
			{
				blockers: [],
				offices: [
					{
						officeId: A,
						branchExists: true,
						activeSeriesCount: 2,
						workingPaymentMethodExists: false
					},
					{
						officeId: B,
						branchExists: true,
						activeSeriesCount: 1,
						workingPaymentMethodExists: true
					}
				],
				items: 0,
				menu: [
					{ method: 'cash', provider: null, priority: 1, enabled: true },
					{ method: 'deposit', provider: null, priority: 2, enabled: true }
				]
			},
			{ places: TWO }
		);
		await screen.findByTestId('till-home-setup');
		const pay = screen.getByTestId('till-home-setup-pay');
		await waitFor(() => expect(pay).toHaveAttribute('data-ready', 'true'));
		expect(screen.getByTestId('till-home-setup-pay-line')).toHaveTextContent(
			'Μετρητά, Κατάθεση σε λογαριασμό'
		);
		expect(pay).toHaveAttribute('href', `/doctor/till-settings/pay?office=${B}`);
		// «Σειρές παραστατικών» stays this device's office (A).
		expect(screen.getByTestId('till-home-setup-series')).toHaveAttribute(
			'href',
			`/doctor/till-settings/series?office=${A}`
		);
		const menus = calls.filter((call) => call.path === '/erp-financial-settings/bundle');
		expect(menus.map((call) => call.search.officeId)).toEqual([B]);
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

	it('the English page: «Collected today», the receipts, «Private individual» (D-W62-ED: «New receipt»)', async () => {
		draw(NORMAL_DAY, { locale: 'en' });
		expect(await screen.findByTestId('till-home-new-top')).toHaveTextContent('New receipt');
		cleanup();
		draw(NORMAL_DAY, { locale: 'en' });
		const total = await screen.findByTestId('till-home-takings-total');
		await waitFor(() => expect(words(total.textContent)).toBe('€170.00'));
		expect(screen.getByText('Collected today')).toBeInTheDocument();
		expect(screen.getByTestId('till-home-takings-count')).toHaveTextContent('4 receipts');
		expect(words(screen.getByTestId('till-home-date').textContent)).toBe('Saturday, November 14');
		expect(await screen.findByText('Need attention')).toBeInTheDocument();
	});
});

describe('🔴 D-W62-ED · 6.2’s ways in on 96 (wave 6.2, card w62-w14b, round B of 115; stubbed — never live)', () => {
	const DAY_NO_CART: Server = { ...NORMAL_DAY, cart: null };
	const asked = () => screen.findByTestId('till-new-receipt-ask');

	it('🔴 D-W62-ED (`till.js` `k-new`): «Νέα απόδειξη» beside the pill from 744 and floating above the tab bar below it — no open receipt ⇒ the open receipt read fresh, then ONE new receipt of this office (its office alone in the body) ⇒ its 107, no word', async () => {
		const { calls, writes, messages } = draw(DAY_NO_CART);
		const top = await screen.findByTestId('till-home-new-top');
		expect(top).toHaveTextContent('Νέα απόδειξη');
		expect(top).toHaveClass('hidden', 'tablet:inline-flex');
		expect(screen.getByTestId('till-home-new-float')).toHaveClass('fixed', 'tablet:hidden');
		expect(writes()).toEqual([]);
		const reads = calls.filter((call) => call.path === '/erp-cart/carts/active').length;
		await userEvent.setup().click(top);
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${id(801)}`, { replaceState: false })
		);
		expect(calls.filter((call) => call.path === '/erp-cart/carts/active').length).toBeGreaterThan(
			reads
		);
		expect(writes().map((call) => [call.path, call.search, call.body])).toEqual([
			['/erp-cart/carts', {}, { officeId: A }]
		]);
		expect(messages()).toEqual([]);
		expect(screen.queryByTestId('till-new-receipt-ask')).toBeNull();
	});

	it('🔴 D-W62-ED (`sale.js` `askSheet`): an open receipt ⇒ «Υπάρχει ανοιχτή απόδειξη» with what it holds — NOTHING written; «Συνέχεια αυτής» ⇒ its 107', async () => {
		const { writes } = draw(NORMAL_DAY);
		await userEvent.setup().click(await screen.findByTestId('till-home-new-float'));
		const dialog = await asked();
		expect(within(dialog).getByRole('heading')).toHaveTextContent('Υπάρχει ανοιχτή απόδειξη');
		expect(words(screen.getByTestId('till-new-receipt-ask-body').textContent)).toBe(
			'Ιδιώτης · Ιατρική επίσκεψη, Ιατρική πράξη · 2 είδη · 100,00 €. Την ξεκινήσατε εσείς ή κάποια άλλη συσκευή του ιατρείου και δεν πληρώθηκε ακόμη.'
		);
		expect(writes()).toEqual([]);
		await userEvent.setup().click(screen.getByTestId('till-new-receipt-ask-keep'));
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${id(800)}`, { replaceState: false })
		);
		expect(writes()).toEqual([]);
	});

	it('🔴 D-W62-ED: «Ακύρωση και νέα απόδειξη» ⇒ ONE new receipt with `replace` (the open one abandoned by the server) ⇒ its 107 and «Η προηγούμενη απόδειξη ακυρώθηκε»; a double press is one', async () => {
		const { writes, messages } = draw(NORMAL_DAY);
		await userEvent.setup().click(await screen.findByTestId('till-home-new-top'));
		await asked();
		const replace = screen.getByTestId('till-new-receipt-ask-replace');
		void fireEvent.click(replace);
		void fireEvent.click(replace);
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${id(801)}`, { replaceState: false })
		);
		expect(writes().map((call) => [call.path, call.search, call.body])).toEqual([
			['/erp-cart/carts', { replace: 'true' }, { officeId: A }]
		]);
		expect(messages()).toEqual(['Η προηγούμενη απόδειξη ακυρώθηκε']);
	});

	it('D-W62-ED · D-W61-B6: a 409 with no begun receipt (an empty one — nothing begun) replaces it, ONE more write; one begun on another device meanwhile is read fresh on the press and asked about — nothing written', async () => {
		const first = draw({ ...DAY_NO_CART, creates: [409] });
		await userEvent.setup().click(await screen.findByTestId('till-home-new-top'));
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${id(801)}`, { replaceState: false })
		);
		expect(first.writes().map((call) => call.search)).toEqual([{}, { replace: 'true' }]);
		cleanup();
		vi.mocked(goto).mockClear();
		const server: Server = { ...DAY_NO_CART, creates: [409] };
		const second = draw(server);
		const top = await screen.findByTestId('till-home-new-top');
		server.cart = CART;
		await userEvent.setup().click(top);
		await asked();
		expect(second.writes().map((call) => call.search)).toEqual([]);
		expect(goto).not.toHaveBeenCalled();
	});

	it('🔴 D-W62-ED · D-W62-01 (negative): the till cannot sell — off with its reason (the provider, no connection), a press writes nothing; an ended licence or the first set-up: no «Νέα απόδειξη» at all', async () => {
		for (const [server, options, reason] of [
			[{ ...NORMAL_DAY, blocked: true }, {}, 'Η σύνδεση με τον πάροχο θέλει έλεγχο'],
			[NORMAL_DAY, { offline: true }, 'Δεν υπάρχει σύνδεση στο διαδίκτυο']
		] as const) {
			cleanup();
			const { writes } = draw(server, options);
			const top = await screen.findByTestId('till-home-new-top');
			await waitFor(() => expect(top).toBeDisabled());
			const why = document.getElementById(top.getAttribute('aria-describedby') ?? '');
			expect(why).toHaveTextContent(reason);
			await fireEvent.click(top);
			await fireEvent.click(screen.getByTestId('till-home-new-float'));
			expect(writes()).toEqual([]);
			expect(screen.queryByTestId('till-new-receipt-ask')).toBeNull();
		}
		cleanup();
		draw(
			{ offices: [{ officeId: A, branchExists: true, activeSeriesCount: 6 }], receipts: [] },
			{ kind: 'payments', till: 'EXPIRED' }
		);
		await screen.findByTestId('till-home-expired');
		expect(screen.queryByTestId('till-home-new-top')).toBeNull();
		expect(screen.queryByTestId('till-home-new-float')).toBeNull();
		expect(screen.queryByTestId('till-home-open-resume')).toBeNull();
	});

	it('🔴 D-W62-ED: «Συνέχεια» of the open receipt is its 107', async () => {
		draw(NORMAL_DAY);
		const resume = await screen.findByTestId('till-home-open-resume');
		expect(resume).toHaveTextContent('Συνέχεια');
		expect(resume).toHaveAttribute('href', `/doctor/till-sale/${id(800)}`);
	});

	it('🔴 D-W62-ED · DB: «Δείτε την πληρωμή» of a card payment not closed reads its newest payment and that payment’s page, then its 113 / 114 (waiting for a statement: the page draws 114) — nothing written', async () => {
		const { calls, writes } = draw({
			...NORMAL_DAY,
			attempts: [{ id: ATTEMPT, erpFinancialDocumentId: id(7) }]
		});
		const open = await screen.findByTestId('till-home-attention-card-open');
		expect(open).toHaveTextContent('Δείτε την πληρωμή');
		await userEvent.setup().click(open);
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${id(800)}/payments/${ATTEMPT}`)
		);
		const list = calls.find((call) => call.path === '/erp-financial-document/payment-attempts');
		expect(list?.search).toEqual({ documentId: id(7), officeId: A, limit: '1' });
		expect(writes()).toEqual([]);
	});

	it('D-W62-ED (negative): a document with no payment, or a payment of no receipt — the page’s words, it stays', async () => {
		for (const server of [
			{ ...NORMAL_DAY, attempts: [] },
			{
				...NORMAL_DAY,
				attempts: [{ id: ATTEMPT, erpFinancialDocumentId: id(7) }],
				attempt: { ...RUN, cartId: null }
			}
		]) {
			cleanup();
			const { messages } = draw(server);
			await userEvent.setup().click(await screen.findByTestId('till-home-attention-card-open'));
			await waitFor(() =>
				expect(messages()).toEqual([
					'Δεν μπορέσαμε να φορτώσουμε τη σελίδα. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
				])
			);
			expect(goto).not.toHaveBeenCalled();
		}
	});
});

describe('🔴 D-W62-G7 · G8 · GC · «Ραντεβού χωρίς απόδειξη» opens the receipt of the appointment (wave 6.2, card w62-w16, screen 117)', () => {
	const ARRIVED = {
		...APPOINTMENT,
		id: id(601),
		status: 'checked_in',
		startTime: '2026-11-14T10:30:00.000Z',
		finalTotalAmount: 45,
		patientSnapshot: { firstName: 'Ευαγγελία', lastName: 'Κουτσού' },
		receipt: { state: 'NONE', cartId: null, startedAt: null, document: null }
	};
	const OPEN = {
		...APPOINTMENT,
		id: id(602),
		startTime: '2026-11-14T08:00:00.000Z',
		receipt: {
			state: 'OPEN',
			cartId: id(803),
			startedAt: '2026-11-14T08:40:00.000Z',
			document: null
		}
	};
	const ISSUED = {
		...APPOINTMENT,
		id: id(603),
		receipt: {
			state: 'ISSUED',
			cartId: null,
			startedAt: null,
			document: {
				id: id(703),
				abbreviation: 'ΑΠΥ-Α',
				number: 129,
				totalAmountInCents: 6000,
				paymentMethod: 'cash',
				issuedAt: null
			}
		}
	};
	const DAY_117: Server = { ...NORMAL_DAY, cart: null, appointments: [ARRIVED, OPEN, ISSUED] };

	it('D-W62-G7 · U-270.1: ONE read of «ήρθε» + «ολοκληρώθηκε»; who arrived says «στο ιατρείο»; an open one stays (its «Απόδειξη» its 107), an issued one leaves', async () => {
		const { calls } = draw(DAY_117);
		const cards = await screen.findAllByTestId('till-home-unbilled-card');
		expect(cards.map((card) => card.dataset.id)).toEqual([id(602), id(601)]);
		const arrived = cards[1];
		expect(arrived).toHaveAttribute('data-arrived');
		expect(arrived).toHaveTextContent('στο ιατρείο');
		expect(arrived).toHaveTextContent('Ευαγγελία Κουτσού');
		expect(within(arrived).getByTestId('till-home-unbilled-cut')).toHaveTextContent('Απόδειξη');
		expect(cards[0]).not.toHaveTextContent('στο ιατρείο');
		const resume = within(cards[0]).getByTestId('till-home-unbilled-resume');
		expect(resume).toHaveTextContent('Απόδειξη');
		expect(resume).toHaveAttribute('href', `/doctor/till-sale/${id(803)}`);
		const asked = calls.filter((call) => call.path === '/appointment/appointments');
		expect(asked).toHaveLength(1);
		expect(asked[0]?.search.status).toBe('checked_in,completed');
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
	});

	it('🔴 D-W62-G8: «Απόδειξη» is ONE write — the office and the appointment alone ⇒ its 107', async () => {
		const { writes } = draw(DAY_117);
		const arrived = (await screen.findAllByTestId('till-home-unbilled-card'))[1];
		await userEvent.setup().click(within(arrived).getByTestId('till-home-unbilled-cut'));
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${id(801)}`, { replaceState: false })
		);
		expect(writes()).toEqual([
			{
				method: 'POST',
				path: '/erp-cart/carts',
				search: {},
				body: { officeId: A, appointmentId: id(601) }
			}
		]);
	});

	it('🔴 D-W62-G3 · G8: issued meanwhile (409 with its document) ⇒ the day read again, no 107', async () => {
		const { calls } = draw({
			...DAY_117,
			creates: [
				{
					status: 409,
					errorMessage: 'Already exist: ERP_CART_APPOINTMENT_ALREADY_ISSUED: issued',
					details: { documentId: id(703) }
				}
			]
		});
		const arrived = (await screen.findAllByTestId('till-home-unbilled-card'))[1];
		const before = calls.filter((call) => call.path === '/appointment/appointments').length;
		await userEvent.setup().click(within(arrived).getByTestId('till-home-unbilled-cut'));
		await waitFor(() =>
			expect(calls.filter((call) => call.path === '/appointment/appointments').length).toBe(
				before + 1
			)
		);
		expect(goto).not.toHaveBeenCalled();
		expect(screen.queryByTestId('till-new-receipt-ask')).toBeNull();
	});

	it('🔴 D-W62-GC: another receipt of the office begun (409) ⇒ «Υπάρχει ανοιχτή απόδειξη»; «Ακύρωση και νέα απόδειξη» keeps the appointment', async () => {
		const { writes } = draw({ ...DAY_117, cart: CART, creates: [409] });
		const arrived = (await screen.findAllByTestId('till-home-unbilled-card'))[1];
		const user = userEvent.setup();
		await user.click(within(arrived).getByTestId('till-home-unbilled-cut'));
		const ask = await screen.findByTestId('till-new-receipt-ask');
		await user.click(within(ask).getByTestId('till-new-receipt-ask-replace'));
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${id(801)}`, { replaceState: false })
		);
		expect(writes().map((call) => [call.search, call.body])).toEqual([
			[{}, { officeId: A, appointmentId: id(601) }],
			[{ replace: 'true' }, { officeId: A, appointmentId: id(601) }]
		]);
	});

	it('🔴 D-W62-01 (negative): an ended licence offers no «Απόδειξη» (its day shows no list at all)', async () => {
		draw(DAY_117, { till: 'EXPIRED' });
		await screen.findByTestId('till-home-expired');
		expect(screen.queryByTestId('till-home-unbilled-cut')).toBeNull();
		expect(screen.queryByTestId('till-home-unbilled-resume')).toBeNull();
	});
});
