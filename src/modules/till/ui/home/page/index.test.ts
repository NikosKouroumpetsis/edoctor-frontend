import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { afterNavigate, goto } from '$app/navigation';
import { page } from '$app/state';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { ToastState } from '$shared/ui/molecules/toast';
import { tillUnbilledQuery } from '$modules/till/api/documents';
import { returnToTillDocuments } from '$modules/till/ui/documents';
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
	/** 🔴 D-W64-61 · D-W64-63 (screen 135): the pending list's counters and the provider's block. */
	counters?: Record<string, number>;
	provider?: unknown;
	cart?: unknown;
	receipts?: unknown[];
	/** 🔴 D-W64-15 (screen 130): the rows of «Παραστατικά» (by the cursor); else the latest receipts. */
	documents?: unknown[];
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
// Fixture rewritten by D-W64-11 (card w64-w1, `w64-b1` §6): the row's name is the server's `customer`; its counterpart
// carries the tax number masked only (D-W62-4A).
const RECEIPTS = [
	doc(4, {
		customer: 'Βασιλική Θεοδώρου',
		counterpart: { name: 'Βασιλική Θεοδώρου', taxNumberMasked: '•••••0014' },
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
					data = {
						counters: server.counters ?? {},
						items: server.pending ?? [],
						provider: server.provider ?? null
					};
					break;
				case '/erp-cart/carts/active':
					data = server.cart ?? null;
					break;
				case '/erp-financial-document/documents':
					// 🔴 D-W64-15 (screen 130): a read by the cursor answers the page with its money and its days.
					if (search.pageByCursor) {
						const items = server.documents ?? server.receipts ?? [];
						data = {
							items,
							total: items.length,
							nextCursor: null,
							summary: {
								count: items.length,
								takingsInCents: 0,
								creditsInCents: 0,
								netInCents: 0
							},
							days: []
						};
						break;
					}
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
		locale = 'el',
		client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } }),
		hold
	}: {
		kind?: 'doctor' | 'payments';
		till?: 'ACTIVE' | 'EXPIRED';
		places?: typeof TWO | null;
		office?: string | null;
		onOffice?: (officeId: string) => void;
		offline?: boolean;
		locale?: 'el' | 'en';
		/** A client that already holds reads (what another page left in the cache). */
		client?: QueryClient;
		/** These paths answer only once `until` settles (reads that come after the navigation). */
		hold?: { paths: readonly string[]; until: Promise<void> };
	} = {}
) {
	const calls = serve(server);
	if (hold) {
		const answer = globalThis.fetch;
		vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			if (hold.paths.includes(url.pathname.replace(/^\/api\/v1/u, ''))) await hold.until;
			return answer(input, init);
		});
	}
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
/** 🔴 w64-w8f Ε8: the reads that draw above «Ραντεβού χωρίς απόδειξη» — takings, «Θέλουν προσοχή», the open receipt, the account. */
const ABOVE_UNBILLED = [
	'/erp-financial-document/reports/daily-payments',
	'/erp-financial-document/documents/pending',
	'/erp-cart/carts/active',
	'/erp-financial-settings/bundle'
] as const;

/**
 * SvelteKit ends a navigation, AFTER its own scroll (`@sveltejs/kit` `client.js`, `navigate`): every `afterNavigate` of the
 * page (the appointments' precedent, `screens/appointments/[...path]/page/index.test.ts`).
 */
