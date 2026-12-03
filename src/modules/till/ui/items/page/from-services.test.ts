import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding, type DoctorStandingKind } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import Harness from '$modules/till/ui/settings/page/till-settings.harness.svelte';

/*
 * Wave 6.1 · screen 106 «Από τις υπηρεσίες μου» (U-245.4, U-253, U-260, U-262; D-W61-93 … 95): one item for each service of
 * the profile without one, under «Είδη και τιμές» inside the page of «Ρυθμίσεις ταμείου». The server stubbed at `fetch`
 * (the contract's envelopes, `w61-b9` «Σχήματα» and «Κωδικοί άρνησης»), its state kept here so a write changes what is
 * read next; made-up services and items (the prototype's words, `till.js` `itInit`, `msProfile`, `MS_PRICE`).
 */

const ITEMS_PATH = '/erp-item/items';
const FROM_SERVICES = `${ITEMS_PATH}/actions/from-services`;
const VISIT = '0199a0d0-0000-7000-8000-00000000c001';
const CHECK = '0199a0d0-0000-7000-8000-00000000c002';
const ECG = '0199a0d0-0000-7000-8000-00000000c003';
const HOLTER = '0199a0d0-0000-7000-8000-00000000c004';
const STRESS = '0199a0d0-0000-7000-8000-00000000c005';
const VISIT_ITEM = '0199a0d0-0000-7000-8000-00000000a001';
const CHECK_ITEM = '0199a0d0-0000-7000-8000-00000000a002';
const ECG_ITEM = '0199a0d0-0000-7000-8000-00000000a003';
const GOODS_ITEM = '0199a0d0-0000-7000-8000-00000000a004';

type Service = { id: string; title: string; priceInCents: number };
const PROFILE: Service[] = [
	{ id: VISIT, title: 'Επίσκεψη', priceInCents: 6000 },
	{ id: CHECK, title: 'Επανέλεγχος', priceInCents: 4000 },
	{ id: ECG, title: 'Ηλεκτροκαρδιογράφημα', priceInCents: 3000 },
	{ id: HOLTER, title: 'Holter ρυθμού', priceInCents: 8000 },
	{ id: STRESS, title: 'Δοκιμασία κόπωσης', priceInCents: 7000 }
];
const serviceOf = (id: string) => PROFILE.find((entry) => entry.id === id) ?? null;

