import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { DoctorStanding, type DoctorStandingKind } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import Harness from '$modules/till/ui/settings/page/till-settings.harness.svelte';

/*
 * Wave 6.1 · screen 104 «Είδη και τιμές» (U-245, U-260, U-261; D-W61-77 … 7E): the fifth section of «Ρυθμίσεις ταμείου»,
 * the second of its second group, inside its page. The server stubbed at `fetch` (the contract's envelopes, `w61-b7`
 * «Σχήματα» and «Κωδικοί άρνησης»), its state kept here so a write changes what is read next; made-up items and services
 * (the prototype's words, `till.js` `itInit`).
 */

const ITEMS_PATH = '/erp-item/items';
const VISIT_SERVICE = '0199a0d0-0000-7000-8000-00000000c001';
const CHECK_SERVICE = '0199a0d0-0000-7000-8000-00000000c002';
const TRIPLEX_SERVICE = '0199a0d0-0000-7000-8000-00000000c003';

let serial = 0;
/** A made-up item of the contract's shape (`ErpItemListRowView`): a service of the article 22, its final price in cents. */
function itemRow(
	description: string,
	totalAmountInCents: number,
	extra: Record<string, unknown> = {}
): Record<string, unknown> {
	serial += 1;
	return {
		id: `0199a0d0-0000-7000-8000-${String(serial).padStart(12, '0')}`,
		description,
		measurementUnit: 'piece',
		type: 'service',
		vatRate: 0,
		vatExemption: 7,
		netAmountInCents: totalAmountInCents,
		roundingDifference: 0,
		productType: 0,
		maxSellingPriceInCents: null,
		maxSellingQuantity: null,
		netAmount: totalAmountInCents / 100,
		vatAmountInCents: 0,
		vatAmount: 0,
		totalAmountInCents,
		totalAmount: totalAmountInCents / 100,
		archivedAt: null,
		createdAt: '2026-11-01T10:00:00.000Z',
		updatedAt: '2026-11-27T10:00:00.000Z',
		doctorService: null,
		...extra
	};
}
const service = (id: string, title: string) => ({ id, title, priceInCents: 6000 });
const goods = (description: string, cents: number, type = 'good') =>
	itemRow(description, cents, { type, vatRate: 24, vatExemption: null });

