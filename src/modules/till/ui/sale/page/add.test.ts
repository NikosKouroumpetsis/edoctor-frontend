import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding, type DoctorStandingKind } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import Harness from './sale.harness.svelte';

const CART = '0199a0d0-0000-7000-8000-0000000000d1';
const SEAT = '0199a0d0-0000-7000-8000-0000000000b1';
const APY = '0199a0d0-0000-7000-8000-0000000000c1';
const ALP = '0199a0d0-0000-7000-8000-0000000000c2';
const VISIT = '0199a0d0-0000-7000-8000-00000000a001';
const RECHECK = '0199a0d0-0000-7000-8000-00000000a002';
const HOME = '0199a0d0-0000-7000-8000-00000000a003';
const SUPPLIES = '0199a0d0-0000-7000-8000-00000000a004';
const MADE = '0199a0d0-0000-7000-8000-00000000a0ff';
const NOW = new Date('2026-11-14T10:00:00.000Z');

type Row = Record<string, unknown> & { id: string; totalAmountInCents: number };
type Line = Record<string, unknown> & { lineNumber: number; quantity: number };
type Cart = Record<string, unknown> & { version: number; status: string; lines: Line[] };

/** A made-up item of the contract's shape (`ErpItemListRowView`), tied to no doctor. */
const item = (id: string, description: string, cents: number, extra = {}): Row => ({
	id,
	description,
	measurementUnit: 'piece',
	type: 'service',
	vatRate: 0,
	vatExemption: 7,
	netAmountInCents: cents,
	totalAmountInCents: cents,
	archivedAt: null,
	doctorService: null,
	...extra
});

/** The seed's catalogue of `demo-doctor-active` (`w62-b7` §5): three services (one without a price) and a good. */
const CATALOGUE: Row[] = [
	item(VISIT, 'Ιατρική επίσκεψη', 6000),
	item(RECHECK, 'Επανέλεγχος', 4000),
	item(HOME, 'Εξέταση κατ’ οίκον', 0),
	item(SUPPLIES, 'Ιατρικά αναλώσιμα', 1860, {
		type: 'good',
		vatRate: 24,
		vatExemption: null
	})
];

const line = (lineNumber: number, row: Row, extra = {}): Line => ({
	id: `0199a0d0-0000-7000-8000-0000000001${String(lineNumber).padStart(2, '0')}`,
	lineNumber,
	sourceErpItemId: row.id,
	description: row.description,
	measurementUnit: 'piece',
	type: row.type,
	quantity: 1,
	grossUnitAmountInCents: row.totalAmountInCents,
	vatRate: row.vatRate,
	vatExemption: row.vatExemption,
	totalAmountInCents: row.totalAmountInCents,
	maxSellingPriceInCents: null,
	maxSellingQuantity: null,
	itemGrossUnitAmountInCents: row.totalAmountInCents,
	ownPrice: false,
	warnings: [],
	...extra
});

const APY_SERIES = {
	id: APY,
	series: 'ΑΠΥ',
	abbreviation: 'ΑΠΥ',
	description: 'Απόδειξη παροχής υπηρεσιών',
	myDataType: '11.2',
	nextNumberPeek: 129,
	characteristics: { isInvoice: false },
	serviceOnly: true,
	goodsSeries: {
		id: ALP,
		series: 'ΑΛΠ',
		abbreviation: 'ΑΛΠ',
		description: 'Απόδειξη λιανικής πώλησης',
		myDataType: '11.1',
		nextNumberPeek: 1
	}
};

/** The seed's open receipt (D-W61-B4): ΑΠΥ, «Ιατρική επίσκεψη» and «Επανέλεγχος». */
function receipt(extra: Partial<Cart> = {}): Cart {
	return {
		id: CART,
		officeId: SEAT,
		status: 'ACTIVE',
		version: 4,
		series: APY_SERIES,
		counterpart: null,
		notes: null,
		lines: [line(1, CATALOGUE[0]), line(2, CATALOGUE[1])],
		vatTable: [],
		taxes: [],
		readiness: { account: { blocked: false }, checkoutBlockers: [] },
		...extra
	};
}

function withTotals(cart: Cart): Cart {
	const total = cart.lines.reduce((sum, entry) => sum + Number(entry.totalAmountInCents), 0);
	return {
		...cart,
		totals: {
			netAmountInCents: total,
			vatAmountInCents: 0,
			feeAmountInCents: 0,
			taxAmountInCents: 0,
			totalAmountInCents: total
		}
	};
}

type Reply = { status: number; body: unknown };
type Call = { method: string; path: string; body: unknown };
type Server = {
	cart?: Cart;
	items?: Row[];
	amount?: { item: Row | null; source: string };
	writes?: Reply[];
	elsewhere?: (cart: Cart) => void;
};

const ok = (data: unknown, status = 200): Reply => ({
	status,
	body: { status: 'success', message: '', data }
});
const refused = (status: number, errorCode: string): Reply => ({
	status,
	body: { errorCode, errorMessage: 'refused' }
});

const DEFAULTS = {
	vatExemption: 7,
	vatRate: 0,
	chosenByDoctor: false,
	servicesOnDefault: 4,
	issuerVatCategory: 'standard'
};
const REFERENCE = {
	itemTypes: [],
	measurementUnits: [],
	vatRates: { standard: [24, 13, 6, 0], reducedMap: { '24': 17 }, myDataCategoryMap: {} },
	vatExemptions: [{ code: 7, label: 'Χωρίς ΦΠΑ - άρθρο 22 του Κώδικα ΦΠΑ' }]
};