/** A made-up item of the contract's shape (`ErpItemListRowView`): a service of the article 22, its final price in cents. */
function itemRow(
	id: string,
	description: string,
	totalAmountInCents: number,
	extra: Record<string, unknown> = {}
): Record<string, unknown> {
	return {
		id,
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

const EXEMPT = {
	vatExemption: 7,
	vatRate: 0,
	chosenByDoctor: false,
	servicesOnDefault: 3,
	issuerVatCategory: 'standard'
};
const TAXED = { ...EXEMPT, vatExemption: null, vatRate: 24 };
const REFERENCE = {
	itemTypes: [],
	measurementUnits: [],
	vatRates: {
		standard: [24, 13, 6, 0],
		reducedMap: { '24': 17, '13': 9, '6': 4 },
		myDataCategoryMap: {}
	},
	vatExemptions: [
		{ code: 1, label: 'Χωρίς ΦΠΑ - άρθρο 3 του Κώδικα ΦΠΑ' },
		{ code: 7, label: 'Χωρίς ΦΠΑ - άρθρο 22 του Κώδικα ΦΠΑ' },
		{ code: 27, label: 'Λοιπές εξαιρέσεις ΦΠΑ' }
	]
};

type Reply = { status: number; body: unknown };
type Server = {
	services?: Service[];
	items?: Record<string, unknown>[];
	defaults?: Record<string, unknown>;
	write?: Reply;
	servicesRead?: Reply;
};
type Call = { method: string; path: string; body: unknown };

const ok = (data: unknown, status = 200): Reply => ({
	status,
	body: { status: 'success', message: '', data }
});
const refused = (status: number, errorMessage: string, errorCode: string): Reply => ({
	status,
	body: { errorCode, errorMessage }
});

let made = 0;
/** The server of the page: its reads from the state kept here, `from-services` as `w61-b9` says; every call kept. */
function serve(server: Server) {
	const calls: Call[] = [];
	const items = () => server.items ?? [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const method = init?.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const body = init?.body ? JSON.parse(String(init.body)) : undefined;
			calls.push({ method, path, body });
			let reply: Reply = { status: 404, body: {} };
			if (path === '/doctor/activation/readiness') reply = ok({ blockers: [] });
			if (path === '/erp-issuer/branches') reply = ok([]);
			if (path === ITEMS_PATH && method === 'GET') {
				const rows = url.searchParams.get('archived') === 'true' ? [] : items();
				reply = ok({ rows, total: rows.length, limit: 100, offset: 0 });
			}
			if (path === `${ITEMS_PATH}/services-without-item`) reply = ok([]);
			if (path === `${ITEMS_PATH}/defaults`) reply = ok(server.defaults ?? EXEMPT);
			if (path === `${ITEMS_PATH}/reference-data`) reply = ok(REFERENCE);
			if (path === `${ITEMS_PATH}/profile-services`) {
				reply =
					server.servicesRead ??
					ok(
						(server.services ?? PROFILE).map((entry) => {
							const tied = items().find(
								(row) => (row.doctorService as { id: string } | null)?.id === entry.id
							);
							return {
								...entry,
								item: tied ? { id: tied.id, description: tied.description } : null
							};
						})
					);
			}
			if (path === FROM_SERVICES && method === 'POST') {
				if (server.write) reply = server.write;
				else {
					const rows = (
						body.items as {
							doctorServiceId: string;
							description: string;
							totalAmountInCents: number;
						}[]
					).map((row) => {
						made += 1;
						return itemRow(
							`0199a0d0-0000-7000-8000-${String(made).padStart(12, '0')}`,
							row.description,
							row.totalAmountInCents,
							{ doctorService: serviceOf(row.doctorServiceId) }
						);
					});
					server.items = [...items(), ...rows];
					reply = ok(rows, 201);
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
	server = cardiologist(),
	wide = false,
	kind = 'doctor',
	till = 'ACTIVE'
}: {
	server?: Server;
	wide?: boolean;
	kind?: DoctorStandingKind;
	till?: 'ACTIVE' | 'EXPIRED';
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
	render(Harness, {
		props: {
			client,
			session,
			standing,
			toasts,
			section: 'items',
			itemsPage: { kind: 'from-services' },
			onWrite
		}
	});
	return { calls, toasts, onWrite, expire, server };
}

/**
 * The cardiologist of the prototype (`flagship-doctor-1` of the seed, `till.js` `i6=open`): three services with their item
 * (one of another name, one of the same, one longer), «Holter ρυθμού» and «Δοκιμασία κόπωσης» without one, and goods.
 */
function cardiologist(extra: Partial<Server> = {}): Server {
	return {
		items: [
			itemRow(VISIT_ITEM, 'Ιατρική επίσκεψη', 6000, { doctorService: serviceOf(VISIT) }),
			itemRow(CHECK_ITEM, 'Επανέλεγχος', 4000, { doctorService: serviceOf(CHECK) }),
			itemRow(ECG_ITEM, 'Ηλεκτροκαρδιογράφημα ηρεμίας', 3000, { doctorService: serviceOf(ECG) }),
			itemRow(GOODS_ITEM, 'Ιατρικά αναλώσιμα', 500, {
				type: 'good',
				vatRate: 24,
				vatExemption: null
			})
		],
		...extra
	};
}

const user = () => userEvent.setup({ delay: null });
const words = (element: Element | null | undefined) =>
	element?.textContent?.replace(/\s+/gu, ' ').trim();
const shown = () => screen.getByTestId('till-from-services');
const ready = () =>
	waitFor(() => expect(screen.getByTestId('till-from-services-body')).toBeInTheDocument(), {
		timeout: 2000
	});
const writes = (calls: Call[]) => calls.filter((call) => call.method !== 'GET');
const reads = (calls: Call[], path: string) =>
	calls.filter((call) => call.method === 'GET' && call.path === path);
const box = (serviceId: string) =>
	screen
		.getByTestId('till-from-services-rows')
		.querySelector(`[role="checkbox"][data-value="${serviceId}"]`) as HTMLElement;
/** A row as its words: its label, its line, its figure. */
const rowWords = (serviceId: string) => {
	const row = box(serviceId);
	return [
		'[data-slot="check-rows-label"]',
		'[data-slot="check-rows-label"] + span',
		'[data-slot="check-rows-trailing"]'
	]
		.map((slot) => words(row.querySelector(slot)) ?? '')
		.join(' | ');
};
const field = (testId: string) => screen.getByTestId(testId) as HTMLInputElement;
const save = () => screen.getByTestId('till-from-services-save');

beforeEach(() => {
	made = 0;
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('«Από τις υπηρεσίες μου» — the page (wave 6.1 · screen 106, D-W61-93 / 94)', () => {
	it('🔴 D-W61-93 · D-W61-94 · U-112 · U-260 (`106-from-services/shots/m-open.png`): below 950 a page of its own — «‹» to «Είδη και τιμές», the title and its line; «Υπηρεσίες χωρίς είδος 2» and its line; ONE framed list, every row chosen, its text, «Όπως στο προφίλ», its final price, «Αλλαγή περιγραφής ή τιμής» under it; the one VAT; «Έχουν ήδη είδος 3», each its item and price, the link of its item; «Άκυρο · Δημιουργία 2 ειδών»', async () => {
		open();
		await ready();
		expect(screen.getByTestId('till-from-services-back')).toHaveAttribute(
			'href',
			'/doctor/till-settings/items'
		);
		expect(screen.getByTestId('till-from-services-back').parentElement).toHaveClass('split:hidden');
		expect(within(shown()).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Από τις υπηρεσίες μου'
		);
		expect(shown()).toHaveTextContent(
			'Ένα είδος για κάθε υπηρεσία του προφίλ σας. Έτσι η απόδειξη ενός ραντεβού συμπληρώνεται μόνη της.'
		);
		const headings = within(shown()).getAllByRole('heading', { level: 3 });
		expect(headings.map((heading) => words(heading))).toEqual([
			'Υπηρεσίες χωρίς είδος 2',
			'Έχουν ήδη είδος 3'
		]);
		expect(screen.getByTestId('till-from-services-free-help')).toHaveTextContent(
			'Η περιγραφή και η τιμή ξεκινούν όπως στο προφίλ. Αλλάξτε τες αν η απόδειξη πρέπει να γράφει κάτι άλλο· το προφίλ σας δεν αλλάζει.'
		);
		const group = screen.getByRole('group', { name: /Υπηρεσίες χωρίς είδος/u });
		expect(group).toBe(screen.getByTestId('till-from-services-rows'));
		const boxes = within(group).getAllByRole('checkbox');
		expect(boxes.map((row) => row.getAttribute('data-value'))).toEqual([HOLTER, STRESS]);
		expect(boxes.every((row) => row.getAttribute('aria-checked') === 'true')).toBe(true);
		expect(rowWords(HOLTER)).toBe('Holter ρυθμού | Όπως στο προφίλ | 80,00 €');
		expect(rowWords(STRESS)).toBe('Δοκιμασία κόπωσης | Όπως στο προφίλ | 70,00 €');
		for (const id of [HOLTER, STRESS]) {
			const edit = screen.getByTestId(`till-from-services-edit-${id}`);
			expect(words(edit)).toBe('Αλλαγή περιγραφής ή τιμής');
			expect(edit).toHaveAttribute('aria-expanded', 'false');
			expect(group).toContainElement(edit);
			expect(box(id)).not.toContainElement(edit);
		}
		expect(screen.queryByTestId(`till-from-services-fields-${HOLTER}`)).toBeNull();
		expect(screen.getByTestId('till-from-services-vat')).toHaveTextContent(
			'Χωρίς ΦΠΑ (άρθρο 22), όπως ισχύει για την ειδικότητά σας. Τον αλλάζετε μέσα σε κάθε είδος.'
		);
		expect(screen.queryByTestId('till-from-services-cause-row')).toBeNull();
		const tied = within(screen.getByTestId('till-from-services-tied')).getAllByRole('listitem');
		expect(
			tied.map((row) =>
				['till-item-words', 'till-item-line', 'till-item-price']
					.map((slot) => words(row.querySelector(`[data-slot="${slot}"]`)))
					.join(' | ')
			)
		).toEqual([
			'Επίσκεψη | Είδος «Ιατρική επίσκεψη» | 60,00 €',
			'Επανέλεγχος | Είδος με την ίδια περιγραφή | 40,00 €',
			'Ηλεκτροκαρδιογράφημα | Είδος «Ηλεκτροκαρδιογράφημα ηρεμίας» | 30,00 €'
		]);
		expect(within(tied[0]).getByRole('link')).toHaveAttribute(
			'href',
			`/doctor/till-settings/items/${VISIT_ITEM}`
		);
		expect(
			within(tied[0]).getByRole('link').querySelector('[data-icon="chevron-forward"]')
		).not.toBeNull();
		expect(words(save())).toBe('Δημιουργία 2 ειδών');
		expect(save()).not.toBeDisabled();
		expect(words(screen.getByTestId('till-from-services-cancel'))).toBe('Άκυρο');
	});

	it('🔴 D-W61-94 (`m-all.png`): the first time, no item at all — every service of the profile, the profile’s order; nothing under «Έχουν ήδη είδος»', async () => {
		open({ server: { items: [] } });
		await ready();
		expect(
			within(screen.getByTestId('till-from-services-rows'))
				.getAllByRole('checkbox')
				.map((row) => words(row.querySelector('[data-slot="check-rows-label"]')))
		).toEqual([
			'Επίσκεψη',
			'Επανέλεγχος',
			'Ηλεκτροκαρδιογράφημα',
			'Holter ρυθμού',
			'Δοκιμασία κόπωσης'
		]);
		expect(screen.queryByTestId('till-from-services-tied')).toBeNull();
		expect(words(save())).toBe('Δημιουργία 5 ειδών');
	});

	it('🔴 D-W61-94 · U-260.2 (`m-edit.png`): «Αλλαγή περιγραφής ή τιμής» opens the two fields as the profile has them; what is typed is the row’s — «Στο προφίλ «Holter ρυθμού» · εκεί 80,00 €», «85,00 €»; «Έτοιμο» closes them and keeps it', async () => {
		open();
		await ready();
		await user().click(screen.getByTestId(`till-from-services-edit-${HOLTER}`));
		const edit = screen.getByTestId(`till-from-services-edit-${HOLTER}`);
		expect(words(edit)).toBe('Έτοιμο');
		expect(edit).toHaveAttribute('aria-expanded', 'true');
		const description = field(`till-from-services-description-${HOLTER}`);
		const price = field(`till-from-services-price-${HOLTER}`);
		expect(description.value).toBe('Holter ρυθμού');
		expect(description).toHaveAttribute('maxlength', '500');
		expect(price.value).toBe('80,00');
		expect(price).toHaveAttribute('inputmode', 'decimal');
		expect(price).toHaveAttribute('placeholder', 'Τιμή στην απόδειξη');
		await user().type(description, ' 24 ωρών');
		await user().clear(price);
		await user().type(price, '85');
		expect(rowWords(HOLTER)).toBe(
			'Holter ρυθμού 24 ωρών | Στο προφίλ «Holter ρυθμού» · εκεί 80,00 € | 85,00 €'
		);
		await user().click(edit);
		expect(screen.queryByTestId(`till-from-services-fields-${HOLTER}`)).toBeNull();
		expect(words(screen.getByTestId(`till-from-services-edit-${HOLTER}`))).toBe(
			'Αλλαγή περιγραφής ή τιμής'
		);
		expect(rowWords(HOLTER)).toBe(
			'Holter ρυθμού 24 ωρών | Στο προφίλ «Holter ρυθμού» · εκεί 80,00 € | 85,00 €'
		);
		// Only the other text: the price is the profile's, nothing more after the line.
		await user().click(screen.getByTestId(`till-from-services-edit-${STRESS}`));
		await user().clear(field(`till-from-services-price-${STRESS}`));
		expect(rowWords(STRESS)).toBe(
			'Δοκιμασία κόπωσης | Όπως στο προφίλ · εκεί 70,00 € | Τιμή στην απόδειξη'
		);
		const figure = box(STRESS).querySelector('[data-slot="check-rows-trailing"]');
		expect(figure).toHaveAttribute('data-muted');
	});

	it('🔴 D-W61-94 (`m-part.png`, `m-zero.png`): a row left out reads muted, its fields and its link go, the bar counts the chosen ones — none: «Δημιουργία ειδών», out', async () => {
		open();
		await ready();
		await user().click(screen.getByTestId(`till-from-services-edit-${STRESS}`));
		await user().click(box(STRESS));
		expect(box(STRESS)).toHaveAttribute('aria-checked', 'false');
		expect(box(STRESS).querySelector('[data-slot="check-rows-label"]')).toHaveClass(
			'text-muted-foreground'
		);
		expect(screen.queryByTestId(`till-from-services-edit-${STRESS}`)).toBeNull();
		expect(screen.queryByTestId(`till-from-services-fields-${STRESS}`)).toBeNull();
		expect(words(save())).toBe('Δημιουργία 1 είδους');
		await user().click(box(HOLTER));
		expect(words(save())).toBe('Δημιουργία ειδών');
		expect(save()).toBeDisabled();
		await user().click(box(STRESS));
		expect(box(STRESS)).toHaveAttribute('aria-checked', 'true');
		// Back in, it is closed: what it held stays, its fields wait to be asked again.
		expect(screen.queryByTestId(`till-from-services-fields-${STRESS}`)).toBeNull();
		expect(words(save())).toBe('Δημιουργία 1 είδους');
	});

	it('🔴 D-W61-94 (`m-done.png`): every service with its item — «Όλες οι υπηρεσίες σας έχουν είδος» and its line, «Έχουν ήδη είδος 5»; no bar', async () => {
		const items = PROFILE.map((service, index) =>
			itemRow(
				`0199a0d0-0000-7000-8000-0000000001${String(index).padStart(2, '0')}`,
				service.title,
				service.priceInCents,
				{
					doctorService: service
				}
			)
		);
		open({ server: { items } });
		await ready();
		const note = screen.getByTestId('till-from-services-done');
		expect(note).toHaveAttribute('data-tone', 'done');
		expect(words(note)).toBe(
			'Όλες οι υπηρεσίες σας έχουν είδος Όταν προσθέσετε νέα υπηρεσία στο προφίλ, θα τη βρείτε εδώ.'
		);
		expect(screen.queryByTestId('till-from-services-rows')).toBeNull();
		expect(screen.queryByTestId('till-from-services-vat')).toBeNull();
		expect(
			within(shown())
				.getAllByRole('heading', { level: 3 })
				.map((h) => words(h))
		).toEqual(['Έχουν ήδη είδος 5']);
		expect(screen.queryByTestId('till-from-services-save')).toBeNull();
	});

	it('🔴 D-W61-94 (`m-nosvc.png`): no service in the profile — «Δεν έχετε υπηρεσίες στο προφίλ σας», what to do, «Υπηρεσίες και τιμές» to screen 83; no bar', async () => {
		open({ server: { services: [], items: [] } });
		await waitFor(() => expect(screen.getByTestId('till-from-services-none')).toBeInTheDocument());
		const note = screen.getByTestId('till-from-services-none');
		expect(note).toHaveAttribute('data-tone', 'neutral');
		expect(words(note)).toBe(
			'Δεν έχετε υπηρεσίες στο προφίλ σας Προσθέστε τις υπηρεσίες που κλείνουν οι ασθενείς, και μετά φτιάξτε εδώ τα είδη τους. Υπηρεσίες και τιμές'
		);
		expect(screen.getByTestId('till-from-services-profile')).toHaveAttribute(
			'href',
			'/doctor/profile/services'
		);
		expect(screen.queryByTestId('till-from-services-save')).toBeNull();
	});

	it('🔴 D-W61-94 (`m-edit.png`, `till.js` `msDup`): «Έχετε ήδη είδος με αυτή την περιγραφή…» — the same text as an active item or as another CHOSEN row, neither accents nor case told apart; a warning, never a stop', async () => {
		const { calls } = open();
		await ready();
		await user().click(screen.getByTestId(`till-from-services-edit-${HOLTER}`));
		const description = field(`till-from-services-description-${HOLTER}`);
		expect(screen.queryByTestId(`till-from-services-duplicate-${HOLTER}`)).toBeNull();
		await user().clear(description);
		await user().type(description, 'ΙΑΤΡΙΚΑ ΑΝΑΛΩΣΙΜΑ');
		expect(screen.getByTestId(`till-from-services-duplicate-${HOLTER}`)).toHaveTextContent(
			'Έχετε ήδη είδος με αυτή την περιγραφή. Στη λίστα θα φαίνονται ίδια.'
		);
		await user().clear(description);
		await user().type(description, 'δοκιμασια κοπωσης');
		expect(screen.getByTestId(`till-from-services-duplicate-${HOLTER}`)).toBeInTheDocument();
		await user().click(box(STRESS));
		expect(screen.queryByTestId(`till-from-services-duplicate-${HOLTER}`)).toBeNull();
		await user().click(box(STRESS));
		expect(screen.getByTestId(`till-from-services-duplicate-${HOLTER}`)).toBeInTheDocument();
		await user().click(save());
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
	});

	it('🔴 D-W61-94 · U-217: from 950 beside the list of «Ρυθμίσεις ταμείου», «Είδη και τιμές» its row and over the title, no «‹»', async () => {
		open({ wide: true });
		await ready();
		expect(screen.getByTestId('till-settings')).toHaveAttribute('data-section', 'items');
		expect(screen.getByTestId('till-settings-items')).toHaveAttribute('aria-current', 'page');
		const eyebrow = shown().querySelector('[data-slot="step-screen-eyebrow"]');
		expect(eyebrow).toHaveTextContent('Είδη και τιμές');
		expect(eyebrow).toHaveClass('hidden', 'split:block');
		expect(screen.getByTestId('till-from-services-back').parentElement).toHaveClass('split:hidden');
	});
});

describe('«Από τις υπηρεσίες μου» — its VAT under each scheme (U-253 · D-W61-94)', () => {
	it('🔴 U-253 (`m-taxed.png`): a profession with VAT — «ΦΠΑ 24 %, όπως ισχύει για την ειδικότητά σας. Τον αλλάζετε μέσα σε κάθε είδος.»', async () => {
		open({ server: cardiologist({ defaults: TAXED }) });
		await ready();
		expect(screen.getByTestId('till-from-services-vat')).toHaveTextContent(
			'ΦΠΑ 24 %, όπως ισχύει για την ειδικότητά σας. Τον αλλάζετε μέσα σε κάθε είδος.'
		);
		expect(screen.queryByTestId('till-from-services-cause-row')).toBeNull();
	});

	it('🔴 U-253 (`m-reduced.png`): «Μειωμένοι συντελεστές» — what the receipts carry beside it; an exempt doctor keeps the article 22', async () => {
		open({ server: cardiologist({ defaults: { ...TAXED, issuerVatCategory: 'reduced' } }) });
		await ready();
		expect(screen.getByTestId('till-from-services-vat')).toHaveTextContent(
			'ΦΠΑ 24 % (στις αποδείξεις σας 17 %), όπως ισχύει για την ειδικότητά σας. Τον αλλάζετε μέσα σε κάθε είδος.'
		);
		cleanup();
		open({ server: cardiologist({ defaults: { ...EXEMPT, issuerVatCategory: 'reduced' } }) });
		await ready();
		expect(screen.getByTestId('till-from-services-vat')).toHaveTextContent(
			'Χωρίς ΦΠΑ (άρθρο 22), όπως ισχύει για την ειδικότητά σας.'
		);
	});

	it('🔴 D-W61-90 · U-253: «Απαλλαγή από ΦΠΑ σε όλα» for a doctor who is exempt — «Χωρίς ΦΠΑ, με το ειδικό καθεστώς σας.», no reason asked, none sent', async () => {
		const { calls } = open({
			server: cardiologist({ defaults: { ...EXEMPT, issuerVatCategory: 'zero' } })
		});
		await ready();
		expect(words(screen.getByTestId('till-from-services-vat'))).toBe(
			'Χωρίς ΦΠΑ, με το ειδικό καθεστώς σας.'
		);
		expect(screen.queryByTestId('till-from-services-cause-row')).toBeNull();
		await user().click(save());
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0].body).not.toHaveProperty('vatExemption');
	});

	it('🔴 D-W61-90 / 94 / 95 (`m-regzero.png`, `m-cause.png`): «Απαλλαγή από ΦΠΑ σε όλα» with services that carry VAT — «Αιτία απαλλαγής · Δεν έχετε διαλέξει»; without one «Διαλέξτε αιτία απαλλαγής.» and nothing sent; its list says it holds for all; the one chosen is sent once', async () => {
		const { calls } = open({
			server: cardiologist({ defaults: { ...TAXED, issuerVatCategory: 'zero' } })
		});
		await ready();
		expect(words(screen.getByTestId('till-from-services-vat'))).toBe(
			'Χωρίς ΦΠΑ, με το ειδικό καθεστώς σας.'
		);
		const row = screen.getByTestId('till-from-services-cause');
		expect(words(row)).toBe('Αιτία απαλλαγής Δεν έχετε διαλέξει');
		await user().click(save());
		const missing = await screen.findByTestId('till-from-services-cause-error');
		expect(missing).toHaveTextContent('Διαλέξτε αιτία απαλλαγής.');
		expect(missing).toHaveAttribute('role', 'alert');
		expect(writes(calls)).toEqual([]);
		await user().click(within(row).getByRole('button'));
		const dialog = await screen.findByTestId('till-from-services-cause-dialog');
		expect(dialog).toHaveTextContent(
			'Από τον επίσημο κατάλογο της ΑΑΔΕ. Ισχύει για όλα τα είδη που θα φτιαχτούν τώρα. Ρωτήστε τον λογιστή σας ποια ισχύει για εσάς.'
		);
		expect(dialog).toHaveTextContent('Άρθρο 22 του Κώδικα ΦΠΑ');
		await user().click(dialog.querySelector('[data-value="27"]') as HTMLElement);
		await waitFor(() => expect(words(row)).toBe('Αιτία απαλλαγής Λοιπές εξαιρέσεις ΦΠΑ'));
		expect(screen.queryByTestId('till-from-services-cause-error')).toBeNull();
		await user().click(save());
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0].body).toEqual({
			items: [
				{ doctorServiceId: HOLTER, description: 'Holter ρυθμού', totalAmountInCents: 8000 },
				{ doctorServiceId: STRESS, description: 'Δοκιμασία κόπωσης', totalAmountInCents: 7000 }
			],
			vatExemption: 27
		});
	});
});

describe('«Δημιουργία {ν} ειδών» (D-W61-90 · D-W61-95)', () => {
	it('🔴 D-W61-90 · U-260 · U-65.6: the chosen rows in the page’s order with their text and final price (empty 0) — never a VAT, a type, a unit or a doctor ⇒ «Δημιουργήθηκαν 2 είδη», the lists, the services, the readiness read again, the section in place of the page', async () => {
		const { calls, toasts, onWrite } = open();
		await ready();
		await user().click(screen.getByTestId(`till-from-services-edit-${HOLTER}`));
		const description = field(`till-from-services-description-${HOLTER}`);
		await user().clear(description);
		await user().type(description, '  Holter ρυθμού 24 ωρών  ');
		await user().click(screen.getByTestId(`till-from-services-edit-${STRESS}`));
		await user().clear(field(`till-from-services-price-${STRESS}`));
		const before = {
			services: reads(calls, `${ITEMS_PATH}/profile-services`).length,
			list: reads(calls, ITEMS_PATH).length,
			readiness: reads(calls, '/doctor/activation/readiness').length
		};
		await user().click(save());
		await waitFor(() => expect(toasts.current?.message).toBe('Δημιουργήθηκαν 2 είδη'));
		expect(writes(calls)).toEqual([
			{
				method: 'POST',
				path: FROM_SERVICES,
				body: {
					items: [
						{
							doctorServiceId: HOLTER,
							description: 'Holter ρυθμού 24 ωρών',
							totalAmountInCents: 8000
						},
						{ doctorServiceId: STRESS, description: 'Δοκιμασία κόπωσης', totalAmountInCents: 0 }
					]
				}
			}
		]);
		expect(reads(calls, `${ITEMS_PATH}/profile-services`).length).toBeGreaterThan(before.services);
		expect(reads(calls, ITEMS_PATH).length).toBeGreaterThan(before.list);
		expect(reads(calls, '/doctor/activation/readiness').length).toBeGreaterThan(before.readiness);
		expect(onWrite).toHaveBeenCalled();
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings/items', {
			replaceState: true
		});
		// What was sent stays on the page until it leaves (the reads after it hold no row any more).
		expect(
			within(screen.getByTestId('till-from-services-rows')).getAllByRole('checkbox')
		).toHaveLength(2);
		expect(save()).toBeDisabled();
	});

	it('🔴 D-W61-94: one row left — «Δημιουργία 1 είδους» ⇒ «Δημιουργήθηκε 1 είδος»; the one left out is not sent', async () => {
		const { calls, toasts } = open();
		await ready();
		await user().click(box(HOLTER));
		await user().click(save());
		await waitFor(() => expect(toasts.current?.message).toBe('Δημιουργήθηκε 1 είδος'));
		expect(writes(calls).map((call) => call.body)).toEqual([
			{
				items: [
					{ doctorServiceId: STRESS, description: 'Δοκιμασία κόπωσης', totalAmountInCents: 7000 }
				]
			}
		]);
	});

	it('🔴 D-W61-95 (`m-err.png`): a chosen row without text and a half-typed price — the row opens by itself, each field its line, nothing sent; a row left out is never checked', async () => {
		const { calls } = open();
		await ready();
		await user().click(screen.getByTestId(`till-from-services-edit-${HOLTER}`));
		await user().clear(field(`till-from-services-description-${HOLTER}`));
		await user().clear(field(`till-from-services-price-${HOLTER}`));
		await user().type(field(`till-from-services-price-${HOLTER}`), '80,');
		await user().click(screen.getByTestId(`till-from-services-edit-${HOLTER}`));
		expect(screen.queryByTestId(`till-from-services-fields-${HOLTER}`)).toBeNull();
		// The row says the profile's name while its text is empty, and no price while it is no amount.
		expect(rowWords(HOLTER)).toBe('Holter ρυθμού | Στο προφίλ «Holter ρυθμού» | ');
		await user().click(save());
		const fields = await screen.findByTestId(`till-from-services-fields-${HOLTER}`);
		expect(fields).toHaveTextContent('Γράψτε την περιγραφή.');
		expect(fields).toHaveTextContent('Γράψτε ποσό, π.χ. 60 ή 60,50.');
		expect(screen.queryByTestId(`till-from-services-fields-${STRESS}`)).toBeNull();
		expect(writes(calls)).toEqual([]);
		// Left out, it is never in the way.
		await user().click(box(HOLTER));
		await user().click(save());
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0].body).toEqual({
			items: [
				{ doctorServiceId: STRESS, description: 'Δοκιμασία κόπωσης', totalAmountInCents: 7000 }
			]
		});
	});

	it.each([
		[409, 'EC415', 'Already exist: ITEM_SERVICE_TAKEN: An item already has this service.'],
		[404, 'EC404', 'Not found: ITEM_SERVICE_NOT_FOUND: The service is not in the profile.'],
		[422, 'EC422', 'Validation Error: ITEM_EXEMPTION_NOT_ALLOWED: no reason here.'],
		[403, 'EC403', 'Doctor PAYMENTS license must be active before ERP module access.'],
		[500, 'EC500', 'Internal']
	] as const)(
		'🔴 D-W61-95: a %s (something changed meanwhile, the licence, any other) — the page’s facts read again, «Η αλλαγή δεν αποθηκεύτηκε…», never the server’s words',
		async (status, code, said) => {
			const { calls, toasts } = open({
				server: cardiologist({ write: refused(status, said, code) })
			});
			await ready();
			const before = reads(calls, `${ITEMS_PATH}/profile-services`).length;
			await user().click(save());
			await waitFor(() =>
				expect(toasts.current?.message).toBe(
					'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
				)
			);
			expect(toasts.current?.message).not.toMatch(/PAYMENTS|license|EC\d|ITEM_|exist/u);
			expect(reads(calls, `${ITEMS_PATH}/profile-services`).length).toBeGreaterThan(before);
			expect(vi.mocked(goto)).not.toHaveBeenCalled();
			// The bar answers again once the refused write has settled (nothing was sent: the page stays).
			await waitFor(() => expect(save()).not.toBeDisabled());
		}
	);

	it.each([
		['Validation Error: ITEM_EXEMPTION_REQUIRED: a reason is required.'],
		['Validation Error: ITEM_VAT_IN_EXEMPT_REGIME: VAT under the scheme.']
	] as const)(
		'🔴 D-W61-95: «%s» — the scheme’s own sentence of «Το είδος», the VAT read again',
		async (said) => {
			const { calls, toasts } = open({
				server: cardiologist({ write: refused(422, said, 'EC422') })
			});
			await ready();
			const before = reads(calls, `${ITEMS_PATH}/defaults`).length;
			await user().click(save());
			await waitFor(() =>
				expect(toasts.current?.message).toBe(
					'Με το ειδικό καθεστώς «Απαλλαγή από ΦΠΑ σε όλα» καμία απόδειξή σας δεν έχει ΦΠΑ. Το είδος χρειάζεται μόνο την αιτία της απαλλαγής.'
				)
			);
			expect(reads(calls, `${ITEMS_PATH}/defaults`).length).toBeGreaterThan(before);
		}
	);

	it('🔴 D-W61-95: too many writes — the bound’s words, nothing read again; a 401 ends the session, no toast', async () => {
		let opened = open({ server: cardiologist({ write: refused(429, 'Too many', 'EC429') }) });
		await ready();
		const before = reads(opened.calls, `${ITEMS_PATH}/profile-services`).length;
		await user().click(save());
		await waitFor(() =>
			expect(opened.toasts.current?.message).toBe('Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.')
		);
		expect(reads(opened.calls, `${ITEMS_PATH}/profile-services`)).toHaveLength(before);
		cleanup();
		opened = open({ server: cardiologist({ write: refused(401, 'Unauthorized', 'EC401') }) });
		await ready();
		await user().click(save());
		await waitFor(() => expect(opened.expire).toHaveBeenCalled());
		expect(opened.toasts.current).toBeNull();
	});
});

