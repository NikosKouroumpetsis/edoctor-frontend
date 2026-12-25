import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import Harness from './customers.harness.svelte';

/*
 * Wave 6.2 · screen 118 «Πελατολόγιο» · «Επιχειρήσεις» (U-286, U-287; D-W62-45 … 49): the doctor's businesses with the
 * server stubbed at `fetch` (the contract's envelopes, `w62-b4` §5 / §6), its state kept here so a write changes what is
 * read next. «now» Friday 4 December 2026, 12:00 Athens (a pinned scenario, a pinned clock). Made-up businesses, ids and
 * synthetic tax numbers only (the prototype's words, `sale.js` `CUS`).
 */

const NOW = Date.parse('2026-12-04T10:00:00.000Z');
const TRADERS = '/erp-trader/traders';
const id = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;

/** A business of the contract's shape (`ErpTraderListItemView`): its tax number only masked. */
function business(n: number, name: string, extra: Record<string, unknown> = {}) {
	return {
		id: id(n),
		patientId: null,
		name,
		taxNumberMasked: '•••••0152',
		country: 'GR',
		type: 'customer',
		vatCategory: 'standard',
		address: 'Σταδίου 40',
		jobTitle: 'Παροχή υπηρεσιών',
		postalCode: '10564',
		city: 'Αθήνα',
		taxOffice: 'ΔΟΥ Α ΑΘΗΝΩΝ',
		phoneNumber: '2100000000',
		isValidated: true,
		validationSource: 'GSIS',
		validatedAt: '2026-09-05T10:00:00.000Z',
		archivedAt: null,
		lastUsedAt: null,
		createdAt: '2026-09-05T10:00:00.000Z',
		updatedAt: '2026-09-05T10:00:00.000Z',
		invoiceCount: 0,
		lastInvoiceAt: null,
		...extra
	};
}

const PHARMA = business(1, 'Φαρμακευτική Αττικής Α.Ε.', {
	invoiceCount: 3,
	lastInvoiceAt: '2026-11-14T10:00:00.000Z'
});
const INSURER = business(2, 'Ασφαλιστική Ένωση Υγείας Α.Ε.', {
	taxNumberMasked: '•••••3307',
	city: 'Μαρούσι',
	invoiceCount: 2,
	lastInvoiceAt: '2026-10-20T10:00:00.000Z'
});
const FREELANCER = business(3, 'Αθανάσιος Δήμου', {
	taxNumberMasked: '•••••2290',
	city: 'Χαλάνδρι',
	patientId: id(90),
	invoiceCount: 1,
	lastInvoiceAt: '2026-10-28T10:00:00.000Z'
});
const GYM = business(4, 'Γυμναστήριο Κίνηση Ο.Ε.', {
	taxNumberMasked: '•••••8841',
	city: 'Πειραιάς'
});
const EU = business(5, 'MedTech Diagnostik GmbH', {
	taxNumberMasked: '•••••4471',
	country: 'DE',
	city: 'München',
	validationSource: 'VIES'
});
const MANUAL = business(6, 'Σύλλογος Εθελοντών Υγείας Λάρισας', {
	taxNumberMasked: '•••••6610',
	city: 'Λάρισα',
	isValidated: false,
	validationSource: null,
	validatedAt: null
});
const DOMIKI = business(7, 'Δομική Κατασκευαστική Α.Ε.', {
	taxNumberMasked: '•••••1203',
	archivedAt: '2026-08-06T10:00:00.000Z',
	invoiceCount: 1,
	lastInvoiceAt: '2026-03-14T10:00:00.000Z'
});
const TWIN = business(8, 'Φαρμακευτική Αττικής Ο.Ε.', {
	archivedAt: '2025-10-30T10:00:00.000Z'
});
const BOOK = [PHARMA, INSURER, FREELANCER, GYM, EU, MANUAL];

type Row = ReturnType<typeof business>;
type Reply = { status: number; body: unknown };
type Server = {
	active?: Row[];
	archived?: Row[];
	restore?: Reply;
	/** The restore never reaches the server (no network). */
	restoreLost?: boolean;
	listRead?: Reply;
};
type Call = { method: string; path: string; search: Record<string, string>; body: unknown };

