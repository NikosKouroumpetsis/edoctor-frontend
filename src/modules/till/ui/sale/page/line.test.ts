import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { ToastState } from '$shared/ui/molecules/toast';
import Harness from './sale.harness.svelte';

const CART = '0199a0d0-0000-7000-8000-0000000000d1';
const SEAT = '0199a0d0-0000-7000-8000-0000000000b1';
const VISIT = '0199a0d0-0000-7000-8000-00000000a001';
const ACT = '0199a0d0-0000-7000-8000-00000000a002';
const HOME = '0199a0d0-0000-7000-8000-00000000a003';
const SUPPLIES = '0199a0d0-0000-7000-8000-00000000a004';
const NOW = new Date('2026-11-14T10:00:00.000Z');
const CART_PATH = `/erp-cart/carts/${CART}`;
const TO_CART = [`/doctor/till-sale/${CART}`, { replaceState: true }];

type Item = Record<string, unknown> & {
	id: string;
	totalAmountInCents: number;
	maxSellingPriceInCents: number | null;
	maxSellingQuantity: number | null;
};
type Line = Record<string, unknown> & {
	lineNumber: number;
	quantity: number;
	grossUnitAmountInCents: number;
	sourceErpItemId: string | null;
};
type Cart = Record<string, unknown> & { version: number; status: string; lines: Line[] };

/** A made-up item of the contract's shape, tied to no doctor. */
const item = (id: string, description: string, cents: number, extra = {}): Item => ({
	id,
	description,
	measurementUnit: 'piece',
	type: 'service',
	vatRate: 0,
	vatExemption: 7,
	netAmountInCents: cents,
	vatAmountInCents: 0,
	totalAmountInCents: cents,
	roundingDifference: 0,
	productType: 0,
	maxSellingPriceInCents: null,
	maxSellingQuantity: null,
	archivedAt: null,
	createdAt: '2026-11-01T10:00:00.000Z',
	updatedAt: '2026-11-27T10:00:00.000Z',
	doctorService: null,
	...extra
});

/** The seed of `demo-doctor-active` (`w62-b8` §6): «Ιατρική επίσκεψη» 40,00 € with 200,00 € / 3; no other limit. */
const ITEMS: Item[] = [
	item(VISIT, 'Ιατρική επίσκεψη', 4000, { maxSellingPriceInCents: 20000, maxSellingQuantity: 3 }),
	item(ACT, 'Ιατρική πράξη', 3000),
	item(HOME, 'Εξέταση κατ’ οίκον', 0),
	item(SUPPLIES, 'Ιατρικά αναλώσιμα', 500, {
		type: 'good',
		vatRate: 24,
		vatExemption: null,
		maxSellingQuantity: 20
	})
];

const line = (lineNumber: number, row: Item, extra: Partial<Line> = {}): Line => ({
	id: `0199a0d0-0000-7000-8000-0000000001${String(lineNumber).padStart(2, '0')}`,
	lineNumber,
	sourceErpItemId: row.id,
	sourceDoctorServiceId: null,
	description: row.description,
	measurementUnit: row.measurementUnit,
	type: row.type,
	quantity: 1,
	grossUnitAmountInCents: row.totalAmountInCents,
	vatRate: row.vatRate,
	vatExemption: row.vatExemption,
	itemGrossUnitAmountInCents: row.totalAmountInCents,
	...extra
});

/** The seed's open receipt (D-W61-B4, `w62-b8` §6): ΑΠΥ, the visit and the act, nothing over a limit. */
function receipt(extra: Partial<Cart> = {}): Cart {
	return {
		id: CART,
		officeId: SEAT,
		status: 'ACTIVE',
		version: 4,
		series: null,
		counterpart: null,
		notes: null,
		lines: [line(1, ITEMS[0]), line(2, ITEMS[1])],
		vatTable: [],
		taxes: [],
		readiness: { account: { blocked: false }, checkoutBlockers: [] },
		...extra
	};
}

/**
 * The receipt as the server answers it (D-W62-80 · 82): each line's total and VAT, its item's limits as they are now, the
 * `warnings` they give, `ownPrice`; the totals.
 */