describe('«Από τις υπηρεσίες μου» — the page goes to the first problem (D-W61-95 · D-W61-8G, `till.js` `msSave`)', () => {
	let scroll: MockInstance<Element['scrollIntoView']>;
	beforeEach(() => {
		scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
	});
	afterEach(() => {
		scroll.mockRestore();
	});
	const scrolled = () => scroll.mock.contexts as Element[];

	it('🔴 D-W61-8G: the SECOND row’s price and then the reason — the first problem from the top, its line in the middle, once drawn', async () => {
		open({ server: cardiologist({ defaults: { ...TAXED, issuerVatCategory: 'zero' } }) });
		await ready();
		await user().click(screen.getByTestId(`till-from-services-edit-${STRESS}`));
		await user().clear(field(`till-from-services-price-${STRESS}`));
		await user().type(field(`till-from-services-price-${STRESS}`), '1,234');
		await user().click(screen.getByTestId(`till-from-services-edit-${STRESS}`));
		await user().click(save());
		await waitFor(() => expect(scroll).toHaveBeenCalledTimes(1));
		expect(scroll).toHaveBeenCalledWith({ block: 'center' });
		expect(scrolled()[0]).toHaveTextContent('Γράψτε ποσό, π.χ. 60 ή 60,50.');
		expect(scrolled()[0]).toHaveAttribute('data-state', 'error');
		expect(screen.getByTestId(`till-from-services-fields-${STRESS}`)).toContainElement(
			scrolled()[0] as HTMLElement
		);
		await user().clear(field(`till-from-services-price-${STRESS}`));
		await user().click(save());
		await waitFor(() => expect(scroll).toHaveBeenCalledTimes(2));
		expect(scrolled()[1]).toBe(screen.getByTestId('till-from-services-cause-error'));
	});

	it('🔴 D-W61-8G (negative): no problem — the write goes, the page never scrolls', async () => {
		const { calls } = open();
		await ready();
		await user().click(save());
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(scroll).not.toHaveBeenCalled();
	});
});

