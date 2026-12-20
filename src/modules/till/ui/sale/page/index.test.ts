import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	cleanup as cleanupAll,
	fireEvent,
	render,
	screen,
	waitFor,
	within
} from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import Harness from './sale.harness.svelte';

const CART = '0199a0d0-0000-7000-8000-0000000000d1';
const SEAT = '0199a0d0-0000-7000-8000-0000000000b1';
const SECOND = '0199a0d0-0000-7000-8000-0000000000b2';
const WHOLE_TAX_NUMBER = '800000152';
const NOW = new Date('2026-11-14T10:00:00.000Z');
const PLACES: TillOfficePlace[] = [
	{ id: SEAT, title: 'Κηφισίας 120', town: '115 26 Αθήνα', address: 'Κηφισίας 120, 115 26 Αθήνα' },
	{ id: SECOND, title: 'Πατησίων 45', town: '106 81 Αθήνα', address: 'Πατησίων 45, 106 81 Αθήνα' }
];

type Line = Record<string, unknown> & { lineNumber: number; quantity: number };
type Cart = Record<string, unknown> & {
	version: number;
	status: string;
	lines: Line[];
	notes: string | null;
};

const line = (lineNumber: number, description: string, cents: number, extra = {}): Line => ({
	id: `0199a0d0-0000-7000-8000-0000000001${String(lineNumber).padStart(2, '0')}`,
	lineNumber,
	description,
	measurementUnit: 'piece',
	type: 'service',
	quantity: 1,
	grossUnitAmountInCents: cents,
	vatRate: 0,
	vatExemption: 7,
	totalAmountInCents: cents,
	maxSellingPriceInCents: null,
	maxSellingQuantity: null,
	warnings: [],
	...extra
});

/** The seed's open receipt of `demo-doctor-active` (D-W61-B4): ΑΠΥ, two lines, «Ιδιώτης». */
function receipt(extra: Partial<Cart> = {}): Cart {
	return {
		id: CART,
		officeId: SEAT,
		status: 'ACTIVE',
		version: 4,
		series: {
			id: '0199a0d0-0000-7000-8000-0000000000c1',
			series: 'Α',
			abbreviation: 'ΑΠΥ-Α',
			description: 'Απόδειξη παροχής υπηρεσιών',
			nextNumberPeek: 129,
			characteristics: { isInvoice: false }
		},
		counterpart: null,
		notes: null,
		// D-W62-EF (`w62-b14b`): the whole email / mobile left the cart's answer — planted, never read (U-169).
		email: 'logistirio@example.test',
		smsRecipient: '6900000000',
		lines: [line(1, 'Ιατρική επίσκεψη', 6000), line(2, 'Ηλεκτροκαρδιογράφημα ηρεμίας', 3000)],
		vatTable: [
			{ vatRate: 0, netAmountInCents: 9000, vatAmountInCents: 0, totalAmountInCents: 9000 }
		],
		taxes: [],
		readiness: { account: { blocked: false }, checkoutBlockers: [] },
		...extra
	};
}

/** The totals as the server keeps them (here: no VAT but the lines' own). */
function withTotals(cart: Cart): Cart {
	const total = cart.lines.reduce((sum, entry) => sum + Number(entry.totalAmountInCents), 0);
	const vat = cart.lines.reduce((sum, entry) => sum + Number(entry.vatAmountInCents ?? 0), 0);
	return {
		...cart,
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
	readiness?: { blockers?: string[]; offices?: string[] };
	/** 🔴 w64-w6c (D-W64-6H): the bundle's `account` (its block with the reason); none ⇒ the bundle is not served. */
	account?: { blocked: boolean; reason: string | null; since: string | null };
	writes?: Reply[];
	elsewhere?: (cart: Cart) => void;
};

const ok = (data: unknown): Reply => ({
	status: 200,
	body: { status: 'success', message: '', data }
});
const refused = (status: number, errorCode: string, errorMessage = 'refused'): Reply => ({
	status,
	body: { errorCode, errorMessage }
});

function serve(server: Server = {}) {
	const calls: Call[] = [];
	const stored: { cart: Cart } = { cart: server.cart ?? receipt() };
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
				reply = ok({
					blockers: (server.readiness?.blockers ?? []).map((code) => ({ code })),
					facts: {
						payments: {
							offices: (server.readiness?.offices ?? [SEAT]).map((officeId) => ({
								officeId,
								branchExists: true
							}))
						}
					}
				});
			}
			if (path === '/erp-financial-settings/bundle' && server.account) {
				reply = ok({ doctor: {}, office: null, health: null, account: server.account });
			}
			const cartPath = `/erp-cart/carts/${CART}`;
			if (path === cartPath && method === 'GET') {
				reply = server.read ?? ok(withTotals(stored.cart));
			}
			if (method !== 'GET' && path.startsWith(cartPath)) {
				server.elsewhere?.(stored.cart);
				const planned = writes.shift();
				if (planned) {
					reply = planned;
				} else if (body?.expectedVersion !== stored.cart.version) {
					reply = refused(409, 'EC415', 'Already exist: The cart changed since it was read');
				} else {
					const cart = stored.cart;
					const lineNumber = Number(path.split('/lines/')[1]);
					if (method === 'PATCH' && path.includes('/lines/')) {
						const found = cart.lines.find((entry) => entry.lineNumber === lineNumber);
						if (found) {
							found.quantity = body.quantity;
							found.totalAmountInCents = Number(found.grossUnitAmountInCents) * body.quantity;
						}
					}
					if (method === 'DELETE' && path.includes('/lines/')) {
						cart.lines = cart.lines.filter((entry) => entry.lineNumber !== lineNumber);
					}
					if (method === 'PATCH' && path === cartPath) cart.notes = body.notes;
					if (method === 'DELETE' && path === cartPath) cart.status = 'ABANDONED';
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
	till = 'ACTIVE',
	places = PLACES,
	offline = false
}: {
	server?: Server;
	till?: 'ACTIVE' | 'EXPIRED';
	places?: TillOfficePlace[] | null;
	offline?: boolean;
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
		props: { client, session, standing, toasts, cartId: CART, places, offline }
	});
	const writes = () => calls.filter((call) => call.method !== 'GET');
	const messages = () => show.mock.calls.map(([options]) => options.message);
	return { calls, stored, writes, messages, expire, toasts };
}

