import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import Harness from './documents.harness.svelte';

/*
 * Wave 6.4 · screen 130 «Παραστατικά» (card w64-w1; D-W64-11 … 1D, U-245.7): the doctor's documents with the server stubbed
 * at `fetch` (the contract's envelopes, `w64-b1` §4) — a small server of its own that filters, pages by its cursor and sums
 * as the contract says, so a choice changes what is read next. «now» Saturday 14 November 2026, 12:40 Athens (the
 * prototype's day, `docs.js`: a pinned scenario, a pinned clock). Made-up documents and names of nobody, ids tied to no
 * doctor, synthetic tax numbers masked.
 */

const NOW = Date.parse('2026-11-14T10:40:00.000Z');
const PATH = '/erp-financial-document/documents';
const A = '0199a0d0-0000-7000-8000-0000000000b1';
const B = '0199a0d0-0000-7000-8000-0000000000b2';
const OFFICES = [
	{ id: A, title: 'Κηφισίας 120', town: '115 26 Αθήνα', address: 'Κηφισίας 120, 115 26 Αθήνα' },
	{ id: B, title: 'Πατησίων 45', town: '104 34 Αθήνα', address: 'Πατησίων 45, 104 34 Αθήνα' }
];
const id = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;

type Doc = {
	n: number;
	at: string;
	customer: string | null;
	series: string;
	number: number;
	kind?: 'RECEIPT' | 'INVOICE' | 'CREDIT';
	method: string;
	total: number;
	status?: string;
	state?: string;
	canceledByCredit?: { abbreviation: string; number: number };
	creditOf?: { abbreviation: string; number: number };
	office?: string;
	// 🔴 D-W64-1E · D-W64-1F · D-W64-1G (card w64-w1b): why it was cancelled, the card's device, the provider's words.
	cancelReason?: string;
	device?: string;
	reason?: string;
};

/** The prototype's documents (`docs.js` `DOCS`), newest first; times in UTC (Athens is two hours ahead in November). */
const DOCS: Doc[] = [
	{
		n: 129,
		at: '2026-11-14T10:31:00.000Z',
		customer: null,
		series: 'ΑΠΥ-Α',
		number: 129,
		method: 'pos',
		total: 4000,
		status: 'PAYMENT_PENDING',
		state: 'NOT_ISSUED',
		device: 'iPhone 15'
	},
	{
		n: 128,
		at: '2026-11-14T10:20:00.000Z',
		customer: 'Βασιλική Θεοδώρου',
		series: 'ΑΠΥ-Α',
		number: 128,
		method: 'pos',
		total: 6000
	},
	{
		n: 127,
		at: '2026-11-14T09:45:00.000Z',
		customer: null,
		series: 'ΑΠΥ-Α',
		number: 127,
		method: 'cash',
		total: 4000
	},
	{
		n: 126,
		at: '2026-11-14T09:10:00.000Z',
		customer: 'Μάρκος Ηλιόπουλος',
		series: 'ΑΠΥ-Α',
		number: 126,
		method: 'iris',
		total: 3000,
		office: B
	},
	{
		n: 125,
		at: '2026-11-14T08:40:00.000Z',
		customer: 'Ελένη Σταύρου',
		series: 'ΑΠΥ-Α',
		number: 125,
		method: 'pos',
		total: 4000,
		status: 'FAILED_TERMINAL',
		state: 'REJECTED'
	},
	{
		n: 14,
		at: '2026-11-14T08:05:00.000Z',
		customer: 'Φαρμακευτική Αττικής Α.Ε.',
		series: 'ΤΠΥ-Α',
		number: 14,
		kind: 'INVOICE',
		method: 'pos',
		total: 10000
	},
	{
		n: 124,
		at: '2026-11-14T07:50:00.000Z',
		customer: 'Κατερίνα Λάμπρου',
		series: 'ΑΠΥ-Α',
		number: 124,
		method: 'cash',
		total: 5000,
		state: 'DEFERRED'
	},
	{
		n: 123,
		at: '2026-11-14T07:15:00.000Z',
		customer: 'Γεώργιος Παππάς',
		series: 'ΑΠΥ-Α',
		number: 123,
		method: 'pos',
		total: 2000,
		office: B
	},
	{
		n: 122,
		at: '2026-11-13T16:40:00.000Z',
		customer: 'Αλέξανδρος Νικολάου',
		series: 'ΑΠΥ-Α',
		number: 122,
		method: 'pos',
		total: 6000
	},
	{
		n: 3,
		at: '2026-11-13T15:30:00.000Z',
		customer: 'Πέτρος Αλεξίου',
		series: 'ΠΣΛ-Α',
		number: 3,
		kind: 'CREDIT',
		method: 'cash',
		total: 6000,
		creditOf: { abbreviation: 'ΑΠΥ-Α', number: 119 }
	},
	{
		n: 119,
		at: '2026-11-13T08:00:00.000Z',
		customer: 'Πέτρος Αλεξίου',
		series: 'ΑΠΥ-Α',
		number: 119,
		method: 'pos',
		total: 6000,
		canceledByCredit: { abbreviation: 'ΠΣΛ-Α', number: 3 }
	},
	{
		n: 118,
		at: '2026-11-13T07:30:00.000Z',
		customer: null,
		series: 'ΑΠΥ-Α',
		number: 118,
		method: 'pos',
		total: 4500,
		status: 'CANCELED',
		state: 'NOT_ISSUED',
		cancelReason: 'PAYMENT_DECLINED'
	},
	{
		n: 117,
		at: '2026-11-12T17:00:00.000Z',
		customer: 'Ιωάννα Καρρά',
		series: 'ΑΠΥ-Α',
		number: 117,
		method: 'pos',
		total: 6000,
		office: B
	},
	{
		n: 13,
		at: '2026-11-12T15:20:00.000Z',
		customer: 'Γυμναστήριο Κίνηση Ο.Ε.',
		series: 'ΤΠΥ-Α',
		number: 13,
		kind: 'INVOICE',
		method: 'deposit',
		total: 24000
	}
];

const CARD = ['PAYMENT_PENDING', 'PAYMENT_UNCERTAIN', 'PAYMENT_MANUAL_REVIEW'];
const athensDay = (at: string) =>
	new Date(Date.parse(at) + 2 * 3_600_000).toISOString().slice(0, 10);
const counted = (doc: Doc) => (doc.status ?? 'COMPLETED') === 'COMPLETED';
const signed = (doc: Doc) => (doc.kind === 'CREDIT' ? -doc.total : doc.total);

