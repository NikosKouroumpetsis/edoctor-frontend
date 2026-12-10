import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import Harness from '$modules/till/ui/settings/page/till-settings.harness.svelte';

/*
 * Wave 6.1 · screen 102 «Σειρές παραστατικών» (U-251, U-258; D-W61-59 … 5F): the fourth section of «Ρυθμίσεις ταμείου»,
 * the first of its second group, inside its page. The server stubbed at `fetch` (the contract's envelopes, `w61-b5`
 * «Σχήματα» and «Κωδικοί άρνησης»), its state kept here so a write changes what is read next; made-up offices and series.
 */

const PIRAEUS = '0199c000-0000-7000-8000-000000000101';
const ATHENS = '0199c000-0000-7000-8000-000000000102';
const GLYFADA = '0199c000-0000-7000-8000-000000000103';
const SERIES_PATH = '/erp-document-series/document-series';

const PLACES: TillOfficePlace[] = [
	{
		id: PIRAEUS,
		title: 'Λεωφ. Κηφισίας 120',
		town: '115 26 Αθήνα',
		address: 'Λεωφ. Κηφισίας 120, 115 26 Αθήνα'
	},
	{ id: ATHENS, title: 'Πατησίων 45', town: '106 81 Αθήνα', address: 'Πατησίων 45, 106 81 Αθήνα' },
	{
		id: GLYFADA,
		title: 'Ηρώων Πολυτεχνείου 8',
		town: '185 36 Πειραιάς',
		address: 'Ηρώων Πολυτεχνείου 8, 185 36 Πειραιάς'
	}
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

let serial = 0;
/** A made-up series of the contract's shape; the six defaults' words (`bootstrap-defaults.ts`). */
const KINDS = {
	apy: ['11.2', 'Απόδειξη παροχής υπηρεσιών', { isRetail: true }],
	alp: ['11.1', 'Απόδειξη λιανικής πώλησης', { isRetail: true }],
	tpy: ['2.1', 'Τιμολόγιο παροχής υπηρεσιών', { isInvoice: true }],
	tip: ['1.1', 'Τιμολόγιο πώλησης', { isInvoice: true }],
	psl: ['11.4', 'Πιστωτικό στοιχείο λιανικής', { isRetail: true, isCredit: true }],
	ptms: ['5.2', 'Πιστωτικό τιμολόγιο', { isInvoice: true, isCredit: true }]
} as const;
function seriesRow(
	kind: keyof typeof KINDS,
	code: string,
	extra: Record<string, unknown> = {}
): Record<string, unknown> {
	serial += 1;
	const [myDataType, description, flags] = KINDS[kind];
	return {
		id: `0199c000-0000-7000-8000-${String(200 + serial).padStart(12, '0')}`,
		financialBranchId: PIRAEUS,
		series: code,
		abbreviation: code,
		description,
		startNumber: 1,
		myDataType,
		type: 'retail-sale',
		isCredit: false,
		isSale: true,
		isRetail: false,
		isInvoice: false,
		isCorrelated: false,
		isTaxFee: false,
		createdAt: `2026-11-01T10:00:${String(serial % 60).padStart(2, '0')}.000Z`,
		updatedAt: '2026-11-27T10:00:00.000Z',
		isDefault: true,
		isStart: kind === 'apy',
		nextNumber: 1,
		busy: false,
		archivedAt: null,
		lastDocument: null,
		...flags,
		...extra
	};
}
const CODES: Record<keyof typeof KINDS, string> = {
	apy: 'ΑΠΥ',
	alp: 'ΑΛΠ',
	tpy: 'ΤΠΥ',
	tip: 'ΤΙΠ',
	psl: 'ΠΣΛ',
	ptms: 'ΠΤΜΣ'
};
/** The six basic series of an office with their letter («ΑΠΥ-Α» …), the next number of each as given. */
const six = (suffix: string, next: Partial<Record<keyof typeof KINDS, number>> = {}) =>
	(Object.keys(KINDS) as (keyof typeof KINDS)[]).map((kind) =>
		seriesRow(kind, `${CODES[kind]}-${suffix}`, { nextNumber: next[kind] ?? 1 })
	);

type Reply = { status: number; body: unknown };
type Server = {
	branches?: unknown[];
	active?: Record<string, Record<string, unknown>[]>;
	archived?: Record<string, Record<string, unknown>[]>;
	start?: Reply;
	restore?: Reply;
	bootstrap?: Reply;
	listRead?: Reply;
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

/** The server of the page: its reads from the state kept here, its writes as the spec says; every call kept. */
function serve(server: Server) {
	const calls: Call[] = [];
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
			if (path === '/erp-issuer/branches') reply = ok(server.branches ?? []);
			if (path === SERIES_PATH && method === 'GET') {
				const office = search.financialBranchId;
				reply =
					server.listRead ??
					ok(
						search.archived === 'true'
							? (server.archived?.[office] ?? [])
							: (server.active?.[office] ?? [])
					);
			}
			if (path.endsWith('/start') && method === 'POST' && server.start) reply = server.start;
			if (path.endsWith('/restore') && method === 'POST' && server.restore) reply = server.restore;
			if (path === `${SERIES_PATH}/bootstrap-defaults` && server.bootstrap) {
				reply = server.bootstrap;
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
	seriesOffice = null,
	section = 'series'
}: {
	server?: Server;
	wide?: boolean;
	till?: 'ACTIVE' | 'EXPIRED';
	places?: TillOfficePlace[] | null;
	seriesOffice?: string | null;
	section?: 'series' | null;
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
		props: { client, session, standing, toasts, section, places, seriesOffice, onWrite }
	});
	return { calls, toasts, onWrite, expire };
}

const user = () => userEvent.setup({ delay: null });
const words = (element: Element) => element.textContent?.replace(/\s+/gu, ' ').trim();
const page = () => screen.getByTestId('till-series');
const listed = async () =>
	waitFor(() => expect(page()).toHaveAttribute('data-view', 'list'), { timeout: 2000 });
const writes = (calls: Call[]) => calls.filter((call) => call.method !== 'GET');
const reads = (calls: Call[], archived: boolean) =>
	calls.filter(
		(call) =>
			call.method === 'GET' &&
			call.path === SERIES_PATH &&
			(call.search.archived === 'true') === archived
	);

/**
 * The rows of a group, each as its words (code, each tag, description, line; the tags are pills of their own). D-W62-95
 * (card w62-w9): the code is the shared `CodeChip` now (the sale's series window shows it too).
 */
const groupRows = (group: string) =>
	within(screen.getByTestId(`till-series-list-${group}`))
		.getAllByRole('listitem')
		.map((row) =>
			[
				'[data-slot="code-chip"]',
				'[data-slot="till-series-tag"]',
				'[data-slot="till-series-words"]',
				'[data-slot="till-series-line"]'
			]
				.flatMap((slot) => [...row.querySelectorAll(slot)].map(words))
				.join(' ')
		);

afterEach(() => {
	vi.unstubAllGlobals();
	serial = 0;
});

/** The doctor of three offices (`demo-doctor-three-offices`): the seat with its series, a second with six, a third without a till. */
function threeOffices(extra: Partial<Server> = {}): Server {
	return {
		branches: [branchRow(PIRAEUS, 0), branchRow(ATHENS, 1)],
		active: {
			[PIRAEUS]: six('Α', { apy: 129, tpy: 15, psl: 3 }),
			[ATHENS]: six('Β', { apy: 41, tpy: 2 })
		},
		archived: {
			[PIRAEUS]: [
				seriesRow('apy', 'ΑΠΥ-2025', {
					isDefault: false,
					isStart: false,
					archivedAt: '2026-01-02T10:00:00.000Z',
					lastDocument: { kind: 'receipt', issuedAt: '2025-12-30T10:00:00.000Z' }
				}),
				seriesRow('tpy', 'ΤΠΥ-2025', {
					isDefault: false,
					isStart: false,
					archivedAt: '2026-01-01T10:00:00.000Z',
					lastDocument: { kind: 'invoice', issuedAt: '2025-12-12T10:00:00.000Z' }
				})
			]
		},
		...extra
	};
}

describe('«Σειρές παραστατικών» — the page (wave 6.1 · screen 102, D-W61-59 … 5D)', () => {
	it('🔴 D-W61-59 · D-W61-5D (`102-series/shots/m-multi.png`): below 950 a page of its own — «‹» to the list, the title, its line for two offices or more, the box «Ιατρείο» with the seat, «Η «Νέα απόδειξη» ανοίγει με ΑΠΥ-Α · …», three groups from the server’s fields with their words, each row its code, words and «Επόμενος αριθμός ν», the closing line', async () => {
		open({ server: threeOffices() });
		await listed();
		expect(screen.getByTestId('till-series-back')).toHaveAttribute('href', '/doctor/till-settings');
		expect(screen.getByTestId('till-series-back')).toHaveClass('split:hidden');
		expect(within(page()).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Σειρές παραστατικών'
		);
		expect(screen.getByTestId('till-series-lead')).toHaveTextContent(
			'Κάθε ιατρείο έχει τις δικές του σειρές. Εδώ ορίζετε και ποια μπαίνει μόνη της σε κάθε νέα απόδειξη.'
		);
		expect(words(screen.getByTestId('till-series-office'))).toBe('Ιατρείο Λεωφ. Κηφισίας 120');
		expect(page()).toHaveAttribute('data-office', PIRAEUS);
		expect(words(screen.getByTestId('till-series-start'))).toBe(
			'Η «Νέα απόδειξη» ανοίγει με ΑΠΥ-Α · Απόδειξη παροχής υπηρεσιών'
		);
		expect(screen.getByTestId('till-series-start')).toHaveAttribute('aria-haspopup', 'dialog');
		expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => words(heading))).toEqual([
			'Αποδείξεις',
			'Τιμολόγια',
			'Πιστωτικά'
		]);
		expect(page()).toHaveTextContent('Για ιδιώτες.');
		expect(page()).toHaveTextContent('Για επιχειρήσεις και επαγγελματίες.');
		expect(page()).toHaveTextContent('Ακυρώνουν μια απόδειξη ή ένα τιμολόγιο.');
		expect(groupRows('receipts')).toEqual([
			'ΑΠΥ-Α Ανοίγει πρώτη Απόδειξη παροχής υπηρεσιών Επόμενος αριθμός 129',
			'ΑΛΠ-Α Απόδειξη λιανικής πώλησης Επόμενος αριθμός 1'
		]);
		expect(groupRows('invoices')).toEqual([
			'ΤΠΥ-Α Τιμολόγιο παροχής υπηρεσιών Επόμενος αριθμός 15',
			'ΤΙΠ-Α Τιμολόγιο πώλησης Επόμενος αριθμός 1'
		]);
		expect(groupRows('credits')).toEqual([
			'ΠΣΛ-Α Πιστωτικό στοιχείο λιανικής Επόμενος αριθμός 3',
			'ΠΤΜΣ-Α Πιστωτικό τιμολόγιο Επόμενος αριθμός 1'
		]);
		expect(screen.getByTestId('till-series-foot')).toHaveTextContent(
			'Με μία σειρά ανά είδος δεν χρειάζεται να διαλέξετε τίποτα. Αν φτιάξετε δεύτερη του ίδιου είδους, ορίζετε ποια είναι η προεπιλογή του ιατρείου.'
		);
		// 🔴 D-W61-5B: one series per kind — no «Προεπιλογή» anywhere.
		expect(page()).not.toHaveTextContent('Προεπιλογή');
		// Rewrites «and «Νέα σειρά» comes with screen 103» (D-W61-5B ⇒ D-W61-6A, card w61-w6): «+ Νέα σειρά», dark, under
		// the groups — the page of a new series for the office shown.
		const add = screen.getByTestId('till-series-new');
		expect(add).toHaveTextContent('Νέα σειρά');
		expect(add).toHaveAttribute('href', `/doctor/till-settings/series/new?office=${PIRAEUS}`);
		expect(add.compareDocumentPosition(screen.getByTestId('till-series-list-credits'))).toBe(
			Node.DOCUMENT_POSITION_PRECEDING
		);
	});

	// Rewrites «🔴 D-W61-5B (negative): the rows of the series are READ ONLY until screen 103» (D-W61-5B ⇒ D-W61-6A, card
	// w61-w6): each row is the link of its series' page, «›» at its end; one link per row, nothing else to press in it.
	it('🔴 D-W61-6A: each row of the series opens its page (screen 103) — the whole row its one link, with «›»', async () => {
		open({ server: threeOffices() });
		await listed();
		for (const group of ['receipts', 'invoices', 'credits']) {
			const list = screen.getByTestId(`till-series-list-${group}`);
			const rows = within(list).getAllByRole('listitem');
			expect(within(list).getAllByRole('link')).toHaveLength(rows.length);
			expect(within(list).queryAllByRole('button')).toEqual([]);
			for (const row of rows) {
				const link = within(row).getByRole('link');
				const id = row.getAttribute('data-testid')?.replace('till-series-row-', '');
				expect(link).toHaveAttribute('href', `/doctor/till-settings/series/${id}`);
				expect(link.querySelector('[data-icon="chevron-forward"]')).not.toBeNull();
			}
		}
	});

	it('🔴 D-W61-5C · U-258.1 (`m-two.png`): two series of one type — «Προεπιλογή» on its default, never on the other; «Ανοίγει πρώτη» on the start series', async () => {
		const server = threeOffices();
		server.active![PIRAEUS].splice(
			1,
			0,
			seriesRow('apy', 'ΑΠΥ-Κ', {
				description: 'Απόδειξη παροχής υπηρεσιών · κατ’ οίκον',
				isDefault: false,
				isStart: false,
				nextNumber: 12,
				createdAt: '2026-11-20T10:00:00.000Z'
			})
		);
		open({ server });
		await listed();
		expect(groupRows('receipts')).toEqual([
			'ΑΠΥ-Α Ανοίγει πρώτη Προεπιλογή Απόδειξη παροχής υπηρεσιών Επόμενος αριθμός 129',
			'ΑΠΥ-Κ Απόδειξη παροχής υπηρεσιών · κατ’ οίκον Επόμενος αριθμός 12',
			'ΑΛΠ-Α Απόδειξη λιανικής πώλησης Επόμενος αριθμός 1'
		]);
		const tags = screen.getAllByText('Προεπιλογή');
		expect(tags).toHaveLength(1);
		expect(tags[0]).toHaveClass('rounded-full', 'bg-chip', 'text-label-md', 'font-semibold');
	});

	it('🔴 D-W61-52 (`m-busy.png`): a series whose number a card payment holds — «Περιμένει μια πληρωμή με κάρτα · επόμενος αριθμός ν», in the strong colour', async () => {
		const server = threeOffices();
		server.active![PIRAEUS][0] = { ...server.active![PIRAEUS][0], busy: true };
		open({ server });
		await listed();
		const row = within(screen.getByTestId('till-series-list-receipts')).getAllByRole('listitem')[0];
		expect(row).toHaveAttribute('data-attention', 'true');
		const line = row.querySelector('[data-slot="till-series-line"]');
		expect(line).toHaveTextContent('Περιμένει μια πληρωμή με κάρτα · επόμενος αριθμός 129');
		expect(line).toHaveClass('text-accent', 'font-medium');
	});

	it('🔴 U-65.6: the server’s words are text — markup in a description or a code is shown as it is', async () => {
		const server = threeOffices();
		server.active![PIRAEUS][0] = {
			...server.active![PIRAEUS][0],
			abbreviation: '<i>Χ</i>',
			description: '<img src=x onerror=alert(1)>'
		};
		open({ server });
		await listed();
		expect(page().querySelector('img')).toBeNull();
		expect(page().querySelector('i')).toBeNull();
		expect(page()).toHaveTextContent('<img src=x onerror=alert(1)>');
	});

	it('🔴 D-W61-59: one office — no box «Ιατρείο», the line of one office', async () => {
		open({
			server: { branches: [branchRow(PIRAEUS, 0)], active: { [PIRAEUS]: six('Α') } },
			places: [PLACES[0]]
		});
		await listed();
		expect(screen.queryByTestId('till-series-office')).toBeNull();
		expect(screen.getByTestId('till-series-lead')).toHaveTextContent(
			'Οι σειρές με τις οποίες αριθμούνται οι αποδείξεις και τα τιμολόγιά σας.'
		);
	});
});