function navigationEnds() {
	for (const [told] of vi.mocked(afterNavigate).mock.calls as unknown as [() => void][]) told();
}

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
	// Rewritten by D-W64-1D (card w64-w1, screen 130): the pill «Ταμείο» is chosen beside the second, «Παραστατικά» (before:
	// the one pill of the page); the rest of the day is as it was.
	it('🔴 D-W61-B6 · D-W61-0A · D-W64-1D (`96-home/shots/w-ready-1440-full.png`): a normal day of both licences — the pill «Ταμείο» chosen (then «Παραστατικά»), the day, the takings by way with their two decimals, «Θέλουν προσοχή · 2», the open receipt, «Ραντεβού χωρίς απόδειξη · 1», the latest receipts', async () => {
		draw(NORMAL_DAY);
		const takings = await screen.findByTestId('till-home-takings-total');
		await waitFor(() => expect(words(takings.textContent)).toBe('170,00 €'));
		const main = screen.getByTestId('till-home');
		expect(main).toHaveAttribute('data-view', 'day');
		expect(within(main).getByRole('tab', { name: 'Ταμείο' })).toHaveAttribute(
			'aria-selected',
			'true'
		);
		expect(
			within(main)
				.getAllByRole('tab')
				.map((tab) => tab.textContent?.trim())
		).toEqual(['Ταμείο', 'Παραστατικά']);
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
		// U-169: the customer's tax number never reaches the page, not even masked.
		expect(document.body.textContent).not.toContain('0014');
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
	// Rewritten by D-W64-1D (card w64-w1, screen 130 — the card names this guard): 6.4 opens with the second pill
	// «Παραστατικά» and «Όλα τα παραστατικά» under the latest receipts (before: neither); «Διόρθωση», «Αναφορές» and a
	// pressed receipt stay away (D-W64-1C: screens 131 / 134 / 137).
	// Rewritten by D-W64-2E (card w64-w2, screen 131 — the end of D-W64-1C): a receipt is pressed now, ONE link to its
	// document's page (before: none); «Διόρθωση» and «Αναφορές» stay away (134 / 137).
	// Rewritten by w64-w5b (D-W64-5A, screen 134 — the end of D-W61-08 for «Θέλουν προσοχή»): the refused receipt the server
	// says CORRECT of has «Διόρθωση», ONE link to its 134 (before: none); «Αναφορές» stays away (137).
	// Rewritten by D-W64-86 (card w64-w8, screen 137 — the card names this guard): «Αναφορές» is here now, ONE link under
	// «Εισπράξεις σήμερα» to 137 (before: none); never a button.
	it('🔴 D-W61-B9 · D-W62-ED · G7 · D-W64-1D · D-W64-2E · D-W64-5A · D-W64-86 (negative): of 6.4 only screens 130, 131, 134 and 137 — the pill «Παραστατικά», «Όλα τα παραστατικά», each receipt a link to its document, a refused one’s «Διόρθωση» ⇒ 134, ONE «Αναφορές» ⇒ 137; 6.2’s ways in: «Νέα απόδειξη» (two places by width), «Συνέχεια», «Δείτε την πληρωμή», an appointment’s «Απόδειξη»', async () => {
		draw(NORMAL_DAY);
		await screen.findByTestId('till-home-latest');
		await screen.findByTestId('till-home-unbilled');
		const main = screen.getByTestId('till-home');
		expect(within(main).getAllByRole('link', { name: 'Αναφορές' })).toHaveLength(1);
		expect(within(main).getByRole('link', { name: 'Αναφορές' })).toHaveAttribute(
			'href',
			'/doctor/till-reports'
		);
		expect(within(main).queryByRole('button', { name: 'Αναφορές' })).toBeNull();
		expect(within(main).queryByRole('button', { name: 'Διόρθωση' })).toBeNull();
		expect(within(main).getAllByRole('link', { name: 'Διόρθωση' })).toHaveLength(1);
		expect(
			within(main)
				.getAllByRole('tab')
				.map((tab) => tab.textContent?.trim())
		).toEqual(['Ταμείο', 'Παραστατικά']);
		expect(
			within(screen.getByTestId('till-home-latest')).getByRole('button', {
				name: 'Όλα τα παραστατικά'
			})
		).toHaveAttribute('data-testid', 'till-home-all-documents');
		expect(within(main).getAllByRole('button', { name: 'Απόδειξη' })).toHaveLength(1);
		expect(within(main).queryByRole('link', { name: 'Απόδειξη' })).toBeNull();
		expect(
			within(main)
				.getAllByRole('link')
				.map((link) => link.dataset.testid ?? link.getAttribute('href'))
		).toEqual([
			'till-home-reports',
			'till-home-attention-rejected-fix',
			'till-home-open-resume',
			`/doctor/till-documents/${id(4)}`,
			`/doctor/till-documents/${id(3)}`
		]);
		expect(
			within(main)
				.getAllByRole('button')
				.map((button) => button.dataset.testid)
		).toEqual([
			'till-home-new-top',
			'till-home-attention-card-open',
			'till-home-unbilled-cut',
			'till-home-all-documents',
			'till-home-new-float'
		]);
		expect(
			within(screen.getByTestId('till-home-attention-rejected')).queryByRole('button')
		).toBeNull();
		for (const row of within(main).getAllByTestId('till-home-receipt')) {
			expect(row.querySelectorAll('a')).toHaveLength(1);
			expect(row.querySelector('button')).toBeNull();
			expect(row.querySelector('a')?.getAttribute('href')).toBe(
				`/doctor/till-documents/${row.dataset.id}`
			);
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
				doc(4, {
					customer: '<script>alert(1)</script>',
					counterpart: { name: '<script>alert(1)</script>', taxNumberMasked: '•••••0026' }
				})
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

	// Rewritten by w64-w6b (D-W64-6G, screen 135's live finding): the notice is drawn for `ESP_UNVERIFIED` alone; the row of a
	// blocked account (`[null, true]`) left this table — that account is told once, by the provider's card of «Θέλουν
	// προσοχή» with its true reason (below, «🔴 w64-w6b · D-W64-6G»).
	it.each([['ESP_UNVERIFIED', false]] as const)(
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
		// Rewritten by w64-w6 (D-W64-68 · D-W64-6C, screen 135): Δ sees «Θέλουν προσοχή» now — the pending list of every
		// office is read (before: not read); nothing of the sale still.
		await waitFor(() =>
			expect(
				calls.find((call) => call.path === '/erp-financial-document/documents/pending')?.search
			).toEqual({ limit: '200' })
		);
		for (const path of [
			'/erp-item/items',
			'/erp-financial-document/reports/daily-payments',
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
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${id(801)}`, { replace: false })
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
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${id(800)}`, { replace: false })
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
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${id(801)}`, { replace: false })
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
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${id(801)}`, { replace: false })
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
		// Rewritten by w64-w6c (D-W64-6H): a blocked account is the reason «Ο πάροχος δεν δέχεται αποδείξεις» (before: «Η
		// σύνδεση με τον πάροχο θέλει έλεγχο», which `ESP_UNVERIFIED` alone keeps — the describe of D-W64-6H below).
		for (const [server, options, reason] of [
			[{ ...NORMAL_DAY, blocked: true }, {}, 'Ο πάροχος δεν δέχεται αποδείξεις'],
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

	// Rewrites «… or a payment of no receipt — the page’s words, it stays» by D-W64-7C (w64-w7c, `97` §4.7): a payment of no
	// receipt of its own opens its document's 131 one step on; a document with no payment keeps the page's words.
	it('D-W62-ED (negative): a document with no payment — the page’s words, it stays; 🔴 w64-w7c · D-W64-7C: a payment of no receipt opens its document’s 131 one step on', async () => {
		const { messages } = draw({ ...NORMAL_DAY, attempts: [] });
		await userEvent.setup().click(await screen.findByTestId('till-home-attention-card-open'));
		await waitFor(() =>
			expect(messages()).toEqual([
				'Δεν μπορέσαμε να φορτώσουμε τη σελίδα. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			])
		);
		expect(goto).not.toHaveBeenCalled();
		cleanup();
		const second = draw({
			...NORMAL_DAY,
			attempts: [{ id: ATTEMPT, erpFinancialDocumentId: id(7) }],
			attempt: { ...RUN, cartId: null }
		});
		await userEvent.setup().click(await screen.findByTestId('till-home-attention-card-open'));
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-documents/${id(7)}`, {
				state: { tillDocument: { depth: 1 } },
				persistState: true
			})
		);
		expect(second.messages()).toEqual([]);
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
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${id(801)}`, { replace: false })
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
			expect(goto).toHaveBeenCalledWith(`/doctor/till-sale/${id(801)}`, { replace: false })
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

describe('🔴 D-W64-1D · «Παραστατικά», the second pill (wave 6.4, card w64-w1, screen 130)', () => {
	const ROW = {
		...doc(9, { customer: 'Βασιλική Θεοδώρου', paymentMethod: 'pos' }),
		kind: 'RECEIPT',
		state: 'TRANSMITTED',
		canceledByCredit: null,
		creditOf: null,
		cancelReason: null,
		deviceName: null
	};
	const documentReads = (calls: Call[]) =>
		calls.filter(
			(call) => call.path === '/erp-financial-document/documents' && call.search.pageByCursor
		);

	it('🔴 D-W64-1D (`130-docs/shots/m-list.png`): the pill «Παραστατικά» opens the documents on the same page — the pills alone above them (no day, no office, no «Νέα απόδειξη»), every office; «Ταμείο» brings the day back', async () => {
		const user = userEvent.setup();
		const { calls } = draw({ ...NORMAL_DAY, documents: [ROW] }, { places: TWO, office: B });
		await screen.findByTestId('till-home-latest');
		expect(screen.getByTestId('till-home-new-top')).toBeInTheDocument();
		expect(documentReads(calls)).toHaveLength(0);

		await user.click(screen.getByRole('tab', { name: 'Παραστατικά' }));
		const list = await screen.findByTestId('till-documents');
		expect(screen.getByRole('tab', { name: 'Παραστατικά' })).toHaveAttribute(
			'aria-selected',
			'true'
		);
		await waitFor(() => expect(within(list).getAllByTestId('till-documents-row')).toHaveLength(1));
		expect(within(list).getByTestId('till-documents-row')).toHaveTextContent('Βασιλική Θεοδώρου');
		for (const gone of [
			'till-home-date',
			'till-home-new-top',
			'till-home-new-float',
			'till-home-takings',
			'till-home-latest',
			'till-home-office'
		]) {
			expect(screen.queryByTestId(gone), gone).toBeNull();
		}
		// Every office: 96's office of this device is no filter of the documents.
		expect(documentReads(calls)[0].search).toEqual({ pageByCursor: 'true', limit: '25' });

		await user.click(screen.getByRole('tab', { name: 'Ταμείο' }));
		await screen.findByTestId('till-home-takings');
		expect(screen.queryByTestId('till-documents')).toBeNull();
		expect(screen.getByTestId('till-home-new-top')).toBeInTheDocument();
	});

	it('🔴 D-W64-1D (`till.js` `.t-all`): «Όλα τα παραστατικά» under the latest receipts opens the same pill — the address stays `/doctor/till`, nothing written', async () => {
		const { calls } = draw({ ...NORMAL_DAY, documents: [ROW] });
		const all = await screen.findByTestId('till-home-all-documents');
		expect(all.tagName).toBe('BUTTON');
		expect(all).toHaveTextContent('Όλα τα παραστατικά');
		await userEvent.setup().click(all);
		await screen.findByTestId('till-documents');
		expect(screen.getByRole('tab', { name: 'Παραστατικά' })).toHaveAttribute(
			'aria-selected',
			'true'
		);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
		expect(calls.every((call) => call.method === 'GET')).toBe(true);
	});

	// 🔴 D-W64-17 · U-324 (`96-three-doctor-kinds-audit.md`): Β the till alone and Γ both licences see the pill, Δ (the till
	// ended) too — its «Όλα τα παραστατικά» under the latest of any day and the documents with the ended licence's notice.
	// Α (the marketplace alone) has no 96 at all: the frame sends `/doctor/till` home (`DD/ui/frame` «D-W61-B5 (negative)»).
	it.each([
		['Β: the till alone', 'payments', 'ACTIVE'],
		['Γ: both licences', 'doctor', 'ACTIVE'],
		['Δ: the till ended', 'payments', 'EXPIRED']
	] as const)(
		'🔴 D-W64-17 (table) · %s — «Παραστατικά» on 96, the documents read',
		async (_, kind, till) => {
			const { calls } = draw(
				{
					offices: [{ officeId: A, branchExists: true, activeSeriesCount: 2 }],
					items: 3,
					receipts: [ROW],
					documents: [ROW]
				},
				{ kind, till }
			);
			await userEvent.setup().click(await screen.findByTestId('till-home-all-documents'));
			await screen.findByTestId('till-documents');
			await waitFor(() => expect(documentReads(calls)).toHaveLength(1));
			if (till === 'EXPIRED') {
				expect(await screen.findByTestId('till-documents-expired')).toHaveTextContent(
					'Βλέπετε, τυπώνετε και κατεβάζετε τα παραστατικά σας.'
				);
				expect(screen.queryByTestId('till-home-expired')).toBeNull();
			} else {
				expect(screen.queryByTestId('till-documents-expired')).toBeNull();
			}
			// Reads only, and none of the marketplace's from the documents.
			expect(calls.every((call) => call.method === 'GET')).toBe(true);
		}
	);
});

describe('🔴 w64-w5b · «Θέλουν προσοχή» ⇒ 134 (wave 6.4, D-W64-5A · D-W64-5B)', () => {
	it('🔴 w64-w5b · D-W64-5A: a refused receipt the server says CORRECT of — «Διόρθωση» ⇒ its 134 one step on; the cards’ words, number and order as before', async () => {
		draw(NORMAL_DAY);
		const rejected = await screen.findByTestId('till-home-attention-rejected');
		const fix = within(rejected).getByTestId('till-home-attention-rejected-fix');
		expect(fix).toHaveTextContent('Διόρθωση');
		expect(fix).toHaveAttribute('href', `/doctor/till-documents/${id(5)}/fix`);
		vi.mocked(goto).mockClear();
		await fireEvent.click(fix);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-documents/${id(5)}/fix`, {
			state: { tillFix: { depth: 1 } },
			persistState: true
		});
		expect(
			within(screen.getByTestId('till-home-attention-card')).queryByTestId(
				'till-home-attention-rejected-fix'
			)
		).toBeNull();
	});

	// Rewritten by w64-w6 (D-W64-67 · D-W64-68, screen 135): without the server's CORRECT a refused one has «Το παραστατικό»
	// ⇒ its 131 one step on (before: no button at all) — still never «Διόρθωση».
	it('🔴 w64-w5b · D-W64-5A · D-W64-67 (negative): a refused receipt the server does not say CORRECT of — no «Διόρθωση»; «Το παραστατικό» ⇒ its 131', async () => {
		draw({ ...NORMAL_DAY, pending: [{ ...PENDING[0], nextAction: 'REVIEW' }, PENDING[1]] });
		const rejected = await screen.findByTestId('till-home-attention-rejected');
		expect(within(rejected).queryByTestId('till-home-attention-rejected-fix')).toBeNull();
		expect(within(rejected).queryByText('Διόρθωση')).toBeNull();
		expect(within(rejected).getByRole('link')).toHaveAttribute(
			'href',
			`/doctor/till-documents/${id(5)}`
		);
		expect(within(rejected).getByRole('link')).toHaveTextContent('Το παραστατικό');
	});
});

describe('🔴 D-W64-61 … 6C · «Θέλουν προσοχή» on 96 (wave 6.4, card w64-w6, screen 135)', () => {
	const WAITS = {
		...doc(8, { transmissionStatus: 'RETRY_SCHEDULED', transmissionStep: 'TRANSMIT' }),
		category: 'deferred',
		nextAction: 'RETRY',
		lastError: null,
		deferredSince: '2026-11-14T07:50:00.000Z',
		overdue: false
	};
	const SIX = [
		PENDING[0],
		PENDING[1],
		WAITS,
		{ ...doc(9), category: 'unconfirmedPrint', nextAction: 'REVIEW', lastError: null },
		{ ...doc(10), category: 'needsAttention', nextAction: 'REVIEW', lastError: null },
		{ ...doc(11), category: 'deferred', nextAction: 'WAIT', lastError: null },
		{ ...doc(12), category: 'canceledWithNumber', nextAction: 'REVIEW', lastError: null }
	];
	const cards = () =>
		within(screen.getByTestId('till-home-attention'))
			.getAllByRole('listitem')
			.map((item) => item.dataset.testid);

	it('🔴 D-W64-62 · D-W64-68 (`135-attention/shots/w-1440-96.png`): ONE read of every office; the first two cards, the server’s count beside the title, «Όλα τα «Θέλουν προσοχή» (6)» ⇒ 135 one step on', async () => {
		const { calls } = draw({ ...NORMAL_DAY, pending: SIX, counters: { total: 6 } });
		const all = await screen.findByTestId('till-home-attention-all');
		expect(
			calls
				.filter((call) => call.path === '/erp-financial-document/documents/pending')
				.map((call) => call.search)
		).toEqual([{ limit: '200' }]);
		expect(screen.getByTestId('till-home-attention-count')).toHaveTextContent('6');
		expect(cards()).toEqual(['till-home-attention-rejected', 'till-home-attention-card']);
		expect(all.tagName).toBe('A');
		expect(all).toHaveTextContent('Όλα τα «Θέλουν προσοχή» (6)');
		expect(all).toHaveAttribute('href', '/doctor/till-attention');
		vi.mocked(goto).mockClear();
		await fireEvent.click(all);
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-attention', {
			state: { tillAttention: { depth: 1 } },
			persistState: true
		});
	});

	it('🔴 D-W64-68 (negative): two or fewer things waiting — no «Όλα τα «Θέλουν προσοχή»»; nothing waiting but «Για ενημέρωση» — no section', async () => {
		draw(NORMAL_DAY);
		await screen.findByTestId('till-home-attention');
		expect(screen.queryByTestId('till-home-attention-all')).toBeNull();
		cleanup();
		draw({ ...NORMAL_DAY, pending: [SIX[6]], counters: { total: 0 } });
		await screen.findByTestId('till-home-latest');
		expect(screen.queryByTestId('till-home-attention')).toBeNull();
	});

	it('🔴 D-W64-63 · D-W64-68: the provider’s block first — «Ο πάροχος δεν δέχεται αποδείξεις», its reason since when, the dark «Σύνδεση παρόχου» ⇒ 101', async () => {
		draw({
			...NORMAL_DAY,
			provider: { blocked: true, reason: 'NO_CREDITS', since: '2026-11-12T10:10:00.000Z' },
			counters: { total: 3 }
		});
		const provider = await screen.findByTestId('till-home-attention-provider');
		expect(cards()).toEqual(['till-home-attention-provider', 'till-home-attention-rejected']);
		expect(screen.getByTestId('till-home-attention-count')).toHaveTextContent('3');
		expect(provider).toHaveTextContent('Ο πάροχος δεν δέχεται αποδείξεις');
		expect(provider).toHaveTextContent(
			'Τελείωσαν οι μονάδες στον πάροχο, από 12 Νοεμβρίου, 12:10. Μέχρι να ανανεωθούν, δεν εκδίδεται καμία απόδειξη.'
		);
		const connect = within(provider).getByTestId('till-home-attention-provider-connect');
		expect(connect).toHaveTextContent('Σύνδεση παρόχου');
		expect(connect).toHaveAttribute('href', '/doctor/till-settings/provider');
		expect(screen.getByTestId('till-home-attention-all')).toHaveTextContent(
			'Όλα τα «Θέλουν προσοχή» (3)'
		);
	});

	it('🔴 D-W64-68 · D-W64-51: the refused one’s reason in plain words first in its line, as 131 / 134 — never a code nor the provider’s words', async () => {
		draw({
			...NORMAL_DAY,
			pending: [
				{
					...PENDING[0],
					rejection: { reason: 'CARD_PAYMENT_NOT_FOUND', suggestedAction: 'RESTORE_TRANSMISSION' }
				},
				PENDING[1]
			]
		});
		const rejected = await screen.findByTestId('till-home-attention-rejected');
		expect(words(rejected.textContent)).toContain(
			'Δεν βρήκε την πληρωμή με κάρτα · 20,00 € · 12:20'
		);
		expect(rejected.textContent).not.toMatch(/CARD_PAYMENT|Τ\.Κ\./u);
	});

	it('🔴 D-W64-62: more than one office with a till — every office’s list, each card with its office', async () => {
		draw(
			{
				...NORMAL_DAY,
				offices: [
					{ officeId: A, branchExists: true, activeSeriesCount: 2 },
					{ officeId: B, branchExists: true, activeSeriesCount: 2 }
				],
				pending: [
					{ ...PENDING[0], office: { id: A, name: 'Κηφισίας 120' } },
					{ ...PENDING[1], officeId: B, office: { id: B, name: 'Πατησίων 45' } }
				]
			},
			{ places: TWO }
		);
		const rejected = await screen.findByTestId('till-home-attention-rejected');
		expect(rejected).toHaveTextContent('Κηφισίας 120');
		expect(screen.getByTestId('till-home-attention-card')).toHaveTextContent('Πατησίων 45');
	});

	// 🔴 D-W64-6C · U-324 (table): Β (the till alone) and Γ (both) see «Διόρθωση» and «Αποστολή τώρα» with the server's CORRECT
	// / RETRY; Δ (the till ended) sees the section now (before: hidden), every button that changes something «Το παραστατικό».
	// Α (the marketplace alone) has no 96: the frame sends `/doctor/till` home (`DD/ui/frame` «D-W61-B5 (negative)»).
	it.each([
		['Β: the till alone', 'payments', 'ACTIVE', ['fix', 'send']],
		['Γ: both licences', 'doctor', 'ACTIVE', ['fix', 'send']],
		['Δ: the till ended', 'payments', 'EXPIRED', ['document', 'document']]
	] as const)(
		'🔴 D-W64-6C (table) · %s — the section and its buttons',
		async (_, kind, till, actions) => {
			draw(
				{
					...NORMAL_DAY,
					pending: [PENDING[0], WAITS],
					receipts: till === 'EXPIRED' ? RECEIPTS : NORMAL_DAY.receipts
				},
				{ kind, till }
			);
			await screen.findByTestId('till-home-attention');
			expect(
				within(screen.getByTestId('till-home-attention'))
					.getAllByRole('listitem')
					.map((item) => item.dataset.action)
			).toEqual(actions);
			if (till === 'EXPIRED') {
				expect(screen.getByTestId('till-home')).toHaveAttribute('data-view', 'expired');
				expect(screen.queryByText('Διόρθωση')).toBeNull();
				expect(screen.queryByText('Αποστολή τώρα')).toBeNull();
			}
		}
	);
});

describe('🔴 w64-w6b · D-W64-6G · ONE message of a blocked provider on 96 (wave 6.4, screen 135, live finding)', () => {
	const BLOCK = { blocked: true, reason: 'NO_CREDITS', since: '2026-11-12T10:10:00.000Z' };

	it('🔴 w64-w6b · D-W64-6G (`w64-live/s6/after/w6-p-96-402.png`): an account the provider blocks — no notice of state 5, ONE message: the provider’s card first in «Θέλουν προσοχή», its true reason, the dark «Σύνδεση παρόχου»; «Νέα απόδειξη» stays off', async () => {
		draw({ ...NORMAL_DAY, blocked: true, provider: BLOCK, counters: { total: 3 } });
		const card = await screen.findByTestId('till-home-attention-provider');
		expect(card).toHaveTextContent(
			'Τελείωσαν οι μονάδες στον πάροχο, από 12 Νοεμβρίου, 12:10. Μέχρι να ανανεωθούν, δεν εκδίδεται καμία απόδειξη.'
		);
		expect(
			within(screen.getByTestId('till-home-attention'))
				.getAllByRole('listitem')
				.map((item) => item.dataset.testid)[0]
		).toBe('till-home-attention-provider');
		expect(screen.getByTestId('till-home-attention-provider-connect')).toHaveAttribute(
			'href',
			'/doctor/till-settings/provider'
		);
		await screen.findByTestId('till-home-takings');
		expect(screen.queryByTestId('till-home-provider')).toBeNull();
		// Nothing seen says the old reason; the disabled «Νέα απόδειξη» keeps a hidden description (D-W62-ED; its words are
		// «Ο πάροχος δεν δέχεται αποδείξεις» since w64-w6c, D-W64-6H — the describe below).
		expect(
			screen.queryByText('Η σύνδεση με τον πάροχο θέλει έλεγχο', {
				ignore: '[hidden], script, style'
			})
		).toBeNull();
		expect(screen.queryByText(/δεν δέχεται τα στοιχεία σύνδεσης/u)).toBeNull();
		const top = screen.getByTestId('till-home-new-top');
		await waitFor(() => expect(top).toBeDisabled());
	});

	it('🔴 w64-w6b · D-W64-6G: a block the pending list alone names (the bundle not read as blocked), and a check that failed WITH a block — no notice either; with the check failed «Νέα απόδειξη» stays off as before', async () => {
		for (const server of [
			{ ...NORMAL_DAY, provider: BLOCK },
			{ ...NORMAL_DAY, blockers: ['ESP_UNVERIFIED'], blocked: true, provider: BLOCK }
		]) {
			cleanup();
			draw(server);
			await screen.findByTestId('till-home-attention-provider');
			await screen.findByTestId('till-home-takings');
			expect(screen.queryByTestId('till-home-provider')).toBeNull();
		}
		await waitFor(() => expect(screen.getByTestId('till-home-new-top')).toBeDisabled());
	});

	it('🔴 w64-w6b · D-W64-6G (negative): a check that failed WITHOUT a block (`ESP_UNVERIFIED`) keeps the notice of state 5 as it was — and no provider’s card', async () => {
		draw({ ...NORMAL_DAY, blockers: ['ESP_UNVERIFIED'] });
		const note = await screen.findByTestId('till-home-provider');
		expect(note).toHaveTextContent('Η σύνδεση με τον πάροχο θέλει έλεγχο');
		expect(screen.queryByTestId('till-home-attention-provider')).toBeNull();
		await waitFor(() => expect(screen.getByTestId('till-home-new-top')).toBeDisabled());
	});
});

describe('🔴 w64-w6c · D-W64-6H · 96: why «Νέα απόδειξη» is off (wave 6.4, screen 135’s finding)', () => {
	const BLOCK = { blocked: true, reason: 'NO_CREDITS', since: '2026-11-12T10:10:00.000Z' };

	it('🔴 w64-w6c · D-W64-6H (U-309): the bundle’s blocked account (with or without the failed check) is «Ο πάροχος δεν δέχεται αποδείξεις», never «θέλει έλεγχο»', async () => {
		for (const server of [
			{ ...NORMAL_DAY, blocked: true },
			{ ...NORMAL_DAY, blockers: ['ESP_UNVERIFIED'], blocked: true, provider: BLOCK }
		]) {
			cleanup();
			draw(server);
			await screen.findByTestId('till-home-takings');
			const top = screen.getByTestId('till-home-new-top');
			await waitFor(() => expect(top).toBeDisabled());
			await waitFor(() =>
				expect(
					document.getElementById(top.getAttribute('aria-describedby') ?? '')
				).toHaveTextContent('Ο πάροχος δεν δέχεται αποδείξεις')
			);
			const why = document.getElementById(top.getAttribute('aria-describedby') ?? '');
			expect(why).not.toHaveTextContent('θέλει έλεγχο');
		}
	});

	it('🔴 w64-w6c · D-W64-6H (negative): `ESP_UNVERIFIED` without a block keeps «Η σύνδεση με τον πάροχο θέλει έλεγχο»', async () => {
		draw({ ...NORMAL_DAY, blockers: ['ESP_UNVERIFIED'] });
		await screen.findByTestId('till-home-provider');
		const top = screen.getByTestId('till-home-new-top');
		await waitFor(() => expect(top).toBeDisabled());
		expect(document.getElementById(top.getAttribute('aria-describedby') ?? '')).toHaveTextContent(
			'Η σύνδεση με τον πάροχο θέλει έλεγχο'
		);
	});
});

describe('🔴 w64-w6d · D-W64-6I · 96: the card’s title by its attempt’s kind, the same as on 135', () => {
	const words = (node: Element | null) => (node?.textContent ?? '').replace(/\s+/gu, ' ').trim();
	const UNKNOWN_REFUND = {
		...doc(70, { status: 'PAYMENT_UNCERTAIN', totalAmountInCents: 6000 }),
		category: 'uncertain',
		nextAction: 'REVIEW',
		lastError: null,
		attempt: { id: id(0xa2), status: 'UNCERTAIN', kind: 'REFUND' },
		device: { name: 'Τερματικό ρεσεψιόν' }
	};

	// Rewritten by w64-w6e (D-W64-6J; before: 135's card on 96, «… · 60,00 €» and «Τερματικό ρεσεψιόν · … Δηλώστε…»).
	it('🔴 w64-w6d · D-W64-6I (U-309): Γ’s refund nobody knows the end of — «Δεν ξέρουμε αν έγινε η επιστροφή» on 96 too, never «πέρασε η κάρτα»', async () => {
		draw({ ...NORMAL_DAY, pending: [UNKNOWN_REFUND], counters: { total: 1 } });
		const card = await screen.findByTestId('till-home-attention-card');
		const [title, line] = [...card.querySelectorAll('p')].map((node) => words(node));
		expect(title).toBe('Δεν ξέρουμε αν έγινε η επιστροφή');
		expect(line).toBe('60,00 € · 12:20');
		expect(card).not.toHaveTextContent('πέρασε η κάρτα');
	});

	it('🔴 w64-w6d · D-W64-6I (negative): a sale that runs keeps 96’s card — «Πληρωμή με κάρτα σε εξέλιξη», «40,00 € · 12:31»', async () => {
		draw({ ...NORMAL_DAY, pending: [PENDING[1]], counters: { total: 1 } });
		const card = await screen.findByTestId('till-home-attention-card');
		const [title, line] = [...card.querySelectorAll('p')].map((node) => words(node));
		expect(title).toBe('Πληρωμή με κάρτα σε εξέλιξη');
		expect(line).toBe('40,00 € · 12:31');
	});
});

describe('🔴 w64-w6e · D-W64-6J · 96: every card payment in D-W61-B6’s form (`135-attention/shots/m-96.png`)', () => {
	const words = (node: Element | null) => (node?.textContent ?? '').replace(/\s+/gu, ' ').trim();
	const card = (n: number, category: string, kind: 'SALE' | 'REFUND', total: number) => ({
		...doc(n, { status: 'PAYMENT_UNCERTAIN', totalAmountInCents: total }),
		category,
		nextAction: 'REVIEW',
		lastError: null,
		attempt: { id: id(0xa0 + n), status: 'UNCERTAIN', kind },
		device: { name: 'Τερματικό ρεσεψιόν' }
	});

	// Rewritten by w64-w7d (D-W64-7D): a refund to review by hand is support's — «Η επιστροφή πέρασε στην υποστήριξη» (before:
	// «Δεν ξέρουμε αν έγινε η επιστροφή»), with «Το παραστατικό».
	it('🔴 w64-w6e · D-W64-6J (U-309) · 🔴 w64-w7d · D-W64-7D: «δεν ξέρουμε» of a sale and a refund with support — the name without the amount, then «ποσό · ώρα»; never 135’s line', async () => {
		draw({
			...NORMAL_DAY,
			pending: [card(71, 'uncertain', 'SALE', 3000), card(72, 'manualReview', 'REFUND', 6000)],
			counters: { total: 2 }
		});
		await screen.findByTestId('till-home-attention');
		const cards = within(screen.getByTestId('till-home-attention'))
			.getAllByRole('listitem')
			.map((item) => [...item.querySelectorAll('p')].map((node) => words(node)));
		expect(cards).toEqual([
			['Δεν ξέρουμε αν πέρασε η κάρτα', '30,00 € · 12:20'],
			['Η επιστροφή πέρασε στην υποστήριξη', '60,00 € · 12:20']
		]);
		const support = within(screen.getByTestId('till-home-attention')).getAllByRole('listitem')[1];
		expect(within(support).getByTestId('till-home-attention-card-document')).toHaveTextContent(
			'Το παραστατικό'
		);
		expect(screen.getByTestId('till-home-attention')).not.toHaveTextContent('Δηλώστε');
	});
});

/*
 * 🔴 w64-w7c · D-W64-7C (`97` §4.7, found in 136's live check): on 96 too, a card payment with no receipt of its own (a
 * payment of the history, `cartId: null`) is «Το παραστατικό» — its document's 131 — never «Δήλωση». Rewritten by w64-w7d
 * (D-W64-7D): the payment nobody knows the end of (before `MANUAL_REVIEW`, now support's «Το παραστατικό» with nothing read).
 */
describe('🔴 w64-w7c · D-W64-7C · 96: a card payment with no receipt of its own opens its document', () => {
	it('🔴 w64-w7c · D-W64-7C (U-309): «Το παραστατικό» ⇒ 131 one step on (`tillDocument`), no «Δήλωση»', async () => {
		const { calls } = draw({
			...NORMAL_DAY,
			pending: [
				{
					...doc(61, { status: 'PAYMENT_UNCERTAIN' }),
					category: 'uncertain',
					nextAction: 'REVIEW',
					lastError: null,
					attempt: { id: ATTEMPT, status: 'UNCERTAIN', kind: 'SALE' },
					device: { name: 'Τερματικό ρεσεψιόν' }
				}
			],
			counters: { total: 1 },
			attempt: {
				...RUN,
				phase: 'UNCERTAIN',
				outcome: 'UNCERTAIN',
				cartId: null,
				kind: 'SALE',
				erpFinancialDocumentId: id(61)
			}
		});
		const section = await screen.findByTestId('till-home-attention');
		const button = await within(section).findByTestId('till-home-attention-card-document');
		expect(button).toHaveTextContent('Το παραστατικό');
		expect(within(section).queryByTestId('till-home-attention-card-declare')).toBeNull();
		vi.mocked(goto).mockClear();
		await fireEvent.click(button);
		expect(vi.mocked(goto)).toHaveBeenLastCalledWith(`/doctor/till-documents/${id(61)}`, {
			state: { tillDocument: { depth: 1 } },
			persistState: true
		});
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
	});
});

describe('🔴 D-W64-86 · D-W64-88 · the ways to «Αναφορές» (wave 6.4, card w64-w8, screen 137)', () => {
	afterEach(() => {
		(page as { url: typeof page.url }).url = new URL('http://localhost/');
	});

	it('🔴 D-W64-86 (`till.js` `summary` `.more`, `137-reports/shots/w-1440-96.png`): «Αναφορές» under «Εισπράξεις σήμερα» opens 137 one step on (its «‹» comes back here); a press with a modifier keeps the link', async () => {
		draw(NORMAL_DAY);
		const takings = await screen.findByTestId('till-home-takings');
		await waitFor(() =>
			expect(within(takings).getByTestId('till-home-reports')).toBeInTheDocument()
		);
		const link = within(takings).getByTestId('till-home-reports');
		expect(link).toHaveTextContent('Αναφορές');
		expect(link).toHaveAttribute('href', '/doctor/till-reports');
		await fireEvent.click(link, { ctrlKey: true });
		expect(goto).not.toHaveBeenCalled();
		await fireEvent.click(link);
		expect(goto).toHaveBeenCalledWith('/doctor/till-reports', {
			state: { tillReports: { depth: 1 } },
			persistState: true
		});
	});

	it('🔴 D-W64-86 (judgment): with no receipt today «Αναφορές» stays — the month may have some', async () => {
		draw(
			{ offices: [{ officeId: A, branchExists: true, activeSeriesCount: 6 }], items: 3 },
			{ kind: 'payments' }
		);
		await waitFor(() =>
			expect(screen.getByTestId('till-home-takings')).toHaveAttribute('data-none', 'true')
		);
		expect(
			within(screen.getByTestId('till-home-takings')).getByTestId('till-home-reports')
		).toHaveAttribute('href', '/doctor/till-reports');
	});

	it('🔴 D-W64-86 · D-W64-89 (`till.js` `tab` `expired`): an ended licence (Δ) — «Αναφορές» under «Όλα τα παραστατικά», no takings', async () => {
		draw(
			{
				offices: [{ officeId: A, branchExists: true, activeSeriesCount: 6 }],
				receipts: [doc(112, { issueDate: '2026-10-31T09:00:00.000Z', paymentMethod: 'pos' })]
			},
			{ kind: 'payments', till: 'EXPIRED' }
		);
		const latest = await screen.findByTestId('till-home-latest');
		const reports = await screen.findByTestId('till-home-reports');
		expect(reports).toHaveTextContent('Αναφορές');
		expect(latest.compareDocumentPosition(reports) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(screen.queryByTestId('till-home-takings')).toBeNull();
		await fireEvent.click(reports);
		expect(goto).toHaveBeenCalledWith('/doctor/till-reports', {
			state: { tillReports: { depth: 1 } },
			persistState: true
		});
	});

	// Rewritten by w64-w8d Ε6: the landing waits for the navigation's end (`afterNavigate`), after SvelteKit's own scroll.
	it('🔴 D-W64-88: 137’s «Ραντεβού χωρίς απόδειξη: {ν}» lands on its section of 96, once the section shows', async () => {
		const scroll = vi.fn();
		const before = Element.prototype.scrollIntoView;
		Element.prototype.scrollIntoView = scroll;
		(page as { url: typeof page.url }).url = new URL(
			'http://localhost/doctor/till#till-home-unbilled-title'
		);
		draw(NORMAL_DAY);
		await screen.findByTestId('till-home-unbilled');
		navigationEnds();
		await waitFor(() => expect(scroll).toHaveBeenCalledTimes(1));
		expect(scroll.mock.contexts[0]).toBe(document.getElementById('till-home-unbilled-title'));
		Element.prototype.scrollIntoView = before;
	});

	it('🔴 w64-w8e Ε7 (live 16/12, `w8-g-137-unbilled-96-1440.png`, `w8-g-130-137-unbilled-96-402.png`): the title the way lands on stops UNDER the held pills — its own stop below 744 and, from 744, with the top bar; the bar it clears is the one held there', async () => {
		(page as { url: typeof page.url }).url = new URL(
			'http://localhost/doctor/till#till-home-unbilled-title'
		);
		draw(NORMAL_DAY);
		await screen.findByTestId('till-home-unbilled');
		const title = document.getElementById('till-home-unbilled-title');
		expect(title?.tagName).toBe('H2');
		expect(title).toHaveClass('scroll-mt-till-top', 'tablet:scroll-mt-till-top-bar');
		expect(screen.getByTestId('till-home-top')).toHaveClass(
			'sticky',
			'top-0',
			'pt-2',
			'pb-2.5',
			'tablet:top-bar-top'
		);
	});

	it('🔴 D-W64-88 · w64-w8d Ε6 (live 16/12, `w8-g-137-unbilled-96-1440.png`): the section’s data first (137 left it in the cache), the rest of 96 AFTER the navigation, SvelteKit’s reset to the top in between — it still lands on the section, once, after the reset', async () => {
		const moves: string[] = [];
		const before = Element.prototype.scrollIntoView;
		Element.prototype.scrollIntoView = function (this: Element) {
			moves.push(`into:${this.id}`);
		};
		const top = vi.spyOn(window, 'scrollTo').mockImplementation(() => moves.push('top'));
		(page as { url: typeof page.url }).url = new URL(
			'http://localhost/doctor/till#till-home-unbilled-title'
		);
		// What 137 leaves: 96's own read of today's appointments without a receipt, for this office.
		const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
		serve(NORMAL_DAY);
		await client.fetchQuery(tillUnbilledQuery(A, '2026-11-14'));
		let release = () => {};
		const until = new Promise<void>((resolve) => (release = resolve));
		draw(NORMAL_DAY, { client, hold: { paths: ['/erp-item/items'], until } });
		await screen.findByTestId('till-home-loading');
		// SvelteKit ends the navigation: no section yet, so its own scroll goes to the top, then `afterNavigate`.
		window.scrollTo(0, 0);
		navigationEnds();
		expect(moves).toEqual(['top']);
		release();
		await screen.findByTestId('till-home-unbilled');
		await waitFor(() => expect(moves).toEqual(['top', 'into:till-home-unbilled-title']));
		top.mockRestore();
		Element.prototype.scrollIntoView = before;
	});

	it('🔴 D-W64-88 · w64-w8d Ε6: the section there BEFORE the navigation ends — no move until SvelteKit’s own scroll is done, then one, to the section', async () => {
		const scroll = vi.fn();
		const before = Element.prototype.scrollIntoView;
		Element.prototype.scrollIntoView = scroll;
		(page as { url: typeof page.url }).url = new URL(
			'http://localhost/doctor/till#till-home-unbilled-title'
		);
		draw(NORMAL_DAY);
		await screen.findByTestId('till-home-unbilled');
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(scroll).not.toHaveBeenCalled();
		navigationEnds();
		await waitFor(() => expect(scroll).toHaveBeenCalledTimes(1));
		expect(scroll.mock.contexts[0]).toBe(document.getElementById('till-home-unbilled-title'));
		navigationEnds();
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(scroll).toHaveBeenCalledTimes(1);
		Element.prototype.scrollIntoView = before;
	});

	it('🔴 w64-w8f Ε8 (live 16/12, 1440 × 3): the section’s data first, the reads that draw ABOVE it (takings, «Θέλουν προσοχή», the open receipt, the account) after it — no move while they are on their way, then one, to the section, with all of them in the page', async () => {
		const moves: { id: string; above: boolean }[] = [];
		const before = Element.prototype.scrollIntoView;
		Element.prototype.scrollIntoView = function (this: Element) {
			moves.push({
				id: this.id,
				above: ['till-home-takings', 'till-home-attention', 'till-home-open'].every(
					(testId) => screen.queryByTestId(testId) !== null
				)
			});
		};
		(page as { url: typeof page.url }).url = new URL(
			'http://localhost/doctor/till#till-home-unbilled-title'
		);
		const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
		serve(NORMAL_DAY);
		await client.fetchQuery(tillUnbilledQuery(A, '2026-11-14'));
		let release = () => {};
		const until = new Promise<void>((resolve) => (release = resolve));
		draw(NORMAL_DAY, { client, hold: { paths: ABOVE_UNBILLED, until } });
		await screen.findByTestId('till-home-unbilled');
		navigationEnds();
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(moves).toEqual([]);
		expect(screen.queryByTestId('till-home-open')).toBeNull();
		release();
		await screen.findByTestId('till-home-open');
		await waitFor(() => expect(moves).toEqual([{ id: 'till-home-unbilled-title', above: true }]));
		Element.prototype.scrollIntoView = before;
	});

	it('🔴 w64-w8f Ε8 (negative): the person moves first (a wheel, a touch, a key, a press) while the reads above are on their way — the page never moves under them', async () => {
		const scroll = vi.fn();
		const before = Element.prototype.scrollIntoView;
		Element.prototype.scrollIntoView = scroll;
		(page as { url: typeof page.url }).url = new URL(
			'http://localhost/doctor/till#till-home-unbilled-title'
		);
		for (const move of [
			() => fireEvent.wheel(window),
			() => fireEvent.touchStart(window),
			() => fireEvent.keyDown(window, { key: 'ArrowDown' }),
			() => fireEvent.pointerDown(window)
		]) {
			const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
			serve(NORMAL_DAY);
			await client.fetchQuery(tillUnbilledQuery(A, '2026-11-14'));
			let release = () => {};
			const until = new Promise<void>((resolve) => (release = resolve));
			draw(NORMAL_DAY, { client, hold: { paths: ABOVE_UNBILLED, until } });
			await screen.findByTestId('till-home-unbilled');
			navigationEnds();
			move();
			release();
			await screen.findByTestId('till-home-open');
			await new Promise((resolve) => setTimeout(resolve, 20));
			expect(scroll).not.toHaveBeenCalled();
			cleanup();
			vi.mocked(afterNavigate).mockClear();
		}
		Element.prototype.scrollIntoView = before;
	});

	it('🔴 w64-w8d Ε6 (negative): 137 opened from 130’s band leaves the list `back` — «Ραντεβού χωρίς απόδειξη» still opens «Ταμείο» and its section, never «Παραστατικά»', async () => {
		const scroll = vi.fn();
		const before = Element.prototype.scrollIntoView;
		Element.prototype.scrollIntoView = scroll;
		(page as { url: typeof page.url }).url = new URL(
			'http://localhost/doctor/till#till-home-unbilled-title'
		);
		const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
		returnToTillDocuments(client);
		draw(NORMAL_DAY, { client });
		expect(screen.getByTestId('till-home-pill-till')).toHaveAttribute('aria-selected', 'true');
		await screen.findByTestId('till-home-unbilled');
		navigationEnds();
		await waitFor(() => expect(scroll).toHaveBeenCalledTimes(1));
		Element.prototype.scrollIntoView = before;
		cleanup();
		// Without the section's address, the list's «back» still opens «Παραστατικά» (D-W64-2E).
		(page as { url: typeof page.url }).url = new URL('http://localhost/doctor/till');
		const again = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
		returnToTillDocuments(again);
		draw(NORMAL_DAY, { client: again });
		expect(screen.getByTestId('till-home-pill-docs')).toHaveAttribute('aria-selected', 'true');
	});
});