const ready = () => screen.findByTestId('till-sale-total');
const lineOf = (index: number) => screen.getAllByTestId('till-sale-line')[index];

beforeEach(() => {
	vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('🔴 screen 107 «Νέα απόδειξη» — what it shows (wave 6.2, card w62-w6; D-W62-66 … 6B)', () => {
	it('D-W62-68 (`q7=lines`): ✕ to «Ταμείο», «Νέα απόδειξη», the day; «Παραστατικό» with the number strong (U-275), «Ιδιώτης», two lines, «Σύνολο», the bar «90,00 € · 2 είδη»', async () => {
		open();
		await ready();
		expect(screen.getByRole('heading', { level: 1, name: 'Νέα απόδειξη' })).toBeInTheDocument();
		expect(screen.getByTestId('till-sale-close')).toHaveAttribute('href', '/doctor/till');
		expect(screen.getByTestId('till-sale-close')).toHaveAccessibleName('Κλείσιμο');
		expect(screen.getByTestId('till-sale-day')).toHaveTextContent(/^Σάββατο 14 Νοεμβρίου$/u);
		const document = screen.getByTestId('till-sale-document');
		expect(document).toHaveTextContent('Παραστατικό');
		expect(document).toHaveTextContent('Απόδειξη παροχής υπηρεσιών');
		expect(screen.getByTestId('till-sale-document-next')).toHaveTextContent(
			'ΑΠΥ-Α · θα πάρει τον αριθμό 129'
		);
		expect(within(screen.getByTestId('till-sale-document-next')).getByText('129').tagName).toBe(
			'B'
		);
		const customer = screen.getByTestId('till-sale-customer');
		expect(customer).toHaveTextContent('Ιδιώτης');
		expect(customer).toHaveTextContent('Για ιδιώτη δεν χρειάζονται στοιχεία.');
		expect(screen.getByTestId('till-sale-items')).toHaveTextContent(/^Είδη\s*2/u);
		expect(lineOf(0)).toHaveTextContent('Ιατρική επίσκεψη');
		expect(within(lineOf(0)).getByTestId('till-sale-line-text')).toHaveTextContent(
			'1 × 60,00 € · Χωρίς ΦΠΑ'
		);
		expect(within(lineOf(0)).getByTestId('till-sale-line-amount')).toHaveTextContent('60,00 €');
		expect(within(lineOf(1)).getByTestId('till-sale-line-amount')).toHaveTextContent('30,00 €');
		expect(within(lineOf(0)).getByTestId('till-sale-line-minus')).toHaveAccessibleName('Αφαίρεση');
		expect(within(lineOf(0)).getByTestId('till-sale-line-plus')).toHaveAccessibleName(
			'Περισσότερα'
		);
		expect(screen.getByTestId('till-sale-total-net')).toHaveTextContent(
			/^Καθαρή αξία\s*90,00\s€$/u
		);
		expect(screen.getByTestId('till-sale-total-vat')).toHaveTextContent(/^ΦΠΑ\s*0,00\s€$/u);
		expect(screen.getByTestId('till-sale-total-payable')).toHaveTextContent(
			/^Πληρωτέο\s*90,00\s€$/u
		);
		expect(screen.getByTestId('till-sale-bar-amount')).toHaveTextContent('90,00 €');
		expect(screen.getByTestId('till-sale-bar-count')).toHaveTextContent('2 είδη');
		expect(screen.getByTestId('till-sale-note')).toHaveTextContent(
			'Προαιρετική. Γράφεται πάνω στην απόδειξη.'
		);
		expect(screen.getByTestId('till-sale-cancel')).toHaveTextContent('Ακύρωση απόδειξης');
	});

	// D-W62-84 (card w62-w8, screen 109): a line’s words are its page’s link now — «nothing of 109 … 112» ⇒ «110 … 112».
	// D-W62-94 … 99 (card w62-w9, screen 110): «Αλλαγή» of «Παραστατικό» opens 110's window — «110 … 112» ⇒ «111 … 112»;
	// the head's one button is it (no link, no new address), the customer's row has none yet.
	it('🔴 D-W62-68 (negative): nothing of 112 yet — no «Πληρωμή». D-W62-94: the head’s one button is «Αλλαγή» of the series; D-W62-AC (card w62-w10): its one link «Προσθήκη» of the customer, to 111; D-W62-75 (card w62-w7): «Προσθήκη είδους» and «Ποσό» are 108’s links; D-W62-84: each line’s words 109’s', async () => {
		open();
		await ready();
		const main = screen.getByTestId('till-sale');
		// 🔴 D-W62-B7 (card w62-w11, screen 112): «Πληρωμή» is here — in «Σύνολο» and in the bar; «Αλλαγή» stays the head's
		// alone. Rewritten by D-W62-EC (card w62-w14b, round B of 115): the gate is gone — nothing locking it, they are 112's
		// links (no button).
		const pays = within(main).getAllByRole('link', { name: 'Πληρωμή' });
		expect(pays.map((link) => link.dataset.testid)).toEqual([
			'till-sale-total-pay',
			'till-sale-bar-pay'
		]);
		for (const link of pays) expect(link).toHaveAttribute('href', `/doctor/till-sale/${CART}/pay`);
		expect(within(main).queryByRole('button', { name: 'Πληρωμή' })).toBeNull();
		expect(within(main).queryByRole('button', { name: 'Αλλαγή' })).toBeNull();
		expect(within(main).queryByRole('link', { name: 'Αλλαγή' })).toBeNull();
		const head = screen.getByTestId('till-sale-head');
		expect(within(head).getAllByRole('button')).toHaveLength(1);
		expect(within(head).getByRole('button')).toHaveAccessibleName('Αλλαγή, Παραστατικό');
		expect(within(screen.getByTestId('till-sale-document')).getByRole('button')).toHaveTextContent(
			/^Αλλαγή$/u
		);
		expect(within(screen.getByTestId('till-sale-customer')).queryByRole('button')).toBeNull();
		expect(within(head).getByRole('link')).toHaveAccessibleName('Προσθήκη, Πελάτης');
		expect(within(head).getByRole('link')).toHaveAttribute(
			'href',
			`/doctor/till-sale/${CART}/customer`
		);
		expect(within(lineOf(0)).getAllByRole('button')).toHaveLength(2);
		expect(within(lineOf(0)).getAllByRole('link')).toHaveLength(1);
		// D-W62-EC: the two «Πληρωμή» links beside the six of before.
		expect(within(main).getAllByRole('link')).toHaveLength(8);
		expect(within(main).getByRole('link', { name: 'Προσθήκη είδους' })).toHaveAttribute(
			'href',
			`/doctor/till-sale/${CART}/add`
		);
		expect(within(main).getByRole('link', { name: 'Ποσό' })).toHaveAttribute(
			'href',
			`/doctor/till-sale/${CART}/add?tab=amount`
		);
	});

	it('🔴 D-W62-67: nothing written on opening — every request a `GET`: the receipt and the till’s readiness', async () => {
		const { calls } = open();
		await ready();
		expect(calls.every((call) => call.method === 'GET')).toBe(true);
		expect(new Set(calls.map((call) => call.path))).toEqual(
			new Set([`/erp-cart/carts/${CART}`, '/doctor/activation/readiness'])
		);
	});

	it('D-W62-68 (`q7=empty`): «Η απόδειξη δεν έχει είδη ακόμη.», no count, «0,00 €» and «0 είδη»', async () => {
		open({ server: { cart: receipt({ lines: [] }) } });
		await ready();
		expect(screen.getByTestId('till-sale-items-none')).toHaveTextContent(
			'Η απόδειξη δεν έχει είδη ακόμη.'
		);
		expect(screen.queryByTestId('till-sale-items-count')).toBeNull();
		expect(screen.queryByTestId('till-sale-line')).toBeNull();
		expect(screen.getByTestId('till-sale-total-payable')).toHaveTextContent('0,00 €');
		expect(screen.getByTestId('till-sale-bar-count')).toHaveTextContent('0 είδη');
	});

	it('D-W62-68 (`q7=patient`): a patient by name, nothing else of him', async () => {
		open({
			server: {
				cart: receipt({
					counterpart: {
						source: 'PATIENT',
						snapshot: {
							name: 'Σοφία Ρήγα',
							taxNumberMasked: '•••••0014',
							phoneNumber: '6900000001'
						}
					}
				})
			}
		});
		await ready();
		const customer = screen.getByTestId('till-sale-customer');
		expect(customer).toHaveAttribute('data-kind', 'patient');
		// D-W62-AC (card w62-w10): the row's «Αλλαγή» to 111 after the name.
		expect(customer).toHaveTextContent(/^Πελάτης\s*Σοφία Ρήγα\s*Αλλαγή$/u);
	});

	it('D-W62-68 (`q7=invoice`): an invoice without a customer — «Λείπει», «Το τιμολόγιο θέλει επιχείρηση με ΑΦΜ.» in the colour of a fault', async () => {
		open({
			server: {
				cart: receipt({
					series: {
						id: '0199a0d0-0000-7000-8000-0000000000c2',
						abbreviation: 'ΤΠΥ-Α',
						description: 'Τιμολόγιο παροχής υπηρεσιών',
						nextNumberPeek: 15,
						characteristics: { isInvoice: true }
					}
				})
			}
		});
		await ready();
		const customer = screen.getByTestId('till-sale-customer');
		expect(customer).toHaveAttribute('data-missing', 'true');
		expect(customer).toHaveTextContent('Λείπει');
		expect(screen.getByTestId('till-sale-customer-missing')).toHaveTextContent(
			'Το τιμολόγιο θέλει επιχείρηση με ΑΦΜ.'
		);
		expect(screen.getByTestId('till-sale-customer-missing')).toHaveClass('text-danger-text');
		expect(screen.getByTestId('till-sale-document-next')).toHaveTextContent(
			'ΤΠΥ-Α · θα πάρει τον αριθμό 15'
		);
	});

	it('🔴 D-W62-63 · U-169 (`q7=biz`): a business — «ΑΦΜ •••••0152 · Αθήνα»; the whole tax number nowhere on the page, even were it sent', async () => {
		open({
			server: {
				cart: receipt({
					counterpart: {
						source: 'TRADER',
						snapshot: {
							name: 'Φαρμακευτική Αττικής Α.Ε.',
							taxNumberMasked: '•••••0152',
							taxNumber: WHOLE_TAX_NUMBER,
							country: 'GR',
							city: 'Αθήνα',
							address: 'Λεωφόρος Κηφισίας 1'
						}
					},
					lines: [line(1, 'Ιατρική επίσκεψη', 18000, { quantity: 3, grossUnitAmountInCents: 6000 })]
				})
			}
		});
		await ready();
		const customer = screen.getByTestId('till-sale-customer');
		expect(customer).toHaveTextContent('Φαρμακευτική Αττικής Α.Ε.');
		expect(customer).toHaveTextContent('ΑΦΜ •••••0152 · Αθήνα');
		expect(document.body.textContent).not.toContain(WHOLE_TAX_NUMBER);
		expect(document.body.textContent).not.toContain('Λεωφόρος Κηφισίας 1');
		expect(document.body.textContent).not.toContain('example.test');
		expect(screen.getByTestId('till-sale-bar-count')).toHaveTextContent('3 είδη');
	});

	it('D-W62-6A (`q7=taxed`): lines with VAT — «ΦΠΑ 24 %» on the line, the net and the VAT of each rate the server’s', async () => {
		open({
			server: {
				cart: receipt({
					lines: [
						line(1, 'Συμβουλευτική συνεδρία', 5000, {
							vatRate: 24,
							vatExemption: null,
							vatAmountInCents: 968
						})
					],
					vatTable: [
						{ vatRate: 24, netAmountInCents: 4032, vatAmountInCents: 968, totalAmountInCents: 5000 }
					]
				})
			}
		});
		await ready();
		expect(within(lineOf(0)).getByTestId('till-sale-line-text')).toHaveTextContent(
			'1 × 50,00 € · ΦΠΑ 24 %'
		);
		expect(screen.getByTestId('till-sale-total-net')).toHaveTextContent('40,32 €');
		expect(screen.getByTestId('till-sale-total-vat')).toHaveTextContent(/^ΦΠΑ 24 %\s*9,68\s€$/u);
		expect(screen.getByTestId('till-sale-total-payable')).toHaveTextContent('50,00 €');
	});

	it('D-W62-68 (`q7=provider`, `q7=offline`, `office=multi`): 96’s notices with 107’s words, «Σύνδεση παρόχου» to 101; the office before the day', async () => {
		open({
			server: { readiness: { blockers: ['ESP_UNVERIFIED'], offices: [SEAT, SECOND] } },
			offline: true
		});
		await ready();
		const provider = screen.getByTestId('till-sale-provider');
		expect(provider).toHaveTextContent('Η σύνδεση με τον πάροχο θέλει έλεγχο');
		expect(provider).toHaveTextContent(
			'Ο πάροχος δεν δέχεται τα στοιχεία σύνδεσης. Η απόδειξη μένει ανοιχτή και πληρώνεται μόλις διορθωθούν.'
		);
		expect(screen.getByTestId('till-sale-provider-connect')).toHaveAttribute(
			'href',
			'/doctor/till-settings/provider'
		);
		expect(screen.getByTestId('till-sale-offline')).toHaveTextContent(
			'Η απόδειξη παίρνει τον αριθμό της από τον server, γι’ αυτό πληρώνεται μόνο με σύνδεση. Ό,τι έχετε γράψει μένει.'
		);
		expect(screen.getByTestId('till-sale-day')).toHaveTextContent(
			'Κηφισίας 120 · Σάββατο 14 Νοεμβρίου'
		);
	});

	// Rewritten by w64-w6c (D-W64-6H): the notice of a blocked account has its own words (the describe of D-W64-6H below).
	it('D-W62-68: a blocked account of the provider says the same notice; one office keeps the day alone; none of them otherwise', async () => {
		open({
			server: {
				cart: receipt({
					readiness: { account: { blocked: true }, checkoutBlockers: ['ACCOUNT_BLOCKED'] }
				})
			}
		});
		await ready();
		expect(screen.getByTestId('till-sale-provider')).toBeInTheDocument();
		expect(screen.queryByTestId('till-sale-offline')).toBeNull();
		expect(screen.getByTestId('till-sale-day')).toHaveTextContent(/^Σάββατο 14 Νοεμβρίου$/u);
	});

	it('the receipt that got no answer says so, with «Δοκιμάστε ξανά» (nothing else to press)', async () => {
		open({ server: { read: refused(500, 'EC500') } });
		const error = await screen.findByTestId('till-sale-load-error');
		expect(error).toHaveTextContent('Δεν μπορέσαμε να φορτώσουμε τη σελίδα.');
		expect(screen.queryByTestId('till-sale-total')).toBeNull();
	});
});

describe('🔴 screen 107 «Νέα απόδειξη» — the doors of 108 (wave 6.2, card w62-w7; D-W62-75)', () => {
	it('D-W62-75 (`sale.js:172`): «Προσθήκη είδους» and «Ποσό» under the items — the first dark on an empty receipt, light beside the lines; «Ποσό» light', async () => {
		open();
		await ready();
		expect(screen.getByTestId('till-sale-add-item')).toHaveAttribute('data-tone', 'outline');
		expect(screen.getByTestId('till-sale-add-amount')).toHaveAttribute('data-tone', 'outline');
		expect(
			within(screen.getByTestId('till-sale-items')).getByTestId('till-sale-adds')
		).toBeInTheDocument();
		cleanupAll();
		open({ server: { cart: receipt({ lines: [] }) } });
		await ready();
		expect(screen.getByTestId('till-sale-add-item')).toHaveAttribute('data-tone', 'contrast');
		expect(screen.getByTestId('till-sale-add-amount')).toHaveAttribute('data-tone', 'outline');
	});

	// 🔴 D-W62-B7 (card w62-w11, screen 112): the words are the reason under «Πληρωμή» now — the server's `CART_EMPTY`.
	it('D-W62-75 (`sale.js:136`): an empty receipt says «Προσθέστε ένα είδος ή ένα ποσό.» in its card from 744; a receipt with lines does not', async () => {
		open({
			server: {
				cart: receipt({
					lines: [],
					readiness: { account: { blocked: false }, checkoutBlockers: ['CART_EMPTY'] }
				})
			}
		});
		await ready();
		const why = screen.getByTestId('till-sale-total-why');
		expect(why).toHaveTextContent('Προσθέστε ένα είδος ή ένα ποσό.');
		expect(why).toHaveClass('hidden', 'tablet:block');
		cleanupAll();
		open();
		await ready();
		expect(screen.queryByTestId('till-sale-total-why')).toBeNull();
	});

	it('🔴 D-W62-84 (`sale.js:166` `q-line`): the words of a line — the whole left part — are the link to its page (109, by its number), 48 high at least, no colour under the pointer; «−» / «+» are not in it', async () => {
		open();
		await ready();
		const link = within(lineOf(0)).getByTestId('till-sale-line-open');
		expect(link.tagName).toBe('A');
		expect(link).toHaveAttribute('href', `/doctor/till-sale/${CART}/line/1`);
		expect(link).toHaveAccessibleName('Ιατρική επίσκεψη');
		expect(link).toHaveClass('min-h-touch');
		expect(link.className).not.toMatch(/hover:/u);
		expect(link).toHaveTextContent('Ιατρική επίσκεψη');
		expect(link).toContainElement(within(lineOf(0)).getByTestId('till-sale-line-text'));
		expect(link).not.toContainElement(within(lineOf(0)).getByTestId('till-sale-line-minus'));
		expect(link).not.toContainElement(within(lineOf(0)).getByTestId('till-sale-line-plus'));
		expect(within(lineOf(1)).getByTestId('till-sale-line-open')).toHaveAttribute(
			'href',
			`/doctor/till-sale/${CART}/line/2`
		);
		expect(screen.queryByTestId('till-sale-line-over')).toBeNull();
	});

	it('🔴 D-W62-8C (`q7=limit`): a line over its item’s limit (the server’s `warnings`) — the red line «Πάνω από το όριο του είδους· πατήστε για διόρθωση.», its amount red, the reader hears «Γραμμή πάνω από όριο»; the others as they are', async () => {
		open({
			server: {
				cart: receipt({
					lines: [
						line(1, 'Ιατρική επίσκεψη', 60000, {
							maxSellingPriceInCents: 20000,
							maxSellingQuantity: 3,
							warnings: ['exceedsMaxSellingPrice']
						}),
						line(2, 'Ηλεκτροκαρδιογράφημα ηρεμίας', 3000)
					]
				})
			}
		});
		await ready();
		expect(lineOf(0)).toHaveAttribute('data-over', 'true');
		const over = within(lineOf(0)).getByTestId('till-sale-line-over');
		expect(over).toHaveTextContent('Πάνω από το όριο του είδους· πατήστε για διόρθωση.');
		expect(over).toHaveClass('text-danger-text');
		expect(within(lineOf(0)).getByTestId('till-sale-line-open')).toContainElement(over);
		expect(within(lineOf(0)).getByTestId('till-sale-line-open')).toHaveAccessibleName(
			'Ιατρική επίσκεψη, Γραμμή πάνω από όριο'
		);
		expect(within(lineOf(0)).getByTestId('till-sale-line-amount')).toHaveClass('text-danger-text');
		expect(lineOf(1)).not.toHaveAttribute('data-over');
		expect(within(lineOf(1)).queryByTestId('till-sale-line-over')).toBeNull();
		expect(within(lineOf(1)).getByTestId('till-sale-line-amount')).toHaveClass('text-foreground');
	});

	it('🔴 D-W62-75 · U-272 (`sale.js:164`, `q7=manual`): a line at the price of this receipt says « · τιμή αυτής της απόδειξης» — the server’s `ownPrice`, no figure of the client', async () => {
		open({
			server: {
				cart: receipt({
					lines: [
						line(1, 'Ιατρική επίσκεψη', 8000, { ownPrice: true, itemGrossUnitAmountInCents: 6000 }),
						line(2, 'Ηλεκτροκαρδιογράφημα ηρεμίας', 3000, { ownPrice: false })
					]
				})
			}
		});
		await ready();
		expect(within(lineOf(0)).getByTestId('till-sale-line-text')).toHaveTextContent(
			'1 × 80,00 € · Χωρίς ΦΠΑ · τιμή αυτής της απόδειξης'
		);
		expect(within(lineOf(1)).getByTestId('till-sale-line-text')).toHaveTextContent(
			/^1 × 30,00\s€ · Χωρίς ΦΠΑ$/u
		);
	});
});

describe('🔴 screen 107 «Νέα απόδειξη» — the one writer (wave 6.2, card w62-w6; D-W62-69)', () => {
	it('D-W62-69: «+» `PATCH …/lines/1` with `quantity` 2 and the version last read — the answer takes the receipt’s place', async () => {
		const user = userEvent.setup();
		const { writes } = open();
		await ready();
		await user.click(within(lineOf(0)).getByTestId('till-sale-line-plus'));
		await waitFor(() =>
			expect(within(lineOf(0)).getByTestId('till-sale-line-text')).toHaveTextContent(
				'2 × 60,00 € · Χωρίς ΦΠΑ'
			)
		);
		expect(writes()).toEqual([
			{
				method: 'PATCH',
				path: `/erp-cart/carts/${CART}/lines/1`,
				body: { expectedVersion: 4, quantity: 2 }
			}
		]);
		expect(within(lineOf(0)).getByTestId('till-sale-line-amount')).toHaveTextContent('120,00 €');
		expect(within(lineOf(0)).getByTestId('till-sale-line-minus')).toHaveAccessibleName('Λιγότερα');
		expect(screen.getByTestId('till-sale-bar-count')).toHaveTextContent('3 είδη');
	});

	it('🔴 D-W62-69: «+» pressed three times fast — one after the other, each with the version of the answer before it (4, 5, 6), quantities 2, 3, 4', async () => {
		const { writes } = open();
		await ready();
		const plus = within(lineOf(1)).getByTestId('till-sale-line-plus');
		await fireEvent.click(plus);
		await fireEvent.click(plus);
		await fireEvent.click(plus);
		expect(writes().length).toBeLessThanOrEqual(1);
		await waitFor(() => expect(writes()).toHaveLength(3));
		expect(writes().map((call) => call.body)).toEqual([
			{ expectedVersion: 4, quantity: 2 },
			{ expectedVersion: 5, quantity: 3 },
			{ expectedVersion: 6, quantity: 4 }
		]);
		await waitFor(() =>
			expect(within(lineOf(1)).getByTestId('till-sale-line-count')).toHaveTextContent('4')
		);
	});

	it('D-W62-69 (`q-qminus`): «−» on 1 removes the line — `DELETE …/lines/1` with the version, «Το είδος αφαιρέθηκε»', async () => {
		const user = userEvent.setup();
		const { writes, messages } = open();
		await ready();
		await user.click(within(lineOf(0)).getByTestId('till-sale-line-minus'));
		await waitFor(() => expect(screen.getAllByTestId('till-sale-line')).toHaveLength(1));
		expect(writes()).toEqual([
			{ method: 'DELETE', path: `/erp-cart/carts/${CART}/lines/1`, body: { expectedVersion: 4 } }
		]);
		expect(messages()).toEqual(['Το είδος αφαιρέθηκε']);
		expect(lineOf(0)).toHaveTextContent('Ηλεκτροκαρδιογράφημα ηρεμίας');
	});

	it('D-W62-69: a decimal quantity — «−» on 1,5 asks 0,5, on 0,5 removes the line', async () => {
		const user = userEvent.setup();
		const { writes } = open({
			server: {
				cart: receipt({
					lines: [
						line(1, 'Ιατρικά αναλώσιμα', 750, {
							measurementUnit: 'kilogram',
							quantity: 1.5,
							grossUnitAmountInCents: 500
						})
					]
				})
			}
		});
		await ready();
		expect(within(lineOf(0)).getByTestId('till-sale-line-text')).toHaveTextContent('1,5 × 5,00 €');
		expect(within(lineOf(0)).getByTestId('till-sale-line-minus')).toHaveAccessibleName('Λιγότερα');
		await user.click(within(lineOf(0)).getByTestId('till-sale-line-minus'));
		await waitFor(() =>
			expect(within(lineOf(0)).getByTestId('till-sale-line-count')).toHaveTextContent('0,5')
		);
		expect(within(lineOf(0)).getByTestId('till-sale-line-minus')).toHaveAccessibleName('Αφαίρεση');
		await user.click(within(lineOf(0)).getByTestId('till-sale-line-minus'));
		await waitFor(() => expect(screen.queryByTestId('till-sale-line')).toBeNull());
		expect(writes().map((call) => [call.method, call.body])).toEqual([
			['PATCH', { expectedVersion: 4, quantity: 0.5 }],
			['DELETE', { expectedVersion: 5 }]
		]);
	});

	it('🔴 D-W62-69 (negative): another device changed the receipt — the 409 reads it again with no word, NO write is sent again, and what waited is dropped', async () => {
		const user = userEvent.setup();
		const { writes, calls, messages } = open({
			server: {
				elsewhere: (cart) => {
					if (cart.version === 4) {
						cart.version = 9;
						cart.lines[0].quantity = 5;
						cart.lines[0].totalAmountInCents = 30000;
					}
				}
			}
		});
		await ready();
		const plus = within(lineOf(0)).getByTestId('till-sale-line-plus');
		await fireEvent.click(plus);
		await fireEvent.click(plus);
		await waitFor(() =>
			expect(within(lineOf(0)).getByTestId('till-sale-line-count')).toHaveTextContent('5')
		);
		expect(writes()).toHaveLength(1);
		expect(writes()[0].body).toEqual({ expectedVersion: 4, quantity: 2 });
		expect(
			calls.filter((call) => call.method === 'GET' && call.path === `/erp-cart/carts/${CART}`)
		).toHaveLength(2);
		expect(messages()).toEqual([]);
		expect(screen.queryByRole('alert')).toBeNull();
		await user.click(within(lineOf(0)).getByTestId('till-sale-line-plus'));
		await waitFor(() => expect(writes()).toHaveLength(2));
		expect(writes()[1].body).toEqual({ expectedVersion: 9, quantity: 6 });
	});

	it('🔴 D-W62-67 · D-W62-69 (negative): the receipt was paid on another device — the refused write reads it again and the page gives its place to «Ταμείο», no word', async () => {
		const user = userEvent.setup();
		const { messages } = open({
			server: {
				writes: [refused(422, 'EC422', 'Validation Error: Only an active cart can be modified.')],
				elsewhere: (cart) => {
					cart.status = 'CHECKED_OUT';
				}
			}
		});
		await ready();
		await user.click(within(lineOf(0)).getByTestId('till-sale-line-plus'));
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
		expect(vi.mocked(goto)).toHaveBeenCalledTimes(1);
		expect(messages()).toEqual([]);
	});

	it('D-W62-69 (negative): too many writes (429 of `erp-cart-write`) — its words, the receipt read again; any other refusal «Η αλλαγή δεν αποθηκεύτηκε…»; the session’s ends it', async () => {
		const user = userEvent.setup();
		const { messages, expire } = open({
			server: {
				writes: [refused(429, 'EC429'), refused(500, 'EC500'), refused(401, 'EC401')]
			}
		});
		await ready();
		const plus = () => within(lineOf(0)).getByTestId('till-sale-line-plus');
		await user.click(plus());
		await waitFor(() =>
			expect(messages()).toEqual(['Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'])
		);
		await user.click(plus());
		await waitFor(() => expect(messages()).toHaveLength(2));
		expect(messages()[1]).toBe(
			'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
		);
		await user.click(plus());
		await waitFor(() => expect(expire).toHaveBeenCalledTimes(1));
		expect(messages()).toHaveLength(2);
		expect(within(lineOf(0)).getByTestId('till-sale-line-count')).toHaveTextContent('1');
	});
});

describe('🔴 screen 107 «Νέα απόδειξη» — «Σημείωση» (wave 6.2, card w62-w6; D-W62-61, D-W62-69)', () => {
	it('D-W62-68 (`q7=noteedit`): «Προσθήκη» opens the field — «0 / 500», the placeholder; «Τέλος» writes it (`PATCH` `notes` with the version) and shows it back as a word', async () => {
		const user = userEvent.setup();
		const { writes } = open();
		await ready();
		await user.click(screen.getByTestId('till-sale-note-action'));
		const field = screen.getByTestId('till-sale-note-field');
		expect(field).toHaveAttribute('placeholder', 'Π.χ. για ποιον μήνα είναι η πληρωμή');
		expect(field).toHaveAttribute('maxlength', '500');
		expect(screen.getByTestId('till-sale-note')).toHaveTextContent('0 / 500');
		expect(screen.getByTestId('till-sale-note-action')).toHaveTextContent('Τέλος');
		await user.type(field, 'Πληρωμή για τις επισκέψεις{Enter}<b>Νοεμβρίου</b>');
		expect(screen.getByTestId('till-sale-note')).toHaveTextContent('43 / 500');
		await user.click(screen.getByTestId('till-sale-note-action'));
		await waitFor(() => expect(screen.getByTestId('till-sale-note-value')).toBeInTheDocument());
		expect(writes()).toEqual([
			{
				method: 'PATCH',
				path: `/erp-cart/carts/${CART}`,
				body: { expectedVersion: 4, notes: 'Πληρωμή για τις επισκέψεις\n<b>Νοεμβρίου</b>' }
			}
		]);
		const value = screen.getByTestId('till-sale-note-value');
		expect(value.textContent).toBe('Πληρωμή για τις επισκέψεις\n<b>Νοεμβρίου</b>');
		expect(value.querySelector('b')).toBeNull();
		expect(screen.getByTestId('till-sale-note-action')).toHaveTextContent('Αλλαγή');
	});

	it('D-W62-69 (`q7=note`): «Αλλαγή» with the note it has; emptied, «Τέλος» sends none (`null`); unchanged, nothing is sent', async () => {
		const user = userEvent.setup();
		const { writes } = open({ server: { cart: receipt({ notes: 'Πληρωμή Νοεμβρίου.' }) } });
		await ready();
		expect(screen.getByTestId('till-sale-note-value')).toHaveTextContent('Πληρωμή Νοεμβρίου.');
		await user.click(screen.getByTestId('till-sale-note-action'));
		expect(screen.getByTestId('till-sale-note-field')).toHaveValue('Πληρωμή Νοεμβρίου.');
		await user.click(screen.getByTestId('till-sale-note-action'));
		expect(writes()).toEqual([]);
		await user.click(screen.getByTestId('till-sale-note-action'));
		await user.clear(screen.getByTestId('till-sale-note-field'));
		await user.click(screen.getByTestId('till-sale-note-action'));
		await waitFor(() => expect(writes()).toHaveLength(1));
		expect(writes()[0].body).toEqual({ expectedVersion: 4, notes: null });
		await waitFor(() =>
			expect(screen.getByTestId('till-sale-note')).toHaveTextContent(
				'Προαιρετική. Γράφεται πάνω στην απόδειξη.'
			)
		);
	});

	it('🔴 D-W62-61 · U-65.6 (negative): the field stops at 500; a pasted tab or a hidden character never reaches the server; a refused note keeps the field with its words', async () => {
		const user = userEvent.setup();
		const { writes } = open({ server: { writes: [refused(422, 'EC422')] } });
		await ready();
		await user.click(screen.getByTestId('till-sale-note-action'));
		const field = screen.getByTestId('till-sale-note-field');
		await user.click(field);
		await user.paste(`a\tb\u200B${'x'.repeat(600)}`);
		expect((field as HTMLTextAreaElement).value.length).toBeLessThanOrEqual(500);
		await user.click(screen.getByTestId('till-sale-note-action'));
		await waitFor(() => expect(writes()).toHaveLength(1));
		const sent = (writes()[0].body as { notes: string }).notes;
		expect(sent.startsWith('a bxxx')).toBe(true);
		expect(sent).not.toMatch(/[\t\u200B]/u);
		await waitFor(() =>
			expect(screen.getByRole('alert')).toHaveTextContent('Η αλλαγή δεν αποθηκεύτηκε.')
		);
		expect(screen.getByTestId('till-sale-note-field')).toBeInTheDocument();
	});
});

describe('🔴 screen 107 «Νέα απόδειξη» — «Ακύρωση απόδειξης» (wave 6.2, card w62-w6; U-255, D-W62-69)', () => {
	it('U-255.1: underlined, in the colour of a deletion; U-255.2: the window first — «Ακύρωση απόδειξης;», what leaves; «Πίσω» changes nothing', async () => {
		const user = userEvent.setup();
		const { writes } = open();
		await ready();
		const link = screen.getByTestId('till-sale-cancel');
		expect(link.querySelector('span')).toHaveClass('underline', 'text-accent');
		await user.click(link);
		const dialog = await screen.findByTestId('till-sale-cancel-dialog');
		expect(within(dialog).getByRole('heading', { name: 'Ακύρωση απόδειξης;' })).toBeInTheDocument();
		expect(screen.getByTestId('till-sale-cancel-body')).toHaveTextContent(
			'Τα 2 είδη φεύγουν. Δεν έχει κοπεί απόδειξη και δεν χρεώθηκε κανείς.'
		);
		await user.click(screen.getByTestId('till-sale-cancel-back'));
		await waitFor(() => expect(screen.queryByTestId('till-sale-cancel-body')).toBeNull());
		expect(writes()).toEqual([]);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('D-W62-69 (`q-cancelok`): «Ακύρωση απόδειξης» — `DELETE` with the version ⇒ «Ταμείο» in the page’s place + «Η απόδειξη ακυρώθηκε»', async () => {
		const user = userEvent.setup();
		const { writes, messages } = open({
			server: { cart: receipt({ lines: [line(1, 'Ιατρική επίσκεψη', 6000)] }) }
		});
		await ready();
		await user.click(screen.getByTestId('till-sale-cancel'));
		expect(await screen.findByTestId('till-sale-cancel-body')).toHaveTextContent(
			'Το είδος φεύγει. Δεν έχει κοπεί απόδειξη και δεν χρεώθηκε κανείς.'
		);
		await user.click(screen.getByTestId('till-sale-cancel-confirm'));
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
		expect(writes()).toEqual([
			{ method: 'DELETE', path: `/erp-cart/carts/${CART}`, body: { expectedVersion: 4 } }
		]);
		expect(messages()).toEqual(['Η απόδειξη ακυρώθηκε']);
	});

	it('D-W62-69 (negative): a 409 on «Ακύρωση» — the window closes, the receipt read again, no word, the page stays', async () => {
		const user = userEvent.setup();
		const { messages } = open({
			server: {
				cart: receipt({ lines: [] }),
				writes: [refused(409, 'EC415')]
			}
		});
		await ready();
		await user.click(screen.getByTestId('till-sale-cancel'));
		expect(await screen.findByTestId('till-sale-cancel-body')).toHaveTextContent(
			/^Δεν έχει κοπεί απόδειξη και δεν χρεώθηκε κανείς\.$/u
		);
		await user.click(screen.getByTestId('till-sale-cancel-confirm'));
		await waitFor(() => expect(screen.queryByTestId('till-sale-cancel-body')).toBeNull());
		expect(messages()).toEqual([]);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});
});

describe('🔴 screen 107 «Νέα απόδειξη» — a receipt that is not there (wave 6.2, card w62-w6; D-W62-67)', () => {
	it.each([
		['404 (another doctor’s, or gone)', refused(404, 'EC404')],
		['paid on another device', ok(withTotals(receipt({ status: 'CHECKED_OUT' })))],
		['cancelled on another device', ok(withTotals(receipt({ status: 'ABANDONED' })))]
	])(
		'D-W62-67 (negative): %s ⇒ «Ταμείο» in its place, no word, nothing written',
		async (_, read) => {
			const { writes, messages } = open({ server: { read } });
			await waitFor(() =>
				expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
			);
			expect(screen.queryByTestId('till-sale-total')).toBeNull();
			expect(writes()).toEqual([]);
			expect(messages()).toEqual([]);
		}
	);

	it('🔴 D-W62-67 · D-W62-01 (negative): an ended licence of the till ⇒ «Ταμείο» — the receipt never read, nothing written', async () => {
		const { calls } = open({ till: 'EXPIRED' });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
		expect(calls.some((call) => call.path.startsWith('/erp-cart'))).toBe(false);
	});
});

describe('🔴 w64-w6c · D-W64-6H · 107’s notice of a blocked account (wave 6.4, screen 135’s finding)', () => {
	const BLOCKED = receipt({
		readiness: { account: { blocked: true }, checkoutBlockers: ['ACCOUNT_BLOCKED'] }
	});

	it('🔴 w64-w6c · D-W64-6H (U-309): `NO_CREDITS` — «Ο πάροχος δεν δέχεται αποδείξεις», «Τελείωσαν οι μονάδες…, από σήμερα 10:05…» and «… πληρώνεται μόλις λυθεί.»; never «στοιχεία σύνδεσης»', async () => {
		const { calls } = open({
			server: {
				cart: BLOCKED,
				account: { blocked: true, reason: 'NO_CREDITS', since: '2026-11-14T08:05:00.000Z' }
			}
		});
		await ready();
		const notice = screen.getByTestId('till-sale-provider');
		await waitFor(() => expect(notice).toHaveTextContent('Τελείωσαν οι μονάδες'));
		expect(notice).toHaveTextContent('Ο πάροχος δεν δέχεται αποδείξεις');
		expect(notice).toHaveTextContent(
			'Τελείωσαν οι μονάδες στον πάροχο, από σήμερα 10:05. Μέχρι να ανανεωθούν, δεν εκδίδεται καμία απόδειξη. Η απόδειξη μένει ανοιχτή και πληρώνεται μόλις λυθεί.'
		);
		expect(notice).not.toHaveTextContent('στοιχεία σύνδεσης');
		expect(notice).not.toHaveTextContent('θέλει έλεγχο');
		expect(screen.getByTestId('till-sale-provider-connect')).toHaveAttribute(
			'href',
			'/doctor/till-settings/provider'
		);
		const bundle = calls.filter((call) => call.path === '/erp-financial-settings/bundle');
		expect(bundle.map((call) => call.method)).toEqual(['GET']);
	});

	it('🔴 w64-w6c · D-W64-6H (U-309): a block whose reason is not read yet is «anything else» — never the words of a check of the connection', async () => {
		open({ server: { cart: BLOCKED } });
		await ready();
		const notice = screen.getByTestId('till-sale-provider');
		expect(notice).toHaveTextContent('Ο πάροχος δεν δέχεται αποδείξεις');
		expect(notice).toHaveTextContent(
			'Μέχρι να λυθεί, δεν εκδίδεται καμία απόδειξη. Η απόδειξη μένει ανοιχτή και πληρώνεται μόλις λυθεί.'
		);
		expect(notice).not.toHaveTextContent('στοιχεία σύνδεσης');
	});

	it('🔴 w64-w6c · D-W64-6H (negative): `ESP_UNVERIFIED` without a block keeps 96’s words as they were — and the bundle is never read', async () => {
		const { calls } = open({ server: { readiness: { blockers: ['ESP_UNVERIFIED'] } } });
		await ready();
		const notice = screen.getByTestId('till-sale-provider');
		expect(notice).toHaveTextContent('Η σύνδεση με τον πάροχο θέλει έλεγχο');
		expect(notice).toHaveTextContent(
			'Ο πάροχος δεν δέχεται τα στοιχεία σύνδεσης. Η απόδειξη μένει ανοιχτή και πληρώνεται μόλις διορθωθούν.'
		);
		expect(calls.some((call) => call.path === '/erp-financial-settings/bundle')).toBe(false);
	});
});