describe('«Ιατρείο» of «Σειρές παραστατικών» (D-W61-5A, D-W61-59)', () => {
	it('🔴 D-W61-5A (`m-pick.png`, screen 89’s): the box opens the window — every office of the doctor’s, the shown one chosen, «έδρα», «χωρίς ταμείο»; another is the section’s address with it, in place of this one', async () => {
		open({ server: threeOffices() });
		await listed();
		await user().click(screen.getByTestId('till-series-office'));
		const dialog = await screen.findByTestId('till-series-offices');
		expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent('Ιατρείο');
		const rows = within(dialog).getAllByRole('radio');
		expect(rows.map(words)).toEqual([
			'Λεωφ. Κηφισίας 120 115 26 Αθήνα · έδρα',
			'Πατησίων 45 106 81 Αθήνα',
			'Ηρώων Πολυτεχνείου 8 185 36 Πειραιάς · χωρίς ταμείο'
		]);
		expect(rows[0]).toHaveAttribute('aria-checked', 'true');
		await user().click(rows[1]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-settings/series?office=${ATHENS}`, {
			replaceState: true,
			keepFocus: true
		});
		expect(dialog).toHaveAttribute('data-state', 'closed');
	});

	it('🔴 D-W61-59: the office the address names is the one shown — its own series read, its own box', async () => {
		const { calls } = open({ server: threeOffices(), seriesOffice: ATHENS });
		await listed();
		expect(page()).toHaveAttribute('data-office', ATHENS);
		expect(words(screen.getByTestId('till-series-office'))).toBe('Ιατρείο Πατησίων 45');
		expect(groupRows('receipts')[0]).toBe(
			'ΑΠΥ-Β Ανοίγει πρώτη Απόδειξη παροχής υπηρεσιών Επόμενος αριθμός 41'
		);
		expect(reads(calls, false).every((call) => call.search.financialBranchId === ATHENS)).toBe(
			true
		);
	});

	it('(negative) U-65.6 · D-W61-59: an office that is not the doctor’s in the address — the first (the seat), and nothing of the other read', async () => {
		const stranger = '0199c000-0000-7000-8000-000000000999';
		const { calls } = open({ server: threeOffices(), seriesOffice: stranger });
		await listed();
		expect(page()).toHaveAttribute('data-office', PIRAEUS);
		expect(calls.some((call) => call.search.financialBranchId === stranger)).toBe(false);
	});

	it('🔴 D-W61-5A (`m-notill.png`): an office without a till — «Αυτό το ιατρείο δεν έχει ταμείο», its line, «Έδρα και ιατρεία»; no series read for it', async () => {
		const { calls } = open({ server: threeOffices(), seriesOffice: GLYFADA });
		await waitFor(() => expect(page()).toHaveAttribute('data-view', 'no-till'));
		const note = screen.getByTestId('till-series-no-till');
		expect(note).toHaveTextContent('Αυτό το ιατρείο δεν έχει ταμείο');
		expect(note).toHaveTextContent(
			'Οι σειρές του φτιάχνονται μόλις του προσθέσετε ταμείο, στο «Έδρα και ιατρεία».'
		);
		expect(screen.getByTestId('till-series-to-offices')).toHaveAttribute(
			'href',
			'/doctor/till-settings/offices'
		);
		expect(screen.getByTestId('till-series-to-offices')).toHaveTextContent('Έδρα και ιατρεία');
		expect(words(screen.getByTestId('till-series-office'))).toBe('Ιατρείο Ηρώων Πολυτεχνείου 8');
		expect(calls.some((call) => call.search.financialBranchId === GLYFADA)).toBe(false);
	});
});

describe('«Η «Νέα απόδειξη» ανοίγει με» (D-W61-53, D-W61-5C)', () => {
	it('🔴 D-W61-5C (`m-start.png`): the window — the question, what it means, every series but the credit ones, the start one chosen; a choice ⇒ `start` with `{}` ⇒ the window closes, the list is read again, «Αποθηκεύτηκε.»', async () => {
		const server = threeOffices();
		const alp = server.active![PIRAEUS][1];
		server.start = ok({ ...alp, isStart: true });
		const { calls, toasts, onWrite } = open({ server });
		await listed();
		await user().click(screen.getByTestId('till-series-start'));
		const dialog = await screen.findByTestId('till-series-start-dialog');
		expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Με ποια σειρά ανοίγει η «Νέα απόδειξη»;'
		);
		expect(screen.getByTestId('till-series-start-dialog-lead')).toHaveTextContent(
			'Ισχύει για αυτό το ιατρείο. Την ώρα της απόδειξης την αλλάζετε με ένα πάτημα, μόνο για εκείνη.'
		);
		const rows = within(dialog).getAllByRole('radio');
		expect(rows.map(words)).toEqual([
			'ΑΠΥ-Α Απόδειξη παροχής υπηρεσιών',
			'ΑΛΠ-Α Απόδειξη λιανικής πώλησης',
			'ΤΠΥ-Α Τιμολόγιο παροχής υπηρεσιών',
			'ΤΙΠ-Α Τιμολόγιο πώλησης'
		]);
		expect(rows[0]).toHaveAttribute('aria-checked', 'true');
		const before = reads(calls, false).length;
		// The server moves the flag: the next read says so.
		server.active![PIRAEUS] = server.active![PIRAEUS].map((row) => ({
			...row,
			isStart: row.id === alp.id
		}));
		await user().click(rows[1]);
		await waitFor(() => expect(toasts.current?.message).toBe('Αποθηκεύτηκε.'));
		expect(writes(calls)).toEqual([
			{ method: 'POST', path: `${SERIES_PATH}/${alp.id}/start`, search: {}, body: {} }
		]);
		expect(dialog).toHaveAttribute('data-state', 'closed');
		expect(reads(calls, false).length).toBeGreaterThan(before);
		expect(onWrite).toHaveBeenCalled();
		await waitFor(() =>
			expect(words(screen.getByTestId('till-series-start'))).toBe(
				'Η «Νέα απόδειξη» ανοίγει με ΑΛΠ-Α · Απόδειξη λιανικής πώλησης'
			)
		);
	});

	it('(negative) the chosen one again changes nothing; «×» closes the window with nothing sent', async () => {
		const { calls } = open({ server: threeOffices() });
		await listed();
		await user().click(screen.getByTestId('till-series-start'));
		const dialog = await screen.findByTestId('till-series-start-dialog');
		await user().click(within(dialog).getAllByRole('radio')[0]);
		expect(dialog).toHaveAttribute('data-state', 'open');
		await user().click(screen.getByTestId('till-series-start-dialog-close'));
		await waitFor(() =>
			expect(
				screen.queryByTestId('till-series-start-dialog')?.getAttribute('data-state') ?? 'closed'
			).toBe('closed')
		);
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W61-53 (`w61-b5` «Κωδικοί άρνησης»): each refusal in the page’s words, in a toast, the list read again — never the server’s words; 401 ends the session', async () => {
		const cases: [Reply, string][] = [
			[
				refused(409, 'Already exist: SERIES_START_TAKEN: raced.', 'EC415'),
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			],
			[
				refused(422, 'Validation Error: SERIES_ARCHIVED: archived.', 'EC422'),
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			],
			[refused(429, 'Too many', 'EC429'), 'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'],
			[
				refused(403, 'Doctor PAYMENTS license must be active before ERP module access.', 'EC403'),
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			]
		];
		for (const [reply, text] of cases) {
			const { toasts } = open({ server: threeOffices({ start: reply }) });
			await listed();
			await user().click(screen.getByTestId('till-series-start'));
			const dialog = await screen.findByTestId('till-series-start-dialog');
			await user().click(within(dialog).getAllByRole('radio')[2]);
			await waitFor(() => expect(toasts.current?.message).toBe(text));
			expect(toasts.current?.message).not.toMatch(/SERIES_|raced|license/u);
			expect(dialog).toHaveAttribute('data-state', 'closed');
			cleanup();
		}
		const { expire } = open({ server: threeOffices({ start: refused(401, 'x', 'EC401') }) });
		await listed();
		await user().click(screen.getByTestId('till-series-start'));
		const dialog = await screen.findByTestId('till-series-start-dialog');
		await user().click(within(dialog).getAllByRole('radio')[2]);
		await waitFor(() => expect(expire).toHaveBeenCalled());
	});
});

describe('«Αρχειοθετημένες (ν)» and «Επαναφορά» (D-W61-54, D-W61-5E)', () => {
	it('🔴 D-W61-5E (`m-arch.png`): «Αρχειοθετημένες (2)» closed at the end; a press opens them (read again then) — «Δεν κόβει πια · τελευταία απόδειξη 30 Δεκεμβρίου 2025», «Επαναφορά» underlined', async () => {
		const { calls } = open({ server: threeOffices() });
		await listed();
		const toggle = await screen.findByTestId('till-series-archived');
		expect(toggle).toHaveTextContent('Αρχειοθετημένες (2)');
		expect(toggle).toHaveAttribute('aria-expanded', 'false');
		expect(toggle).toHaveClass('underline');
		expect(screen.queryByTestId('till-series-archived-list')).toBeNull();
		const before = reads(calls, true).length;
		await user().click(toggle);
		expect(toggle).toHaveAttribute('aria-expanded', 'true');
		await waitFor(() => expect(reads(calls, true).length).toBeGreaterThan(before));
		const rows = within(screen.getByTestId('till-series-archived-list')).getAllByRole('listitem');
		expect(rows.map(words)).toEqual([
			'ΑΠΥ-2025 Απόδειξη παροχής υπηρεσιών Δεν κόβει πια · τελευταία απόδειξη 30 Δεκεμβρίου 2025 Επαναφορά',
			'ΤΠΥ-2025 Τιμολόγιο παροχής υπηρεσιών Δεν κόβει πια · τελευταίο τιμολόγιο 12 Δεκεμβρίου 2025 Επαναφορά'
		]);
		const restore = within(rows[0]).getByRole('button', { name: 'Επαναφορά' });
		expect(restore.querySelector('span')).toHaveClass('underline');
		await user().click(toggle);
		expect(screen.queryByTestId('till-series-archived-list')).toBeNull();
	});

	it('(negative) no archived series — no row «Αρχειοθετημένες»; one without a document says «Δεν κόβει πια» alone', async () => {
		open({ server: threeOffices({ archived: {} }) });
		await listed();
		expect(screen.queryByTestId('till-series-archived')).toBeNull();
		cleanup();
		const server = threeOffices();
		server.archived![PIRAEUS] = [
			seriesRow('apy', 'ΑΠΥ-2024', {
				isDefault: false,
				isStart: false,
				archivedAt: '2025-01-01T10:00:00.000Z'
			})
		];
		open({ server });
		await listed();
		await user().click(await screen.findByTestId('till-series-archived'));
		expect(words(screen.getByTestId('till-series-archived-list'))).toBe(
			'ΑΠΥ-2024 Απόδειξη παροχής υπηρεσιών Δεν κόβει πια Επαναφορά'
		);
	});

	it('🔴 D-W61-54 · D-W61-5E: «Επαναφορά» — no window (it destroys nothing): `restore` with `{}` ⇒ «Η σειρά ΑΠΥ-2025 κόβει ξανά», the lists read again', async () => {
		const server = threeOffices();
		const old = server.archived![PIRAEUS][0];
		server.restore = ok({ ...old, archivedAt: null });
		const { calls, toasts, onWrite } = open({ server });
		await listed();
		await user().click(await screen.findByTestId('till-series-archived'));
		const before = reads(calls, false).length;
		await user().click(screen.getByTestId(`till-series-restore-${old.id}`));
		expect(screen.queryByRole('dialog')).toBeNull();
		await waitFor(() => expect(toasts.current?.message).toBe('Η σειρά ΑΠΥ-2025 κόβει ξανά'));
		expect(writes(calls)).toEqual([
			{ method: 'POST', path: `${SERIES_PATH}/${old.id}/restore`, search: {}, body: {} }
		]);
		expect(reads(calls, false).length).toBeGreaterThan(before);
		expect(onWrite).toHaveBeenCalled();
	});

	it('🔴 D-W61-5E (the page’s error): a name another active series took — «Υπάρχει ήδη ενεργή σειρά με αυτό το όνομα σε αυτό το ιατρείο.», nothing of the server’s words', async () => {
		const server = threeOffices({
			restore: refused(409, 'Already exist: SERIES_NAME_TAKEN: …series name.', 'EC415')
		});
		const old = server.archived![PIRAEUS][0];
		const { toasts } = open({ server });
		await listed();
		await user().click(await screen.findByTestId('till-series-archived'));
		await user().click(screen.getByTestId(`till-series-restore-${old.id}`));
		await waitFor(() =>
			expect(toasts.current?.message).toBe(
				'Υπάρχει ήδη ενεργή σειρά με αυτό το όνομα σε αυτό το ιατρείο.'
			)
		);
	});
});

describe('«Το ιατρείο δεν έχει σειρές» (D-W61-5E)', () => {
	const bare = (extra: Partial<Server> = {}): Server => ({
		branches: [branchRow(PIRAEUS, 0), branchRow(ATHENS, 1)],
		active: { [PIRAEUS]: six('Α'), [ATHENS]: [] },
		...extra
	});

	// Rewrites «no «Νέα σειρά» yet (D-W61-5B)» (D-W61-5B ⇒ D-W61-6A, card w61-w6): «Νέα σειρά», light, beside «Δημιουργία
	// βασικών σειρών» — «…ή μόνο όποια χρειάζεστε» speaks of it.
	it('🔴 D-W61-5E · D-W61-6A (`m-empty.png`): a till without series — the note, «Δημιουργία βασικών σειρών» ⇒ `bootstrap-defaults` with the office ⇒ «Φτιάχτηκαν 6 σειρές παραστατικών»; «Νέα σειρά» beside it', async () => {
		const server = bare({ bootstrap: ok({ createdSeries: 6, skipped: 0 }, 201) });
		const { calls, toasts, onWrite } = open({ server, seriesOffice: ATHENS });
		await waitFor(() => expect(page()).toHaveAttribute('data-view', 'empty'));
		const note = screen.getByTestId('till-series-empty');
		expect(note).toHaveTextContent('Το ιατρείο δεν έχει σειρές');
		expect(note).toHaveTextContent(
			'Χωρίς σειρά δεν κόβεται απόδειξη. Φτιάξτε τις έξι βασικές με ένα πάτημα, ή μόνο όποια χρειάζεστε.'
		);
		const add = within(note).getByTestId('till-series-new');
		expect(add).toHaveTextContent('Νέα σειρά');
		expect(add).toHaveAttribute('href', `/doctor/till-settings/series/new?office=${ATHENS}`);
		server.active![ATHENS] = six('Γ');
		await user().click(screen.getByTestId('till-series-bootstrap'));
		await waitFor(() => expect(toasts.current?.message).toBe('Φτιάχτηκαν 6 σειρές παραστατικών'));
		expect(writes(calls)).toEqual([
			{
				method: 'POST',
				path: `${SERIES_PATH}/bootstrap-defaults`,
				search: {},
				body: { financialBranchId: ATHENS }
			}
		]);
		await listed();
		expect(onWrite).toHaveBeenCalled();
	});

	it('one series made says it in its own words; none made (the office had them meanwhile) says nothing', async () => {
		let server = bare({ bootstrap: ok({ createdSeries: 1, skipped: 5 }, 201) });
		let opened = open({ server, seriesOffice: ATHENS });
		await waitFor(() => expect(page()).toHaveAttribute('data-view', 'empty'));
		await user().click(screen.getByTestId('till-series-bootstrap'));
		await waitFor(() =>
			expect(opened.toasts.current?.message).toBe('Φτιάχτηκε 1 σειρά παραστατικών')
		);
		cleanup();
		server = bare({ bootstrap: ok({ createdSeries: 0, skipped: 6 }, 201) });
		opened = open({ server, seriesOffice: ATHENS });
		await waitFor(() => expect(page()).toHaveAttribute('data-view', 'empty'));
		await user().click(screen.getByTestId('till-series-bootstrap'));
		await waitFor(() => expect(writes(opened.calls)).toHaveLength(1));
		await new Promise((done) => setTimeout(done, 0));
		expect(opened.toasts.current).toBeNull();
	});

	it('🔴 D-W61-59 (`98-settings` «Κουκκίδα»): on the list of 98 the row «Σειρές παραστατικών» wears the dot while an office with a till has no series; never for an office without a till', async () => {
		open({ server: bare(), section: null });
		const row = screen.getByTestId('till-settings-series');
		await waitFor(() => expect(row).toHaveAttribute('data-attention', 'true'));
		expect(row.querySelector('[data-slot="till-settings-dot"]')).not.toBeNull();
		expect(row.querySelector('[data-icon="list-outline"]')).not.toBeNull();
		cleanup();
		const { calls } = open({ server: threeOffices(), section: null });
		await waitFor(() => expect(reads(calls, false).length).toBeGreaterThanOrEqual(2));
		await new Promise((done) => setTimeout(done, 0));
		expect(screen.getByTestId('till-settings-series')).not.toHaveAttribute('data-attention');
		expect(calls.some((call) => call.search.financialBranchId === GLYFADA)).toBe(false);
	});
});

describe('«Σειρές παραστατικών» with an ended licence, from 950, and a read without an answer (D-W61-5F, U-217)', () => {
	it('🔴 D-W61-5F · U-245.7 (`m-expired.png`): everything shown — the note, the series, the archived ones — and nothing changes: the start row opens nothing (no «›»), no «Επαναφορά», no «Δημιουργία βασικών σειρών»', async () => {
		const { calls } = open({ server: threeOffices(), till: 'EXPIRED' });
		await listed();
		expect(page()).toHaveAttribute('data-readonly', 'true');
		expect(screen.getByTestId('till-section-note')).toHaveTextContent(
			'Η άδεια ταμείου έληξε στις 31 Οκτωβρίου 2026'
		);
		const start = screen.getByTestId('till-series-start');
		expect(start.tagName).toBe('DIV');
		expect(start).toHaveTextContent('ΑΠΥ-Α · Απόδειξη παροχής υπηρεσιών');
		expect(start.querySelector('[data-icon="chevron-forward"]')).toBeNull();
		await user().click(start);
		expect(screen.queryByTestId('till-series-start-dialog')).toBeNull();
		await user().click(await screen.findByTestId('till-series-archived'));
		const archived = screen.getByTestId('till-series-archived-list');
		expect(archived).toHaveTextContent('ΑΠΥ-2025');
		expect(within(archived).queryByRole('button')).toBeNull();
		expect(writes(calls)).toEqual([]);
		// 🔴 D-W61-6A: the rows open their page to read it; no «Νέα σειρά».
		const firstRow = within(screen.getByTestId('till-series-list-receipts')).getAllByRole(
			'link'
		)[0];
		expect(firstRow.getAttribute('href')).toMatch(
			/^\/doctor\/till-settings\/series\/[0-9a-f-]{36}$/u
		);
		expect(screen.queryByTestId('till-series-new')).toBeNull();
		cleanup();
		open({
			server: { branches: [branchRow(PIRAEUS, 0), branchRow(ATHENS, 1)], active: { [ATHENS]: [] } },
			till: 'EXPIRED',
			seriesOffice: ATHENS
		});
		await waitFor(() => expect(page()).toHaveAttribute('data-view', 'empty'));
		expect(screen.getByTestId('till-series-empty')).toHaveTextContent('Το ιατρείο δεν έχει σειρές');
		expect(screen.queryByTestId('till-series-bootstrap')).toBeNull();
		// 🔴 D-W61-6A: no «Νέα σειρά» with an ended licence.
		expect(screen.queryByTestId('till-series-new')).toBeNull();
	});

	it('🔴 U-217 · D-W61-2I: from 950 the section beside the list, its row the current one, no «‹»', async () => {
		open({ server: threeOffices(), wide: true });
		await listed();
		expect(screen.getByTestId('till-settings')).toHaveAttribute('data-section', 'series');
		expect(screen.getByTestId('till-settings-series')).toHaveAttribute('aria-current', 'page');
		expect(screen.getByTestId('till-series-back')).toHaveClass('split:hidden');
	});

	it('a read without an answer — «Δοκιμάστε ξανά» reads it again', async () => {
		const server = threeOffices({ listRead: refused(503, 'down', 'EC503') });
		const { calls } = open({ server });
		await waitFor(() => expect(page()).toHaveAttribute('data-view', 'failed'));
		delete server.listRead;
		const before = reads(calls, false).length;
		await user().click(screen.getByTestId('till-series-retry'));
		await listed();
		expect(reads(calls, false).length).toBeGreaterThan(before);
	});
});