function answer(cart: Cart, items: Item[]): Cart {
	const lines = cart.lines.map((entry) => {
		const source = items.find((row) => row.id === entry.sourceErpItemId && !row.archivedAt);
		const total = Math.round(entry.grossUnitAmountInCents * entry.quantity);
		const rate = Number(entry.vatRate);
		const vat = rate > 0 ? total - Math.round((total * 100) / (100 + rate)) : 0;
		const maxPrice = source?.maxSellingPriceInCents ?? null;
		const maxQuantity = source?.maxSellingQuantity ?? null;
		const warnings = [
			...(maxQuantity !== null && entry.quantity > maxQuantity
				? ['exceedsMaxSellingQuantity']
				: []),
			...(maxPrice !== null && total > maxPrice ? ['exceedsMaxSellingPrice'] : [])
		];
		return {
			...entry,
			totalAmountInCents: total,
			vatAmountInCents: vat,
			maxSellingPriceInCents: maxPrice,
			maxSellingQuantity: maxQuantity,
			ownPrice: entry.grossUnitAmountInCents !== entry.itemGrossUnitAmountInCents,
			warnings
		};
	});
	const total = lines.reduce((sum, entry) => sum + entry.totalAmountInCents, 0);
	const vat = lines.reduce((sum, entry) => sum + entry.vatAmountInCents, 0);
	return {
		...cart,
		lines,
		totals: {
			netAmountInCents: total - vat,
			vatAmountInCents: vat,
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
	read?: Reply;
	writes?: Reply[];
	elsewhere?: (cart: Cart) => void;
};

const ok = (data: unknown, status = 200): Reply => ({
	status,
	body: { status: 'success', message: '', data }
});
const refused = (status: number, errorCode: string, errorMessage = 'refused'): Reply => ({
	status,
	body: { errorCode, errorMessage }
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
	const stored = { cart: server.cart ?? receipt(), items: ITEMS.map((row) => ({ ...row })) };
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
			if (path === '/doctor/activation/readiness') {
				reply = ok({ blockers: [], facts: { payments: { offices: [{ officeId: SEAT }] } } });
			}
			if (path === '/erp-item/items' && method === 'GET') {
				reply = ok({ rows: stored.items, total: stored.items.length, limit: 100, offset: 0 });
			}
			if (path === '/erp-item/items/defaults') reply = ok(DEFAULTS);
			if (path === '/erp-item/items/reference-data') reply = ok(REFERENCE);
			if (path === '/erp-item/items/profile-services') reply = ok([]);
			const one = stored.items.find((row) => path === `/erp-item/items/${row.id}`);
			if (one && method === 'GET') reply = ok(one);
			if (one && method === 'PATCH') {
				Object.assign(one, body);
				reply = ok(one);
			}
			if (path === CART_PATH && method === 'GET') {
				reply = server.read ?? ok(answer(stored.cart, stored.items));
			}
			if (method !== 'GET' && path.startsWith(CART_PATH)) {
				server.elsewhere?.(stored.cart);
				const planned = writes.shift();
				if (planned) reply = planned;
				else if (body?.expectedVersion !== stored.cart.version) {
					reply = refused(409, 'EC415', 'Already exist: The cart changed since it was read');
				} else {
					const cart = stored.cart;
					const lineNumber = Number(path.split('/lines/')[1]);
					const found = cart.lines.find((entry) => entry.lineNumber === lineNumber);
					if (method === 'PATCH' && found) {
						found.quantity = body.quantity;
						if (body.grossUnitPriceInCents !== undefined) {
							found.grossUnitAmountInCents = body.grossUnitPriceInCents;
						}
					}
					if (method === 'DELETE') {
						cart.lines = cart.lines.filter((entry) => entry.lineNumber !== lineNumber);
					}
					cart.version += 1;
					reply = ok(answer(cart, stored.items));
				}
			}
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
	return { calls, stored };
}

function open({
	server = {},
	lineNumber = 1,
	till = 'ACTIVE',
	locale = 'el'
}: {
	server?: Server;
	lineNumber?: number;
	till?: 'ACTIVE' | 'EXPIRED';
	locale?: SupportedLocale;
} = {}) {
	const { calls, stored } = serve(server);
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	const toasts = new ToastState();
	const show = vi.spyOn(toasts, 'show');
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
			till: { status: till, endsAt: '2027-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	render(Harness, {
		props: { client, session, standing, toasts, cartId: CART, page: 'line', lineNumber, locale }
	});
	const writes = () => calls.filter((call) => call.method !== 'GET');
	const reads = () =>
		calls.filter((call) => call.method === 'GET' && call.path === CART_PATH).length;
	const messages = () => show.mock.calls.map(([options]) => options.message.replace(/\s/gu, ' '));
	return { calls, stored, writes, reads, messages, expire };
}

const user = () => userEvent.setup({ delay: null });
const ready = () => screen.findByTestId('till-line-form');
const price = () => screen.getByTestId('till-line-price') as HTMLInputElement;
const words = (testId: string) =>
	screen.getByTestId(testId).textContent?.replace(/\s+/gu, ' ').trim();

/** The price field emptied and typed again, as a doctor would. */
async function typePrice(value: string) {
	await user().clear(price());
	if (value) await user().type(price(), value);
}

beforeEach(() => {
	vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('🔴 screen 109 «Η γραμμή» — what it shows (wave 6.2, card w62-w8; D-W62-84 … 8A)', () => {
	it('D-W62-85 (`q9=open`): «Γραμμή της απόδειξης», the item, «Χωρίς ΦΠΑ · Υπηρεσία»; «Ποσότητα» 1 with «−» off; «Τιμή (€)» in euros; its help; the item’s limits with «Αλλαγή ορίων»; «Σύνολο γραμμής»; the foot; «Αφαίρεση»; «Άκυρο · Αποθήκευση»', async () => {
		open();
		await ready();
		const page = screen.getByTestId('till-line');
		expect(page.querySelector('[data-slot="step-screen-eyebrow"]')).toHaveTextContent(
			'Γραμμή της απόδειξης'
		);
		expect(screen.getByRole('heading', { level: 1, name: 'Ιατρική επίσκεψη' })).toHaveClass(
			'line-clamp-2'
		);
		expect(page).toHaveTextContent('Χωρίς ΦΠΑ · Υπηρεσία');
		expect(words('till-line-quantity')).toBe('Ποσότητα 1');
		expect(screen.queryByTestId('till-line-quantity-hint')).toBeNull();
		expect(screen.getByTestId('till-line-step-quantity')).toHaveAttribute('data-size', 'lg');
		expect(screen.getByTestId('till-line-step-quantity')).toHaveClass('h-control-md');
		expect(screen.getByTestId('till-line-step-minus')).toBeDisabled();
		expect(screen.getByTestId('till-line-step-minus')).toHaveAccessibleName('Λιγότερα');
		expect(screen.getByTestId('till-line-step-plus')).toBeEnabled();
		expect(screen.getByTestId('till-line-step-plus')).toHaveAccessibleName('Περισσότερα');
		expect(price()).toHaveAccessibleName('Τιμή (€)');
		expect(price().value).toBe('40');
		expect(price()).toHaveAttribute('inputmode', 'decimal');
		expect(price()).toHaveAttribute('maxlength', '8');
		expect(words('till-line-price-help')).toBe(
			'Η τιμή του είδους. Αν την αλλάξετε, ισχύει μόνο για αυτή την απόδειξη.'
		);
		expect(screen.queryByTestId('till-line-reset')).toBeNull();
		expect(words('till-line-limits')).toBe(
			'Όρια του είδους: ανώτατο ποσό γραμμής 200,00 € · ανώτατη ποσότητα 3. Αλλαγή ορίων'
		);
		expect(words('till-line-total')).toBe('Σύνολο γραμμής 40,00 € 1 × 40,00 €');
		expect(words('till-line-foot')).toBe(
			'Περιγραφή, ΦΠΑ και τύπος είναι του είδους και αλλάζουν στα «Είδη και τιμές».'
		);
		const remove = screen.getByTestId('till-line-remove');
		expect(remove).toHaveTextContent('Αφαίρεση από την απόδειξη');
		expect(remove.querySelector('span')).toHaveClass('underline', 'text-accent');
		expect(screen.getByTestId('till-line-cancel')).toHaveTextContent('Άκυρο');
		expect(screen.getByTestId('till-line-save')).toHaveTextContent('Αποθήκευση');
		expect(screen.getByTestId('till-line-save')).toBeEnabled();
	});

	it('🔴 U-243.1 · D-W62-85: «‹» below 744 only (to the receipt, «Πίσω στην απόδειξη»); from 744 «Άκυρο» is the way back; the bar in the flow from 744', async () => {
		open();
		await ready();
		const back = screen.getByTestId('till-line-back');
		expect(back).toHaveAttribute('href', `/doctor/till-sale/${CART}`);
		expect(back).toHaveAccessibleName('Πίσω στην απόδειξη');
		expect(back.parentElement).toHaveClass('tablet:hidden');
		const bar = screen.getByTestId('till-line').querySelector('[data-slot="step-screen-bar"]');
		expect(bar).toHaveClass('fixed', 'tablet:static');
	});

	it('🔴 D-W62-67 · D-W62-8B: nothing written on opening — every request a `GET`: the receipt and the till’s readiness', async () => {
		const { calls } = open();
		await ready();
		expect(calls.every((call) => call.method === 'GET')).toBe(true);
		expect(new Set(calls.map((call) => call.path))).toEqual(
			new Set([CART_PATH, '/doctor/activation/readiness'])
		);
	});

	it('D-W62-86 · D-W62-87 (`q9=changed`): «+» to 2 — «Τιμή μονάδας (€)»; another price — «Κανονική τιμή 40,00 €…» with «Επαναφορά»; the total as typed; «Επαναφορά» puts the item’s price back, nothing sent', async () => {
		const { writes } = open();
		await ready();
		await user().click(screen.getByTestId('till-line-step-plus'));
		expect(screen.getByTestId('till-line-step-count')).toHaveTextContent('2');
		expect(screen.getByTestId('till-line-step-minus')).toBeEnabled();
		expect(price()).toHaveAccessibleName('Τιμή μονάδας (€)');
		await typePrice('50');
		expect(words('till-line-price-help')).toBe(
			'Κανονική τιμή 40,00 €. Η αλλαγή ισχύει μόνο για αυτή την απόδειξη. Επαναφορά'
		);
		expect(words('till-line-total')).toBe('Σύνολο γραμμής 100,00 € 2 × 50,00 €');
		await user().click(screen.getByTestId('till-line-reset'));
		expect(price().value).toBe('40');
		expect(screen.queryByTestId('till-line-reset')).toBeNull();
		expect(words('till-line-total')).toBe('Σύνολο γραμμής 80,00 € 2 × 40,00 €');
		await user().click(screen.getByTestId('till-line-step-minus'));
		expect(screen.getByTestId('till-line-step-count')).toHaveTextContent('1');
		expect(screen.getByTestId('till-line-step-minus')).toBeDisabled();
		expect(price()).toHaveAccessibleName('Τιμή (€)');
		expect(writes()).toEqual([]);
	});

	it('D-W62-87 · U-65.6: the price in euros with a comma — a letter, a third decimal or an eighth digit is never typed', async () => {
		open();
		await ready();
		await typePrice('4x5,555');
		expect(price().value).toBe('45,55');
		await typePrice('12345678');
		expect(price().value).toBe('1234567');
	});

	it('D-W62-87 (`q9=noprice`): an item without a fixed price — «Αυτό το είδος δεν έχει σταθερή τιμή…», no «Επαναφορά»; emptied, the field says it at once', async () => {
		open({
			server: {
				cart: receipt({
					lines: [line(1, ITEMS[0]), line(3, ITEMS[2], { grossUnitAmountInCents: 3500 })]
				})
			},
			lineNumber: 3
		});
		await ready();
		expect(price().value).toBe('35');
		expect(words('till-line-price-help')).toBe(
			'Αυτό το είδος δεν έχει σταθερή τιμή· γράφεται σε κάθε απόδειξη.'
		);
		expect(screen.queryByTestId('till-line-limits')).toBeNull();
		await typePrice('');
		expect(screen.getByTestId('till-line')).toHaveTextContent('Γράψτε μια τιμή πάνω από 0.');
		expect(screen.queryByTestId('till-line-reset')).toBeNull();
	});

	it('D-W62-86 · D-W62-8A (`q9=goods`, `taxed`): a good — «ΦΠΑ 24 % · Αγαθό», «Σε τεμάχια, χωρίς δεκαδικά.», «τεμάχια» under the number; the VAT inside the total; its one limit', async () => {
		open({
			server: {
				cart: receipt({ lines: [line(1, ITEMS[0]), line(4, ITEMS[3], { quantity: 3 })] })
			},
			lineNumber: 4
		});
		await ready();
		expect(screen.getByTestId('till-line')).toHaveTextContent('ΦΠΑ 24 % · Αγαθό');
		expect(words('till-line-quantity-hint')).toBe('Σε τεμάχια, χωρίς δεκαδικά.');
		expect(screen.getByTestId('till-line-step-unit')).toHaveTextContent('τεμάχια');
		expect(price()).toHaveAccessibleName('Τιμή μονάδας (€)');
		expect(words('till-line-total')).toBe(
			'Σύνολο γραμμής 15,00 € 3 × 5,00 € · μέσα ΦΠΑ 24 %: 2,90 €'
		);
		expect(words('till-line-limits')).toBe('Όρια του είδους: ανώτατη ποσότητα 20. Αλλαγή ορίων');
	});

	it('the receipt that got no answer says so, with «Δοκιμάστε ξανά»; no bar to save', async () => {
		open({ server: { read: refused(500, 'EC500') } });
		await screen.findByTestId('till-line-load-error');
		expect(screen.queryByTestId('till-line-save')).toBeNull();
		expect(screen.getByRole('button', { name: 'Δοκιμάστε ξανά' })).toBeInTheDocument();
	});

	it('D-W62-85 (English): the same page in the same words of the application', async () => {
		open({ locale: 'en' });
		await ready();
		const page = screen.getByTestId('till-line');
		expect(page.querySelector('[data-slot="step-screen-eyebrow"]')).toHaveTextContent(
			'Receipt line'
		);
		expect(price()).toHaveAccessibleName('Price (€)');
		expect(words('till-line-limits')).toBe(
			'Item limits: maximum line amount €200.00 · maximum quantity 3. Change limits'
		);
		expect(screen.getByTestId('till-line-remove')).toHaveTextContent('Remove from the receipt');
	});
});

describe('🔴 screen 109 «Η γραμμή» — what stops «Αποθήκευση» (wave 6.2, card w62-w8; D-W62-88)', () => {
	it('🔴 D-W62-88 (`q9=limit`): 600 instead of 60 — «Πάνω από το ανώτατο ποσό του είδους (200,00 €). Μήπως…» at once, in the field; «Αποθήκευση» writes nothing', async () => {
		const { writes } = open();
		await ready();
		await typePrice('600');
		const alert = screen.getByText(/Πάνω από το ανώτατο ποσό του είδους/u);
		expect(alert.textContent?.replace(/\s/gu, ' ')).toBe(
			'Πάνω από το ανώτατο ποσό του είδους (200,00 €). Μήπως γράψατε ένα μηδενικό παραπάνω;'
		);
		expect(price()).toHaveAttribute('aria-invalid', 'true');
		expect(words('till-line-total')).toBe('Σύνολο γραμμής 600,00 € 1 × 600,00 €');
		await user().click(screen.getByTestId('till-line-save'));
		expect(writes()).toEqual([]);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 D-W62-88: a quantity past the item’s maximum — «Πάνω από την ανώτατη ποσότητα του είδους (3).» at once, under the quantity; «Αποθήκευση» writes nothing', async () => {
		const { writes } = open();
		await ready();
		for (let press = 0; press < 3; press += 1) {
			await user().click(screen.getByTestId('till-line-step-plus'));
		}
		expect(screen.getByTestId('till-line-step-count')).toHaveTextContent('4');
		expect(screen.getByTestId('till-line-quantity-error')).toHaveTextContent(
			'Πάνω από την ανώτατη ποσότητα του είδους (3).'
		);
		expect(screen.getByTestId('till-line-quantity-error')).toHaveAttribute('role', 'alert');
		await user().click(screen.getByTestId('till-line-save'));
		expect(writes()).toEqual([]);
	});

	it('🔴 D-W62-88: an empty price or 0 — nothing said while typed, «Γράψτε μια τιμή πάνω από 0.» once «Αποθήκευση» is pressed; nothing written', async () => {
		const { writes } = open();
		await ready();
		await typePrice('');
		expect(screen.queryByText('Γράψτε μια τιμή πάνω από 0.')).toBeNull();
		await user().click(screen.getByTestId('till-line-save'));
		expect(screen.getByText('Γράψτε μια τιμή πάνω από 0.')).toBeInTheDocument();
		await typePrice('0');
		await user().click(screen.getByTestId('till-line-save'));
		expect(screen.getByText('Γράψτε μια τιμή πάνω από 0.')).toBeInTheDocument();
		expect(writes()).toEqual([]);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('D-W62-86: «+» never past the server’s 9 999 999 — off there', async () => {
		open({
			server: { cart: receipt({ lines: [line(2, ITEMS[1], { quantity: 9_999_999 })] }) },
			lineNumber: 2
		});
		await ready();
		expect(screen.getByTestId('till-line-step-plus')).toBeDisabled();
	});
});

describe('🔴 screen 109 «Η γραμμή» — its writes (wave 6.2, card w62-w8; D-W62-8B)', () => {
	it('🔴 D-W62-8B · D-W62-82: «Αποθήκευση» — ONE `PATCH …/lines/1` with the quantity AND the price, the version last read ⇒ 107 + «Αποθηκεύτηκε»', async () => {
		const { writes, messages, stored } = open();
		await ready();
		await user().click(screen.getByTestId('till-line-step-plus'));
		await typePrice('50');
		await user().click(screen.getByTestId('till-line-save'));
		await waitFor(() => expect(vi.mocked(goto)).toHaveBeenCalledWith(...TO_CART));
		expect(writes()).toEqual([
			{
				method: 'PATCH',
				path: `${CART_PATH}/lines/1`,
				body: { expectedVersion: 4, quantity: 2, grossUnitPriceInCents: 5000 }
			}
		]);
		expect(stored.cart.version).toBe(5);
		expect(messages()).toEqual(['Αποθηκεύτηκε']);
		expect(vi.mocked(goto)).toHaveBeenCalledTimes(1);
	});

	it('🔴 D-W62-82 (`q-lreset`): «Επαναφορά» and «Αποθήκευση» send the item’s own price — the line is no more «τιμή αυτής της απόδειξης»', async () => {
		const { writes } = open({
			server: {
				cart: receipt({
					lines: [line(1, ITEMS[0], { grossUnitAmountInCents: 6000 }), line(2, ITEMS[1])]
				})
			}
		});
		await ready();
		expect(price().value).toBe('60');
		await user().click(screen.getByTestId('till-line-reset'));
		await user().click(screen.getByTestId('till-line-save'));
		await waitFor(() => expect(writes()).toHaveLength(1));
		expect(writes()[0].body).toEqual({
			expectedVersion: 4,
			quantity: 1,
			grossUnitPriceInCents: 4000
		});
	});

	it('🔴 D-W62-8B: nothing changed — no write, back to 107 with no word; the same price typed otherwise («40,00») is no change either', async () => {
		const { writes, messages } = open();
		await ready();
		await typePrice('40,00');
		await user().click(screen.getByTestId('till-line-save'));
		await waitFor(() => expect(vi.mocked(goto)).toHaveBeenCalledWith(...TO_CART));
		expect(writes()).toEqual([]);
		expect(messages()).toEqual([]);
	});

	it('🔴 D-W62-8B (`q-lrm`): «Αφαίρεση από την απόδειξη» — no question, `DELETE …/lines/1` with the version ⇒ 107 + «Αφαιρέθηκε: Ιατρική επίσκεψη»', async () => {
		const { writes, messages } = open();
		await ready();
		await user().click(screen.getByTestId('till-line-remove'));
		await waitFor(() => expect(vi.mocked(goto)).toHaveBeenCalledWith(...TO_CART));
		expect(screen.queryByRole('dialog')).toBeNull();
		expect(writes()).toEqual([
			{ method: 'DELETE', path: `${CART_PATH}/lines/1`, body: { expectedVersion: 4 } }
		]);
		expect(messages()).toEqual(['Αφαιρέθηκε: Ιατρική επίσκεψη']);
		expect(vi.mocked(goto)).toHaveBeenCalledTimes(1);
	});

	it('D-W62-8B: «Άκυρο» and «‹» — the receipt, nothing written, nothing asked', async () => {
		const { writes } = open();
		await ready();
		await typePrice('50');
		await user().click(screen.getByTestId('till-line-cancel'));
		expect(vi.mocked(goto)).toHaveBeenCalledWith(...TO_CART);
		expect(writes()).toEqual([]);
	});

	it('D-W62-8B: «‹» goes back as «Άκυρο» does — in place of the page in the history, nothing written', async () => {
		const { writes } = open();
		await ready();
		await user().click(screen.getByTestId('till-line-back'));
		expect(vi.mocked(goto)).toHaveBeenCalledWith(...TO_CART);
		expect(writes()).toEqual([]);
	});

	it('🔴 D-W62-8B (negative): another device changed the receipt — the 409 reads it again with no word, the form stays as typed, nothing is sent again', async () => {
		const { writes, reads, messages } = open({
			server: {
				elsewhere: (cart) => {
					if (cart.version === 4) cart.version = 9;
				}
			}
		});
		await ready();
		await typePrice('50');
		await user().click(screen.getByTestId('till-line-save'));
		await waitFor(() => expect(reads()).toBe(2));
		expect(writes()).toHaveLength(1);
		expect(messages()).toEqual([]);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
		expect(price().value).toBe('50');
		expect(words('till-line-price-help')).toContain('Κανονική τιμή 40,00 €');
		await user().click(screen.getByTestId('till-line-save'));
		await waitFor(() => expect(writes()).toHaveLength(2));
		expect(writes()[1].body).toEqual({
			expectedVersion: 9,
			quantity: 1,
			grossUnitPriceInCents: 5000
		});
	});

	it('🔴 D-W62-84 (negative): the line was taken out on another device — the refused write reads the receipt again ⇒ 107, no word', async () => {
		const { messages } = open({
			server: {
				elsewhere: (cart) => {
					if (cart.version === 4) {
						cart.version = 9;
						cart.lines = cart.lines.filter((entry) => entry.lineNumber !== 1);
					}
				}
			}
		});
		await ready();
		await typePrice('50');
		await user().click(screen.getByTestId('till-line-save'));
		await waitFor(() => expect(vi.mocked(goto)).toHaveBeenCalledWith(...TO_CART));
		expect(messages()).toEqual([]);
	});

	it('🔴 D-W62-84 (negative): a line that is not on the receipt ⇒ 107 in the page’s place, nothing written', async () => {
		const { writes } = open({ lineNumber: 7 });
		await waitFor(() => expect(vi.mocked(goto)).toHaveBeenCalledWith(...TO_CART));
		expect(screen.queryByTestId('till-line-form')).toBeNull();
		expect(writes()).toEqual([]);
	});

	it('🔴 D-W62-67 · D-W62-84 (negative): the receipt was paid on another device — the refused write reads it again ⇒ «Ταμείο», no word', async () => {
		const { messages } = open({
			server: {
				writes: [refused(422, 'EC422', 'Validation Error: Only an active cart can be modified.')],
				elsewhere: (cart) => {
					cart.status = 'CHECKED_OUT';
				}
			}
		});
		await ready();
		await typePrice('50');
		await user().click(screen.getByTestId('till-line-save'));
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
		expect(vi.mocked(goto)).toHaveBeenCalledTimes(1);
		expect(messages()).toEqual([]);
	});

	it.each([
		['404 (another doctor’s, or gone)', refused(404, 'EC404')],
		['paid on another device', ok(answer(receipt({ status: 'CHECKED_OUT' }), ITEMS))],
		['cancelled on another device', ok(answer(receipt({ status: 'ABANDONED' }), ITEMS))]
	])(
		'D-W62-84 (negative): a receipt %s on opening ⇒ «Ταμείο», nothing written',
		async (_, read) => {
			const { writes } = open({ server: { read } });
			await waitFor(() =>
				expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
			);
			expect(screen.queryByTestId('till-line-form')).toBeNull();
			expect(writes()).toEqual([]);
		}
	);

	it('D-W62-8B (negative): too many writes (429) — 107’s words, the form stays; any other refusal «Η αλλαγή δεν αποθηκεύτηκε…»; the session’s ends it', async () => {
		const { messages, expire } = open({
			server: { writes: [refused(429, 'EC429'), refused(500, 'EC500'), refused(401, 'EC401')] }
		});
		await ready();
		await typePrice('50');
		await user().click(screen.getByTestId('till-line-save'));
		await waitFor(() =>
			expect(messages()).toEqual(['Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'])
		);
		expect(price().value).toBe('50');
		await user().click(screen.getByTestId('till-line-save'));
		await waitFor(() => expect(messages()).toHaveLength(2));
		expect(messages()[1]).toBe(
			'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
		);
		await user().click(screen.getByTestId('till-line-save'));
		await waitFor(() => expect(expire).toHaveBeenCalledTimes(1));
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
		expect(price().value).toBe('50');
	});

	it('D-W62-8B (negative): a refused «Αφαίρεση» (429) — its words, the line stays on the page', async () => {
		const { messages } = open({ server: { writes: [refused(429, 'EC429')] } });
		await ready();
		await user().click(screen.getByTestId('till-line-remove'));
		await waitFor(() =>
			expect(messages()).toEqual(['Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'])
		);
		expect(screen.getByTestId('till-line-form')).toBeInTheDocument();
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 D-W62-01 (negative): an ended licence of the till ⇒ «Ταμείο» — the receipt never read, nothing written', async () => {
		const { calls } = open({ till: 'EXPIRED' });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
		expect(calls.some((call) => call.path.startsWith('/erp-'))).toBe(false);
	});
});

describe('🔴 screen 109 «Η γραμμή» — «Αλλαγή ορίων» (wave 6.2, card w62-w8; D-W62-89)', () => {
	it('🔴 D-W62-89: 105’s form over the page for the line’s item (no address of its own) — new limits saved ⇒ back to 109, the receipt read again with them, what was typed stays', async () => {
		const { writes, reads, messages } = open();
		await ready();
		await typePrice('600');
		expect(screen.getByText(/Πάνω από το ανώτατο ποσό του είδους/u)).toBeInTheDocument();
		await user().click(screen.getByTestId('till-line-limits-change'));
		await screen.findByTestId('till-item-fields');
		expect(screen.queryByTestId('till-line')).toBeNull();
		expect(screen.getByTestId('till-item-back')).toHaveAttribute(
			'href',
			`/doctor/till-sale/${CART}/line/1`
		);
		expect(screen.getByTestId('till-item-limits')).toHaveAttribute('aria-expanded', 'true');
		expect(screen.getByTestId('till-item-limits')).toHaveTextContent(/^Όρια$/u);
		const max = screen.getByTestId('till-item-max-price') as HTMLInputElement;
		expect(max.value).toBe('200,00');
		await user().clear(max);
		await user().type(max, '1000');
		await user().click(screen.getByTestId('till-item-save'));
		await screen.findByTestId('till-line-form');
		expect(writes()).toEqual([
			{
				method: 'PATCH',
				path: `/erp-item/items/${VISIT}`,
				body: { maxSellingPriceInCents: 100000 }
			}
		]);
		expect(messages()).toEqual(['Αποθηκεύτηκε.']);
		await waitFor(() => expect(reads()).toBe(2));
		await waitFor(() =>
			expect(words('till-line-limits')).toBe(
				'Όρια του είδους: ανώτατο ποσό γραμμής 1.000,00 € · ανώτατη ποσότητα 3. Αλλαγή ορίων'
			)
		);
		expect(price().value).toBe('600');
		expect(screen.queryByText(/Πάνω από το ανώτατο ποσό του είδους/u)).toBeNull();
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('D-W62-89: «Άκυρο» of 105’s form — back to 109, nothing written, what was typed stays', async () => {
		const { writes } = open();
		await ready();
		await typePrice('55');
		await user().click(screen.getByTestId('till-line-limits-change'));
		await screen.findByTestId('till-item-fields');
		await user().click(screen.getByTestId('till-item-cancel'));
		await screen.findByTestId('till-line-form');
		expect(price().value).toBe('55');
		expect(writes()).toEqual([]);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('D-W62-89 (negative): no «Αλλαγή ορίων» for a line without a limit', async () => {
		open({ lineNumber: 2 });
		await ready();
		expect(screen.queryByTestId('till-line-limits')).toBeNull();
		expect(screen.queryByTestId('till-line-limits-change')).toBeNull();
	});
});