/** One row as the contract answers it (`ErpFinancialDocumentListItemView`): the tax number only masked. */
const view = (doc: Doc) => ({
	id: id(doc.n),
	officeId: doc.office ?? A,
	issueDate: CARD.includes(doc.status ?? '') ? null : doc.at,
	status: doc.status ?? 'COMPLETED',
	transmissionStatus: 'CONFIRMED',
	transmissionStep: 'NONE',
	needsAttention: Boolean(doc.reason),
	needsAttentionReason: doc.reason ?? null,
	netAmountInCents: doc.total,
	vatAmountInCents: 0,
	totalAmountInCents: doc.total,
	delayedProcessCode: null,
	createdAt: doc.at,
	documentSeries: {
		sourceErpDocumentSeriesId: id(900),
		abbreviation: doc.series,
		series: doc.series,
		number: doc.number,
		myDataType: doc.kind === 'CREDIT' ? '11.4' : doc.kind === 'INVOICE' ? '2.1' : '11.2'
	},
	counterpart: doc.kind === 'INVOICE' ? { name: doc.customer, taxNumberMasked: '•••••0152' } : null,
	customer: doc.customer,
	kind: doc.kind ?? 'RECEIPT',
	state: doc.state ?? 'TRANSMITTED',
	canceledByCredit: doc.canceledByCredit ?? null,
	creditOf: doc.creditOf ?? null,
	cancelReason: doc.cancelReason ?? null,
	deviceName: doc.device ?? null,
	mark: null,
	paymentMethod: doc.method,
	appointmentId: null
});

/** The contract's filters (`listErpFinancialDocuments`, D-W64-12 / 13), as a server would keep them. */
function keeps(doc: Doc, search: Record<string, string>): boolean {
	const list = (name: string) => (search[name] ? search[name].split(',') : []);
	const states = list('states');
	const of: Record<string, boolean> = {
		REJECTED: doc.state === 'REJECTED',
		AWAITING_TRANSMISSION: doc.state === 'DEFERRED',
		CARD_IN_PROGRESS: CARD.includes(doc.status ?? ''),
		CANCELED_BY_CREDIT: Boolean(doc.canceledByCredit),
		NOT_ISSUED: doc.status === 'CANCELED'
	};
	if (states.length ? !states.some((state) => of[state]) : doc.status === 'CANCELED') return false;
	if (list('kinds').length && !list('kinds').includes(doc.kind ?? 'RECEIPT')) return false;
	if (list('paymentMethods').length && !list('paymentMethods').includes(doc.method)) return false;
	if (list('officeIds').length && !list('officeIds').includes(doc.office ?? A)) return false;
	const day = athensDay(doc.at);
	if (search.issueDateFrom && day < search.issueDateFrom) return false;
	if (search.issueDateTo && day > search.issueDateTo) return false;
	const words = search.search?.toLowerCase();
	if (!words) return true;
	if (/^\d+$/u.test(words)) return String(doc.number) === words;
	return `${doc.customer ?? ''} ${doc.series} ${doc.number}`.toLowerCase().includes(words);
}

type Call = { path: string; search: Record<string, string>; method: string };

/** The server of the page; every call kept for the spec to read. `status` answers every read with a refusal. */
function serve({ docs = DOCS, status = 200 }: { docs?: Doc[]; status?: number } = {}) {
	const calls: Call[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const search = Object.fromEntries(url.searchParams);
			calls.push({ path, search, method: init?.method ?? 'GET' });
			if (path !== PATH || status !== 200) {
				return new Response(JSON.stringify({ status: 'error', message: '' }), {
					status: path === PATH ? status : 404
				});
			}
			const kept = docs.filter((doc) => keeps(doc, search));
			const start = Number(search.cursor ?? 0);
			const limit = Number(search.limit ?? 25);
			const page = kept.slice(start, start + limit);
			const takings = kept.filter((doc) => counted(doc) && doc.kind !== 'CREDIT');
			const credits = kept.filter((doc) => doc.kind === 'CREDIT');
			const sum = (list: Doc[]) => list.reduce((total, doc) => total + doc.total, 0);
			const days = [...new Set(page.map((doc) => athensDay(doc.at)))].map((day) => ({
				day,
				netInCents: kept
					.filter((doc) => athensDay(doc.at) === day && counted(doc))
					.reduce((total, doc) => total + signed(doc), 0)
			}));
			const data = {
				items: page.map(view),
				total: kept.length,
				nextCursor: start + limit < kept.length ? String(start + limit) : null,
				summary: {
					count: kept.length,
					takingsInCents: sum(takings),
					creditsInCents: sum(credits),
					netInCents: sum(takings) - sum(credits)
				},
				days
			};
			return new Response(JSON.stringify({ status: 'success', message: '', data }), {
				status: 200
			});
		})
	);
	return calls;
}

type Kind = 'doctor' | 'payments';
function open({
	kind = 'doctor',
	till = 'ACTIVE',
	offices = [OFFICES[0]],
	selected = null,
	inPlace = false,
	onReports,
	...server
}: {
	kind?: Kind;
	till?: 'ACTIVE' | 'EXPIRED';
	offices?: typeof OFFICES;
	selected?: string | null;
	inPlace?: boolean;
	onReports?: (href: string) => void;
	docs?: Doc[];
	status?: number;
} = {}) {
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
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status: till, endsAt: '2026-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	render(Harness, { props: { client, session, standing, offices, selected, inPlace, onReports } });
	return { calls, expire, client };
}

let observed: { callback: IntersectionObserverCallback; node: Element }[] = [];
const user = () => userEvent.setup({ delay: null, advanceTimers: vi.advanceTimersByTime });
const page = () => screen.getByTestId('till-documents');
const settled = (state: string) =>
	waitFor(() => expect(page()).toHaveAttribute('data-view', state), { timeout: 2000 });
const words = (element: Element | null | undefined) =>
	(element?.textContent ?? '').replace(/\s+/gu, ' ').trim();
const reads = (calls: Call[]) =>
	calls.filter((call) => call.path === PATH && call.search.limit !== '1');
const counts = (calls: Call[]) =>
	calls.filter((call) => call.path === PATH && call.search.limit === '1');
/** Each day: its heading's words and its net, then each row's four lines. */
const days = () =>
	screen.getAllByTestId('till-documents-day').map((day) => ({
		label: words(day.querySelector('[data-slot="till-documents-day-label"]')),
		net: words(day.querySelector('[data-slot="till-documents-day-net"]')) || null,
		rows: within(day)
			.getAllByTestId('till-documents-row')
			.map((row) =>
				[
					'till-documents-row-time',
					'till-documents-row-customer',
					'till-documents-row-line',
					'till-documents-row-note',
					'till-documents-row-amount'
				]
					.map((slot) => words(row.querySelector(`[data-slot="${slot}"]`)))
					.filter(Boolean)
			)
	}));

