import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding, type DoctorStandingKind } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import Harness from '$modules/till/ui/settings/page/till-settings.harness.svelte';
import type { TillItemsPage } from '../types';

/*
 * Wave 6.1 · screen 105 «Το είδος» (U-245, U-253, U-255, U-260, U-262; D-W61-87 … 8C): a new item and one item of the
 * doctor's, under «Είδη και τιμές» inside the page of «Ρυθμίσεις ταμείου». The server stubbed at `fetch` (the contract's
 * envelopes, `w61-b8` «Σχήματα» and «Κωδικοί άρνησης»), its state kept here so a write changes what is read next;
 * made-up items and services (the prototype's words, `till.js` `itInit`).
 */

const ITEMS_PATH = '/erp-item/items';
const VISIT_ITEM = '0199a0d0-0000-7000-8000-00000000a001';
const CHECK_ITEM = '0199a0d0-0000-7000-8000-00000000a002';
const GOODS_ITEM = '0199a0d0-0000-7000-8000-00000000a003';
const TAXED_ITEM = '0199a0d0-0000-7000-8000-00000000a004';
const NEW_ITEM = '0199a0d0-0000-7000-8000-00000000a0ff';
const VISIT = '0199a0d0-0000-7000-8000-00000000c001';
const CHECK = '0199a0d0-0000-7000-8000-00000000c002';
const HOLTER = '0199a0d0-0000-7000-8000-00000000c003';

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
	servicesOnDefault: 4,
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
	items?: Record<string, unknown>[];
	services?: { id: string; title: string; priceInCents: number }[];
	defaults?: Record<string, unknown>;
	itemRead?: Reply;
	write?: Reply;
	reference?: Reply;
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

/** The server of the page: its reads from the state kept here, its writes as the spec says; every call kept. */
function serve(server: Server) {
	const calls: Call[] = [];
	const items = () => server.items ?? [];
	const active = () => items().filter((row) => row.archivedAt === null);
	const serviceOf = (id: unknown) => (server.services ?? []).find((entry) => entry.id === id);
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
				const rows = url.searchParams.get('archived') === 'true' ? [] : active();
				reply = ok({ rows, total: rows.length, limit: 100, offset: 0 });
			}
			if (path === `${ITEMS_PATH}/services-without-item`) reply = ok([]);
			if (path === `${ITEMS_PATH}/defaults`) reply = ok(server.defaults ?? EXEMPT);
			if (path === `${ITEMS_PATH}/reference-data`) reply = server.reference ?? ok(REFERENCE);
			if (path === `${ITEMS_PATH}/profile-services`) {
				reply = ok(
					(server.services ?? []).map((entry) => {
						const tied = active().find(
							(row) => (row.doctorService as { id: string } | null)?.id === entry.id
						);
						return {
							...entry,
							item: tied ? { id: tied.id, description: tied.description } : null
						};
					})
				);
			}
			const id = path.startsWith(`${ITEMS_PATH}/`) ? path.split('/')[3] : '';
			const found = items().find((row) => row.id === id);
			if (found && method === 'GET') reply = server.itemRead ?? ok(found);
			if (path === ITEMS_PATH && method === 'POST') {
				const made = itemRow(NEW_ITEM, String(body.description), Number(body.totalAmountInCents), {
					type: body.type,
					vatRate: body.vatRate,
					vatExemption: body.vatExemption,
					doctorService: serviceOf(body.doctorServiceId) ?? null
				});
				reply = server.write ?? ok(made, 201);
				if (!server.write) server.items = [...items(), made];
			}
			if (found && method === 'PATCH') {
				if (server.write) reply = server.write;
				else {
					const next = { ...found, ...body };
					if ('doctorServiceId' in body) {
						for (const row of items()) {
							if ((row.doctorService as { id: string } | null)?.id === body.doctorServiceId) {
								row.doctorService = null;
							}
						}
						next.doctorService = serviceOf(body.doctorServiceId) ?? null;
						delete next.doctorServiceId;
					}
					server.items = items().map((row) => (row.id === id ? next : row));
					reply = ok(next);
				}
			}
			if (found && method === 'DELETE') {
				if (server.write) reply = server.write;
				else {
					const gone = { ...found, archivedAt: '2026-11-29T00:00:00.000Z' };
					server.items = items().map((row) => (row.id === id ? gone : row));
					reply = ok(gone);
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
	page,
	wide = false,
	kind = 'doctor',
	till = 'ACTIVE'
}: {
	server?: Server;
	page: TillItemsPage;
	wide?: boolean;
	kind?: DoctorStandingKind;
	till?: 'ACTIVE' | 'EXPIRED';
}) {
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
		props: { client, session, standing, toasts, section: 'items', itemsPage: page, onWrite }
	});
	return { calls, toasts, onWrite, expire, server };
}

/** The cardiologist of the prototype (`flagship-doctor-1` of the seed): tied items, goods, one with VAT. */
function cardiologist(extra: Partial<Server> = {}): Server {
	return {
		items: [
			itemRow(VISIT_ITEM, 'Ιατρική επίσκεψη', 6000, {
				doctorService: { id: VISIT, title: 'Απλή επίσκεψη', priceInCents: 6000 }
			}),
			itemRow(CHECK_ITEM, 'Επανέλεγχος', 4000, {
				doctorService: { id: CHECK, title: 'Επανέλεγχος', priceInCents: 4000 }
			}),
			itemRow(GOODS_ITEM, 'Ιατρικά αναλώσιμα', 500, {
				type: 'good',
				measurementUnit: 'litre',
				vatRate: 24,
				vatExemption: null
			}),
			itemRow(TAXED_ITEM, 'Ιατρική υπηρεσία εκτός απαλλαγής', 0, {
				vatRate: 24,
				vatExemption: null
			})
		],
		services: [
			{ id: VISIT, title: 'Απλή επίσκεψη', priceInCents: 6000 },
			{ id: CHECK, title: 'Επανέλεγχος', priceInCents: 4000 },
			{ id: HOLTER, title: 'Holter ρυθμού', priceInCents: 8000 }
		],
		...extra
	};
}