/** The server of the page: its reads from the state kept here, every write as the contract says; every call kept. */
function serve(server: Server = {}) {
	const calls: Call[] = [];
	const stored = {
		cart: server.cart ?? receipt(),
		items: [...(server.items ?? CATALOGUE)],
		amount: server.amount ?? { item: CATALOGUE[0], source: 'FIRST_SERVICE' }
	};
	const writes = [...(server.writes ?? [])];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(String(input));
			const method = init?.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const body = init?.body ? JSON.parse(String(init.body)) : undefined;
			calls.push({ method, path, body });
			let reply: Reply = refused(404, 'EC404');
			const cartPath = `/erp-cart/carts/${CART}`;
			if (path === '/doctor/activation/readiness') {
				reply = ok({ blockers: [], facts: { payments: { offices: [{ officeId: SEAT }] } } });
			}
			if (path === '/erp-item/items' && method === 'GET') {
				reply = ok({ rows: stored.items, total: stored.items.length, limit: 100, offset: 0 });
			}
			if (path === '/erp-item/items/amount-item' && method === 'GET') reply = ok(stored.amount);
			if (path === '/erp-item/items/amount-item' && method === 'PUT') {
				const chosen = stored.items.find((row) => row.id === body.itemId) ?? null;
				stored.amount = { item: chosen, source: 'SAVED' };
				reply = writes.shift() ?? ok(stored.amount);
			}
			if (path === '/erp-item/items/defaults') reply = ok(DEFAULTS);
			if (path === '/erp-item/items/reference-data') reply = ok(REFERENCE);
			if (path === '/erp-item/items/profile-services') reply = ok([]);
			if (path === '/erp-item/items' && method === 'POST') {
				const made = item(MADE, String(body.description), Number(body.totalAmountInCents), {
					type: body.type,
					vatRate: body.vatRate,
					vatExemption: body.vatExemption
				});
				stored.items = [...stored.items, made];
				reply = ok({ ...made, maxSellingPriceInCents: null, maxSellingQuantity: null }, 201);
			}
			if (path === cartPath && method === 'GET') reply = ok(withTotals(stored.cart));
			if (method !== 'GET' && path.startsWith(cartPath)) {
				server.elsewhere?.(stored.cart);
				const planned = writes.shift();
				if (planned) reply = planned;
				else if (body?.expectedVersion !== stored.cart.version) {
					reply = refused(409, 'EC415');
				} else {
					const cart = stored.cart;
					const lineNumber = Number(path.split('/lines/')[1]);
					if (method === 'POST' && path === `${cartPath}/lines`) {
						const row = stored.items.find((entry) => entry.id === body.sourceErpItemId) as Row;
						const price = body.grossUnitPriceInCents ?? row.totalAmountInCents;
						const next = Math.max(0, ...cart.lines.map((entry) => entry.lineNumber)) + 1;
						cart.lines = [
							...cart.lines,
							line(next, row, {
								grossUnitAmountInCents: price,
								totalAmountInCents: price,
								ownPrice: price !== row.totalAmountInCents || row.totalAmountInCents === 0
							})
						];
						if (body.documentSeriesId === ALP) {
							cart.series = {
								...APY_SERIES.goodsSeries,
								characteristics: { isInvoice: false },
								serviceOnly: false,
								goodsSeries: null
							};
						}
					}
					if (method === 'PATCH') {
						const found = cart.lines.find((entry) => entry.lineNumber === lineNumber);
						if (found) {
							found.quantity = body.quantity;
							found.totalAmountInCents = Number(found.grossUnitAmountInCents) * body.quantity;
						}
					}
					if (method === 'DELETE') {
						cart.lines = cart.lines.filter((entry) => entry.lineNumber !== lineNumber);
					}
					cart.version += 1;
					reply = ok(withTotals(cart));
				}
			}
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
	return { calls, stored };
}