const ok = (data: unknown): Reply => ({
	status: 200,
	body: { status: 'success', message: '', data }
});
const refused = (status: number, errorMessage: string, errorCode: string): Reply => ({
	status,
	body: { errorCode, errorMessage }
});
const fold = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/gu, '').toLowerCase();

/** The server of the page: its reads from the state kept here (searching as the server does), every call kept. */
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
			if (path === TRADERS && method === 'GET') {
				const archived = server.archived ?? [];
				const words = search.search ?? '';
				const pool = search.archived === 'true' ? archived : (server.active ?? []);
				const found = pool.filter(
					(row) =>
						!words ||
						fold(row.name).includes(fold(words)) ||
						(/^\d+$/u.test(words) && row.taxNumberMasked.endsWith(words.slice(-4)))
				);
				const offset = Number(search.offset ?? 0);
				const limit = Number(search.limit ?? 50);
				reply =
					server.listRead ??
					ok({
						items: found.slice(offset, offset + limit),
						total: found.length,
						archivedTotal: archived.length,
						limit,
						offset
					});
			}
			if (path.startsWith(`${TRADERS}/`) && path.endsWith('/restore') && method === 'POST') {
				const traderId = path.split('/')[3];
				const found = (server.archived ?? []).find((row) => row.id === traderId);
				if (server.restoreLost) throw new TypeError('Failed to fetch');
				if (server.restore) reply = server.restore;
				else if (found) {
					server.archived = (server.archived ?? []).filter((row) => row !== found);
					server.active = [...(server.active ?? []), { ...found, archivedAt: null }];
					reply = ok({ ...found, archivedAt: null });
				}
			}
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
	return calls;
}