describe('«Από τις υπηρεσίες μου» — the till’s licence alone, an ended licence, a read without an answer, the doctor’s words', () => {
	it.each([
		['the till’s licence alone', 'payments', 'ACTIVE'],
		['an ended licence', 'doctor', 'EXPIRED']
	] as const)(
		'🔴 D-W61-93 (negative): for %s the page is never drawn — the section stands in its place (the screen sends the address back) and nothing of the profile is read',
		async (_who, kind, till) => {
			const { calls } = open({ kind, till });
			await waitFor(() => expect(screen.getByTestId('till-items')).toBeInTheDocument());
			expect(screen.queryByTestId('till-from-services')).toBeNull();
			expect(reads(calls, `${ITEMS_PATH}/profile-services`)).toEqual([]);
			expect(writes(calls)).toEqual([]);
		}
	);

	it('a read without an answer — «Δοκιμάστε ξανά» reads it again; a 401 ends the session once', async () => {
		const server = cardiologist({ servicesRead: refused(503, 'down', 'EC503') });
		const { calls } = open({ server });
		await waitFor(() => expect(screen.getByTestId('till-from-services-error')).toBeInTheDocument());
		expect(screen.queryByTestId('till-from-services-save')).toBeNull();
		delete server.servicesRead;
		const before = reads(calls, `${ITEMS_PATH}/profile-services`).length;
		await user().click(screen.getByTestId('till-from-services-retry'));
		await ready();
		expect(reads(calls, `${ITEMS_PATH}/profile-services`).length).toBeGreaterThan(before);
		cleanup();
		const ended = open({
			server: cardiologist({ servicesRead: refused(401, 'Unauthorized', 'EC401') })
		});
		await waitFor(() => expect(ended.expire).toHaveBeenCalledTimes(1));
	});

	it('(negative) U-65.6: a service’s name and what is typed are text — never markup; a control character typed or pasted is cut, a letter in the price leaves nothing', async () => {
		const { calls } = open({
			server: {
				services: [{ id: HOLTER, title: '<img src=x onerror=alert(1)>', priceInCents: 8000 }],
				items: []
			}
		});
		await ready();
		expect(shown().querySelector('img')).toBeNull();
		expect(rowWords(HOLTER)).toBe('<img src=x onerror=alert(1)> | Όπως στο προφίλ | 80,00 €');
		await user().click(screen.getByTestId(`till-from-services-edit-${HOLTER}`));
		const description = field(`till-from-services-description-${HOLTER}`);
		await user().clear(description);
		await user().type(description, '<b>Holter</b>');
		await user().click(description);
		await user().paste('\u0007x');
		expect(description.value).toBe('<b>Holter</b>x');
		expect(shown().querySelector('b')).toBeNull();
		const price = field(`till-from-services-price-${HOLTER}`);
		await user().clear(price);
		await user().type(price, 'abc-1e5');
		expect(price.value).toBe('15');
		await user().click(save());
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0].body).toEqual({
			items: [{ doctorServiceId: HOLTER, description: '<b>Holter</b>x', totalAmountInCents: 1500 }]
		});
	});
});