type Reply = { status: number; body: unknown };
type Server = {
	active?: Record<string, unknown>[];
	archived?: Record<string, unknown>[];
	unlinked?: Record<string, unknown>[];
	restore?: Reply;
	seed?: Reply;
	listRead?: Reply;
	/** Card w61-w8 (D-W61-8E): the VAT a new item is born with and the issuer's scheme (absent ⇒ 404). */
	defaults?: Record<string, unknown>;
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
			if (path === '/erp-issuer/branches') reply = ok([]);
			if (path === ITEMS_PATH && method === 'GET') {
				const rows = search.archived === 'true' ? (server.archived ?? []) : (server.active ?? []);
				reply = server.listRead ?? ok({ rows, total: rows.length, limit: 100, offset: 0 });
			}
			if (path === `${ITEMS_PATH}/services-without-item`) reply = ok(server.unlinked ?? []);
			if (path === `${ITEMS_PATH}/defaults` && server.defaults) reply = ok(server.defaults);
			if (path.endsWith('/restore') && method === 'POST') {
				const id = path.split('/')[3];
				const found = (server.archived ?? []).find((row) => row.id === id);
				if (server.restore) reply = server.restore;
				else if (found) {
					server.archived = (server.archived ?? []).filter((row) => row !== found);
					server.active = [{ ...found, archivedAt: null }, ...(server.active ?? [])];
					reply = ok({ ...found, archivedAt: null });
				}
			}
			if (path === `${ITEMS_PATH}/actions/seed-defaults` && method === 'POST') {
				reply = server.seed ?? ok({ createdItems: 7, skipped: 0 });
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
	kind = 'doctor',
	till = 'ACTIVE',
	section = 'items'
}: {
	server?: Server;
	wide?: boolean;
	kind?: DoctorStandingKind;
	till?: 'ACTIVE' | 'EXPIRED';
	section?: 'items' | null;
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
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: { firstName: 'Ελένη', lastName: 'Παππά', specialtyName: 'Καρδιολόγος' },
			till: { status: till, endsAt: '2026-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	const onWrite = vi.fn();
	render(Harness, { props: { client, session, standing, toasts, section, onWrite } });
	return { calls, toasts, onWrite, expire };
}

const user = () => userEvent.setup({ delay: null });
const words = (element: Element) => element.textContent?.replace(/\s+/gu, ' ').trim();
const page = () => screen.getByTestId('till-items');
const listed = async () =>
	waitFor(() => expect(page()).toHaveAttribute('data-view', 'list'), { timeout: 2000 });
const writes = (calls: Call[]) => calls.filter((call) => call.method !== 'GET');
const reads = (calls: Call[], path: string, archived = false) =>
	calls.filter(
		(call) =>
			call.method === 'GET' &&
			call.path === path &&
			(path !== ITEMS_PATH || (call.search.archived === 'true') === archived)
	);

/** The rows of a list, each as its words (description, line, price). */
const listRows = (testId: string) =>
	within(screen.getByTestId(testId))
		.getAllByRole('listitem')
		.map((row) =>
			[
				'[data-slot="till-item-words"]',
				'[data-slot="till-item-line"]',
				'[data-slot="till-item-price"]'
			]
				.flatMap((slot) => [...row.querySelectorAll(slot)].map(words))
				.join(' | ')
		);

afterEach(() => {
	vi.unstubAllGlobals();
	serial = 0;
});

/** The cardiologist of the prototype (`flagship-doctor-1` of the seed): tied items, one without a price, goods, one archived. */
function cardiologist(extra: Partial<Server> = {}): Server {
	return {
		active: [
			itemRow('Ιατρική επίσκεψη', 6000, {
				doctorService: service(VISIT_SERVICE, 'Επίσκεψη')
			}),
			itemRow('Επανέλεγχος', 4000, { doctorService: service(CHECK_SERVICE, 'Επανέλεγχος') }),
			itemRow('Τηλεϊατρική συνεδρία', 0),
			itemRow('Ιατρική υπηρεσία εκτός απαλλαγής', 0, { vatRate: 24, vatExemption: null }),
			goods('Ιατρικά αναλώσιμα', 500),
			goods('Θερμόμετρο', 1250, 'product')
		],
		archived: [
			itemRow('Triplex καρδιάς', 8000, {
				archivedAt: '2026-10-29T08:00:00.000Z',
				doctorService: service(TRIPLEX_SERVICE, 'Triplex καρδιάς')
			})
		],
		unlinked: [
			service(TRIPLEX_SERVICE, 'Holter ρυθμού'),
			service(CHECK_SERVICE, 'Δοκιμασία κόπωσης')
		],
		...extra
	};
}

describe('«Είδη και τιμές» — the page (wave 6.1 · screen 104, D-W61-77 … 79)', () => {
	it('🔴 D-W61-78 · D-W61-79 · U-260.4 (`104-items/shots/m-unlinked.png`, `m-list.png`): below 950 a page of its own — «‹» to the list, the title and its line, the services without an item by name, «Αναζήτηση είδους», «Όλα · Υπηρεσίες · Αγαθά», two groups with their counts, each row its description, its VAT and what the profile says, its final price or «Τιμή στην απόδειξη»; «Αρχειοθετημένα (1)» closed; the closing line', async () => {
		open({ server: cardiologist() });
		await listed();
		expect(screen.getByTestId('till-items-back')).toHaveAttribute('href', '/doctor/till-settings');
		expect(screen.getByTestId('till-items-back')).toHaveClass('split:hidden');
		expect(within(page()).getByRole('heading', { level: 2 })).toHaveTextContent('Είδη και τιμές');
		expect(screen.getByTestId('till-items-lead')).toHaveTextContent(
			'Ό,τι γράφει μια απόδειξη ως γραμμή: οι υπηρεσίες σας και όσα αγαθά πουλάτε, με την τελική τιμή και τον ΦΠΑ τους.'
		);
		const unlinked = await screen.findByTestId('till-items-unlinked');
		// Rewrites the note's words (D-W61-7B ⇒ D-W61-93, card w61-w9): screen 106 is here — the note ends with «Δημιουργία ειδών».
		expect(words(unlinked)).toBe(
			'2 υπηρεσίες του προφίλ σας δεν έχουν είδος Holter ρυθμού · Δοκιμασία κόπωσης. Χωρίς είδος, η απόδειξη ενός τέτοιου ραντεβού δεν συμπληρώνεται μόνη της. Δημιουργία ειδών'
		);
		const search = screen.getByTestId('till-items-search');
		expect(search).toHaveAttribute('placeholder', 'Αναζήτηση είδους');
		expect(search).toHaveAttribute('maxlength', '200');
		const filters = within(screen.getByTestId('till-items-filters')).getAllByRole('tab');
		expect(filters.map((tab) => words(tab))).toEqual(['Όλα', 'Υπηρεσίες', 'Αγαθά']);
		expect(filters[0]).toHaveAttribute('aria-selected', 'true');
		expect(screen.getByRole('tablist')).toHaveAttribute('aria-label', 'Τύπος');
		expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => words(heading))).toEqual([
			'Υπηρεσίες 4',
			'Αγαθά 2'
		]);
		expect(listRows('till-items-list-services')).toEqual([
			'Ιατρική επίσκεψη | Χωρίς ΦΠΑ (άρθρο 22) · στο προφίλ «Επίσκεψη» | 60,00 €',
			'Επανέλεγχος | Χωρίς ΦΠΑ (άρθρο 22) · υπηρεσία του προφίλ | 40,00 €',
			'Τηλεϊατρική συνεδρία | Χωρίς ΦΠΑ (άρθρο 22) | Τιμή στην απόδειξη',
			'Ιατρική υπηρεσία εκτός απαλλαγής | ΦΠΑ 24 % | Τιμή στην απόδειξη'
		]);
		expect(listRows('till-items-list-goods')).toEqual([
			'Ιατρικά αναλώσιμα | ΦΠΑ 24 % | 5,00 €',
			'Θερμόμετρο | ΦΠΑ 24 % | 12,50 €'
		]);
		const priceless = within(screen.getByTestId('till-items-list-services'))
			.getAllByRole('listitem')[2]
			.querySelector('[data-slot="till-item-price"]');
		expect(priceless).toHaveAttribute('data-none');
		expect(priceless).toHaveClass('max-w-price-min-w', 'text-muted-foreground');
		const archived = await screen.findByTestId('till-items-archived');
		expect(words(archived)).toBe('Αρχειοθετημένα (1)');
		expect(archived).toHaveAttribute('aria-expanded', 'false');
		expect(screen.queryByTestId('till-items-archived-list')).toBeNull();
		expect(screen.getByTestId('till-items-foot')).toHaveTextContent(
			'Η τιμή είναι η τελική, αυτή που πληρώνει ο ασθενής. Είδος χωρίς τιμή τη ζητά την ώρα της απόδειξης.'
		);
	});

	// Rewrites the guard of D-W61-7B (D-W61-7B ⇒ D-W61-88, card w61-w8): screen 105 is here — every row is the link of its
	// item with «›», «+ Νέο είδος» dark over the search.
	// Rewrites the guard of D-W61-7B again (D-W61-88 ⇒ D-W61-93, card w61-w9): screen 106 is here — «Από τις υπηρεσίες μου»
	// light beside «+ Νέο είδος» and «Δημιουργία ειδών» in the note, both its page (`till.js:642-645`).
	it('🔴 D-W61-88 · D-W61-93 (`105-item.html`: «Από τη λίστα της 104 ανοίγει πλέον κάθε είδος»; `104-items/shots/m-unlinked.png`): every row is the link of its item with «›», no button, no colour under the pointer; «+ Νέο είδος» dark over the search with «Από τις υπηρεσίες μου» light beside it; the note’s «Δημιουργία ειδών» — both links to screen 106', async () => {
		const server = cardiologist();
		open({ server });
		await listed();
		await screen.findByTestId('till-items-unlinked');
		for (const list of ['till-items-list-services', 'till-items-list-goods']) {
			const box = screen.getByTestId(list);
			expect(within(box).queryAllByRole('button')).toEqual([]);
			for (const row of within(box).getAllByRole('listitem')) {
				const id = row.getAttribute('data-testid')?.replace('till-items-row-', '');
				const link = within(row).getByRole('link');
				expect(link).toHaveAttribute('href', `/doctor/till-settings/items/${id}`);
				expect(link.querySelector('[data-icon="chevron-forward"]')).not.toBeNull();
				expect(link.className).not.toMatch(/(?:^|\s)hover:/u);
			}
		}
		const add = screen.getByTestId('till-items-new');
		expect(add).toHaveAttribute('href', '/doctor/till-settings/items/new');
		expect(add).toHaveTextContent('Νέο είδος');
		expect(add).toHaveClass('bg-secondary');
		expect(
			add.compareDocumentPosition(screen.getByTestId('till-items-search')) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		expect(within(screen.getByTestId('till-items-unlinked')).queryByRole('button')).toBeNull();
		const beside = screen.getByTestId('till-items-from-services');
		expect(beside).toHaveAttribute('href', '/doctor/till-settings/items/from-services');
		expect(words(beside)).toBe('Από τις υπηρεσίες μου');
		expect(beside).not.toHaveClass('bg-secondary');
		expect(beside.className).toContain('rounded-full');
		expect(add.nextElementSibling).toBe(beside);
		const create = screen.getByTestId('till-items-unlinked-create');
		expect(screen.getByTestId('till-items-unlinked')).toContainElement(create);
		expect(create).toHaveAttribute('href', '/doctor/till-settings/items/from-services');
		expect(words(create)).toBe('Δημιουργία ειδών');
		expect(create).not.toHaveClass('bg-secondary');
		for (const link of [beside, create]) expect(link.className).not.toMatch(/(?:^|\s)hover:/u);
	});

	it('🔴 D-W61-79 · §20.3: the search filters as it is typed, neither accents nor case told apart — one list without the groups; its «×» brings the groups back; nothing is sent to the server for it', async () => {
		const { calls } = open({ server: cardiologist() });
		await listed();
		const before = calls.length;
		await user().type(screen.getByTestId('till-items-search'), 'ΕΠΙΣΚΕΨΗ');
		expect(listRows('till-items-list')).toEqual([
			'Ιατρική επίσκεψη | Χωρίς ΦΠΑ (άρθρο 22) · στο προφίλ «Επίσκεψη» | 60,00 €'
		]);
		expect(screen.queryAllByRole('heading', { level: 3 })).toEqual([]);
		await user().clear(screen.getByTestId('till-items-search'));
		await user().type(screen.getByTestId('till-items-search'), 'ιατρικ');
		// «Τηλεϊατρική» holds «ιατρικ» once its dialytika fold away.
		expect(listRows('till-items-list').map((row) => row.split(' | ')[0])).toEqual([
			'Ιατρική επίσκεψη',
			'Τηλεϊατρική συνεδρία',
			'Ιατρική υπηρεσία εκτός απαλλαγής',
			'Ιατρικά αναλώσιμα'
		]);
		await user().click(screen.getByTestId('till-items-search-clear'));
		expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(2);
		expect(calls.slice(before).filter((call) => call.path === ITEMS_PATH)).toEqual([]);
	});

	it('🔴 D-W61-79 (`m-none.png`): nothing found — «Κανένα είδος για «υπέρηχος».»; a filter with nothing of its type — «Δεν έχετε είδη αυτού του τύπου.»', async () => {
		open({
			server: cardiologist({ active: [itemRow('Ιατρική επίσκεψη', 6000)] })
		});
		await listed();
		await user().type(screen.getByTestId('till-items-search'), ' υπέρηχος ');
		expect(screen.getByTestId('till-items-none')).toHaveTextContent('Κανένα είδος για «υπέρηχος».');
		expect(screen.getByTestId('till-items-none')).toHaveAttribute('role', 'status');
		await user().clear(screen.getByTestId('till-items-search'));
		await user().click(screen.getByTestId('till-items-filter-good'));
		expect(screen.getByTestId('till-items-none')).toHaveTextContent(
			'Δεν έχετε είδη αυτού του τύπου.'
		);
	});

	it('🔴 D-W61-79 (`m-goods.png`): «Αγαθά» — the goods and the server’s «προϊόν», one list; «Υπηρεσίες» the services', async () => {
		open({ server: cardiologist() });
		await listed();
		await user().click(screen.getByTestId('till-items-filter-good'));
		expect(screen.getByTestId('till-items-filter-good')).toHaveAttribute('aria-selected', 'true');
		expect(listRows('till-items-list').map((row) => row.split(' | ')[0])).toEqual([
			'Ιατρικά αναλώσιμα',
			'Θερμόμετρο'
		]);
		await user().click(screen.getByTestId('till-items-filter-service'));
		expect(listRows('till-items-list')).toHaveLength(4);
		expect(screen.queryAllByRole('heading', { level: 3 })).toEqual([]);
	});

	it('(negative) U-65.6: the words of an item, a service and a search are text — never markup', async () => {
		open({
			server: cardiologist({
				active: [
					itemRow('<img src=x onerror=alert(1)>', 6000, {
						doctorService: service(VISIT_SERVICE, '<b>Επίσκεψη</b>')
					})
				],
				unlinked: [service(CHECK_SERVICE, '<script>alert(1)</script>')]
			})
		});
		await listed();
		await screen.findByTestId('till-items-unlinked');
		expect(page().querySelector('img, b, script')).toBeNull();
		expect(page()).toHaveTextContent('<img src=x onerror=alert(1)>');
		expect(page()).toHaveTextContent('στο προφίλ «<b>Επίσκεψη</b>»');
		expect(screen.getByTestId('till-items-unlinked')).toHaveTextContent(
			'<script>alert(1)</script>'
		);
		await user().type(screen.getByTestId('till-items-search'), '<i>x');
		expect(screen.getByTestId('till-items-none')).toHaveTextContent('Κανένα είδος για «<i>x».');
		expect(page().querySelector('i')).toBeNull();
	});
});

describe('«Αρχειοθετημένα» and «Επαναφορά» (D-W61-73 · D-W61-79)', () => {
	it('🔴 D-W61-79 (`m-arch.png`): «Αρχειοθετημένα (1)» opens and reads them again — each muted, «Δεν μπαίνει πια σε απόδειξη · {ΦΠΑ} · {τιμή}», «Επαναφορά» underlined', async () => {
		const { calls } = open({ server: cardiologist() });
		await listed();
		const toggle = await screen.findByTestId('till-items-archived');
		const before = reads(calls, ITEMS_PATH, true).length;
		await user().click(toggle);
		expect(toggle).toHaveAttribute('aria-expanded', 'true');
		await waitFor(() => expect(reads(calls, ITEMS_PATH, true).length).toBeGreaterThan(before));
		expect(listRows('till-items-archived-list')).toEqual([
			'Triplex καρδιάς | Δεν μπαίνει πια σε απόδειξη · Χωρίς ΦΠΑ (άρθρο 22) · 80,00 €'
		]);
		const row = within(screen.getByTestId('till-items-archived-list')).getByRole('listitem');
		expect(row.querySelector('[data-slot="till-item-words"]')).toHaveClass('text-muted-foreground');
		expect(within(row).getByRole('button', { name: 'Επαναφορά' })).toBeInTheDocument();
	});

	it('🔴 D-W61-73 · D-W61-79: «Επαναφορά» — no window (it destroys nothing): `restore` with `{}` ⇒ «Το είδος «Triplex καρδιάς» μπαίνει ξανά σε απόδειξη», the lists, the services without an item, the readiness read again', async () => {
		const server = cardiologist();
		const old = server.archived![0];
		const { calls, toasts, onWrite } = open({ server });
		await listed();
		await user().click(await screen.findByTestId('till-items-archived'));
		const before = {
			active: reads(calls, ITEMS_PATH).length,
			unlinked: reads(calls, `${ITEMS_PATH}/services-without-item`).length,
			readiness: reads(calls, '/doctor/activation/readiness').length
		};
		await user().click(screen.getByTestId(`till-items-restore-${old.id}`));
		expect(screen.queryByRole('dialog')).toBeNull();
		await waitFor(() =>
			expect(toasts.current?.message).toBe('Το είδος «Triplex καρδιάς» μπαίνει ξανά σε απόδειξη')
		);
		expect(writes(calls)).toEqual([
			{ method: 'POST', path: `${ITEMS_PATH}/${old.id}/restore`, search: {}, body: {} }
		]);
		expect(reads(calls, ITEMS_PATH).length).toBeGreaterThan(before.active);
		expect(reads(calls, `${ITEMS_PATH}/services-without-item`).length).toBeGreaterThan(
			before.unlinked
		);
		expect(reads(calls, '/doctor/activation/readiness').length).toBeGreaterThan(before.readiness);
		expect(onWrite).toHaveBeenCalled();
		await waitFor(() => expect(screen.queryByTestId('till-items-archived')).toBeNull());
		expect(screen.getAllByRole('heading', { level: 3 })[0]).toHaveTextContent('Υπηρεσίες 5');
	});

	it.each([
		[
			404,
			'EC404',
			'Not found',
			'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
		],
		[
			403,
			'EC403',
			'Doctor PAYMENTS license must be active before ERP module access.',
			'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
		],
		[429, 'EC429', 'Too many requests', 'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'],
		[
			500,
			'EC500',
			'Internal',
			'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
		]
	] as const)(
		'🔴 D-W61-7D: a %s on «Επαναφορά» — the till’s own words in a toast, never the server’s',
		async (status, code, said, text) => {
			const server = cardiologist({ restore: refused(status, said, code) });
			const old = server.archived![0];
			const { toasts } = open({ server });
			await listed();
			await user().click(await screen.findByTestId('till-items-archived'));
			await user().click(screen.getByTestId(`till-items-restore-${old.id}`));
			await waitFor(() => expect(toasts.current?.message).toBe(text));
			expect(toasts.current?.message).not.toMatch(/PAYMENTS|license|EC\d|Not found/u);
		}
	);

	it('🔴 D-W61-7D: a 401 on «Επαναφορά» ends the session, no toast', async () => {
		const server = cardiologist({ restore: refused(401, 'Unauthorized', 'EC401') });
		const old = server.archived![0];
		const { toasts, expire } = open({ server });
		await listed();
		await user().click(await screen.findByTestId('till-items-archived'));
		await user().click(screen.getByTestId(`till-items-restore-${old.id}`));
		await waitFor(() => expect(expire).toHaveBeenCalled());
		expect(toasts.current).toBeNull();
	});
});

describe('«Δεν έχετε είδη» and «Έτοιμα είδη» (D-W61-7A · D-W61-7E)', () => {
	// Rewrites the words of «Δεν έχετε είδη» (D-W61-7A ⇒ D-W61-88, card w61-w8): «Νέο είδος» stands after «Έτοιμα είδη».
	// Rewrites them again (D-W61-7A ⇒ D-W61-93, card w61-w9): «Από τις υπηρεσίες μου» first and dark (`till.js:644`).
	it('🔴 D-W61-7A · D-W61-88 · D-W61-93 (`m-empty.png`): no item — «Δεν έχετε είδη» with the doctor with a profile’s words, «Από τις υπηρεσίες μου» (dark, screen 106), «Έτοιμα είδη» then «Νέο είδος» (light), «Έτοιμα είδη» ⇒ `seed-defaults` with `{}` ⇒ «Προστέθηκαν τα έτοιμα είδη», the list read again', async () => {
		const server: Server = { active: [], unlinked: [service(VISIT_SERVICE, 'Απλή Επίσκεψη')] };
		const { calls, toasts, onWrite } = open({ server });
		await waitFor(() => expect(page()).toHaveAttribute('data-view', 'empty'));
		const note = screen.getByTestId('till-items-empty');
		expect(note).toHaveAttribute('data-tone', 'warm');
		expect(words(note)).toBe(
			'Δεν έχετε είδη Χωρίς είδος δεν μπαίνει γραμμή στην απόδειξη. Φτιάξτε ένα για κάθε υπηρεσία του προφίλ σας, ή ξεκινήστε από τα έτοιμα. Από τις υπηρεσίες μου Έτοιμα είδη Νέο είδος'
		);
		const first = screen.getByTestId('till-items-empty-from-services');
		expect(first).toHaveAttribute('href', '/doctor/till-settings/items/from-services');
		expect(first).toHaveClass('bg-secondary');
		expect(screen.getByTestId('till-items-seed')).not.toHaveClass('bg-secondary');
		const add = screen.getByTestId('till-items-new');
		expect(add).toHaveAttribute('href', '/doctor/till-settings/items/new');
		expect(add).not.toHaveClass('bg-secondary');
		expect(screen.queryByTestId('till-items-unlinked')).toBeNull();
		expect(screen.queryByTestId('till-items-search')).toBeNull();
		server.active = [itemRow('Ιατρική επίσκεψη', 0), goods('Ιατρικά αναλώσιμα', 0)];
		await user().click(screen.getByTestId('till-items-seed'));
		await waitFor(() => expect(toasts.current?.message).toBe('Προστέθηκαν τα έτοιμα είδη'));
		expect(writes(calls)).toEqual([
			{ method: 'POST', path: `${ITEMS_PATH}/actions/seed-defaults`, search: {}, body: {} }
		]);
		await listed();
		expect(onWrite).toHaveBeenCalled();
	});

	it('🔴 D-W61-7A · D-W61-7E (`m-empty-only.png`): the till’s licence alone — its own words, «Έτοιμα είδη» dark; the services of the profile never read', async () => {
		const { calls } = open({ server: { active: [] }, kind: 'payments' });
		await waitFor(() => expect(page()).toHaveAttribute('data-view', 'empty'));
		expect(page()).toHaveAttribute('data-till-only', 'true');
		expect(screen.getByTestId('till-items-empty')).toHaveTextContent(
			'Χωρίς είδος δεν μπαίνει γραμμή στην απόδειξη. Ξεκινήστε από τα έτοιμα είδη και βάλτε τις τιμές σας.'
		);
		expect(screen.getByTestId('till-items-seed')).toHaveClass('bg-secondary');
		expect(reads(calls, `${ITEMS_PATH}/services-without-item`)).toEqual([]);
		// 🔴 D-W61-93 (negative): nothing of the profile is his — no «Από τις υπηρεσίες μου».
		expect(screen.queryByTestId('till-items-empty-from-services')).toBeNull();
		expect(page()).not.toHaveTextContent(/Από τις υπηρεσίες μου/u);
	});

	it('none made (the doctor had them meanwhile) says nothing; a refusal its words', async () => {
		let opened = open({
			server: { active: [], seed: ok({ createdItems: 0, skipped: 7 }) }
		});
		await waitFor(() => expect(page()).toHaveAttribute('data-view', 'empty'));
		await user().click(screen.getByTestId('till-items-seed'));
		await waitFor(() => expect(writes(opened.calls)).toHaveLength(1));
		await new Promise((done) => setTimeout(done, 0));
		expect(opened.toasts.current).toBeNull();
		cleanup();
		opened = open({ server: { active: [], seed: refused(429, 'Too many', 'EC429') } });
		await waitFor(() => expect(page()).toHaveAttribute('data-view', 'empty'));
		await user().click(screen.getByTestId('till-items-seed'));
		await waitFor(() =>
			expect(opened.toasts.current?.message).toBe('Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.')
		);
	});

	it('what was archived stays reachable under «Δεν έχετε είδη» — «Αρχειοθετημένα (1)» with «Επαναφορά»', async () => {
		open({ server: { active: [], archived: cardiologist().archived } });
		await waitFor(() => expect(page()).toHaveAttribute('data-view', 'empty'));
		await user().click(await screen.findByTestId('till-items-archived'));
		expect(screen.getByTestId('till-items-archived-list')).toHaveTextContent('Επαναφορά');
	});
});

describe('«Είδη και τιμές» for the till’s licence alone, with an ended licence, from 950, and a read without an answer', () => {
	it('🔴 D-W61-7E (`m-only.png`, negative): the till’s licence alone — nothing of the profile: no «υπηρεσία του προφίλ» / «στο προφίλ», no note of the services without an item (never read)', async () => {
		const { calls } = open({ server: cardiologist(), kind: 'payments' });
		await listed();
		await waitFor(() => expect(reads(calls, ITEMS_PATH, true).length).toBeGreaterThan(0));
		expect(page()).not.toHaveTextContent(/προφίλ/u);
		expect(listRows('till-items-list-services')[0]).toBe(
			'Ιατρική επίσκεψη | Χωρίς ΦΠΑ (άρθρο 22) | 60,00 €'
		);
		expect(screen.queryByTestId('till-items-unlinked')).toBeNull();
		expect(reads(calls, `${ITEMS_PATH}/services-without-item`)).toEqual([]);
		// 🔴 D-W61-93 (negative): no «Από τις υπηρεσίες μου» beside «Νέο είδος» either.
		expect(screen.getByTestId('till-items-new')).toBeInTheDocument();
		expect(screen.queryByTestId('till-items-from-services')).toBeNull();
	});

	it('🔴 D-W61-7C · U-245.7 (`m-expired.png`): an ended licence — the note, the items and the archived ones shown, the services without an item not (`till.js` `!ro`), and nothing changes: no «Επαναφορά», no «Έτοιμα είδη»', async () => {
		const { calls } = open({ server: cardiologist(), till: 'EXPIRED' });
		await listed();
		expect(page()).toHaveAttribute('data-readonly', 'true');
		expect(screen.getByTestId('till-section-note')).toHaveTextContent(
			'Η άδεια ταμείου έληξε στις 31 Οκτωβρίου 2026'
		);
		expect(listRows('till-items-list-services')).toHaveLength(4);
		expect(screen.queryByTestId('till-items-unlinked')).toBeNull();
		await user().click(await screen.findByTestId('till-items-archived'));
		const archived = screen.getByTestId('till-items-archived-list');
		expect(archived).toHaveTextContent('Triplex καρδιάς');
		expect(within(archived).queryByRole('button')).toBeNull();
		// 🔴 D-W61-88 · D-W61-8B: no «Νέο είδος»; the rows still open their item, to read it.
		expect(screen.queryByTestId('till-items-new')).toBeNull();
		// 🔴 D-W61-93 (negative): none of the three ways to screen 106 with an ended licence.
		expect(page()).not.toHaveTextContent(/Από τις υπηρεσίες μου|Δημιουργία ειδών/u);
		expect(
			within(screen.getByTestId('till-items-list-services')).getAllByRole('link')
		).toHaveLength(4);
		expect(writes(calls)).toEqual([]);
		cleanup();
		const ended = open({ server: { active: [] }, till: 'EXPIRED' });
		await waitFor(() => expect(page()).toHaveAttribute('data-view', 'empty'));
		expect(screen.getByTestId('till-items-empty')).toHaveTextContent('Δεν έχετε είδη');
		expect(screen.queryByTestId('till-items-seed')).toBeNull();
		expect(screen.queryByTestId('till-items-new')).toBeNull();
		expect(screen.queryByTestId('till-items-empty-from-services')).toBeNull();
		// An ended licence offers no «Έτοιμα είδη»: the VAT of a new item is never read for it.
		expect(reads(ended.calls, `${ITEMS_PATH}/defaults`)).toEqual([]);
	});

	it('🔴 U-217 · D-W61-77: from 950 the section beside the list, its row the current one, no «‹»', async () => {
		open({ server: cardiologist(), wide: true });
		await listed();
		expect(screen.getByTestId('till-settings')).toHaveAttribute('data-section', 'items');
		expect(screen.getByTestId('till-settings-items')).toHaveAttribute('aria-current', 'page');
		expect(screen.getByTestId('till-items-back')).toHaveClass('split:hidden');
	});

	it('a read without an answer — «Δοκιμάστε ξανά» reads it again', async () => {
		const server = cardiologist({ listRead: refused(503, 'down', 'EC503') });
		const { calls } = open({ server });
		await waitFor(() => expect(page()).toHaveAttribute('data-view', 'failed'));
		delete server.listRead;
		const before = reads(calls, ITEMS_PATH).length;
		await user().click(screen.getByTestId('till-items-retry'));
		await listed();
		expect(reads(calls, ITEMS_PATH).length).toBeGreaterThan(before);
	});

	it('🔴 D-W61-7D: a 401 on the list ends the session once', async () => {
		const { expire } = open({
			server: cardiologist({ listRead: refused(401, 'Unauthorized', 'EC401') })
		});
		await waitFor(() => expect(expire).toHaveBeenCalledTimes(1));
	});

	it('🔴 D-W61-77: on the list of 98 «Είδη και τιμές» stands under «Σειρές παραστατικών» (the price tag), never with a dot', async () => {
		open({ server: cardiologist(), section: null });
		const row = screen.getByTestId('till-settings-items');
		expect(row).toHaveAttribute('href', '/doctor/till-settings/items');
		expect(row.closest('ul')).toBe(screen.getByTestId('till-settings-group-1'));
		expect(row.querySelector('[data-icon="pricetag-outline"]')).not.toBeNull();
		await new Promise((done) => setTimeout(done, 0));
		expect(row).not.toHaveAttribute('data-attention');
		expect(row.querySelector('[data-slot="till-settings-dot"]')).toBeNull();
	});
});

describe('«Έτοιμα είδη» under «Απαλλαγή από ΦΠΑ σε όλα» (D-W61-8E, card w61-w8)', () => {
	const ZERO_TAXED = {
		vatExemption: null,
		vatRate: 24,
		chosenByDoctor: true,
		servicesOnDefault: 0,
		issuerVatCategory: 'zero'
	};
	const ZERO_EXEMPT = { ...ZERO_TAXED, vatExemption: 7, vatRate: 0, chosenByDoctor: false };

	// Rewrites the words of the cut note (D-W61-8E ⇒ D-W61-93, card w61-w9): «Από τις υπηρεσίες μου» stands first — screen
	// 106 makes the items under the scheme with its one reason.
	it('🔴 D-W61-8E · D-W61-93 (negative): under `zero` with services that carry VAT — no «Έτοιμα είδη», the doctor with a profile’s words cut before the ready-made ones; «Από τις υπηρεσίες μου» and «Νέο είδος» stay', async () => {
		const { calls } = open({ server: { active: [], defaults: ZERO_TAXED } });
		await waitFor(() => expect(page()).toHaveAttribute('data-view', 'empty'));
		expect(words(screen.getByTestId('till-items-empty'))).toBe(
			'Δεν έχετε είδη Χωρίς είδος δεν μπαίνει γραμμή στην απόδειξη. Φτιάξτε ένα για κάθε υπηρεσία του προφίλ σας. Από τις υπηρεσίες μου Νέο είδος'
		);
		expect(screen.queryByTestId('till-items-seed')).toBeNull();
		expect(screen.getByTestId('till-items-new')).toBeInTheDocument();
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W61-8E (negative): the till’s licence alone under `zero` with VAT — only «Χωρίς είδος δεν μπαίνει γραμμή στην απόδειξη.»', async () => {
		open({ server: { active: [], defaults: ZERO_TAXED }, kind: 'payments' });
		await waitFor(() => expect(page()).toHaveAttribute('data-view', 'empty'));
		expect(words(screen.getByTestId('till-items-empty'))).toBe(
			'Δεν έχετε είδη Χωρίς είδος δεν μπαίνει γραμμή στην απόδειξη. Νέο είδος'
		);
		expect(screen.queryByTestId('till-items-seed')).toBeNull();
	});

	it('🔴 D-W61-8E: under `zero` a doctor who is exempt keeps «Έτοιμα είδη» (the server makes the ones born 0 % with their reason); another scheme keeps it', async () => {
		open({ server: { active: [], defaults: ZERO_EXEMPT } });
		await waitFor(() => expect(page()).toHaveAttribute('data-view', 'empty'));
		expect(screen.getByTestId('till-items-seed')).toBeInTheDocument();
		expect(screen.getByTestId('till-items-empty')).toHaveTextContent('ή ξεκινήστε από τα έτοιμα.');
		cleanup();
		open({ server: { active: [], defaults: { ...ZERO_TAXED, issuerVatCategory: 'reduced' } } });
		await waitFor(() => expect(page()).toHaveAttribute('data-view', 'empty'));
		expect(screen.getByTestId('till-items-seed')).toBeInTheDocument();
	});

	it('the VAT of a new item is read only for an empty list — never beside items', async () => {
		const { calls } = open({ server: cardiologist({ defaults: ZERO_TAXED }) });
		await listed();
		expect(reads(calls, `${ITEMS_PATH}/defaults`)).toEqual([]);
	});
});