function open({
	server = {},
	till = 'ACTIVE',
	locale = 'el',
	selectedId = null
}: {
	server?: Server;
	till?: 'ACTIVE' | 'EXPIRED';
	locale?: 'el' | 'en';
	selectedId?: string | null;
} = {}) {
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
			card: null,
			till: { status: till, endsAt: '2026-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	const onNew = vi.fn();
	render(Harness, { props: { client, session, standing, toasts, locale, selectedId, onNew } });
	return { calls, toasts, expire, onNew };
}

const user = () => userEvent.setup({ delay: null, advanceTimers: vi.advanceTimersByTime });
const page = () => screen.getByTestId('till-customers');
const settled = (view: string) =>
	waitFor(() => expect(page()).toHaveAttribute('data-view', view), { timeout: 2000 });
const words = (element: Element) => element.textContent?.replace(/\s+/gu, ' ').trim();
const reads = (calls: Call[], archived = false) =>
	calls.filter(
		(call) =>
			call.method === 'GET' &&
			call.path === TRADERS &&
			(call.search.archived === 'true') === archived
	);
const rows = () =>
	within(screen.getByTestId('till-customers-list'))
		.getAllByRole('listitem')
		.map((item) =>
			[
				...item.querySelectorAll(
					'[data-slot="till-customer-name"], [data-slot="till-customer-line"]'
				)
			].map((span) => span.textContent?.trim())
		);

type Observed = { callback: IntersectionObserverCallback; node: Element };
let observed: Observed[] = [];

beforeEach(() => {
	vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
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

describe('🔴 D-W62-48 · «Επιχειρήσεις» — the list (`118-customers/shots/m-list.png`)', () => {
	it('the lead, «Επωνυμία ή ΑΦΜ», «Επιχειρήσεις 6», the rows in the server’s order with their two lines, «Αρχειοθετημένοι (2)» closed, the closing line', async () => {
		const { calls } = open({ server: { active: BOOK, archived: [DOMIKI, TWIN] } });
		await settled('list');
		expect(screen.getByTestId('till-customers-lead')).toHaveTextContent(
			'Οι επιχειρήσεις στις οποίες κόβετε τιμολόγιο.'
		);
		const search = screen.getByTestId('till-customers-search');
		expect(search).toHaveAttribute('placeholder', 'Επωνυμία ή ΑΦΜ');
		expect(search).toHaveAccessibleName('Αναζήτηση πελάτη');
		expect(search).toHaveAttribute('maxlength', '200');
		expect(words(screen.getByTestId('till-customers-count'))).toBe('Επιχειρήσεις 6');
		expect(screen.getByTestId('till-customers-count').tagName).toBe('H2');
		expect(screen.getByTestId('till-customers-list')).toHaveAccessibleName('Επιχειρήσεις 6');
		expect(rows()).toEqual([
			[
				'Φαρμακευτική Αττικής Α.Ε.',
				'ΑΦΜ •••••0152 · Αθήνα',
				'3 τιμολόγια · τελευταίο 14 Νοεμβρίου'
			],
			[
				'Ασφαλιστική Ένωση Υγείας Α.Ε.',
				'ΑΦΜ •••••3307 · Μαρούσι',
				'2 τιμολόγια · τελευταίο 20 Οκτωβρίου'
			],
			[
				'Αθανάσιος Δήμου',
				'ΑΦΜ •••••2290 · Χαλάνδρι',
				'1 τιμολόγιο · τελευταίο 28 Οκτωβρίου · και ασθενής σας'
			],
			['Γυμναστήριο Κίνηση Ο.Ε.', 'ΑΦΜ •••••8841 · Πειραιάς'],
			['MedTech Diagnostik GmbH', 'ΑΦΜ ΕΕ •••••4471 · München, Γερμανία', 'ελέγχθηκε στο VIES'],
			['Σύλλογος Εθελοντών Υγείας Λάρισας', 'ΑΦΜ •••••6610 · Λάρισα', 'χωρίς έλεγχο στο μητρώο']
		]);
		const archived = screen.getByTestId('till-customers-archived');
		expect(archived).toHaveTextContent('Αρχειοθετημένοι (2)');
		expect(archived).toHaveAttribute('aria-expanded', 'false');
		expect(archived).toHaveClass('underline');
		expect(screen.queryByTestId('till-customers-archived-list')).toBeNull();
		expect(screen.getByTestId('till-customers-foot')).toHaveTextContent(
			'Το ΑΦΜ φαίνεται κρυμμένο· ολόκληρο το γράφει μόνο το τιμολόγιο. Πελάτης χωρίς έλεγχο στο μητρώο γράφτηκε με το χέρι, όταν το μητρώο δεν απαντούσε.'
		);
		// 🔴 D-W62-49: ONE read — only customers, a page of 50, the doctor named by the session alone; the archived not yet.
		expect(reads(calls)).toHaveLength(1);
		expect(reads(calls)[0].search).toEqual({ type: 'customer', limit: '50', offset: '0' });
		expect(reads(calls, true)).toHaveLength(0);
	});

	// Rewritten by D-W62-58 (wave 6.2, card w62-w5, screen 119; the end of D-W62-47): each row ONE link to its card with
	// «›», «+ Νέος πελάτης» over the search; still no colour under the pointer.
	it('🔴 D-W62-58: each row ONE link to its card with «›», the open one filled and current; «+ Νέος πελάτης» over the search; no colour under the pointer', async () => {
		open({ server: { active: BOOK }, selectedId: INSURER.id });
		await settled('list');
		const list = screen.getByTestId('till-customers-list');
		const links = within(list).getAllByRole('link');
		expect(links).toHaveLength(6);
		expect(links[0]).toHaveAttribute('href', `/doctor/patients/businesses/${PHARMA.id}`);
		expect(links.every((link) => link.querySelector('[data-icon="chevron-forward"]'))).toBe(true);
		expect(within(list).queryAllByRole('button')).toHaveLength(0);
		const current = within(list).getByRole('link', { current: 'page' });
		expect(current).toHaveAttribute('href', `/doctor/patients/businesses/${INSURER.id}`);
		expect(current.parentElement).toHaveClass('laptop:bg-chip');
		expect(list.innerHTML).not.toMatch(/hover:/u);
		const add = screen.getByTestId('till-customers-new');
		expect(add).toHaveTextContent('Νέος πελάτης');
		expect(add).toHaveAttribute('href', '/doctor/patients/businesses/new');
		// Before the search, as the prototype's `custsBody` `add` (U-102: a page of its own).
		expect(
			add.compareDocumentPosition(screen.getByTestId('till-customers-search')) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
	});

	it('🔴 D-W62-58: below 1128 a row opens its card one step on (its «‹» comes back); «Νέος πελάτης» hands no tax number to the screen', async () => {
		const { onNew } = open({ server: { active: BOOK } });
		await settled('list');
		await fireEvent.click(screen.getByRole('link', { name: /Ασφαλιστική Ένωση Υγείας/u }));
		expect(vi.mocked(goto)).toHaveBeenLastCalledWith(`/doctor/patients/businesses/${INSURER.id}`, {
			state: { doctorPatient: { depth: 1 } },
			persistState: true
		});
		await fireEvent.click(screen.getByTestId('till-customers-new'));
		expect(onNew).toHaveBeenCalledWith('');
		expect(vi.mocked(goto)).toHaveBeenLastCalledWith('/doctor/patients/businesses/new', {
			state: { doctorPatient: { depth: 1 } },
			persistState: true
		});
	});

	it('🔴 D-W62-58: from 1128 a row opens its card beside the list, in place (no step of the history)', async () => {
		vi.stubGlobal(
			'matchMedia',
			vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
		);
		open({ server: { active: BOOK } });
		await settled('list');
		await fireEvent.click(screen.getByRole('link', { name: /Ασφαλιστική Ένωση Υγείας/u }));
		expect(vi.mocked(goto)).toHaveBeenLastCalledWith(`/doctor/patients/businesses/${INSURER.id}`, {
			reset: false
		});
	});

	it('🔴 D-W62-01 · U-245.7: an ended licence of the till makes no new business — no «Νέος πελάτης»; its rows still open their card', async () => {
		open({ server: { active: BOOK }, till: 'EXPIRED' });
		await settled('list');
		expect(screen.queryByTestId('till-customers-new')).toBeNull();
		expect(within(screen.getByTestId('till-customers-list')).getAllByRole('link')).toHaveLength(6);
	});

	it('🔴 D-W62-40 · U-169 (negative, planted): a whole tax number in the answer never reaches the page — only the four last', async () => {
		open({
			server: {
				active: [
					{
						...business(9, 'Δοκιμαστική Α.Ε.', { taxNumberMasked: '094123456' }),
						taxNumber: '094123456'
					} as Row
				]
			}
		});
		await settled('list');
		expect(rows()[0]).toEqual(['Δοκιμαστική Α.Ε.', 'ΑΦΜ •••••3456 · Αθήνα']);
		expect(document.body.textContent).not.toContain('094123456');
		expect(document.body.innerHTML).not.toContain('0941');
	});

	it('U-65.6 (negative): the server’s words are text — a name with markup draws as those words, never as markup', async () => {
		open({ server: { active: [business(10, '<img src=x onerror=alert(1)>')] } });
		await settled('list');
		expect(rows()[0][0]).toBe('<img src=x onerror=alert(1)>');
		expect(page().querySelector('img')).toBeNull();
	});

	it('pages: the end of the list nearing the screen reads the next 50, the count the server’s', async () => {
		const many = Array.from({ length: 60 }, (_, index) =>
			business(100 + index, `Επιχείρηση ${index + 1}`)
		);
		const { calls } = open({ server: { active: many } });
		await settled('list');
		expect(words(screen.getByTestId('till-customers-count'))).toBe('Επιχειρήσεις 60');
		expect(rows()).toHaveLength(50);
		observed
			.at(-1)
			?.callback(
				[{ isIntersecting: true } as IntersectionObserverEntry],
				{} as IntersectionObserver
			);
		await waitFor(() => expect(rows()).toHaveLength(60));
		expect(reads(calls).at(-1)?.search).toEqual({ type: 'customer', limit: '50', offset: '50' });
	});

	it('a read that failed: its words and «Δοκιμάστε ξανά», which reads again', async () => {
		const server: Server = {
			active: BOOK,
			listRead: { status: 500, body: { errorCode: 'EC500', errorMessage: 'x' } }
		};
		const { calls } = open({ server });
		await settled('failed');
		expect(screen.getByTestId('till-customers-error')).not.toHaveTextContent(/EC500|x$/u);
		server.listRead = undefined;
		await user().click(screen.getByTestId('till-customers-retry'));
		await settled('list');
		expect(reads(calls).length).toBeGreaterThanOrEqual(2);
	});

	it('in English: «Businesses 6», «VAT •••••0152 · Αθήνα», «3 invoices · last November 14» (the site’s English day)', async () => {
		open({ server: { active: BOOK }, locale: 'en' });
		await settled('list');
		expect(words(screen.getByTestId('till-customers-count'))).toBe('Businesses 6');
		expect(rows()[0]).toEqual([
			'Φαρμακευτική Αττικής Α.Ε.',
			'VAT •••••0152 · Αθήνα',
			'3 invoices · last November 14'
		]);
		expect(screen.getByTestId('till-customers-search')).toHaveAttribute(
			'placeholder',
			'Business name or VAT number'
		);
	});
});

describe('🔴 D-W62-48 · D-W62-43 · the search on the server (`m-search.png`, `m-afm.png`, `m-none.png`)', () => {
	// Rewritten by D-W62-58 (card w62-w5, screen 119): nine digits that found nobody offer «Νέος πελάτης με ΑΦΜ …».
	it('«φαρμ» quiet a moment, then the server’s answer — no count while searching; nobody «Κανένας πελάτης για «094123456».» with 🔴 D-W62-58 «Νέος πελάτης με ΑΦΜ 094123456»; cleared, every one again', async () => {
		const { calls, onNew } = open({ server: { active: BOOK, archived: [DOMIKI] } });
		await settled('list');
		const search = screen.getByTestId('till-customers-search');
		await fireEvent.input(search, { target: { value: 'φαρμ' } });
		await vi.advanceTimersByTimeAsync(400);
		await waitFor(() => expect(rows()).toHaveLength(1));
		expect(rows()[0][0]).toBe('Φαρμακευτική Αττικής Α.Ε.');
		expect(reads(calls).at(-1)?.search).toEqual({
			type: 'customer',
			search: 'φαρμ',
			limit: '50',
			offset: '0'
		});
		expect(screen.queryByTestId('till-customers-count')).toBeNull();
		expect(screen.getByTestId('till-customers-list')).toHaveAccessibleName('Επιχειρήσεις');
		// The archived ones and the closing line stay (the archived count is the server’s, without the search).
		expect(screen.getByTestId('till-customers-archived')).toHaveTextContent('Αρχειοθετημένοι (1)');
		await fireEvent.input(search, { target: { value: '3307' } });
		await vi.advanceTimersByTimeAsync(400);
		await waitFor(() => expect(rows()[0]?.[0]).toBe('Ασφαλιστική Ένωση Υγείας Α.Ε.'));
		await fireEvent.input(search, { target: { value: '094123456' } });
		await vi.advanceTimersByTimeAsync(400);
		await settled('none');
		expect(screen.getByTestId('till-customers-none')).toHaveTextContent(
			'Κανένας πελάτης για «094123456».'
		);
		expect(screen.getByTestId('till-customers-none')).toHaveAttribute('role', 'status');
		const withTax = screen.getByTestId('till-customers-new-with');
		expect(withTax).toHaveTextContent('Νέος πελάτης με ΑΦΜ 094123456');
		expect(withTax).toHaveAttribute('href', '/doctor/patients/businesses/new');
		await fireEvent.click(withTax);
		// The tax number goes to the screen's memory, never into the address.
		expect(onNew).toHaveBeenCalledWith('094123456');
		expect(vi.mocked(goto).mock.calls.at(-1)?.[0]).toBe('/doctor/patients/businesses/new');
		await user().click(screen.getByTestId('till-customers-search-clear'));
		await vi.advanceTimersByTimeAsync(400);
		await settled('list');
		expect(rows()).toHaveLength(6);
	});

	it('🔴 U-65.6 (negative): a long paste reaches the server as 200 at most; a hidden character (the server’s 422) never leaves the page; only spaces ask for every one', async () => {
		const { calls } = open({ server: { active: BOOK } });
		await settled('list');
		const search = screen.getByTestId('till-customers-search');
		await fireEvent.input(search, { target: { value: 'α'.repeat(260) } });
		await vi.advanceTimersByTimeAsync(400);
		await waitFor(() => expect(reads(calls).at(-1)?.search.search?.length).toBe(200));
		await fireEvent.input(search, { target: { value: '\u202Eφαρ\u200Bμ\u0007' } });
		await vi.advanceTimersByTimeAsync(400);
		await waitFor(() => expect(reads(calls).at(-1)?.search.search).toBe('φαρμ'));
		await fireEvent.input(search, { target: { value: '   ' } });
		await vi.advanceTimersByTimeAsync(400);
		await waitFor(() => expect(reads(calls).at(-1)?.search).not.toHaveProperty('search'));
		for (const call of reads(calls)) {
			expect(call.search.type).toBe('customer');
			expect(call.search).not.toHaveProperty('tenantUserId');
			expect(call.search.search ?? '').not.toMatch(
				// eslint-disable-next-line no-control-regex
				/[\u0000-\u001F\u007F-\u009F\u00AD\u061C\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/u
			);
		}
	});
});

describe('🔴 D-W62-48 · «Δεν έχετε πελάτες ακόμη» (`m-empty.png`)', () => {
	// Rewritten by D-W62-58 (card w62-w5, screen 119): the note carries «Νέος πελάτης» (`custsBody` `CU.empty`).
	it('none yet — the note, its words and 🔴 D-W62-58 «Νέος πελάτης», no search, no count, no closing line', async () => {
		open({ server: { active: [] } });
		await settled('empty');
		const empty = screen.getByTestId('till-customers-empty');
		expect(empty).toHaveTextContent('Δεν έχετε πελάτες ακόμη');
		expect(empty).toHaveTextContent(
			'Μια επιχείρηση μπαίνει εδώ μόλις της κόψετε τιμολόγιο, ή όταν την προσθέσετε με το ΑΦΜ της.'
		);
		expect(within(empty).getByRole('link', { name: 'Νέος πελάτης' })).toHaveAttribute(
			'href',
			'/doctor/patients/businesses/new'
		);
		expect(screen.queryByTestId('till-customers-new')).toBeNull();
		expect(screen.getByTestId('till-customers-lead')).toBeInTheDocument();
		for (const testId of [
			'till-customers-search',
			'till-customers-count',
			'till-customers-list',
			'till-customers-archived',
			'till-customers-foot'
		]) {
			expect(screen.queryByTestId(testId), testId).toBeNull();
		}
	});

	it('none active but some archived — what was archived stays reachable under the note, with the closing line', async () => {
		open({ server: { active: [], archived: [DOMIKI] } });
		await settled('empty');
		expect(screen.getByTestId('till-customers-archived')).toHaveTextContent('Αρχειοθετημένοι (1)');
		expect(screen.getByTestId('till-customers-foot')).toBeInTheDocument();
	});
});

describe('🔴 D-W62-42 · «Αρχειοθετημένοι» and «Επαναφορά» (`m-arch.png`)', () => {
	it('opened: the archived ones read now (only customers), muted, «ΑΦΜ •••••1203 · Αθήνα · δεν προτείνεται πια στα τιμολόγια · τελευταίο 14 Μαρτίου», «Επαναφορά» underlined; closed again', async () => {
		const { calls } = open({ server: { active: BOOK, archived: [DOMIKI, TWIN] } });
		await settled('list');
		await user().click(screen.getByTestId('till-customers-archived'));
		const list = await screen.findByTestId('till-customers-archived-list');
		expect(screen.getByTestId('till-customers-archived')).toHaveAttribute('aria-expanded', 'true');
		expect(reads(calls, true)[0]?.search).toEqual({
			type: 'customer',
			archived: 'true',
			limit: '200',
			offset: '0'
		});
		await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(2));
		const domiki = screen.getByTestId(`till-customers-archived-${DOMIKI.id}`);
		expect(domiki).toHaveAttribute('data-archived', 'true');
		expect(domiki.querySelector('[data-slot="till-customer-name"]')).toHaveClass(
			'text-muted-foreground'
		);
		expect(domiki.querySelector('[data-slot="till-customer-line"]')).toHaveTextContent(
			'ΑΦΜ •••••1203 · Αθήνα · δεν προτείνεται πια στα τιμολόγια · τελευταίο 14 Μαρτίου'
		);
		const restore = screen.getByTestId(`till-customers-restore-${DOMIKI.id}`);
		expect(restore).toHaveTextContent('Επαναφορά');
		expect(restore.querySelector('span')).toHaveClass('underline');
		expect(
			screen
				.getByTestId(`till-customers-archived-${TWIN.id}`)
				.querySelector('[data-slot="till-customer-line"]')
		).toHaveTextContent('ΑΦΜ •••••0152 · Αθήνα · δεν προτείνεται πια στα τιμολόγια');
		await user().click(screen.getByTestId('till-customers-archived'));
		expect(screen.queryByTestId('till-customers-archived-list')).toBeNull();
	});

	it('«Επαναφορά» (no window): `POST …/restore` with `{}` ⇒ «Επανήλθε: Δομική Κατασκευαστική Α.Ε.», both lists read again — it is a business again', async () => {
		const { calls, toasts } = open({ server: { active: BOOK, archived: [DOMIKI, TWIN] } });
		await settled('list');
		await user().click(screen.getByTestId('till-customers-archived'));
		await user().click(await screen.findByTestId(`till-customers-restore-${DOMIKI.id}`));
		await waitFor(() =>
			expect(toasts.current?.message).toBe('Επανήλθε: Δομική Κατασκευαστική Α.Ε.')
		);
		const write = calls.find((call) => call.method === 'POST');
		expect(write).toEqual({
			method: 'POST',
			path: `${TRADERS}/${DOMIKI.id}/restore`,
			search: {},
			body: {}
		});
		expect(screen.queryByRole('dialog')).toBeNull();
		await waitFor(() =>
			expect(words(screen.getByTestId('till-customers-count'))).toBe('Επιχειρήσεις 7')
		);
		expect(rows().map((row) => row[0])).toContain('Δομική Κατασκευαστική Α.Ε.');
		await waitFor(() =>
			expect(screen.getByTestId('till-customers-archived')).toHaveTextContent('Αρχειοθετημένοι (1)')
		);
	});

	it.each([
		// Rewritten by D-W62-4C (card w62-w4, round 2; live check 04/12): a 409 says what happened, never «Ελέγξτε τη
		// σύνδεσή σας» — by its status alone (the server's 409 carries no code of its own).
		[
			409,
			'EC415',
			'Already exist: ERP trader taxNumber already exists for doctor.',
			'Δεν επανήλθε: υπάρχει ήδη ενεργός πελάτης με το ίδιο ΑΦΜ ή τον ίδιο ασθενή.',
			true
		],
		[
			409,
			'EC415',
			'Already exist: ERP trader is already linked to this patient.',
			'Δεν επανήλθε: υπάρχει ήδη ενεργός πελάτης με το ίδιο ΑΦΜ ή τον ίδιο ασθενή.',
			true
		],
		[
			409,
			'ALREADY_EXIST',
			'Already exist',
			'Δεν επανήλθε: υπάρχει ήδη ενεργός πελάτης με το ίδιο ΑΦΜ ή τον ίδιο ασθενή.',
			true
		],
		[
			404,
			'EC404',
			'Not found',
			'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.',
			true
		],
		[
			403,
			'EC403',
			'Doctor PAYMENTS license must be active before ERP module access.',
			'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.',
			true
		],
		[429, 'EC429', 'Too many requests', 'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.', false]
	] as const)(
		'🔴 D-W62-42 · D-W62-4C (negative): a %s on «Επαναφορά» — the till’s own words (a 409 its own, the rest 121’s), never the server’s; read again unless too many',
		async (status, code, said, text, readAgain) => {
			const { calls, toasts } = open({
				server: { active: BOOK, archived: [TWIN], restore: refused(status, said, code) }
			});
			await settled('list');
			await user().click(screen.getByTestId('till-customers-archived'));
			await user().click(await screen.findByTestId(`till-customers-restore-${TWIN.id}`));
			await waitFor(() => expect(toasts.current?.message).toBe(text));
			expect(toasts.current?.message).not.toMatch(
				/PAYMENTS|license|EC\d|Already|Not found|trader/u
			);
			const at = calls.findIndex((call) => call.method === 'POST');
			const after = calls.slice(at + 1).filter((call) => call.method === 'GET');
			expect(after.length > 0, 'read again').toBe(readAgain);
			// Nothing moved: it is still archived.
			expect(screen.getByTestId(`till-customers-archived-${TWIN.id}`)).toBeInTheDocument();
		}
	);

	it('🔴 D-W62-4C (negative): a restore that never reached the server keeps the general words («Ελέγξτε τη σύνδεσή σας») — never the 409’s', async () => {
		const { toasts } = open({ server: { active: BOOK, archived: [TWIN], restoreLost: true } });
		await settled('list');
		await user().click(screen.getByTestId('till-customers-archived'));
		await user().click(await screen.findByTestId(`till-customers-restore-${TWIN.id}`));
		await waitFor(() =>
			expect(toasts.current?.message).toBe(
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			)
		);
		expect(toasts.current?.message).not.toMatch(/Δεν επανήλθε/u);
		expect(screen.getByTestId(`till-customers-archived-${TWIN.id}`)).toBeInTheDocument();
	});

	it('🔴 D-W62-4C: in English the 409 says «Not restored: an active customer already has the same VAT number or the same patient.»', async () => {
		const { toasts } = open({
			server: {
				active: BOOK,
				archived: [TWIN],
				restore: refused(
					409,
					'Already exist: ERP trader taxNumber already exists for doctor.',
					'EC415'
				)
			},
			locale: 'en'
		});
		await settled('list');
		await user().click(screen.getByTestId('till-customers-archived'));
		await user().click(await screen.findByTestId(`till-customers-restore-${TWIN.id}`));
		await waitFor(() =>
			expect(toasts.current?.message).toBe(
				'Not restored: an active customer already has the same VAT number or the same patient.'
			)
		);
	});

	it('🔴 D-W62-42: a 401 on «Επαναφορά» ends the session, no toast', async () => {
		const { toasts, expire } = open({
			server: { active: BOOK, archived: [TWIN], restore: refused(401, 'Unauthorized', 'EC401') }
		});
		await settled('list');
		await user().click(screen.getByTestId('till-customers-archived'));
		await user().click(await screen.findByTestId(`till-customers-restore-${TWIN.id}`));
		await waitFor(() => expect(expire).toHaveBeenCalled());
		expect(toasts.current).toBeNull();
	});

	it('🔴 U-245.7 · D-W62-45: an ended licence of the till reads its businesses and the archived ones — no «Επαναφορά», nothing written', async () => {
		const { calls } = open({ server: { active: BOOK, archived: [DOMIKI] }, till: 'EXPIRED' });
		await settled('list');
		expect(page()).toHaveAttribute('data-readonly', 'true');
		expect(rows()).toHaveLength(6);
		await user().click(screen.getByTestId('till-customers-archived'));
		await screen.findByTestId(`till-customers-archived-${DOMIKI.id}`);
		expect(screen.queryByTestId(`till-customers-restore-${DOMIKI.id}`)).toBeNull();
		expect(page()).not.toHaveTextContent('Επαναφορά');
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
	});
});