function open({
	server = {},
	tab = 'items',
	till = 'ACTIVE',
	kind = 'doctor'
}: {
	server?: Server;
	tab?: 'items' | 'amount';
	till?: 'ACTIVE' | 'EXPIRED';
	kind?: DoctorStandingKind;
} = {}) {
	const { calls, stored } = serve(server);
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	const toasts = new ToastState();
	const show = vi.spyOn(toasts, 'show');
	const session = new Session({
		status: () => 'member',
		member: () => ({ firstName: 'Ελένη' }),
		signOut: async () => undefined,
		expire: vi.fn()
	});
	const standing = new DoctorStanding({
		facts: () => ({
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status: till, endsAt: '2027-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	render(Harness, {
		props: { client, session, standing, toasts, cartId: CART, page: 'add', tab }
	});
	const writes = () => calls.filter((call) => call.method !== 'GET');
	const messages = () => show.mock.calls.map(([options]) => options.message.replace(/\s/gu, ' '));
	return { calls, stored, writes, messages };
}

const user = () => userEvent.setup({ delay: null });
const ROW = /^till-sale-add-row-[\dA-Fa-f-]{36}$/u;
const words = (element: Element | null | undefined) =>
	element?.textContent?.replace(/\s+/gu, ' ').trim();
const row = (id: string) => screen.getByTestId(`till-sale-add-row-${id}`);
const catalogue = () =>
	waitFor(() =>
		expect(screen.getByTestId('till-sale-add-items')).toHaveAttribute('data-view', 'ready')
	);
const amountReady = () =>
	waitFor(() =>
		expect(screen.getByTestId('till-sale-add-amount-page')).toHaveAttribute('data-view', 'ready')
	);

beforeEach(() => {
	vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('🔴 screen 108 «Προσθήκη στην απόδειξη» · «Είδη» (wave 6.2, card w62-w7; D-W62-75, 76, 7A)', () => {
	it('D-W62-76 · D-W62-7A (`q8=list`): the title, the series, «Είδη · Ποσό»; 104’s search and capsules, two groups with their counts, services first; «+» or − / + per row; the card «Η απόδειξη» and the bar', async () => {
		open();
		await catalogue();
		expect(
			screen.getByRole('heading', { level: 1, name: 'Προσθήκη στην απόδειξη' })
		).toBeInTheDocument();
		expect(screen.getByTestId('till-sale-add-series')).toHaveTextContent(
			'Απόδειξη παροχής υπηρεσιών · ΑΠΥ'
		);
		const tabs = within(screen.getByTestId('till-sale-add-tabs')).getAllByRole('tab');
		expect(tabs.map((tab) => tab.textContent?.trim())).toEqual(['Είδη', 'Ποσό']);
		expect(screen.getByTestId('till-sale-add-tab-items')).toHaveAttribute('aria-selected', 'true');
		expect(screen.getByRole('tablist', { name: 'Τι προσθέτετε' })).toBeInTheDocument();
		expect(screen.getByTestId('till-sale-add-search')).toHaveAttribute(
			'placeholder',
			'Αναζήτηση είδους'
		);
		expect(words(screen.getByTestId('till-sale-add-group-services'))).toBe('Υπηρεσίες 3');
		expect(words(screen.getByTestId('till-sale-add-group-goods'))).toBe('Αγαθά 1');
		expect(words(row(VISIT).querySelector('[data-slot="till-item-line"]'))).toBe(
			'60,00 € · Χωρίς ΦΠΑ'
		);
		expect(row(VISIT).querySelector('[data-slot="till-item-lead"]')).toHaveClass('font-semibold');
		expect(words(row(HOME).querySelector('[data-slot="till-item-line"]'))).toBe(
			'Τιμή στην απόδειξη · Χωρίς ΦΠΑ'
		);
		expect(words(row(SUPPLIES).querySelector('[data-slot="till-item-line"]'))).toBe(
			'18,60 € · ΦΠΑ 24 % · μπαίνει σε απόδειξη λιανικής'
		);
		// In the receipt: − / + (its first line); not in it: «+» named by the item.
		expect(within(row(VISIT)).getByTestId('till-sale-add-row-count')).toHaveTextContent('1');
		expect(within(row(VISIT)).queryByTestId('till-sale-add-plus')).toBeNull();
		expect(within(row(HOME)).getByTestId('till-sale-add-plus')).toHaveAccessibleName(
			'Προσθήκη: Εξέταση κατ’ οίκον'
		);
		const card = screen.getByTestId('till-sale-add-receipt');
		expect(card).toHaveTextContent('Η απόδειξη');
		expect(screen.getAllByTestId('till-sale-add-receipt-line')).toHaveLength(2);
		expect(words(screen.getAllByTestId('till-sale-add-receipt-line')[0])).toBe(
			'Ιατρική επίσκεψη 60,00 €'
		);
		expect(words(screen.getByTestId('till-sale-add-receipt-payable'))).toBe('Πληρωτέο 100,00 €');
		expect(screen.getByTestId('till-sale-add-done')).toHaveAttribute(
			'href',
			`/doctor/till-sale/${CART}`
		);
		expect(card.parentElement).toHaveClass('hidden', 'tablet:block');
		expect(screen.getByTestId('till-sale-add-bar')).toHaveClass('tablet:hidden');
		expect(screen.getByTestId('till-sale-add-bar-amount')).toHaveTextContent('100,00 €');
		expect(screen.getByTestId('till-sale-add-bar-count')).toHaveTextContent('2 είδη');
		expect(screen.getByTestId('till-sale-add-bar-done')).toHaveAttribute(
			'href',
			`/doctor/till-sale/${CART}`
		);
		expect(words(screen.getByTestId('till-sale-add-foot'))).toBe('Δεν το βρίσκετε; Νέο είδος');
		// 🔴 U-243.1: «‹» below 744 only.
		const back = screen.getByTestId('till-sale-add-back');
		expect(back).toHaveAccessibleName('Πίσω στην απόδειξη');
		expect(back.parentElement).toHaveClass('tablet:hidden');
	});

	it('🔴 D-W62-75 · D-W62-67: nothing written on opening — the receipt, the readiness, the items and the item «Ποσό» opens with, each a `GET`', async () => {
		const { calls } = open();
		await catalogue();
		await waitFor(() =>
			expect(calls.map((call) => call.path)).toContain('/erp-item/items/amount-item')
		);
		expect(calls.every((call) => call.method === 'GET')).toBe(true);
		expect(new Set(calls.map((call) => call.path))).toEqual(
			new Set([
				`/erp-cart/carts/${CART}`,
				'/doctor/activation/readiness',
				'/erp-item/items',
				'/erp-item/items/amount-item'
			])
		);
	});

	it('D-W62-76 (`q8=search`, `q8=none`, `q8=goods`): it searches as typed, neither accents nor case told apart, one list; nothing found says so; «Αγαθά» alone', async () => {
		const { calls } = open();
		await catalogue();
		const reads = calls.length;
		await user().type(screen.getByTestId('till-sale-add-search'), 'ΕΠΙΣΚΕΨΗ');
		expect(screen.queryByTestId('till-sale-add-group-services')).toBeNull();
		expect(screen.getAllByTestId(ROW)).toHaveLength(1);
		expect(row(VISIT)).toBeInTheDocument();
		await user().clear(screen.getByTestId('till-sale-add-search'));
		await user().type(screen.getByTestId('till-sale-add-search'), 'υπέρηχος');
		expect(screen.getByTestId('till-sale-add-none')).toHaveTextContent(
			'Κανένα είδος για «υπέρηχος».'
		);
		await user().clear(screen.getByTestId('till-sale-add-search'));
		await user().click(screen.getByTestId('till-sale-add-filter-good'));
		expect(screen.getAllByTestId(ROW)).toHaveLength(1);
		expect(row(SUPPLIES)).toBeInTheDocument();
		// No call by keystroke (D-W62-76).
		expect(calls.length).toBe(reads);
	});

	it('🔴 D-W62-76 (`q-aplus`): «+» — `POST …/lines` with the item, one of it and the version ⇒ «Προστέθηκε: {είδος}»; the page stays, the row now − / +', async () => {
		const { writes, messages } = open();
		await catalogue();
		await user().click(within(row(RECHECK)).getByTestId('till-sale-add-row-plus'));
		await waitFor(() => expect(writes()).toHaveLength(1));
		expect(writes()[0]).toEqual({
			method: 'PATCH',
			path: `/erp-cart/carts/${CART}/lines/2`,
			body: { expectedVersion: 4, quantity: 2 }
		});
		await waitFor(() =>
			expect(words(screen.getAllByTestId('till-sale-add-receipt-line')[1])).toBe(
				'Επανέλεγχος × 2 80,00 €'
			)
		);
		cleanup();
		const next = open({ server: { cart: receipt({ lines: [line(1, CATALOGUE[0])] }) } });
		await catalogue();
		await user().click(within(row(RECHECK)).getByTestId('till-sale-add-plus'));
		await waitFor(() => expect(next.writes()).toHaveLength(1));
		expect(next.writes()[0]).toEqual({
			method: 'POST',
			path: `/erp-cart/carts/${CART}/lines`,
			body: { expectedVersion: 4, sourceErpItemId: RECHECK, quantity: 1 }
		});
		await waitFor(() => expect(next.messages()).toEqual(['Προστέθηκε: Επανέλεγχος']));
		await waitFor(() =>
			expect(within(row(RECHECK)).getByTestId('till-sale-add-row-count')).toHaveTextContent('1')
		);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
		expect(messages()).toEqual([]);
	});

	it('🔴 D-W62-76 (negative): «+» pressed twice before the answer — ONE new line, then one more of it (never a second line of the same item)', async () => {
		const { writes } = open({ server: { cart: receipt({ lines: [] }) } });
		await catalogue();
		const plus = within(row(RECHECK)).getByTestId('till-sale-add-plus');
		await user().click(plus);
		await user().click(plus);
		await waitFor(() => expect(writes()).toHaveLength(2));
		expect(writes().map((call) => call.method)).toEqual(['POST', 'PATCH']);
		expect(writes()[1].body).toEqual({ expectedVersion: 5, quantity: 2 });
	});

	it('D-W62-76 (`q-aminus`): «−» on 1 removes the item’s line — `DELETE` with the version, «Το είδος αφαιρέθηκε»; «+» adds one more', async () => {
		const { writes, messages } = open();
		await catalogue();
		await user().click(within(row(VISIT)).getByTestId('till-sale-add-row-minus'));
		await waitFor(() =>
			expect(writes()).toEqual([
				{ method: 'DELETE', path: `/erp-cart/carts/${CART}/lines/1`, body: { expectedVersion: 4 } }
			])
		);
		await waitFor(() => expect(messages()).toEqual(['Το είδος αφαιρέθηκε']));
		await waitFor(() =>
			expect(within(row(VISIT)).getByTestId('till-sale-add-plus')).toBeInTheDocument()
		);
	});
});

describe('🔴 screen 108 — an item without a price and a good on a receipt of services (wave 6.2, card w62-w7; D-W62-73, 76, 77)', () => {
	it('D-W62-76 (`q8=price`): «+» of an item without a price opens its window — its name, «Αυτό το είδος δεν έχει σταθερή τιμή…», «Τελική τιμή (€)»; «Άκυρο» writes nothing', async () => {
		const { writes } = open();
		await catalogue();
		await user().click(within(row(HOME)).getByTestId('till-sale-add-plus'));
		const dialog = await screen.findByTestId('till-sale-add-price');
		expect(within(dialog).getByRole('heading', { name: 'Εξέταση κατ’ οίκον' })).toBeInTheDocument();
		expect(screen.getByTestId('till-sale-add-price-body')).toHaveTextContent(
			'Αυτό το είδος δεν έχει σταθερή τιμή. Γράψτε τι πληρώνει ο ασθενής.'
		);
		expect(screen.getByLabelText('Τελική τιμή (€)')).toBe(
			screen.getByTestId('till-sale-add-price-field')
		);
		await user().click(screen.getByTestId('till-sale-add-sheet-cancel'));
		await waitFor(() => expect(screen.queryByTestId('till-sale-add-price-body')).toBeNull());
		expect(writes()).toEqual([]);
	});

	it('🔴 D-W62-76 · D-W62-73 (negative): no price, 0, letters, a third decimal, past the 7 digits — «Γράψτε μια τιμή πάνω από 0.» or never typed; nothing sent', async () => {
		const { writes } = open();
		await catalogue();
		await user().click(within(row(HOME)).getByTestId('till-sale-add-plus'));
		await screen.findByTestId('till-sale-add-price');
		await user().click(screen.getByTestId('till-sale-add-price-go'));
		expect(await screen.findByText('Γράψτε μια τιμή πάνω από 0.')).toBeInTheDocument();
		const field = screen.getByTestId('till-sale-add-price-field') as HTMLInputElement;
		await user().type(field, '0');
		await user().click(screen.getByTestId('till-sale-add-price-go'));
		expect(await screen.findByText('Γράψτε μια τιμή πάνω από 0.')).toBeInTheDocument();
		await user().clear(field);
		await user().type(field, 'α3x5,505');
		expect(field.value).toBe('35,50');
		await user().clear(field);
		await user().type(field, '123456789');
		expect(field.value).toBe('1234567');
		expect(writes()).toEqual([]);
	});

	it('🔴 D-W62-76: «Προσθήκη» with a price — `POST …/lines` with `grossUnitPriceInCents` ⇒ «Προστέθηκε: {είδος}», the window closes', async () => {
		const { writes, messages } = open();
		await catalogue();
		await user().click(within(row(HOME)).getByTestId('till-sale-add-plus'));
		await screen.findByTestId('till-sale-add-price');
		await user().type(screen.getByTestId('till-sale-add-price-field'), '35');
		await user().click(screen.getByTestId('till-sale-add-price-go'));
		await waitFor(() =>
			expect(writes()).toEqual([
				{
					method: 'POST',
					path: `/erp-cart/carts/${CART}/lines`,
					body: {
						expectedVersion: 4,
						sourceErpItemId: HOME,
						quantity: 1,
						grossUnitPriceInCents: 3500
					}
				}
			])
		);
		await waitFor(() => expect(messages()).toEqual(['Προστέθηκε: Εξέταση κατ’ οίκον']));
		await waitFor(() => expect(screen.queryByTestId('till-sale-add-price-body')).toBeNull());
	});

	it('🔴 D-W62-77 · D-W62-72 (`q8=series` ⇒ `q8=mixed`): a good on ΑΠΥ asks first — «Τα αγαθά θέλουν απόδειξη λιανικής»; «Αλλαγή και προσθήκη» is ONE write (the line with the goods’ series) ⇒ «Απόδειξη λιανικής πώλησης · προστέθηκε: …»', async () => {
		const { writes, messages } = open();
		await catalogue();
		await user().click(within(row(SUPPLIES)).getByTestId('till-sale-add-plus'));
		const dialog = await screen.findByTestId('till-sale-add-goods');
		expect(
			within(dialog).getByRole('heading', { name: 'Τα αγαθά θέλουν απόδειξη λιανικής' })
		).toBeInTheDocument();
		expect(screen.getByTestId('till-sale-add-goods-body')).toHaveTextContent(
			'Η «Απόδειξη παροχής υπηρεσιών» δέχεται μόνο υπηρεσίες. Αυτή η απόδειξη θα κοπεί ως «Απόδειξη λιανικής πώλησης» (ΑΛΠ), με τις υπηρεσίες και το «Ιατρικά αναλώσιμα». Οι επόμενες ανοίγουν πάλι όπως πριν.'
		);
		expect(writes()).toEqual([]);
		await user().click(screen.getByTestId('till-sale-add-goods-go'));
		await waitFor(() =>
			expect(writes()).toEqual([
				{
					method: 'POST',
					path: `/erp-cart/carts/${CART}/lines`,
					body: {
						expectedVersion: 4,
						sourceErpItemId: SUPPLIES,
						quantity: 1,
						documentSeriesId: ALP
					}
				}
			])
		);
		await waitFor(() =>
			expect(messages()).toEqual(['Απόδειξη λιανικής πώλησης · προστέθηκε: Ιατρικά αναλώσιμα'])
		);
		await waitFor(() =>
			expect(screen.getByTestId('till-sale-add-series')).toHaveTextContent(
				'Απόδειξη λιανικής πώλησης · ΑΛΠ'
			)
		);
		expect(words(row(SUPPLIES).querySelector('[data-slot="till-item-line"]'))).toBe(
			'18,60 € · ΦΠΑ 24 %'
		);
	});

	it('🔴 D-W62-77 (negative): the office has no series for goods — the same title, words that say so, «Παραστατικά» to 102; nothing written', async () => {
		const { writes } = open({
			server: { cart: receipt({ series: { ...APY_SERIES, goodsSeries: null } }) }
		});
		await catalogue();
		await user().click(within(row(SUPPLIES)).getByTestId('till-sale-add-plus'));
		await screen.findByTestId('till-sale-add-goods');
		expect(screen.getByTestId('till-sale-add-goods-body')).toHaveTextContent(
			'Η «Απόδειξη παροχής υπηρεσιών» δέχεται μόνο υπηρεσίες και το ιατρείο δεν έχει σειρά για απόδειξη λιανικής. Προσθέστε μία στις «Σειρές παραστατικών».'
		);
		expect(screen.getByTestId('till-sale-add-goods-series')).toHaveAttribute(
			'href',
			'/doctor/till-settings/series'
		);
		expect(screen.queryByTestId('till-sale-add-goods-go')).toBeNull();
		expect(writes()).toEqual([]);
	});

	it('D-W62-77: a good without a price on ΑΠΥ — the question, then its price, then ONE write with both', async () => {
		const priceless = item(SUPPLIES, 'Ιατρικά αναλώσιμα', 0, {
			type: 'good',
			vatRate: 24,
			vatExemption: null
		});
		const { writes } = open({
			server: { items: [CATALOGUE[0], priceless], cart: receipt({ lines: [] }) }
		});
		await catalogue();
		await user().click(within(row(SUPPLIES)).getByTestId('till-sale-add-plus'));
		await screen.findByTestId('till-sale-add-goods');
		await user().click(screen.getByTestId('till-sale-add-goods-go'));
		expect(await screen.findByTestId('till-sale-add-price-body')).toHaveTextContent(
			'μαζί με τον ΦΠΑ 24 %'
		);
		await user().type(screen.getByTestId('till-sale-add-price-field'), '18,6');
		await user().click(screen.getByTestId('till-sale-add-price-go'));
		await waitFor(() => expect(writes()).toHaveLength(1));
		expect(writes()[0].body).toEqual({
			expectedVersion: 4,
			sourceErpItemId: SUPPLIES,
			quantity: 1,
			grossUnitPriceInCents: 1860,
			documentSeriesId: ALP
		});
	});
});

describe('🔴 screen 108 · «Ποσό» (wave 6.2, card w62-w7; U-271, U-272, U-273; D-W62-78)', () => {
	it('D-W62-78 · D-W62-7E (`q8=amount`): «0 €» large and the keypad below 744 on a dock pinned over the bar, the large field from 744; «Η απόδειξη γράφει» the doctor’s first service · «η προεπιλογή σας»; the bar «0 €», the item, «Προσθήκη»', async () => {
		open({ tab: 'amount' });
		await amountReady();
		expect(screen.getByTestId('till-sale-add-tab-amount')).toHaveAttribute('aria-selected', 'true');
		const shown = screen.getByTestId('till-sale-add-amount-shown');
		expect(shown).toHaveTextContent('0 €');
		expect(shown).toHaveClass('tablet:hidden', 'text-display-xl');
		const dock = screen.getByTestId('till-sale-add-keypad-dock');
		expect(dock).toHaveClass('sticky', 'bottom-page-bar', 'tablet:hidden');
		expect(dock).toContainElement(screen.getByRole('group', { name: 'Πληκτρολόγιο' }));
		expect(screen.getByRole('textbox', { name: 'Ποσό (€)' })).toBeInTheDocument();
		expect(screen.getByTestId('till-sale-add-amount-field').parentElement).toHaveClass(
			'hidden',
			'tablet:block'
		);
		const card = screen.getByTestId('till-sale-add-amount-item');
		expect(card).toHaveTextContent('Η απόδειξη γράφει');
		expect(card).toHaveTextContent('Ιατρική επίσκεψη');
		expect(screen.getByTestId('till-sale-add-amount-item-line')).toHaveTextContent(
			'Χωρίς ΦΠΑ · η προεπιλογή σας'
		);
		expect(screen.getByTestId('till-sale-add-amount-change')).toHaveTextContent('Αλλαγή');
		expect(screen.getByTestId('till-sale-add-bar-amount')).toHaveTextContent('0 €');
		expect(screen.getByTestId('till-sale-add-bar-count')).toHaveTextContent('Ιατρική επίσκεψη');
		expect(screen.getByTestId('till-sale-add-bar-submit')).toHaveTextContent('Προσθήκη');
		expect(screen.getByTestId('till-sale-add-amount-submit')).toHaveTextContent(
			'Προσθήκη στην απόδειξη'
		);
	});

	it('🔴 D-W62-78 · U-273 (`q8=amounttyped`): the keypad — «8», «0», «,», «5» ⇒ «80,5 €»; ⌫; the field shows the same amount', async () => {
		open({ tab: 'amount' });
		await amountReady();
		for (const key of ['8', '0', 'separator', '5']) {
			await user().click(screen.getByTestId(`till-sale-add-keypad-${key}`));
		}
		expect(screen.getByTestId('till-sale-add-amount-shown')).toHaveTextContent('80,5 €');
		expect(screen.getByRole('textbox', { name: 'Ποσό (€)' })).toHaveValue('80,5');
		await user().click(screen.getByTestId('till-sale-add-keypad-backspace'));
		expect(screen.getByTestId('till-sale-add-amount-shown')).toHaveTextContent('80, €');
	});

	it('🔴 D-W62-78 (`q-amtadd`): «Προσθήκη» — a NEW line of the item at this price (`grossUnitPriceInCents`) ⇒ the receipt (107) + «Προστέθηκε: {είδος} · {ποσό}»', async () => {
		const { writes, messages } = open({ tab: 'amount' });
		await amountReady();
		await user().type(screen.getByRole('textbox', { name: 'Ποσό (€)' }), '80');
		await user().click(screen.getByTestId('till-sale-add-amount-submit'));
		await waitFor(() =>
			expect(writes()).toEqual([
				{
					method: 'POST',
					path: `/erp-cart/carts/${CART}/lines`,
					body: {
						expectedVersion: 4,
						sourceErpItemId: VISIT,
						quantity: 1,
						grossUnitPriceInCents: 8000
					}
				}
			])
		);
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-sale/${CART}`, {
				replaceState: true
			})
		);
		expect(messages()).toEqual(['Προστέθηκε: Ιατρική επίσκεψη · 80,00 €']);
	});

	it('🔴 D-W62-78 (`q8=amounterr`, negative): «Προσθήκη» without an amount, or 0 — «Γράψτε ένα ποσό πάνω από 0.», nothing sent', async () => {
		const { writes } = open({ tab: 'amount' });
		await amountReady();
		await user().click(screen.getByTestId('till-sale-add-bar-submit'));
		expect(await screen.findByTestId('till-sale-add-amount-error')).toHaveTextContent(
			'Γράψτε ένα ποσό πάνω από 0.'
		);
		expect(screen.getByTestId('till-sale-add-amount-shown')).toHaveClass('text-danger-text');
		await user().click(screen.getByTestId('till-sale-add-keypad-0'));
		expect(screen.queryByTestId('till-sale-add-amount-error')).toBeNull();
		await user().click(screen.getByTestId('till-sale-add-bar-submit'));
		expect(await screen.findByTestId('till-sale-add-amount-error')).toBeInTheDocument();
		expect(writes()).toEqual([]);
	});

	it('🔴 D-W62-78 · U-272 (`q8=amountitem`): «Αλλαγή» — the doctor’s items, services first, «η προεπιλογή σας» on his; without the box the choice is for this time only, nothing written', async () => {
		const { writes } = open({ tab: 'amount' });
		await amountReady();
		await user().click(screen.getByTestId('till-sale-add-amount-change'));
		const dialog = await screen.findByTestId('till-sale-add-amount-item-dialog');
		expect(
			within(dialog).getByRole('heading', { name: 'Ποιο είδος γράφει η απόδειξη' })
		).toBeInTheDocument();
		expect(screen.getByTestId('till-sale-add-amount-item-dialog-lead')).toHaveTextContent(
			'Η περιγραφή και ο ΦΠΑ είναι του είδους· η τιμή είναι αυτή που γράψατε, μόνο για αυτή την απόδειξη.'
		);
		const radios = within(dialog).getAllByRole('radio');
		expect(radios.map((radio) => words(radio))).toEqual([
			'Ιατρική επίσκεψη 60,00 € · Χωρίς ΦΠΑ · η προεπιλογή σας',
			'Επανέλεγχος 40,00 € · Χωρίς ΦΠΑ',
			'Εξέταση κατ’ οίκον Χωρίς σταθερή τιμή · Χωρίς ΦΠΑ',
			'Ιατρικά αναλώσιμα 18,60 € · ΦΠΑ 24 %'
		]);
		expect(radios[0]).toHaveAttribute('aria-checked', 'true');
		expect(within(dialog).getByTestId('till-sale-add-amount-item-keep')).toHaveTextContent(
			'Να ανοίγει πάντα με αυτό το είδος'
		);
		await user().click(radios[1]);
		expect(dialog).toHaveAttribute('data-state', 'open');
		await user().click(screen.getByTestId('till-sale-add-amount-item-go'));
		await waitFor(() =>
			expect(screen.getByTestId('till-sale-add-amount-item')).toHaveTextContent('Επανέλεγχος')
		);
		expect(screen.getByTestId('till-sale-add-amount-item-line')).toHaveTextContent(
			'Χωρίς ΦΠΑ · μόνο αυτή τη φορά'
		);
		expect(writes()).toEqual([]);
	});

	it('🔴 D-W62-78: with «Να ανοίγει πάντα με αυτό το είδος» — `PUT amount-item` `{ itemId }` ⇒ «Το «Ποσό» ανοίγει πάντα με «{είδος}»», now «η προεπιλογή σας»', async () => {
		const { writes, messages } = open({ tab: 'amount' });
		await amountReady();
		await user().click(screen.getByTestId('till-sale-add-amount-change'));
		const dialog = await screen.findByTestId('till-sale-add-amount-item-dialog');
		await user().click(within(dialog).getAllByRole('radio')[1]);
		await user().click(within(dialog).getByRole('checkbox'));
		await user().click(screen.getByTestId('till-sale-add-amount-item-go'));
		await waitFor(() =>
			expect(writes()).toEqual([
				{ method: 'PUT', path: '/erp-item/items/amount-item', body: { itemId: RECHECK } }
			])
		);
		await waitFor(() => expect(messages()).toEqual(['Το «Ποσό» ανοίγει πάντα με «Επανέλεγχος»']));
		await waitFor(() =>
			expect(screen.getByTestId('till-sale-add-amount-item-line')).toHaveTextContent(
				'Χωρίς ΦΠΑ · η προεπιλογή σας'
			)
		);
	});

	it('🔴 D-W62-77 · D-W62-78: an amount written as a good on ΑΠΥ asks first — then ONE write with the price and the goods’ series ⇒ the receipt', async () => {
		const { writes } = open({
			tab: 'amount',
			server: { amount: { item: CATALOGUE[3], source: 'SAVED' } }
		});
		await amountReady();
		await user().type(screen.getByRole('textbox', { name: 'Ποσό (€)' }), '12,4');
		await user().click(screen.getByTestId('till-sale-add-amount-submit'));
		await screen.findByTestId('till-sale-add-goods');
		expect(writes()).toEqual([]);
		await user().click(screen.getByTestId('till-sale-add-goods-go'));
		await waitFor(() => expect(writes()).toHaveLength(1));
		expect(writes()[0].body).toEqual({
			expectedVersion: 4,
			sourceErpItemId: SUPPLIES,
			quantity: 1,
			grossUnitPriceInCents: 1240,
			documentSeriesId: ALP
		});
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-sale/${CART}`, {
				replaceState: true
			})
		);
	});

	it('D-W62-78 (negative): the amount field keeps what the keypad would — letters, a third decimal and an 8th digit never typed', async () => {
		open({ tab: 'amount' });
		await amountReady();
		const field = screen.getByRole('textbox', { name: 'Ποσό (€)' }) as HTMLInputElement;
		await user().type(field, 'x80.555');
		expect(field.value).toBe('80,55');
		await user().clear(field);
		await user().type(field, '123456789');
		expect(field.value).toBe('1234567');
	});
});

describe('🔴 screen 108 · «Νέο είδος» and a doctor without items (wave 6.2, card w62-w7; D-W62-78, D-W62-79)', () => {
	it('D-W62-78: a doctor without items — 104’s empty state with its own words and «Νέο είδος», in both capsules', async () => {
		open({ server: { items: [], amount: { item: null, source: 'NONE' } } });
		const empty = await screen.findByTestId('till-sale-add-empty');
		expect(empty).toHaveTextContent('Δεν έχετε είδη');
		expect(empty).toHaveTextContent(
			'Χωρίς είδος δεν μπαίνει γραμμή στην απόδειξη. Φτιάξτε ένα για κάθε υπηρεσία του προφίλ σας.'
		);
		expect(screen.getByTestId('till-sale-add-empty-new')).toHaveTextContent('Νέο είδος');
		cleanup();
		open({ tab: 'amount', server: { items: [], amount: { item: null, source: 'NONE' } } });
		expect(await screen.findByTestId('till-sale-add-empty')).toHaveTextContent('Δεν έχετε είδη');
		expect(screen.queryByRole('group', { name: 'Πληκτρολόγιο' })).toBeNull();
	});

	it('🔴 D-W62-79: «Νέο είδος» — 105’s form over the page (no address of its own); with a price and no question, the same «Δημιουργία είδους» puts it in ⇒ back to 108', async () => {
		const { writes, messages } = open();
		await catalogue();
		await user().click(screen.getByTestId('till-sale-add-new'));
		await waitFor(() => expect(screen.getByTestId('till-item-fields')).toBeInTheDocument());
		expect(screen.getByRole('heading', { level: 1, name: 'Νέο είδος' })).toBeInTheDocument();
		expect(screen.getByTestId('till-item-back').parentElement).toHaveClass('tablet:hidden');
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
		await user().type(screen.getByTestId('till-item-description'), 'Καρδιογράφημα κοπώσεως');
		await user().type(screen.getByTestId('till-item-price'), '90');
		await user().click(screen.getByTestId('till-item-save'));
		await waitFor(() => expect(writes()).toHaveLength(2));
		expect(writes()[0]).toEqual(
			expect.objectContaining({ method: 'POST', path: '/erp-item/items' })
		);
		expect(writes()[1]).toEqual({
			method: 'POST',
			path: `/erp-cart/carts/${CART}/lines`,
			body: { expectedVersion: 4, sourceErpItemId: MADE, quantity: 1 }
		});
		await waitFor(() => expect(messages()).toEqual(['Προστέθηκε: Καρδιογράφημα κοπώσεως']));
		await catalogue();
		expect(screen.queryByTestId('till-item-fields')).toBeNull();
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 D-W62-79: a new item without a price — saved, then 108 with its price window open; nothing put in the receipt by itself', async () => {
		const { writes, messages } = open();
		await catalogue();
		await user().click(screen.getByTestId('till-sale-add-new'));
		await waitFor(() => expect(screen.getByTestId('till-item-fields')).toBeInTheDocument());
		await user().type(screen.getByTestId('till-item-description'), 'Κατ’ οίκον βράδυ');
		await user().click(screen.getByTestId('till-item-save'));
		await waitFor(() => expect(writes()).toHaveLength(1));
		const dialog = await screen.findByTestId('till-sale-add-price');
		expect(within(dialog).getByRole('heading', { name: 'Κατ’ οίκον βράδυ' })).toBeInTheDocument();
		expect(messages()).toEqual(['Το είδος δημιουργήθηκε']);
		expect(writes()).toHaveLength(1);
	});

	it('D-W62-79 (negative): «Άκυρο» of the form — back to 108, nothing written', async () => {
		const { writes } = open();
		await catalogue();
		await user().click(screen.getByTestId('till-sale-add-new'));
		await waitFor(() => expect(screen.getByTestId('till-item-fields')).toBeInTheDocument());
		await user().click(screen.getByTestId('till-item-cancel'));
		await catalogue();
		expect(writes()).toEqual([]);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});
});

describe('🔴 screen 108 — the one writer and a receipt that is not there (wave 6.2, card w62-w7; D-W62-69, D-W62-75)', () => {
	it('🔴 D-W62-69 (negative): another device changed the receipt — the 409 reads it again with no word, NOT sent again', async () => {
		const { writes, messages, calls } = open({
			server: { elsewhere: (cart) => void (cart.version = 9) }
		});
		await catalogue();
		const before = calls.filter((call) => call.path === `/erp-cart/carts/${CART}`).length;
		await user().click(within(row(HOME)).getByTestId('till-sale-add-plus'));
		await screen.findByTestId('till-sale-add-price');
		await user().type(screen.getByTestId('till-sale-add-price-field'), '35');
		await user().click(screen.getByTestId('till-sale-add-price-go'));
		await waitFor(() =>
			expect(calls.filter((call) => call.path === `/erp-cart/carts/${CART}`).length).toBe(
				before + 1
			)
		);
		expect(writes()).toHaveLength(1);
		expect(messages()).toEqual([]);
	});

	it('🔴 D-W62-75 (negative): the receipt was paid on another device — the refused write reads it again and 108 gives its place to «Ταμείο»', async () => {
		const { messages } = open({
			server: {
				elsewhere: (cart) => void (cart.status = 'CHECKED_OUT'),
				writes: [refused(422, 'EC422')]
			}
		});
		await catalogue();
		await user().click(within(row(HOME)).getByTestId('till-sale-add-plus'));
		await screen.findByTestId('till-sale-add-price');
		await user().type(screen.getByTestId('till-sale-add-price-field'), '35');
		await user().click(screen.getByTestId('till-sale-add-price-go'));
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
		expect(messages()).toEqual([]);
	});

	it('🔴 D-W62-73 (negative): the server refuses a price past its bound (422) — «Η αλλαγή δεν αποθηκεύτηκε…», the receipt read again', async () => {
		const { messages } = open({ server: { writes: [refused(422, 'EC422')] } });
		await catalogue();
		await user().click(within(row(HOME)).getByTestId('till-sale-add-plus'));
		await screen.findByTestId('till-sale-add-price');
		await user().type(screen.getByTestId('till-sale-add-price-field'), '9999999');
		await user().click(screen.getByTestId('till-sale-add-price-go'));
		await waitFor(() => expect(messages()).toHaveLength(1));
		expect(messages()[0]).toMatch(/^Η αλλαγή δεν αποθηκεύτηκε/u);
	});

	it('🔴 D-W62-75 · D-W62-01 (negative): an ended licence of the till ⇒ «Ταμείο» — neither the receipt nor the items read, nothing written', async () => {
		const { calls } = open({ till: 'EXPIRED' });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
		expect(calls.filter((call) => call.path.startsWith('/erp-'))).toEqual([]);
	});

	it('D-W62-75: «Είδη · Ποσό» — a press of the other capsule leads to its address in place of this one, the page stays', async () => {
		open();
		await catalogue();
		await user().click(screen.getByTestId('till-sale-add-tab-amount'));
		expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-sale/${CART}/add?tab=amount`, {
			replaceState: true,
			noScroll: true,
			keepFocus: true
		});
	});
});