beforeEach(() => {
	vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
	vi.mocked(goto).mockClear();
	observed = [];
	vi.stubGlobal(
		'IntersectionObserver',
		class {
			constructor(private callback: IntersectionObserverCallback) {}
			observe(node: Element) {
				observed.push({ callback: this.callback, node });
			}
			disconnect() {}
		}
	);
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('🔴 D-W64-11 · D-W64-14 · the list (wave 6.4, screen 130, `130-docs/shots/m-list.png`)', () => {
	it('🔴 D-W64-11 · D-W64-14: every day newest first with the SERVER’s net beside it; each row its time, the customer or «Ιδιώτης», number · way, a third line only when something is not done; ONE read by the cursor, every office, nothing searched', async () => {
		const { calls } = open();
		await settled('list');
		expect(screen.getByTestId('till-documents-search')).toHaveAttribute(
			'placeholder',
			'Αριθμός, πελάτης, ΑΦΜ ή MARK'
		);
		expect(screen.getByTestId('till-documents-search')).toHaveAccessibleName(
			'Αναζήτηση παραστατικού'
		);
		expect(screen.getByTestId('till-documents-search')).toHaveAttribute('maxlength', '100');
		expect(words(screen.getByTestId('till-documents-period-open'))).toBe('Όλες οι ημέρες');
		expect(words(screen.getByTestId('till-documents-filters-open'))).toBe('Φίλτρα');
		expect(days()).toEqual([
			{
				label: 'Σήμερα · Σάββατο 14 Νοεμβρίου',
				// Issued and counted: 60 + 40 + 30 + 100 + 50 + 20 (the refused one and the running card are not, D-W61-B2).
				net: '300,00 €',
				rows: [
					// Rewritten by D-W64-1F (card w64-w1b): the server names the card's device, written after the way (`docs.js` `row`).
					[
						'12:31',
						'Ιδιώτης',
						'ΑΠΥ-Α 129 · Κάρτα · iPhone 15',
						'Πληρωμή με κάρτα σε εξέλιξη',
						'40,00 €'
					],
					['12:20', 'Βασιλική Θεοδώρου', 'ΑΠΥ-Α 128 · Κάρτα', '60,00 €'],
					['11:45', 'Ιδιώτης', 'ΑΠΥ-Α 127 · Μετρητά', '40,00 €'],
					['11:10', 'Μάρκος Ηλιόπουλος', 'ΑΠΥ-Α 126 · IRIS', '30,00 €'],
					['10:40', 'Ελένη Σταύρου', 'ΑΠΥ-Α 125 · Κάρτα', 'Δεν τη δέχτηκε η ΑΑΔΕ', '40,00 €'],
					['10:05', 'Φαρμακευτική Αττικής Α.Ε.', 'ΤΠΥ-Α 14 · Κάρτα', '100,00 €'],
					['09:50', 'Κατερίνα Λάμπρου', 'ΑΠΥ-Α 124 · Μετρητά', 'Περιμένει διαβίβαση', '50,00 €'],
					['09:15', 'Γεώργιος Παππάς', 'ΑΠΥ-Α 123 · Κάρτα', '20,00 €']
				]
			},
			{
				label: 'Χθες · Παρασκευή 13 Νοεμβρίου',
				net: '60,00 €',
				rows: [
					['18:40', 'Αλέξανδρος Νικολάου', 'ΑΠΥ-Α 122 · Κάρτα', '60,00 €'],
					// Rewritten by D-W64-8C · Ε4 (w64-w8c): one minus, U+2212, as the app and the prototype (before: `Intl`'s hyphen).
					['17:30', 'Πέτρος Αλεξίου', 'ΠΣΛ-Α 3 · πιστωτικό της ΑΠΥ-Α 119 · Μετρητά', '−60,00 €'],
					[
						'10:00',
						'Πέτρος Αλεξίου',
						'ΑΠΥ-Α 119 · Κάρτα',
						'Ακυρώθηκε με το πιστωτικό ΠΣΛ-Α 3',
						'60,00 €'
					]
				]
			},
			{
				label: 'Πέμπτη 12 Νοεμβρίου',
				net: '300,00 €',
				rows: [
					['19:00', 'Ιωάννα Καρρά', 'ΑΠΥ-Α 117 · Κάρτα', '60,00 €'],
					['17:20', 'Γυμναστήριο Κίνηση Ο.Ε.', 'ΤΠΥ-Α 13 · Κατάθεση σε λογαριασμό', '240,00 €']
				]
			}
		]);
		const rowOf = (n: number) =>
			screen
				.getAllByTestId('till-documents-row')
				.find((row) => row.dataset.id === id(n)) as HTMLElement;
		// The refused one red; the cancelled one struck through; the running card muted.
		expect(rowOf(125).querySelector('[data-slot="till-documents-row-note"]')).toHaveClass(
			'text-danger-text'
		);
		expect(rowOf(119)).toHaveAttribute('data-look', 'struck');
		expect(rowOf(119).querySelector('[data-slot="till-documents-row-amount"]')).toHaveClass(
			'line-through'
		);
		expect(rowOf(129)).toHaveAttribute('data-look', 'waiting');
		// The one that did not pass stays away unless asked for (D-W64-12).
		expect(rowOf(118)).toBeUndefined();
		// 🔴 D-W64-15: ONE read — by the cursor, 25 a page, every office, no word; the last page says nothing more.
		expect(reads(calls).map((call) => call.search)).toEqual([
			{ pageByCursor: 'true', limit: '25' }
		]);
		expect(calls.every((call) => call.method === 'GET')).toBe(true);
		expect(screen.queryByTestId('till-documents-more')).toBeNull();
		// No period, no filter: no band.
		expect(screen.queryByTestId('till-documents-band')).toBeNull();
	});

	// 🔴 D-W64-1C: the rows wait for screen 131; the wide web keeps the list alone, in 96's middle column (U-215).
	// Rewritten by D-W64-2E (card w64-w2, screen 131 — the card names this guard: the end of D-W64-1C): «no row is pressed»
	// ⇒ each row is ONE link to its document's page, one step on from 96 (its «‹» comes back); 96 still keeps the list
	// alone (no split of its own), and «Αναφορές» stays away (137).
	// Rewritten by D-W64-86 (card w64-w8, screen 137 — the card names D-W64-1C): «Αναφορές» is the period's total's alone
	// now (below, «🔴 D-W64-86»); a row never has it, nor «Όλες οι ημέρες» (no total).
	it('🔴 D-W64-1C · D-W64-2E · D-W64-86: each row is ONE link to its document — `/doctor/till-documents/<id>`, opened one step on; no split on 96, no «Αναφορές» on a row nor on «Όλες οι ημέρες», at 402 as at 1440', async () => {
		for (const wide of [false, true]) {
			vi.stubGlobal(
				'matchMedia',
				vi.fn((query: string) => ({
					matches: wide,
					media: query,
					addEventListener: () => undefined,
					removeEventListener: () => undefined,
					addListener: () => undefined,
					removeListener: () => undefined,
					onchange: null,
					dispatchEvent: () => false
				}))
			);
			const { calls } = open();
			await settled('list');
			const rows = screen.getAllByTestId('till-documents-row');
			for (const row of rows) {
				expect(row.querySelectorAll('a')).toHaveLength(1);
				expect(row.querySelector('button, [role="button"]')).toBeNull();
				expect(row.querySelector('a')?.getAttribute('href')).toBe(
					`/doctor/till-documents/${row.dataset.id}`
				);
				expect(row.querySelector('[aria-current]')).toBeNull();
			}
			expect(within(page()).queryByText('Αναφορές')).toBeNull();
			expect(screen.queryByText('Διαλέξτε ένα παραστατικό από τη λίστα.')).toBeNull();
			expect(document.querySelector('[data-slot="split-view"]')).toBeNull();
			vi.mocked(goto).mockClear();
			await fireEvent.click(rows[0].querySelector('a') as HTMLElement);
			expect(goto).toHaveBeenCalledWith(`/doctor/till-documents/${rows[0].dataset.id}`, {
				state: { tillDocument: { depth: 1 } }
			});
			// A new tab (a modifier) keeps the link's own way.
			vi.mocked(goto).mockClear();
			await fireEvent.click(rows[1].querySelector('a') as HTMLElement, { ctrlKey: true });
			expect(goto).not.toHaveBeenCalled();
			expect(calls.every((call) => call.path === PATH)).toBe(true);
			cleanup();
		}
	});

	it('🔴 D-W64-2E (`131-doc/shots/w-1440-full.png`): beside a document the open row is ringed (`aria-current`) and another opens IN PLACE of it — the list keeps its scroll', async () => {
		open({ selected: id(128), inPlace: true });
		await settled('list');
		const row = (n: number) =>
			screen
				.getAllByTestId('till-documents-row')
				.find((entry) => entry.dataset.id === id(n)) as HTMLElement;
		expect(row(128).querySelector('a')).toHaveAttribute('aria-current', 'page');
		expect(row(128).querySelector('a')).toHaveAttribute('data-selected', 'true');
		expect(row(129).querySelector('a')).not.toHaveAttribute('aria-current');
		vi.mocked(goto).mockClear();
		await fireEvent.click(row(129).querySelector('a') as HTMLElement);
		expect(goto).toHaveBeenCalledWith(`/doctor/till-documents/${id(129)}`, {
			replaceState: true,
			noScroll: true,
			keepFocus: true
		});
	});
});

describe('🔴 D-W64-13 · the search (wave 6.4, screen 130, `m-search.png`, `m-nores.png`)', () => {
	it('🔴 D-W64-13 · D-W62-48: the words are asked of the server after a quiet moment — never written in the address; none found «Κανένα παραστατικό για «…».»; «×» brings every document back', async () => {
		const { calls } = open();
		await settled('list');
		const before = window.location.href;
		await user().type(screen.getByTestId('till-documents-search'), 'Θεοδ');
		await waitFor(() => expect(reads(calls).at(-1)?.search.search).toBe('Θεοδ'));
		await waitFor(() =>
			expect(days().map((day) => day.rows.map((row) => row[1]))).toEqual([['Βασιλική Θεοδώρου']])
		);
		// Only the end of the typing is asked, and the words travel in the read alone.
		expect(reads(calls).filter((call) => call.search.search)).toHaveLength(1);
		expect(window.location.href).toBe(before);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();

		await user().clear(screen.getByTestId('till-documents-search'));
		await user().type(screen.getByTestId('till-documents-search'), 'Παπαδόπουλος');
		await settled('none');
		expect(screen.getByTestId('till-documents-none')).toHaveTextContent(
			'Κανένα παραστατικό για «Παπαδόπουλος».'
		);
		expect(screen.queryByTestId('till-documents-clear-all')).toBeNull();
		await user().click(screen.getByTestId('till-documents-search-clear'));
		await settled('list');
		expect(reads(calls).at(-1)?.search).toEqual({ pageByCursor: 'true', limit: '25' });
	});
});

describe('🔴 D-W64-12 · «Φίλτρα» (wave 6.4, screen 130, `m-fsheet-full.png`, `w-1440-fsheet.png`)', () => {
	it('🔴 D-W64-12 · U-112 · D-W64-1H: rows with a box, never tiles — «Είδος» 3, «Πληρωμή» the prototype’s 4, «Κατάσταση» 5 with its line; no «Ιατρείο» with one office; «Εμφάνιση {ν} παραστατικών» is the SERVER’s count of the choices; «Εμφάνιση» applies them as ONE comma list each; «Φίλτρα 2»', async () => {
		const { calls } = open();
		await settled('list');
		await user().click(screen.getByTestId('till-documents-filters-open'));
		const dialog = await screen.findByTestId('till-documents-filters');
		expect(within(dialog).getByRole('heading', { name: 'Φίλτρα' })).toBeInTheDocument();
		const group = (name: string) => within(dialog).getByRole('group', { name });
		expect(
			within(group('Είδος'))
				.getAllByRole('checkbox')
				.map((box) => words(box))
		).toEqual(['Αποδείξεις', 'Τιμολόγια', 'Πιστωτικά']);
		// Rewritten by D-W64-1H (orchestrator, live check 13/12 22:0x; 97 §4.1): the prototype's four rows, not every way.
		expect(
			within(group('Πληρωμή'))
				.getAllByRole('checkbox')
				.map((box) => words(box))
		).toEqual(['Μετρητά', 'Κάρτα', 'IRIS', 'Κατάθεση σε λογαριασμό']);
		expect(
			within(group('Κατάσταση'))
				.getAllByRole('checkbox')
				.map((box) => words(box))
		).toEqual([
			'Δεν τα δέχτηκε η ΑΑΔΕ',
			'Περιμένουν διαβίβαση',
			'Πληρωμή με κάρτα σε εξέλιξη',
			'Ακυρώθηκαν με πιστωτικό',
			'Δεν εκδόθηκαν'
		]);
		expect(dialog).toHaveTextContent('Χωρίς επιλογή φαίνονται όλα, εκτός από όσα δεν εκδόθηκαν.');
		expect(within(dialog).queryByTestId('till-documents-filters-office')).toBeNull();
		// The list's own count while nothing changed (no read of its own).
		expect(words(within(dialog).getByTestId('till-documents-filters-apply'))).toBe(
			'Εμφάνιση 13 παραστατικών'
		);
		expect(counts(calls)).toHaveLength(0);

		await user().click(within(group('Πληρωμή')).getByRole('checkbox', { name: 'Κάρτα' }));
		await user().click(
			within(group('Κατάσταση')).getByRole('checkbox', { name: 'Δεν τα δέχτηκε η ΑΑΔΕ' })
		);
		await waitFor(() =>
			expect(words(within(dialog).getByTestId('till-documents-filters-apply'))).toBe(
				'Εμφάνιση 1 παραστατικού'
			)
		);
		expect(counts(calls).at(-1)?.search).toEqual({
			pageByCursor: 'true',
			limit: '1',
			states: 'REJECTED',
			paymentMethods: 'pos'
		});
		// Nothing applies before «Εμφάνιση».
		expect(reads(calls)).toHaveLength(1);
		await user().click(within(dialog).getByTestId('till-documents-filters-apply'));
		await waitFor(() => expect(screen.queryByTestId('till-documents-filters')).toBeNull());
		await waitFor(() =>
			expect(days().map((day) => day.rows.map((row) => row[2]))).toEqual([['ΑΠΥ-Α 125 · Κάρτα']])
		);
		expect(reads(calls).at(-1)?.search).toEqual({
			pageByCursor: 'true',
			limit: '25',
			states: 'REJECTED',
			paymentMethods: 'pos'
		});
		const button = screen.getByTestId('till-documents-filters-open');
		expect(words(button)).toBe('Φίλτρα 2');
		expect(button).toHaveAccessibleName('Φίλτρα, 2 ενεργά φίλτρα');
	});

	it('🔴 D-W64-12: the window’s «×» forgets the draft; «Καθαρισμός» empties it; no filter and nothing found offers «Καθαρισμός φίλτρων»', async () => {
		const { calls } = open();
		await settled('list');
		await user().click(screen.getByTestId('till-documents-filters-open'));
		let dialog = await screen.findByTestId('till-documents-filters');
		await user().click(within(dialog).getByRole('checkbox', { name: 'Τιμολόγια' }));
		await user().click(within(dialog).getByTestId('till-documents-filters-close'));
		await waitFor(() => expect(screen.queryByTestId('till-documents-filters')).toBeNull());
		expect(words(screen.getByTestId('till-documents-filters-open'))).toBe('Φίλτρα');
		expect(reads(calls)).toHaveLength(1);

		await user().click(screen.getByTestId('till-documents-filters-open'));
		dialog = await screen.findByTestId('till-documents-filters');
		expect(within(dialog).getByRole('checkbox', { name: 'Τιμολόγια' })).toHaveAttribute(
			'aria-checked',
			'false'
		);
		await user().click(within(dialog).getByRole('checkbox', { name: 'Πιστωτικά' }));
		// Rewritten by D-W64-1H: «Επιταγή» is no row of «Πληρωμή» any more; no credit note was paid by card.
		await user().click(within(dialog).getByRole('checkbox', { name: 'Κάρτα' }));
		await waitFor(() =>
			expect(words(within(dialog).getByTestId('till-documents-filters-apply'))).toBe(
				'Κανένα παραστατικό'
			)
		);
		await user().click(within(dialog).getByTestId('till-documents-filters-apply'));
		await settled('none');
		expect(screen.getByTestId('till-documents-none')).toHaveTextContent(
			'Κανένα παραστατικό με αυτά τα φίλτρα.'
		);
		await user().click(screen.getByTestId('till-documents-clear-all'));
		await settled('list');
		expect(words(screen.getByTestId('till-documents-filters-open'))).toBe('Φίλτρα');

		await user().click(screen.getByTestId('till-documents-filters-open'));
		dialog = await screen.findByTestId('till-documents-filters');
		await user().click(within(dialog).getByRole('checkbox', { name: 'Μετρητά' }));
		await user().click(within(dialog).getByTestId('till-documents-filters-clear'));
		expect(within(dialog).getByRole('checkbox', { name: 'Μετρητά' })).toHaveAttribute(
			'aria-checked',
			'false'
		);
	});

	it('🔴 D-W64-12 (`m-multi.png`): two offices — each row names its office; «Ιατρείο» offers «Όλα τα ιατρεία» and each office, one at a time, asked as `officeIds`', async () => {
		const { calls } = open({ offices: OFFICES });
		await settled('list');
		// Rewritten by D-W64-1F (card w64-w1b): the card's device after the way, the office last (`docs.js` `row`).
		expect(days()[0].rows[0][2]).toBe('ΑΠΥ-Α 129 · Κάρτα · iPhone 15 · Κηφισίας 120');
		expect(days()[0].rows[3][2]).toBe('ΑΠΥ-Α 126 · IRIS · Πατησίων 45');
		await user().click(screen.getByTestId('till-documents-filters-open'));
		const dialog = await screen.findByTestId('till-documents-filters');
		const offices = within(dialog).getByTestId('till-documents-filters-office');
		expect(
			within(offices)
				.getAllByRole('radio')
				.map((radio) => words(radio))
		).toEqual(['Όλα τα ιατρεία', 'Κηφισίας 120 115 26 Αθήνα', 'Πατησίων 45 104 34 Αθήνα']);
		await user().click(within(offices).getByRole('radio', { name: /Πατησίων 45/u }));
		await user().click(within(dialog).getByTestId('till-documents-filters-apply'));
		await waitFor(() => expect(reads(calls).at(-1)?.search.officeIds).toBe(B));
		await waitFor(() =>
			expect(days().flatMap((day) => day.rows.map((row) => row[2]))).toEqual([
				'ΑΠΥ-Α 126 · IRIS · Πατησίων 45',
				'ΑΠΥ-Α 123 · Κάρτα · Πατησίων 45',
				'ΑΠΥ-Α 117 · Κάρτα · Πατησίων 45'
			])
		);
		expect(words(screen.getByTestId('till-documents-filters-open'))).toBe('Φίλτρα 1');
	});

	it('🔴 D-W64-12 (`m-canc.png`): «Δεν εκδόθηκαν» alone — the card that did not pass, its amount struck through', async () => {
		open();
		await settled('list');
		await user().click(screen.getByTestId('till-documents-filters-open'));
		const dialog = await screen.findByTestId('till-documents-filters');
		await user().click(within(dialog).getByRole('checkbox', { name: 'Δεν εκδόθηκαν' }));
		await user().click(within(dialog).getByTestId('till-documents-filters-apply'));
		await waitFor(() =>
			expect(days().flatMap((day) => day.rows)).toEqual([
				['09:30', 'Ιδιώτης', 'ΑΠΥ-Α 118 · Κάρτα', 'Δεν εκδόθηκε: η κάρτα δεν πέρασε', '45,00 €']
			])
		);
		expect(screen.getByTestId('till-documents-row')).toHaveAttribute('data-look', 'struck');
	});

	it('🔴 D-W64-1H (`docs.js` `PAYS`, the application’s «Πληρωμή»): «IRIS» is ONE row for IRIS on the spot and from afar — asked as `iris,iris-remote`, both kept, «Φίλτρα 1»; no row for a way of the contract’s beyond the four', async () => {
		const { calls } = open({
			docs: [
				DOCS[2],
				DOCS[3],
				{
					n: 116,
					at: '2026-11-14T07:00:00.000Z',
					customer: null,
					series: 'ΑΠΥ-Α',
					number: 116,
					method: 'iris-remote',
					total: 3000
				}
			]
		});
		await settled('list');
		await user().click(screen.getByTestId('till-documents-filters-open'));
		const dialog = await screen.findByTestId('till-documents-filters');
		const payment = within(dialog).getByRole('group', { name: 'Πληρωμή' });
		for (const name of ['IRIS από απόσταση', 'Web banking', 'Επιταγή', 'Επί πιστώσει']) {
			expect(within(payment).queryByRole('checkbox', { name })).toBeNull();
		}
		await user().click(within(payment).getByRole('checkbox', { name: 'IRIS' }));
		await waitFor(() =>
			expect(counts(calls).at(-1)?.search.paymentMethods).toBe('iris,iris-remote')
		);
		await waitFor(() =>
			expect(words(within(dialog).getByTestId('till-documents-filters-apply'))).toBe(
				'Εμφάνιση 2 παραστατικών'
			)
		);
		await user().click(within(dialog).getByTestId('till-documents-filters-apply'));
		await waitFor(() =>
			expect(days().flatMap((day) => day.rows.map((row) => row[2]))).toEqual([
				'ΑΠΥ-Α 126 · IRIS',
				'ΑΠΥ-Α 116 · IRIS από απόσταση'
			])
		);
		expect(reads(calls).at(-1)?.search.paymentMethods).toBe('iris,iris-remote');
		expect(words(screen.getByTestId('till-documents-filters-open'))).toBe('Φίλτρα 1');
	});
});

describe('🔴 D-W64-1E · D-W64-1F · D-W64-1G · what a row tells of the card and of a cancellation (wave 6.4, screen 130, card w64-w1b)', () => {
	it('🔴 D-W64-1E: «Δεν εκδόθηκαν» by the SERVER’s reason alone, never by the way — a card cancelled by hand «Ακυρώθηκε από εσάς», an IRIS that timed out «Δεν εκδόθηκε: η κάρτα δεν πέρασε», cash cancelled by hand «Ακυρώθηκε από εσάς»', async () => {
		open({
			docs: [
				// The device the server names stays the document page's (D-W64-1F: only a card that runs shows it).
				{ ...DOCS[11], cancelReason: 'MANUAL', device: 'Sunmi V3H' },
				{
					n: 116,
					at: '2026-11-13T07:00:00.000Z',
					customer: null,
					series: 'ΑΠΥ-Α',
					number: 116,
					method: 'iris',
					total: 3000,
					status: 'CANCELED',
					state: 'NOT_ISSUED',
					cancelReason: 'PAYMENT_TIMEOUT'
				},
				{
					n: 115,
					at: '2026-11-12T08:20:00.000Z',
					customer: null,
					series: 'ΑΠΥ-Α',
					number: 115,
					method: 'cash',
					total: 4000,
					status: 'CANCELED',
					state: 'NOT_ISSUED',
					cancelReason: 'MANUAL'
				}
			]
		});
		// Every one of them not issued: none shows until asked for (D-W64-12).
		await settled('empty');
		await user().click(screen.getByTestId('till-documents-filters-open'));
		const dialog = await screen.findByTestId('till-documents-filters');
		await user().click(within(dialog).getByRole('checkbox', { name: 'Δεν εκδόθηκαν' }));
		await user().click(within(dialog).getByTestId('till-documents-filters-apply'));
		await waitFor(() =>
			expect(days().flatMap((day) => day.rows)).toEqual([
				['09:30', 'Ιδιώτης', 'ΑΠΥ-Α 118 · Κάρτα', 'Ακυρώθηκε από εσάς', '45,00 €'],
				['09:00', 'Ιδιώτης', 'ΑΠΥ-Α 116 · IRIS', 'Δεν εκδόθηκε: η κάρτα δεν πέρασε', '30,00 €'],
				['10:20', 'Ιδιώτης', 'ΑΠΥ-Α 115 · Μετρητά', 'Ακυρώθηκε από εσάς', '40,00 €']
			])
		);
		expect(screen.getAllByTestId('till-documents-row').map((row) => row.dataset.look)).toEqual([
			'struck',
			'struck',
			'struck'
		]);
	});

	// Rewritten by D-W64-1F (orchestrator's correction 13/12 21:4x, 97 §4.1): the device only while the card runs.
	it('🔴 D-W64-1F · U-65.6: the card’s device after the way only while the card runs — never on an issued or a refused one though the server names it; a name with markup stays words', async () => {
		open({
			docs: [
				DOCS[0],
				{
					...DOCS[0],
					n: 130,
					number: 130,
					at: '2026-11-14T10:25:00.000Z',
					device: '<img src=x onerror=alert(1)>'
				},
				{ ...DOCS[1], device: 'Sunmi V3H' },
				DOCS[2],
				{ ...DOCS[4], device: 'Sunmi V3H' }
			]
		});
		await settled('list');
		expect(days()[0].rows.map((row) => row[2])).toEqual([
			'ΑΠΥ-Α 129 · Κάρτα · iPhone 15',
			'ΑΠΥ-Α 130 · Κάρτα · <img src=x onerror=alert(1)>',
			'ΑΠΥ-Α 128 · Κάρτα',
			'ΑΠΥ-Α 127 · Μετρητά',
			'ΑΠΥ-Α 125 · Κάρτα'
		]);
		expect(page().textContent).not.toContain('Sunmi');
		expect(page().querySelector('img, script')).toBeNull();
	});

	it('🔴 D-W64-1G (negative): a refused one reads «Δεν τη δέχτηκε η ΑΑΔΕ» alone — the provider’s words are screen 134’s, never the row’s', async () => {
		open({ docs: [{ ...DOCS[4], reason: 'Λείπει ο Τ.Κ. του πελάτη' }] });
		await settled('list');
		expect(days()[0].rows).toEqual([
			['10:40', 'Ελένη Σταύρου', 'ΑΠΥ-Α 125 · Κάρτα', 'Δεν τη δέχτηκε η ΑΑΔΕ', '40,00 €']
		]);
		expect(page().textContent).not.toContain('Τ.Κ.');
	});
});

/*
 * 🔴 w64-w7e · D-W64-7E (`97` §4.7, after 136's live check): a row of a card payment that has not closed says where it
 * stands, by the same map as 131 / 135 / 96 — a `MANUAL_REVIEW` is support's, never «σε εξέλιξη». The filter «Κατάσταση»
 * keeps its ONE row for all three (the server's `CARD_IN_PROGRESS`).
 */
describe('🔴 w64-w7e · D-W64-7E · 130: the row of a card payment by where it stands', () => {
	const card = (n: number, at: string, status: string, extra: Partial<Doc> = {}): Doc => ({
		n,
		at,
		customer: null,
		series: 'ΑΠΥ-Α',
		number: n,
		method: 'pos',
		total: 4000,
		status,
		state: 'NOT_ISSUED',
		device: 'Τερματικό ρεσεψιόν',
		...extra
	});

	it('🔴 w64-w7e · D-W64-7E: on the terminal «Πληρωμή με κάρτα σε εξέλιξη», nobody knows «Δεν ξέρουμε αν πέρασε η κάρτα», with support «Η πληρωμή πέρασε στην υποστήριξη», a credit note’s «Η επιστροφή πέρασε στην υποστήριξη»; the filter’s row unchanged', async () => {
		open({
			docs: [
				card(140, '2026-11-14T10:31:00.000Z', 'PAYMENT_PENDING'),
				card(141, '2026-11-14T10:20:00.000Z', 'PAYMENT_UNCERTAIN'),
				card(8, '2026-11-14T10:10:00.000Z', 'PAYMENT_MANUAL_REVIEW'),
				card(4, '2026-11-14T10:00:00.000Z', 'PAYMENT_MANUAL_REVIEW', {
					series: 'ΠΣΛ-Α',
					kind: 'CREDIT',
					creditOf: { abbreviation: 'ΑΠΥ-Α', number: 128 }
				})
			]
		});
		await settled('list');
		expect(
			screen
				.getAllByTestId('till-documents-row')
				.map((row) => [
					words(row.querySelector('[data-slot="till-documents-row-line"]')).split(' · ')[0],
					words(row.querySelector('[data-slot="till-documents-row-note"]'))
				])
		).toEqual([
			['ΑΠΥ-Α 140', 'Πληρωμή με κάρτα σε εξέλιξη'],
			['ΑΠΥ-Α 141', 'Δεν ξέρουμε αν πέρασε η κάρτα'],
			['ΑΠΥ-Α 8', 'Η πληρωμή πέρασε στην υποστήριξη'],
			['ΠΣΛ-Α 4', 'Η επιστροφή πέρασε στην υποστήριξη']
		]);
		expect(page()).not.toHaveTextContent('Δηλώστε');
		await user().click(screen.getByTestId('till-documents-filters-open'));
		const dialog = await screen.findByTestId('till-documents-filters');
		expect(
			within(within(dialog).getByRole('group', { name: 'Κατάσταση' }))
				.getAllByRole('checkbox')
				.map((box) => words(box))
		).toContain('Πληρωμή με κάρτα σε εξέλιξη');
		expect(dialog).not.toHaveTextContent(/υποστήριξη|Δεν ξέρουμε/u);
	});
});

describe('🔴 D-W64-1D · «Περίοδος» (wave 6.4, screen 130, `m-psheet.png`, `w-1440-week.png`, `m-range.png`)', () => {
	it('🔴 D-W64-1D · D-W64-14: «Αυτή την εβδομάδα» asks Monday 9 … Saturday 14 (Greek days) and shows the period’s total — what it took in, how many, the credit notes apart; «Σήμερα» shows none', async () => {
		const { calls } = open();
		await settled('list');
		await user().click(screen.getByTestId('till-documents-period-open'));
		const dialog = await screen.findByTestId('till-documents-period');
		expect(
			within(dialog)
				.getAllByRole('radio')
				.map((radio) => words(radio))
		).toEqual([
			'Όλες οι ημέρες',
			'Σήμερα',
			'Αυτή την εβδομάδα',
			'Αυτόν τον μήνα',
			'Φέτος',
			'Από - έως'
		]);
		await user().click(within(dialog).getByRole('radio', { name: 'Αυτή την εβδομάδα' }));
		await waitFor(() => expect(screen.queryByTestId('till-documents-period')).toBeNull());
		await waitFor(() =>
			expect(reads(calls).at(-1)?.search).toEqual({
				pageByCursor: 'true',
				limit: '25',
				issueDateFrom: '2026-11-09',
				issueDateTo: '2026-11-14'
			})
		);
		const band = await screen.findByTestId('till-documents-band');
		expect(words(band)).toBe(
			// Taken in: every issued receipt and invoice of the week (720); the credit note apart (D-W64-14).
			// Rewritten by w64-w8b Ε4: the credit notes with the minus sign (U+2212; before: the hyphen).
			'Αυτή την εβδομάδα · 9–14 Νοεμβρίου 720,00 € 13 παραστατικά · πιστωτικά −60,00 €'
		);
		expect(words(screen.getByTestId('till-documents-period-open'))).toBe('Αυτή την εβδομάδα');
		expect(screen.getByTestId('till-documents-period-open')).toHaveAttribute('data-chosen', 'week');

		await user().click(screen.getByTestId('till-documents-period-open'));
		await user().click(
			within(await screen.findByTestId('till-documents-period')).getByRole('radio', {
				name: 'Σήμερα'
			})
		);
		await waitFor(() => expect(reads(calls).at(-1)?.search.issueDateFrom).toBe('2026-11-14'));
		await waitFor(() => expect(days()).toHaveLength(1));
		expect(screen.queryByTestId('till-documents-band')).toBeNull();
	});

	it('🔴 D-W64-14 (negative): a period with a filter or a search shows no band (the days say it)', async () => {
		open();
		await settled('list');
		await user().click(screen.getByTestId('till-documents-period-open'));
		await user().click(
			within(await screen.findByTestId('till-documents-period')).getByRole('radio', {
				name: 'Αυτόν τον μήνα'
			})
		);
		await screen.findByTestId('till-documents-band');
		await user().type(screen.getByTestId('till-documents-search'), 'Καρρά');
		await waitFor(() => expect(screen.queryByTestId('till-documents-band')).toBeNull());
	});

	it('🔴 D-W64-1D: «Από - έως» waits for its two days and «Εμφάνιση», in their order; the chip then says the days', async () => {
		const { calls } = open();
		await settled('list');
		await user().click(screen.getByTestId('till-documents-period-open'));
		const dialog = await screen.findByTestId('till-documents-period');
		await user().click(within(dialog).getByRole('radio', { name: 'Από - έως' }));
		expect(screen.getByTestId('till-documents-period')).toBeInTheDocument();
		const [from, to] = within(screen.getByTestId('till-documents-range')).getAllByLabelText(
			/Από|Έως/u
		) as HTMLInputElement[];
		await fireEvent.input(from, { target: { value: '2026-11-13' } });
		await fireEvent.input(to, { target: { value: '2026-11-12' } });
		expect(reads(calls)).toHaveLength(1);
		await user().click(screen.getByTestId('till-documents-period-show'));
		await waitFor(() => expect(screen.queryByTestId('till-documents-period')).toBeNull());
		await waitFor(() =>
			expect(reads(calls).at(-1)?.search).toMatchObject({
				issueDateFrom: '2026-11-12',
				issueDateTo: '2026-11-13'
			})
		);
		expect(words(screen.getByTestId('till-documents-period-open'))).toBe('12–13 Νοεμβρίου');
		expect(words(await screen.findByTestId('till-documents-band'))).toContain('12–13 Νοεμβρίου');
	});
});

describe('🔴 D-W64-86 · «Αναφορές» of the period (wave 6.4, card w64-w8, screen 137)', () => {
	it('🔴 D-W64-86 (`docs.js` `band` `.more`): the period’s total has «Αναφορές» — 137 on the same period and days, one step on, the list kept so 137’s «‹» comes back to «Παραστατικά»; none for «Σήμερα»', async () => {
		const opened = vi.fn();
		const { client } = open({ onReports: opened });
		await settled('list');
		expect(screen.queryByTestId('till-documents-band-reports')).toBeNull();
		await user().click(screen.getByTestId('till-documents-period-open'));
		await user().click(
			within(await screen.findByTestId('till-documents-period')).getByRole('radio', {
				name: 'Αυτή την εβδομάδα'
			})
		);
		const link = await screen.findByTestId('till-documents-band-reports');
		expect(link).toHaveTextContent('Αναφορές');
		expect(link).toHaveAttribute(
			'href',
			'/doctor/till-reports?period=week&from=2026-11-09&to=2026-11-14'
		);
		await fireEvent.click(link, { metaKey: true });
		expect(opened).not.toHaveBeenCalled();
		await fireEvent.click(link);
		expect(opened).toHaveBeenCalledWith(
			'/doctor/till-reports?period=week&from=2026-11-09&to=2026-11-14'
		);
		expect(
			client.getQueryData(['till', 'documents-memory']) as { back: boolean; period: string }
		).toMatchObject({ back: true, period: 'week' });
		await user().click(screen.getByTestId('till-documents-period-open'));
		await user().click(
			within(await screen.findByTestId('till-documents-period')).getByRole('radio', {
				name: 'Σήμερα'
			})
		);
		await waitFor(() => expect(screen.queryByTestId('till-documents-band')).toBeNull());
		expect(screen.queryByTestId('till-documents-band-reports')).toBeNull();
	});

	it('🔴 D-W64-86 (negative): beside a document (the list of 131, no way to it) the total has no «Αναφορές»', async () => {
		open();
		await settled('list');
		await user().click(screen.getByTestId('till-documents-period-open'));
		await user().click(
			within(await screen.findByTestId('till-documents-period')).getByRole('radio', {
				name: 'Αυτόν τον μήνα'
			})
		);
		await screen.findByTestId('till-documents-band');
		expect(screen.queryByTestId('till-documents-band-reports')).toBeNull();
	});
});

describe('🔴 D-W64-15 · the pages (wave 6.4, screen 130)', () => {
	it('🔴 D-W64-15: the older ones as the end nears — the next page by the cursor the first named, each row once; «Τα παλαιότερα φορτώνουν καθώς κυλάτε.» while there are more', async () => {
		const many: Doc[] = Array.from({ length: 30 }, (_, index) => ({
			n: 500 + index,
			at: new Date(Date.parse('2026-11-14T10:00:00.000Z') - index * 3_600_000).toISOString(),
			customer: null,
			series: 'ΑΠΥ-Α',
			number: 500 - index,
			method: 'cash',
			total: 1000
		}));
		const { calls } = open({ docs: many });
		await settled('list');
		expect(screen.getAllByTestId('till-documents-row')).toHaveLength(25);
		expect(screen.getByTestId('till-documents-more')).toHaveTextContent(
			'Τα παλαιότερα φορτώνουν καθώς κυλάτε.'
		);
		const end = observed.at(-1);
		end?.callback(
			[{ isIntersecting: true } as IntersectionObserverEntry],
			{} as IntersectionObserver
		);
		await waitFor(() => expect(screen.getAllByTestId('till-documents-row')).toHaveLength(30));
		expect(reads(calls).map((call) => call.search.cursor ?? null)).toEqual([null, '25']);
		expect(screen.queryByTestId('till-documents-more')).toBeNull();
	});
});

describe('the empty and the failed list (wave 6.4, screen 130, `m-empty.png`)', () => {
	it('🔴 D-W64-11: no document yet — «Δεν έχετε κόψει παραστατικό ακόμη» and what goes here; no band, no «Καθαρισμός φίλτρων»', async () => {
		open({ docs: [] });
		await settled('empty');
		const empty = screen.getByTestId('till-documents-empty');
		expect(empty).toHaveTextContent('Δεν έχετε κόψει παραστατικό ακόμη');
		expect(empty).toHaveTextContent(
			'Κάθε απόδειξη, τιμολόγιο και πιστωτικό που κόβετε μπαίνει εδώ, με την κατάστασή του στην ΑΑΔΕ.'
		);
		expect(screen.queryByTestId('till-documents-clear-all')).toBeNull();
	});

	it('a read that failed says so with «Δοκιμάστε ξανά»; a refusal of the session ends it once', async () => {
		const { calls, expire } = open({ status: 500 });
		await settled('failed');
		expect(screen.getByTestId('till-documents-error')).toBeInTheDocument();
		await user().click(screen.getByTestId('till-documents-retry'));
		await waitFor(() => expect(reads(calls).length).toBeGreaterThan(1));
		expect(expire).not.toHaveBeenCalled();
		cleanup();
		const refused = open({ status: 401 });
		await waitFor(() => expect(refused.expire).toHaveBeenCalledTimes(1));
	});
});

describe('🔴 D-W64-17 · U-245.7 · the three kinds of doctor (wave 6.4, screen 130)', () => {
	// 🔴 D-W64-17 · D-W64-K1 · U-324: the rule lives in the SERVER — the page writes the name it is given (a doctor of the
	// till alone is never told a patient: «Ιδιώτης» or the business) and reads nothing of the marketplace. Α (the
	// marketplace alone) never reaches `/doctor/till` (the frame's «D-W61-B5 (negative)»), so never this page.
	it.each([
		['Β: the till alone', 'payments', 'ACTIVE', ['Ιδιώτης', 'Φαρμακευτική Αττικής Α.Ε.'], false],
		[
			'Γ: both licences',
			'doctor',
			'ACTIVE',
			['Βασιλική Θεοδώρου', 'Φαρμακευτική Αττικής Α.Ε.'],
			false
		],
		['Δ: the till ended', 'payments', 'EXPIRED', ['Ιδιώτης', 'Φαρμακευτική Αττικής Α.Ε.'], true]
	] as const)('🔴 D-W64-17 (table) · %s', async (_, kind, till, names, ended) => {
		const patient = kind === 'doctor' ? 'Βασιλική Θεοδώρου' : null;
		const { calls } = open({
			kind,
			till,
			docs: [{ ...DOCS[1], customer: patient }, DOCS[5]]
		});
		await settled('list');
		expect(days()[0].rows.map((row) => row[1])).toEqual(names);
		expect(calls.every((call) => call.path === PATH && call.method === 'GET')).toBe(true);
		const notice = screen.queryByTestId('till-documents-expired');
		if (!ended) {
			expect(notice).toBeNull();
			return;
		}
		// U-245.7 (`m-expired.png`): every document, the page's notice — no way on in it.
		expect(notice).toHaveTextContent('Η άδεια ταμείου έληξε στις 31 Οκτωβρίου 2026');
		expect(notice).toHaveTextContent(
			'Βλέπετε, τυπώνετε και κατεβάζετε τα παραστατικά σας. Νέα παραστατικά, πιστωτικά και διορθώσεις δεν γίνονται.'
		);
		expect(notice?.querySelector('a, button')).toBeNull();
	});

	it('U-169 · U-65.6 (negative): no tax number reaches the page, not even masked; a name with markup stays words', async () => {
		open({
			docs: [{ ...DOCS[5], customer: '<img src=x onerror=alert(1)>Φαρμακευτική' }]
		});
		await settled('list');
		expect(page().textContent).not.toMatch(/0152|•/u);
		expect(page().querySelector('img, script')).toBeNull();
		expect(screen.getByText('<img src=x onerror=alert(1)>Φαρμακευτική')).toBeInTheDocument();
	});
});