const ITEM = (itemId: string): TillItemsPage => ({ kind: 'item', itemId });
const NEW: TillItemsPage = { kind: 'new' };
const user = () => userEvent.setup({ delay: null });
const words = (element: Element | null | undefined) =>
	element?.textContent?.replace(/\s+/gu, ' ').trim();
const form = () => screen.getByTestId('till-item');
const field = (testId: string) => screen.getByTestId(testId) as HTMLInputElement;
const ready = () =>
	waitFor(() => expect(screen.getByTestId('till-item-fields')).toBeInTheDocument(), {
		timeout: 2000
	});
const writes = (calls: Call[]) => calls.filter((call) => call.method !== 'GET');
const reads = (calls: Call[], path: string) =>
	calls.filter((call) => call.method === 'GET' && call.path === path);
const rate = (value: string) =>
	screen.getByTestId('till-item-rates').querySelector(`[data-value="${value}"]`) as HTMLElement;
const pickRow = (testId: string) => screen.getByTestId(testId);
const pickValue = (testId: string) =>
	words(pickRow(testId).querySelector('[data-slot="till-item-pick-value"]'));
async function choose(rowTestId: string, dialogTestId: string, value: string) {
	await user().click(within(pickRow(rowTestId)).getByRole('button'));
	const dialog = await screen.findByTestId(dialogTestId);
	await user().click(dialog.querySelector(`[data-value="${value}"]`) as HTMLElement);
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('«Το είδος» — an item of the doctor’s (wave 6.1 · screen 105, D-W61-87 … 89)', () => {
	// U-274.1 · D-W62-8D (card w62-w8): «Όρια προειδοποίησης» ⇒ «Όρια» — the limits stop the receipt, they do not only warn.
	it('🔴 D-W61-87 · D-W61-89 · U-260 (`105-item/shots/m-open.png`): below 950 a page of its own — «‹» to «Είδη και τιμές», the SAVED description as the title (two lines at most), «Περιγραφή στην απόδειξη» with what it is and that the profile’s name does not change, «Ίδια με το προφίλ: «Απλή επίσκεψη»», the final price with two decimals, «ΦΠΑ» whole with its reason, «Περισσότερα», «Όρια» closed, «Αρχειοθέτηση είδους»; «Αποθήκευση» waits for a change', async () => {
		open({ server: cardiologist(), page: ITEM(VISIT_ITEM) });
		await ready();
		expect(screen.getByTestId('till-item-back')).toHaveAttribute(
			'href',
			'/doctor/till-settings/items'
		);
		expect(screen.getByTestId('till-item-back').parentElement).toHaveClass('split:hidden');
		const title = within(form()).getByRole('heading', { level: 2 });
		expect(title).toHaveTextContent('Ιατρική επίσκεψη');
		expect(title).toHaveClass('line-clamp-2');
		expect(form().querySelector('[data-slot="step-screen-eyebrow"]')).toHaveTextContent(
			'Είδη και τιμές'
		);
		expect(field('till-item-description').value).toBe('Ιατρική επίσκεψη');
		expect(field('till-item-description')).toHaveAttribute('maxlength', '500');
		expect(form()).toHaveTextContent(
			'Αυτό γράφει η απόδειξη και αυτό διαβιβάζεται στην ΑΑΔΕ. Το όνομα στο προφίλ σας δεν αλλάζει.'
		);
		expect(screen.getByTestId('till-item-same')).toHaveTextContent(
			'Ίδια με το προφίλ: «Απλή επίσκεψη»'
		);
		expect(field('till-item-price').value).toBe('60,00');
		expect(field('till-item-price')).toHaveAttribute('inputmode', 'decimal');
		expect(rate('0')).toHaveAttribute('aria-checked', 'true');
		expect(
			[...screen.getByTestId('till-item-rates').querySelectorAll('[role="radio"]')].map(words)
		).toEqual([
			'24 % Κανονικός συντελεστής',
			'13 % Μειωμένος συντελεστής',
			'6 % Υπερμειωμένος συντελεστής',
			'Χωρίς ΦΠΑ Με αιτία απαλλαγής'
		]);
		expect(pickValue('till-item-cause')).toBe('Άρθρο 22 του Κώδικα ΦΠΑ');
		expect(screen.queryByTestId('till-item-split')).toBeNull();
		expect(pickValue('till-item-type')).toBe('Υπηρεσία');
		expect(screen.queryByTestId('till-item-unit')).toBeNull();
		expect(pickValue('till-item-link')).toBe('Απλή επίσκεψη · 60,00 € στο προφίλ');
		expect(screen.getByTestId('till-item-link-help')).toHaveTextContent(
			'Η απόδειξη ενός ραντεβού αυτής της υπηρεσίας συμπληρώνεται μόνη της με αυτό το είδος.'
		);
		expect(screen.getByTestId('till-item-limits')).toHaveAttribute('aria-expanded', 'false');
		expect(screen.queryByTestId('till-item-limits-fields')).toBeNull();
		expect(screen.getByTestId('till-item-archive').querySelector('span')).toHaveClass(
			'underline',
			'text-accent'
		);
		expect(screen.getByTestId('till-item-save')).toBeDisabled();
		expect(screen.getByTestId('till-item-save')).toHaveTextContent('Αποθήκευση');
	});

	it('🔴 U-260.2 · U-260.3 (`m-same.png`): «Ίδια με το προφίλ» writes the service’s name in the field — «Τώρα είναι ίδια.», the button goes; it holds only with «Αποθήκευση» (`PATCH` of the description alone) ⇒ «Αποθηκεύτηκε.» ⇒ the section; the lists, the services, the VAT, the readiness read again', async () => {
		const { calls, toasts, onWrite } = open({ server: cardiologist(), page: ITEM(VISIT_ITEM) });
		await ready();
		await user().click(screen.getByTestId('till-item-same'));
		expect(field('till-item-description').value).toBe('Απλή επίσκεψη');
		expect(form()).toHaveTextContent('Τώρα είναι ίδια.');
		expect(screen.queryByTestId('till-item-same')).toBeNull();
		expect(writes(calls)).toEqual([]);
		const before = {
			list: reads(calls, ITEMS_PATH).length,
			services: reads(calls, `${ITEMS_PATH}/profile-services`).length,
			readiness: reads(calls, '/doctor/activation/readiness').length
		};
		await user().click(screen.getByTestId('till-item-save'));
		await waitFor(() => expect(toasts.current?.message).toBe('Αποθηκεύτηκε.'));
		expect(writes(calls)).toEqual([
			{
				method: 'PATCH',
				path: `${ITEMS_PATH}/${VISIT_ITEM}`,
				body: { description: 'Απλή επίσκεψη' }
			}
		]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings/items', {
			replaceState: true
		});
		expect(reads(calls, ITEMS_PATH).length).toBeGreaterThanOrEqual(before.list);
		expect(reads(calls, `${ITEMS_PATH}/profile-services`).length).toBeGreaterThan(before.services);
		expect(reads(calls, '/doctor/activation/readiness').length).toBeGreaterThan(before.readiness);
		expect(onWrite).toHaveBeenCalled();
	});

	it('🔴 U-260.2 (`m-same.png`): an item whose words are its service’s — «Τώρα είναι ίδια.», no button', async () => {
		open({ server: cardiologist(), page: ITEM(CHECK_ITEM) });
		await ready();
		expect(form()).toHaveTextContent('Τώρα είναι ίδια.');
		expect(screen.queryByTestId('till-item-same')).toBeNull();
	});

	it('🔴 D-W61-89 (`m-good.png`): goods — «Μονάδα μέτρησης» in the place of the service, its unit, 24 % and the split of the price; no «Υπηρεσία στο προφίλ»', async () => {
		open({ server: cardiologist(), page: ITEM(GOODS_ITEM) });
		await ready();
		expect(pickValue('till-item-type')).toBe('Εμπόρευμα');
		expect(pickValue('till-item-unit')).toBe('Λίτρα');
		expect(screen.queryByTestId('till-item-link')).toBeNull();
		expect(screen.queryByTestId('till-item-link-help')).toBeNull();
		expect(rate('24')).toHaveAttribute('aria-checked', 'true');
		expect(screen.queryByTestId('till-item-cause')).toBeNull();
		expect(words(screen.getByTestId('till-item-split'))).toBe(
			'Καθαρή αξία 4,03 € · ΦΠΑ 24 % 0,97 €'
		);
	});

	it('🔴 D-W61-89 (`m-noprice.png`, `m-vat.png`): no price — the field empty with «Τιμή στην απόδειξη» in it and no split; a price typed with 24 % — «Καθαρή αξία 48,39 € · ΦΠΑ 24 % 11,61 €»', async () => {
		open({ server: cardiologist(), page: ITEM(TAXED_ITEM) });
		await ready();
		expect(field('till-item-price').value).toBe('');
		expect(field('till-item-price')).toHaveAttribute('placeholder', 'Τιμή στην απόδειξη');
		expect(screen.queryByTestId('till-item-split')).toBeNull();
		await user().type(field('till-item-price'), '60');
		expect(words(screen.getByTestId('till-item-split'))).toBe(
			'Καθαρή αξία 48,39 € · ΦΠΑ 24 % 11,61 €'
		);
		await user().click(rate('13'));
		expect(words(screen.getByTestId('till-item-split'))).toBe(
			'Καθαρή αξία 53,10 € · ΦΠΑ 13 % 6,90 €'
		);
	});

	it('🔴 D-W61-89 (`m-link.png`): «Υπηρεσία στο προφίλ» — «Καμία» and each service with its price, «τώρα με το είδος «…»» for another item’s; another one ⇒ `PATCH {doctorServiceId}` (the server moves it); «Καμία» ⇒ `null`; the description and the price never follow', async () => {
		const { calls } = open({ server: cardiologist(), page: ITEM(TAXED_ITEM) });
		await ready();
		expect(pickValue('till-item-link')).toBe('Καμία');
		expect(screen.getByTestId('till-item-link-help')).toHaveTextContent(
			'Χωρίς υπηρεσία, το είδος το διαλέγετε εσείς την ώρα της απόδειξης.'
		);
		await user().click(within(pickRow('till-item-link')).getByRole('button'));
		const dialog = await screen.findByTestId('till-item-link-dialog');
		expect(screen.getByTestId('till-item-link-dialog-lead')).toHaveTextContent(
			'Κάθε υπηρεσία έχει ένα είδος. Η περιγραφή και η τιμή του είδους δεν αλλάζουν με τη σύνδεση.'
		);
		expect(within(dialog).getAllByRole('radio').map(words)).toEqual([
			'Καμία Το είδος το διαλέγετε εσείς στην απόδειξη.',
			'Απλή επίσκεψη 60,00 € στο προφίλ · τώρα με το είδος «Ιατρική επίσκεψη»',
			'Επανέλεγχος 40,00 € στο προφίλ · τώρα με το είδος «Επανέλεγχος»',
			'Holter ρυθμού 80,00 € στο προφίλ'
		]);
		await user().click(dialog.querySelector(`[data-value="${VISIT}"]`) as HTMLElement);
		expect(pickValue('till-item-link')).toBe('Απλή επίσκεψη · 60,00 € στο προφίλ');
		expect(field('till-item-description').value).toBe('Ιατρική υπηρεσία εκτός απαλλαγής');
		await user().click(screen.getByTestId('till-item-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0]).toEqual({
			method: 'PATCH',
			path: `${ITEMS_PATH}/${TAXED_ITEM}`,
			body: { doctorServiceId: VISIT }
		});
		cleanup();
		const again = open({ server: cardiologist(), page: ITEM(VISIT_ITEM) });
		await ready();
		await choose('till-item-link', 'till-item-link-dialog', 'none');
		await user().click(screen.getByTestId('till-item-save'));
		await waitFor(() => expect(writes(again.calls)).toHaveLength(1));
		expect(writes(again.calls)[0].body).toEqual({ doctorServiceId: null });
	});

	it('🔴 D-W61-89 (`m-type.png`): «Τύπος» — three with what each is and the note of the retail receipt; goods bring «Μονάδα μέτρησης» and hide the service; the VAT of an item that exists stays', async () => {
		const { calls } = open({ server: cardiologist(), page: ITEM(TAXED_ITEM) });
		await ready();
		await user().click(within(pickRow('till-item-type')).getByRole('button'));
		const dialog = await screen.findByTestId('till-item-type-dialog');
		expect(screen.getByTestId('till-item-type-dialog-lead')).toHaveTextContent(
			'Εμπόρευμα και προϊόν δεν μπαίνουν σε απόδειξη παροχής υπηρεσιών: κόβονται με απόδειξη λιανικής ή τιμολόγιο πώλησης.'
		);
		expect(within(dialog).getAllByRole('radio').map(words)).toEqual([
			'Υπηρεσία Επίσκεψη, εξέταση, συνεδρία, γνωμάτευση.',
			'Εμπόρευμα Κάτι που αγοράζετε και το πουλάτε όπως είναι, π.χ. αναλώσιμα.',
			'Προϊόν Κάτι που φτιάχνετε εσείς και το πουλάτε.'
		]);
		await user().click(dialog.querySelector('[data-value="product"]') as HTMLElement);
		expect(pickValue('till-item-type')).toBe('Προϊόν');
		expect(pickValue('till-item-unit')).toBe('Τεμάχια');
		expect(screen.queryByTestId('till-item-link')).toBeNull();
		await choose('till-item-unit', 'till-item-unit-dialog', 'kilogram');
		expect(pickValue('till-item-unit')).toBe('Κιλά');
		expect(rate('24')).toHaveAttribute('aria-checked', 'true');
		await user().click(screen.getByTestId('till-item-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0].body).toEqual({ type: 'product', measurementUnit: 'kilogram' });
	});

	// U-274.1 · D-W62-8D (card w62-w8): the words of the limits say what the server does — the receipt is not issued.
	it('🔴 D-W61-89 (`m-limits.png`): «Όρια» open — two optional fields and what they do; a limit under the price, a limit that is no amount, a quantity that is no number stop «Αποθήκευση» with their words; a good one is sent in cents', async () => {
		const { calls } = open({ server: cardiologist(), page: ITEM(VISIT_ITEM) });
		await ready();
		expect(screen.getByTestId('till-item-limits')).toHaveTextContent(/^Όρια$/u);
		await user().click(screen.getByTestId('till-item-limits'));
		expect(screen.getByTestId('till-item-limits')).toHaveAttribute('aria-expanded', 'true');
		expect(screen.getByTestId('till-item-limits-fields')).toHaveTextContent(
			'Αν μια γραμμή τα ξεπεράσει, η απόδειξη δεν κόβεται μέχρι να τη διορθώσετε. Πιάνει ένα μηδενικό παραπάνω, π.χ. 600 αντί για 60.'
		);
		expect(screen.getByTestId('till-item-limits-fields')).not.toHaveTextContent(
			'Δεν σας εμποδίζει'
		);
		await user().type(field('till-item-max-price'), '50');
		await user().type(field('till-item-max-quantity'), '1,234');
		await user().click(screen.getByTestId('till-item-save'));
		expect(form()).toHaveTextContent('Το όριο είναι μικρότερο από την τιμή του είδους.');
		expect(form()).toHaveTextContent('Γράψτε αριθμό, π.χ. 10.');
		await user().clear(field('till-item-max-price'));
		await user().type(field('till-item-max-price'), '2,005');
		expect(form()).toHaveTextContent('Γράψτε ποσό, π.χ. 200.');
		expect(writes(calls)).toEqual([]);
		await user().clear(field('till-item-max-price'));
		await user().type(field('till-item-max-price'), '600');
		await user().clear(field('till-item-max-quantity'));
		await user().type(field('till-item-max-quantity'), '5');
		await user().click(screen.getByTestId('till-item-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0].body).toEqual({ maxSellingPriceInCents: 60000, maxSellingQuantity: 5 });
	});

	it('🔴 U-255 · D-W61-84 (`m-arch.png`): «Αρχειοθέτηση είδους» asks first — what stops, what stays, the service left without an item; «Άκυρο» sends nothing; the first button ⇒ `DELETE {}` (an archive, never an erase) ⇒ «Το είδος αρχειοθετήθηκε» ⇒ the section', async () => {
		const { calls, toasts } = open({ server: cardiologist(), page: ITEM(VISIT_ITEM) });
		await ready();
		await user().click(screen.getByTestId('till-item-archive'));
		const dialog = await screen.findByTestId('till-item-dialog');
		expect(dialog).toHaveTextContent('Αρχειοθέτηση είδους;');
		expect(screen.getByTestId('till-item-dialog-body')).toHaveTextContent(
			'Το «Ιατρική επίσκεψη» δεν θα μπαίνει πια σε απόδειξη. Οι αποδείξεις που το έχουν μένουν όπως είναι, και το επαναφέρετε όποτε θέλετε από τα «Αρχειοθετημένα». Η υπηρεσία «Απλή επίσκεψη» του προφίλ μένει χωρίς είδος, και η απόδειξη ενός τέτοιου ραντεβού δεν θα συμπληρώνεται μόνη της.'
		);
		await user().click(screen.getByTestId('till-item-dialog-cancel'));
		await waitFor(() => expect(screen.queryByTestId('till-item-dialog')).toBeNull());
		expect(writes(calls)).toEqual([]);
		await user().click(screen.getByTestId('till-item-archive'));
		await user().click(await screen.findByTestId('till-item-dialog-confirm'));
		await waitFor(() => expect(toasts.current?.message).toBe('Το είδος αρχειοθετήθηκε'));
		expect(writes(calls)).toEqual([
			{ method: 'DELETE', path: `${ITEMS_PATH}/${VISIT_ITEM}`, body: {} }
		]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings/items', {
			replaceState: true
		});
	});

	it('🔴 U-255: an item tied to no service — the window says no service', async () => {
		open({ server: cardiologist(), page: ITEM(TAXED_ITEM) });
		await ready();
		await user().click(screen.getByTestId('till-item-archive'));
		await screen.findByTestId('till-item-dialog');
		expect(screen.getByTestId('till-item-dialog-body')).not.toHaveTextContent('Η υπηρεσία');
	});

	it('(negative) U-65.6: the words of an item and of a service are text — never markup', async () => {
		const server = cardiologist();
		server.items![0] = itemRow(VISIT_ITEM, '<img src=x onerror=alert(1)>', 6000, {
			doctorService: { id: VISIT, title: '<b>Επίσκεψη</b>', priceInCents: 6000 }
		});
		server.services![0] = { id: VISIT, title: '<b>Επίσκεψη</b>', priceInCents: 6000 };
		open({ server, page: ITEM(VISIT_ITEM) });
		await ready();
		expect(form().querySelector('img, b')).toBeNull();
		expect(within(form()).getByRole('heading', { level: 2 })).toHaveTextContent(
			'<img src=x onerror=alert(1)>'
		);
		expect(screen.getByTestId('till-item-same')).toHaveTextContent(
			'Ίδια με το προφίλ: «<b>Επίσκεψη</b>»'
		);
	});
});

describe('«Νέο είδος» (D-W61-89 · D-W61-8A)', () => {
	it('🔴 D-W61-89 (`m-new.png`): «Νέο είδος» and its line, every field empty, the doctor’s article 22, no «Αρχειοθέτηση»; «Δημιουργία είδους» sends every field ⇒ «Το είδος δημιουργήθηκε» ⇒ the section', async () => {
		const { calls, toasts } = open({ server: cardiologist(), page: NEW });
		await ready();
		expect(within(form()).getByRole('heading', { level: 2 })).toHaveTextContent('Νέο είδος');
		expect(form()).toHaveTextContent('Μια γραμμή που θα μπορεί να μπει σε απόδειξη.');
		expect(field('till-item-description').value).toBe('');
		expect(field('till-item-price').value).toBe('');
		expect(rate('0')).toHaveAttribute('aria-checked', 'true');
		expect(pickValue('till-item-cause')).toBe('Άρθρο 22 του Κώδικα ΦΠΑ');
		expect(pickValue('till-item-link')).toBe('Καμία');
		expect(screen.queryByTestId('till-item-archive')).toBeNull();
		expect(screen.getByTestId('till-item-save')).toHaveTextContent('Δημιουργία είδους');
		expect(screen.getByTestId('till-item-save')).toBeEnabled();
		await user().type(field('till-item-description'), 'Επίσκεψη ιατρείου');
		await user().type(field('till-item-price'), '55');
		await choose('till-item-link', 'till-item-link-dialog', HOLTER);
		await user().click(screen.getByTestId('till-item-save'));
		await waitFor(() => expect(toasts.current?.message).toBe('Το είδος δημιουργήθηκε'));
		expect(writes(calls)).toEqual([
			{
				method: 'POST',
				path: ITEMS_PATH,
				body: {
					description: 'Επίσκεψη ιατρείου',
					type: 'service',
					measurementUnit: 'piece',
					vatRate: 0,
					vatExemption: 7,
					totalAmountInCents: 5500,
					maxSellingPriceInCents: null,
					maxSellingQuantity: null,
					doctorServiceId: HOLTER
				}
			}
		]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings/items', {
			replaceState: true
		});
	});

	it('🔴 D-W61-8A (`m-newerr.png`, negative): no description, a half-typed price — their words under their fields (the help goes), nothing sent', async () => {
		const { calls } = open({ server: cardiologist(), page: NEW });
		await ready();
		await user().type(field('till-item-price'), '60,');
		await user().click(screen.getByTestId('till-item-save'));
		expect(form()).toHaveTextContent('Γράψτε την περιγραφή.');
		expect(form()).toHaveTextContent('Γράψτε ποσό, π.χ. 60 ή 60,50.');
		expect(form()).not.toHaveTextContent('Με τον ΦΠΑ μέσα, αυτό που πληρώνει ο ασθενής.');
		expect(form()).not.toHaveTextContent('Αυτό γράφει η απόδειξη');
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W61-89 (`m-dup.png`): the same description as another active item — a warning, never a stop', async () => {
		const { calls } = open({ server: cardiologist(), page: NEW });
		await ready();
		await user().type(field('till-item-description'), 'ΕΠΑΝΕΛΕΓΧΟΣ');
		expect(screen.getByTestId('till-item-duplicate')).toHaveTextContent(
			'Έχετε ήδη είδος με αυτή την περιγραφή. Στη λίστα θα φαίνονται ίδια.'
		);
		await user().click(screen.getByTestId('till-item-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
	});

	it('🔴 D-W61-89 (`till.js` `k-ftype`): goods turn the new item’s VAT to 24 % while the doctor did not touch it; a rate he chose stays', async () => {
		open({ server: cardiologist(), page: NEW });
		await ready();
		await choose('till-item-type', 'till-item-type-dialog', 'good');
		expect(rate('24')).toHaveAttribute('aria-checked', 'true');
		expect(screen.queryByTestId('till-item-cause')).toBeNull();
		await choose('till-item-type', 'till-item-type-dialog', 'service');
		expect(rate('0')).toHaveAttribute('aria-checked', 'true');
		await user().click(rate('13'));
		await choose('till-item-type', 'till-item-type-dialog', 'good');
		expect(rate('13')).toHaveAttribute('aria-checked', 'true');
	});

	it('🔴 U-253 · D-W61-8A (`m-taxed.png`, `m-nocause.png`, negative): a profession with VAT — born 24 %; «Χωρίς ΦΠΑ» starts with NO reason and the accountant’s line; without a reason it never reaches the server; the list of the AADE, a reason chosen ⇒ 0 % with it', async () => {
		const { calls } = open({ server: cardiologist({ defaults: TAXED }), page: NEW });
		await ready();
		expect(rate('24')).toHaveAttribute('aria-checked', 'true');
		await user().type(field('till-item-description'), 'Συμβουλευτική συνεδρία');
		await user().click(rate('0'));
		expect(pickValue('till-item-cause')).toBe('Δεν έχετε διαλέξει');
		expect(screen.getByTestId('till-item-cause-taxed')).toHaveTextContent(
			'Στην ειδικότητά σας οι υπηρεσίες έχουν ΦΠΑ. Βάλτε «Χωρίς ΦΠΑ» μόνο αν σας το είπε ο λογιστής σας.'
		);
		await user().click(screen.getByTestId('till-item-save'));
		expect(screen.getByTestId('till-item-cause-error')).toHaveTextContent(
			'Διαλέξτε αιτία απαλλαγής.'
		);
		expect(screen.queryByTestId('till-item-cause-taxed')).toBeNull();
		expect(writes(calls)).toEqual([]);
		await user().click(within(pickRow('till-item-cause')).getByRole('button'));
		const dialog = await screen.findByTestId('till-item-cause-dialog');
		expect(screen.getByTestId('till-item-cause-dialog-lead')).toHaveTextContent(
			'Από τον επίσημο κατάλογο της ΑΑΔΕ. Οι ιατρικές υπηρεσίες απαλλάσσονται με το άρθρο 22. Για οτιδήποτε άλλο ρωτήστε τον λογιστή σας.'
		);
		expect(within(dialog).getAllByRole('radio').map(words)).toEqual([
			'Άρθρο 3 του Κώδικα ΦΠΑ',
			'Άρθρο 22 του Κώδικα ΦΠΑ',
			'Λοιπές εξαιρέσεις ΦΠΑ'
		]);
		await user().click(dialog.querySelector('[data-value="27"]') as HTMLElement);
		expect(screen.queryByTestId('till-item-cause-error')).toBeNull();
		await user().click(screen.getByTestId('till-item-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0].body).toMatchObject({ vatRate: 0, vatExemption: 27 });
	});
});

describe('«Το είδος» — the page goes to the first problem (D-W61-8G, `till.js` `ieSave`)', () => {
	let scroll: MockInstance<Element['scrollIntoView']>;
	beforeEach(() => {
		scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
	});
	afterEach(() => {
		scroll.mockRestore();
	});
	/** The elements the page brought to view, in the order it did. */
	const scrolled = () => scroll.mock.contexts as Element[];

	it('🔴 D-W61-8G: no description and a half-typed price — the description’s line in the middle, once drawn; with the description written, the price’s', async () => {
		const { calls } = open({ server: cardiologist(), page: NEW });
		await ready();
		await user().type(field('till-item-price'), '60,');
		await user().click(screen.getByTestId('till-item-save'));
		await waitFor(() => expect(scroll).toHaveBeenCalledTimes(1));
		expect(scroll).toHaveBeenCalledWith({ block: 'center' });
		expect(scrolled()[0]).toHaveTextContent('Γράψτε την περιγραφή.');
		expect(scrolled()[0]).toHaveAttribute('data-state', 'error');
		expect(scrolled()[0].isConnected).toBe(true);
		await user().type(field('till-item-description'), 'Επίσκεψη ιατρείου');
		await user().click(screen.getByTestId('till-item-save'));
		await waitFor(() => expect(scroll).toHaveBeenCalledTimes(2));
		expect(scrolled()[1]).toHaveTextContent('Γράψτε ποσό, π.χ. 60 ή 60,50.');
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W61-8G: «Χωρίς ΦΠΑ» without a reason the first problem — the reason’s line', async () => {
		open({ server: cardiologist({ defaults: TAXED }), page: NEW });
		await ready();
		await user().type(field('till-item-description'), 'Συμβουλευτική συνεδρία');
		await user().click(rate('0'));
		await user().click(screen.getByTestId('till-item-save'));
		await waitFor(() => expect(scroll).toHaveBeenCalledTimes(1));
		expect(scrolled()[0]).toBe(screen.getByTestId('till-item-cause-error'));
		expect(scroll).toHaveBeenCalledWith({ block: 'center' });
	});

	// U-274.1 · D-W62-8D (card w62-w8): «Όρια προειδοποίησης» ⇒ «Όρια».
	it('🔴 D-W61-8G: a limit the first problem while «Όρια» is closed — they open first, then its line', async () => {
		const { calls } = open({ server: cardiologist(), page: ITEM(VISIT_ITEM) });
		await ready();
		await user().click(screen.getByTestId('till-item-limits'));
		await user().type(field('till-item-max-price'), '50');
		await user().click(screen.getByTestId('till-item-limits'));
		expect(screen.queryByTestId('till-item-limits-fields')).toBeNull();
		await user().click(screen.getByTestId('till-item-save'));
		await waitFor(() => expect(scroll).toHaveBeenCalledTimes(1));
		expect(screen.getByTestId('till-item-limits')).toHaveAttribute('aria-expanded', 'true');
		expect(scrolled()[0]).toHaveTextContent('Το όριο είναι μικρότερο από την τιμή του είδους.');
		expect(screen.getByTestId('till-item-limits-fields')).toContainElement(
			scrolled()[0] as HTMLElement
		);
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W61-8G (negative): a problem above the limits wins over theirs — the limits open, the page goes to the description', async () => {
		open({ server: cardiologist(), page: NEW });
		await ready();
		await user().click(screen.getByTestId('till-item-limits'));
		await user().type(field('till-item-max-quantity'), '1,234');
		await user().click(screen.getByTestId('till-item-limits'));
		await user().click(screen.getByTestId('till-item-save'));
		await waitFor(() => expect(scroll).toHaveBeenCalledTimes(1));
		expect(screen.getByTestId('till-item-limits')).toHaveAttribute('aria-expanded', 'true');
		expect(scrolled()[0]).toHaveTextContent('Γράψτε την περιγραφή.');
	});

	it('🔴 D-W61-8G (negative): no problem — the save goes, the page never scrolls', async () => {
		const { calls } = open({ server: cardiologist(), page: ITEM(VISIT_ITEM) });
		await ready();
		await user().clear(field('till-item-description'));
		await user().type(field('till-item-description'), 'Επίσκεψη');
		await user().click(screen.getByTestId('till-item-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(scroll).not.toHaveBeenCalled();
	});
});

describe('«Το είδος» under the special schemes of VAT (D-W61-82 · D-W61-89)', () => {
	it('🔴 D-W61-89 (`m-reduced.png`): «Μειωμένοι συντελεστές» — each rate says what the receipts carry, the split at the reduced rate', async () => {
		open({
			server: cardiologist({ defaults: { ...EXEMPT, issuerVatCategory: 'reduced' } }),
			page: ITEM(GOODS_ITEM)
		});
		await ready();
		expect(
			[...screen.getByTestId('till-item-rates').querySelectorAll('[role="radio"]')].map(words)
		).toEqual([
			'24 % Στις αποδείξεις σας 17 %',
			'13 % Στις αποδείξεις σας 9 %',
			'6 % Στις αποδείξεις σας 4 %',
			'Χωρίς ΦΠΑ Με αιτία απαλλαγής'
		]);
		expect(words(screen.getByTestId('till-item-split'))).toBe(
			'Καθαρή αξία 4,27 € · ΦΠΑ 17 % 0,73 €'
		);
	});

	it('🔴 D-W61-82 · D-W61-89 (`m-zero.png`): «Απαλλαγή από ΦΠΑ σε όλα» — no rates, the scheme’s words and only the reason; an item kept with VAT shows 0 % with the doctor’s reason, reads as changed (D-W61-8F: «Αποθήκευση» lit) and is saved so (`w61-b8` κρίση 2)', async () => {
		const { calls } = open({
			server: cardiologist({ defaults: { ...EXEMPT, issuerVatCategory: 'zero' } }),
			page: ITEM(TAXED_ITEM)
		});
		await ready();
		expect(screen.queryByTestId('till-item-rates')).toBeNull();
		expect(screen.getByTestId('till-item-regime-zero')).toHaveTextContent(
			'Με το ειδικό καθεστώς «Απαλλαγή από ΦΠΑ σε όλα» καμία απόδειξή σας δεν έχει ΦΠΑ. Το είδος χρειάζεται μόνο την αιτία της απαλλαγής.'
		);
		expect(pickValue('till-item-cause')).toBe('Άρθρο 22 του Κώδικα ΦΠΑ');
		expect(screen.queryByTestId('till-item-cause-taxed')).toBeNull();
		expect(screen.getByTestId('till-item-save')).toBeEnabled();
		await user().type(field('till-item-price'), '60');
		expect(screen.queryByTestId('till-item-split')).toBeNull();
		await user().click(screen.getByTestId('till-item-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0].body).toEqual({
			totalAmountInCents: 6000,
			vatRate: 0,
			vatExemption: 7
		});
	});

	it('🔴 D-W61-8A: the server’s `ITEM_VAT_IN_EXEMPT_REGIME` (the scheme changed meanwhile) — the scheme’s words in a toast, never the server’s; the VAT a new item is born with read again', async () => {
		const { toasts, calls } = open({
			server: cardiologist({
				write: refused(
					422,
					'Validation Error: Entity Validation Error: ITEM_VAT_IN_EXEMPT_REGIME: no VAT under the scheme',
					'EC422'
				)
			}),
			page: ITEM(GOODS_ITEM)
		});
		await ready();
		const before = reads(calls, `${ITEMS_PATH}/defaults`).length;
		await user().type(field('till-item-description'), ' x');
		await user().click(screen.getByTestId('till-item-save'));
		await waitFor(() =>
			expect(toasts.current?.message).toBe(
				'Με το ειδικό καθεστώς «Απαλλαγή από ΦΠΑ σε όλα» καμία απόδειξή σας δεν έχει ΦΠΑ. Το είδος χρειάζεται μόνο την αιτία της απαλλαγής.'
			)
		);
		expect(reads(calls, `${ITEMS_PATH}/defaults`).length).toBeGreaterThan(before);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});
});

describe('«Το είδος» — its refusals, the till’s licence alone, an ended licence, from 950', () => {
	it.each([
		[
			refused(404, 'Resource not found: ITEM_SERVICE_NOT_FOUND: x', 'EC404'),
			'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
		],
		[
			refused(403, 'Doctor PAYMENTS license must be active before ERP module access.', 'EC403'),
			'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
		],
		[refused(429, 'Too many requests', 'EC429'), 'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'],
		[
			refused(500, 'Internal', 'EC500'),
			'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
		]
	] as const)(
		'🔴 D-W61-8A: a refusal of «Αποθήκευση» in the till’s words, never the server’s (%#)',
		async (reply, text) => {
			const { toasts } = open({ server: cardiologist({ write: reply }), page: ITEM(VISIT_ITEM) });
			await ready();
			await choose('till-item-link', 'till-item-link-dialog', HOLTER);
			await user().click(screen.getByTestId('till-item-save'));
			await waitFor(() => expect(toasts.current?.message).toBe(text));
			expect(toasts.current?.message).not.toMatch(/PAYMENTS|license|EC\d|ITEM_/u);
			expect(vi.mocked(goto)).not.toHaveBeenCalled();
		}
	);

	it('🔴 D-W61-8A: a service gone meanwhile (`ITEM_SERVICE_NOT_FOUND`) — the choice back to what the server keeps, the profile read again', async () => {
		const { calls } = open({
			server: cardiologist({
				write: refused(404, 'Resource not found: ITEM_SERVICE_NOT_FOUND: x', 'EC404')
			}),
			page: ITEM(VISIT_ITEM)
		});
		await ready();
		const before = reads(calls, `${ITEMS_PATH}/profile-services`).length;
		await choose('till-item-link', 'till-item-link-dialog', HOLTER);
		await user().click(screen.getByTestId('till-item-save'));
		await waitFor(() =>
			expect(reads(calls, `${ITEMS_PATH}/profile-services`).length).toBeGreaterThan(before)
		);
		await waitFor(() =>
			expect(pickValue('till-item-link')).toBe('Απλή επίσκεψη · 60,00 € στο προφίλ')
		);
	});

	it('a 401 on «Αποθήκευση» ends the session, no toast', async () => {
		const { toasts, expire } = open({
			server: cardiologist({ write: refused(401, 'Unauthorized', 'EC401') }),
			page: ITEM(VISIT_ITEM)
		});
		await ready();
		await user().type(field('till-item-description'), ' x');
		await user().click(screen.getByTestId('till-item-save'));
		await waitFor(() => expect(expire).toHaveBeenCalled());
		expect(toasts.current).toBeNull();
	});

	it('🔴 D-W61-8C · D-W61-7E (`m-only.png`, negative): the till’s licence alone — no «Υπηρεσία στο προφίλ», no word of the profile, the services of the profile never read; a save never names a service', async () => {
		const server = cardiologist();
		const { calls } = open({ server, page: ITEM(VISIT_ITEM), kind: 'payments' });
		await ready();
		expect(screen.queryByTestId('till-item-link')).toBeNull();
		expect(screen.queryByTestId('till-item-same')).toBeNull();
		expect(form()).not.toHaveTextContent(/προφίλ/u);
		expect(reads(calls, `${ITEMS_PATH}/profile-services`)).toEqual([]);
		await user().clear(field('till-item-description'));
		await user().type(field('till-item-description'), 'Επίσκεψη');
		await user().click(screen.getByTestId('till-item-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0].body).toEqual({ description: 'Επίσκεψη' });
	});

	it('🔴 D-W61-8B · U-245.7 (`m-expired.png`): an ended licence — the note, every value shown and read only, no bar, no «Αρχειοθέτηση», the rows open nothing; nothing is written', async () => {
		const { calls } = open({ server: cardiologist(), page: ITEM(VISIT_ITEM), till: 'EXPIRED' });
		await ready();
		expect(screen.getByTestId('till-section-note')).toHaveTextContent(
			'Η άδεια ταμείου έληξε στις 31 Οκτωβρίου 2026'
		);
		expect(field('till-item-description')).toHaveAttribute('readonly');
		expect(field('till-item-price')).toHaveAttribute('readonly');
		expect(screen.queryByTestId('till-item-save')).toBeNull();
		expect(screen.queryByTestId('till-item-archive')).toBeNull();
		expect(screen.queryByTestId('till-item-same')).toBeNull();
		for (const testId of ['till-item-cause', 'till-item-type', 'till-item-link']) {
			expect(within(pickRow(testId)).queryByRole('button'), testId).toBeNull();
			expect(pickRow(testId).querySelector('[data-icon="chevron-forward"]'), testId).toBeNull();
		}
		expect(rate('0')).toBeDisabled();
		expect(pickValue('till-item-link')).toBe('Απλή επίσκεψη · 60,00 € στο προφίλ');
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W61-8B: «Νέο είδος» with an ended licence is the section (the screen sends its address back too)', async () => {
		open({ server: cardiologist(), page: NEW, till: 'EXPIRED' });
		await waitFor(() => expect(screen.getByTestId('till-items')).toBeInTheDocument());
		expect(screen.queryByTestId('till-item')).toBeNull();
	});

	it('an item that is not the doctor’s (404) or archived meanwhile — the section, in the page’s place', async () => {
		open({
			server: cardiologist({ itemRead: refused(404, 'Not found', 'EC404') }),
			page: ITEM(VISIT_ITEM)
		});
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings/items', {
				replaceState: true
			})
		);
		cleanup();
		vi.mocked(goto).mockClear();
		const server = cardiologist();
		server.items![0] = { ...server.items![0], archivedAt: '2026-11-28T10:00:00.000Z' };
		open({ server, page: ITEM(VISIT_ITEM) });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings/items', {
				replaceState: true
			})
		);
	});

	it('a read without an answer — «Δοκιμάστε ξανά» reads it again', async () => {
		const server = cardiologist({ reference: refused(503, 'down', 'EC503') });
		const { calls } = open({ server, page: ITEM(VISIT_ITEM) });
		await waitFor(() => expect(screen.getByTestId('till-item-error')).toBeInTheDocument());
		delete server.reference;
		await user().click(screen.getByTestId('till-item-retry'));
		await ready();
		expect(reads(calls, `${ITEMS_PATH}/reference-data`).length).toBeGreaterThan(1);
	});

	it('🔴 U-217 · D-W61-87: from 950 the page beside the list of «Ρυθμίσεις ταμείου», «Είδη και τιμές» its row and over the title, no «‹»', async () => {
		open({ server: cardiologist(), page: ITEM(VISIT_ITEM), wide: true });
		await ready();
		expect(screen.getByTestId('till-settings')).toHaveAttribute('data-section', 'items');
		expect(screen.getByTestId('till-settings-items')).toHaveAttribute('aria-current', 'page');
		const eyebrow = form().querySelector('[data-slot="step-screen-eyebrow"]');
		expect(eyebrow).toHaveTextContent('Είδη και τιμές');
		expect(eyebrow).toHaveClass('hidden', 'split:block');
		expect(screen.getByTestId('till-item-back').parentElement).toHaveClass('split:hidden');
	});
});
