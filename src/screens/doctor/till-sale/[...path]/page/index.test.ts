import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { page } from '$app/state';
import { DoctorStanding } from '$shared/state/doctor-standing';
import {
	SAMPLE_OFFICE_A,
	SAMPLE_OFFICE_B,
	sampleOffices
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import Harness from './screen.harness.svelte';

const CART = '0199a0d0-0000-7000-8000-0000000000d1';
const ATTEMPT = '0199a0d0-0000-7000-8000-0000000000a1';
const FROM_CART = '0199a0d0-0000-7000-8000-0000000000d2';
// D-W62-E4 (card w62-w14): screen 115's issued receipt.
const DOCUMENT = '0199a0d0-0000-7000-8000-0000000000dd';
let paths: string[];
// D-W62-D4 (card w62-w13): what a test changes of the payment the server answers (114's cases).
let attemptChange: Record<string, unknown>;

const ok = (data: unknown) =>
	new Response(JSON.stringify({ status: 'success', message: '', data }), { status: 200 });

const LINE = {
	id: '0199a0d0-0000-7000-8000-000000000101',
	lineNumber: 1,
	sourceErpItemId: '0199a0d0-0000-7000-8000-00000000a001',
	description: 'Ιατρική επίσκεψη',
	measurementUnit: 'piece',
	type: 'service',
	quantity: 1,
	grossUnitAmountInCents: 4000,
	vatRate: 0,
	vatExemption: 7,
	totalAmountInCents: 4000,
	maxSellingPriceInCents: null,
	maxSellingQuantity: null,
	itemGrossUnitAmountInCents: 4000,
	ownPrice: false,
	warnings: []
};
let lines: unknown[];

const receipt = () => ({
	id: CART,
	officeId: SAMPLE_OFFICE_A,
	status: 'ACTIVE',
	version: 1,
	series: null,
	counterpart: null,
	notes: null,
	lines,
	vatTable: [],
	taxes: [],
	totals: {
		netAmountInCents: 0,
		vatAmountInCents: 0,
		feeAmountInCents: 0,
		taxAmountInCents: 0,
		totalAmountInCents: 0
	},
	readiness: {
		account: { blocked: false },
		checkoutBlockers: ['CART_EMPTY'],
		receiptSms: { available: true, reason: null, unitsLeft: 240 }
	}
});

// Screen 113's payment as the server answers it (D-W62-C0): at a WebECR terminal, 161″ left (synthetic).
const attempt = () => ({
	id: ATTEMPT,
	phase: 'AT_PROVIDER',
	place: { kind: 'WEBECR', name: 'Τερματικό ρεσεψιόν', provider: 'webecr' },
	method: 'pos',
	amountInCents: 9000,
	series: { name: 'Απόδειξη παροχής υπηρεσιών', abbreviation: 'ΑΠΥ-Α', number: 129 },
	itemCount: 2,
	customerName: null,
	delivery: { method: 'PRINT', recipientMasked: null, printsOnTarget: false },
	expiresAt: '2026-11-14T10:42:41.000Z',
	serverNow: '2026-11-14T10:40:00.000Z',
	pollIntervalMs: 2000,
	cancellable: false,
	documentId: null,
	cartId: CART
});

beforeEach(() => {
	paths = [];
	lines = [];
	attemptChange = {};
	vi.useFakeTimers({ now: Date.parse('2026-11-14T10:40:00.000Z'), toFake: ['Date'] });
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(String(input));
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			paths.push(`${init?.method ?? 'GET'} ${path}`);
			if (path === '/doctor/profile/offices') return ok(sampleOffices());
			if (path === '/doctor/activation/readiness') {
				return ok({
					blockers: [],
					facts: {
						payments: {
							offices: [
								{ officeId: SAMPLE_OFFICE_A, branchExists: true },
								{ officeId: SAMPLE_OFFICE_B, branchExists: true }
							]
						}
					}
				});
			}
			if (path === `/erp-cart/carts/${CART}`) return ok(receipt());
			if (path === `/erp-cart/carts/${FROM_CART}`) return ok({ ...receipt(), id: FROM_CART });
			if (path === `/erp-financial-document/payment-attempts/${ATTEMPT}`) {
				return ok({ ...attempt(), ...attemptChange });
			}
			if (path === `/erp-financial-document/documents/${DOCUMENT}`) {
				return ok({
					id: DOCUMENT,
					officeId: SAMPLE_OFFICE_A,
					amountInCents: 9000,
					series: { name: 'Απόδειξη παροχής υπηρεσιών', abbreviation: 'ΑΠΥ-Α', number: 129 },
					itemCount: 2,
					customerName: null,
					issuedAt: '2026-11-14T10:38:00.000Z',
					paidWith: { method: 'cash', place: null },
					transmission: { state: 'TRANSMITTED', mark: '400001924190841', qrUrl: null },
					delivery: null,
					smsUnits: 0,
					serverNow: '2026-11-14T10:40:00.000Z',
					pollIntervalMs: null,
					trader: null
				});
			}
			if (path === '/erp-item/items') return ok({ rows: [], total: 0 });
			if (path === '/erp-item/items/amount-item') return ok({ item: null, source: 'NONE' });
			if (path === '/appointment/doctor/patients') {
				paths.push(`QUERY ${url.searchParams.get('q') ?? ''}`);
				return ok({ items: [], nextCursor: null });
			}
			if (path === '/erp-trader/traders') return ok({ items: [], total: 0, archivedTotal: 0 });
			if (path === '/notification/sms-packages/me') return ok({ remainingUnits: 240 });
			if (path === '/erp-financial-settings/office/card-terminals') {
				return ok({
					stations: [],
					iris: { provider: null, configured: false, options: [] },
					worldline: { required: false, missing: false, account: null }
				});
			}
			if (path === '/erp-financial-settings/doctor/webecr-terminals') return ok([]);
			return new Response('{}', { status: 404 });
		})
	);
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	(page as { url: typeof page.url }).url = new URL('http://localhost/');
});

function draw(
	path: string,
	view: 'cart' | 'add' | 'line' | 'customer' | 'customer-new' | 'pay' | 'run' | 'done' = 'cart',
	kind: 'doctor' | 'payments' = 'doctor'
) {
	(page as { url: typeof page.url }).url = new URL(`http://localhost${path}`);
	const standing = new DoctorStanding({
		facts: () => ({
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status: 'ACTIVE', endsAt: '2027-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	return render(Harness, {
		props: {
			client: new QueryClient({ defaultOptions: { queries: { retry: false } } }),
			standing,
			cartId: CART,
			page: view,
			attemptId: ATTEMPT,
			documentId: DOCUMENT
		}
	});
}

describe('the screen of «Νέα απόδειξη» (wave 6.2, screen 107; D-W62-66, card w62-w6)', () => {
	it('D-W62-66: the receipt the address names, «Ταμείο» for the ✕, and the office before the day when the till has two — reads only', async () => {
		draw(`/doctor/till-sale/${CART}`);
		await screen.findByTestId('till-sale-total');
		expect(screen.getByTestId('till-sale-close')).toHaveAttribute('href', '/doctor/till');
		await waitFor(() =>
			expect(screen.getByTestId('till-sale-day')).toHaveTextContent(
				'Λεωφ. Κηφισίας 120 · Σάββατο 14 Νοεμβρίου'
			)
		);
		expect(paths.every((entry) => entry.startsWith('GET '))).toBe(true);
		expect(paths).toContain(`GET /erp-cart/carts/${CART}`);
	});

	it('D-W62-66: in English the ✕ leads to the English «Ταμείο»', async () => {
		draw(`/en/doctor/till-sale/${CART}`);
		await screen.findByTestId('till-sale-total');
		expect(screen.getByTestId('till-sale-close')).toHaveAttribute('href', '/en/doctor/till');
		expect(screen.getByRole('heading', { level: 1, name: 'New receipt' })).toBeInTheDocument();
	});
});

describe('the screen of «Προσθήκη στην απόδειξη» (wave 6.2, screen 108; D-W62-75, card w62-w7)', () => {
	it('D-W62-75: `…/<cartId>/add` — «Είδη», the capsules leading to `…/add` and `…/add?tab=amount`, «‹» and «Τέλος» to the receipt; reads only', async () => {
		draw(`/doctor/till-sale/${CART}/add`, 'add');
		await screen.findByTestId('till-sale-add-items');
		expect(
			screen.getByRole('heading', { level: 1, name: 'Προσθήκη στην απόδειξη' })
		).toBeInTheDocument();
		expect(screen.getByTestId('till-sale-add')).toHaveAttribute('data-tab', 'items');
		expect(screen.getByTestId('till-sale-add-back')).toHaveAttribute(
			'href',
			`/doctor/till-sale/${CART}`
		);
		expect(screen.getByTestId('till-sale-add-done')).toHaveAttribute(
			'href',
			`/doctor/till-sale/${CART}`
		);
		await waitFor(() => expect(paths).toContain('GET /erp-item/items/amount-item'));
		expect(paths.every((entry) => entry.startsWith('GET '))).toBe(true);
	});

	it('D-W62-75: `?tab=amount` opens «Ποσό»; in English the addresses are the English ones', async () => {
		draw(`/en/doctor/till-sale/${CART}/add?tab=amount`, 'add');
		await screen.findByTestId('till-sale-add-amount-page');
		expect(screen.getByTestId('till-sale-add')).toHaveAttribute('data-tab', 'amount');
		expect(screen.getByTestId('till-sale-add-back')).toHaveAttribute(
			'href',
			`/en/doctor/till-sale/${CART}`
		);
		expect(
			screen.getByRole('heading', { level: 1, name: 'Add to the receipt' })
		).toBeInTheDocument();
	});
});

describe('the screen of «Η γραμμή» (wave 6.2, screen 109; D-W62-84, card w62-w8)', () => {
	it('D-W62-84: 107’s line leads to `…/<cartId>/line/<n>` in the page’s language', async () => {
		lines = [LINE];
		draw(`/en/doctor/till-sale/${CART}`);
		await screen.findByTestId('till-sale-total');
		expect(screen.getByTestId('till-sale-line-open')).toHaveAttribute(
			'href',
			`/en/doctor/till-sale/${CART}/line/1`
		);
	});

	it('D-W62-84 · D-W62-85: `…/<cartId>/line/1` — the line’s page, «‹» to the receipt; reads only', async () => {
		lines = [LINE];
		draw(`/doctor/till-sale/${CART}/line/1`, 'line');
		await screen.findByTestId('till-line-form');
		expect(screen.getByRole('heading', { level: 1, name: 'Ιατρική επίσκεψη' })).toBeInTheDocument();
		expect(screen.getByTestId('till-line-back')).toHaveAttribute(
			'href',
			`/doctor/till-sale/${CART}`
		);
		expect(paths.every((entry) => entry.startsWith('GET '))).toBe(true);
	});
});

describe('the screen of «Πελάτης» (wave 6.2, screen 111; D-W62-A7, A8, card w62-w10)', () => {
	const patientReads = () => paths.filter((entry) => entry === 'GET /appointment/doctor/patients');

	it('🔴 D-W62-A8: «Ιδιώτης» reads screen 73’s patients (most recent, no words); from three characters only, a moment after the last key; reads only', async () => {
		draw(`/doctor/till-sale/${CART}/customer`, 'customer');
		await screen.findByTestId('till-sale-customer-private');
		await waitFor(() => expect(patientReads()).toHaveLength(1));
		expect(paths).toContain('QUERY ');
		const field = screen.getByTestId('till-sale-customer-patient-search');
		await fireEvent.input(field, { target: { value: 'μα' } });
		await new Promise((done) => setTimeout(done, 450));
		expect(patientReads()).toHaveLength(1);
		await fireEvent.input(field, { target: { value: 'μαρ' } });
		await waitFor(() => expect(paths).toContain('QUERY μαρ'));
		expect(paths.every((entry) => entry.startsWith('GET ') || entry.startsWith('QUERY '))).toBe(
			true
		);
	});

	it('🔴 D-W62-A8 · D-W62-45 (negative): the till’s licence alone reads NO patient; «Επιχείρηση» reads none either', async () => {
		draw(`/doctor/till-sale/${CART}/customer`, 'customer', 'payments');
		await screen.findByTestId('till-sale-customer-private');
		expect(screen.queryByTestId('till-sale-customer-patient-search')).toBeNull();
		draw(`/doctor/till-sale/${CART}/customer?tab=business`, 'customer');
		await screen.findByTestId('till-sale-customer-business');
		await waitFor(() => expect(paths).toContain('GET /erp-trader/traders'));
		expect(patientReads()).toEqual([]);
	});

	// Rewrites the D-W62-BB «the SMS left read on 112 ALONE» guard: D-W62-BJ moved the SMS left into the receipt's read.
	it('🔴 D-W62-B7 · D-W62-BJ (cards w62-w11, w62-w11b, screen 112): «Πληρωμή» of the receipt — «‹» back to it in the page’s language, the SMS left from the receipt itself; NO read of the SMS packages; reads only', async () => {
		draw(`/en/doctor/till-sale/${CART}/pay`, 'pay');
		await screen.findByTestId('till-sale-pay-deliveries');
		expect(screen.getByTestId('till-sale-pay-back')).toHaveAttribute(
			'href',
			`/en/doctor/till-sale/${CART}`
		);
		expect(screen.getByRole('heading', { level: 1, name: 'Payment' })).toBeInTheDocument();
		expect(screen.getByTestId('till-sale-pay-delivery-SMS')).toHaveTextContent('240 SMS left');
		expect(paths).not.toContain('GET /notification/sms-packages/me');
		expect(paths.every((entry) => entry.startsWith('GET '))).toBe(true);
		paths = [];
		draw(`/doctor/till-sale/${CART}`);
		await screen.findByTestId('till-sale-total');
		expect(paths).not.toContain('GET /notification/sms-packages/me');
	});

	it('D-W62-A7: «‹» back to the receipt, «Νέος πελάτης με ΑΦΜ» to `…/customer/new`, the tabs to `…/customer` / `?tab=business` — in the page’s language', async () => {
		draw(`/en/doctor/till-sale/${CART}/customer?tab=business`, 'customer');
		await screen.findByTestId('till-sale-customer-business');
		expect(screen.getByTestId('till-sale-customer-back')).toHaveAttribute(
			'href',
			`/en/doctor/till-sale/${CART}`
		);
		expect(screen.getByTestId('till-sale-customer-tabs')).toHaveTextContent('Private individual');
		expect(screen.getByRole('heading', { level: 1, name: 'Customer' })).toBeInTheDocument();
	});
});

describe('the screen of «Κάρτα σε εξέλιξη» (wave 6.2, screen 113; D-W62-C5, card w62-w12)', () => {
	it('🔴 D-W62-C5 · C8: `…/<cartId>/payments/<attemptId>` — the payment the address names and nothing of the receipt’s sale (no read of the receipt, no «‹», no «✕»); reads only', async () => {
		draw(`/doctor/till-sale/${CART}/payments/${ATTEMPT}`, 'run');
		await screen.findByTestId('till-sale-run-card');
		expect(screen.getByTestId('till-sale-run-title')).toHaveTextContent(
			'Ο ασθενής πληρώνει στο τερματικό'
		);
		expect(paths).toContain(`GET /erp-financial-document/payment-attempts/${ATTEMPT}`);
		expect(paths).not.toContain(`GET /erp-cart/carts/${CART}`);
		expect(paths.every((entry) => entry.startsWith('GET '))).toBe(true);
		expect(screen.queryByTestId('till-sale-close')).toBeNull();
		expect(screen.queryByTestId('till-sale-pay-back')).toBeNull();
	});

	it('D-W62-C5: in English its words are the English ones', async () => {
		draw(`/en/doctor/till-sale/${CART}/payments/${ATTEMPT}`, 'run');
		await screen.findByTestId('till-sale-run-card');
		expect(
			screen.getByRole('heading', { level: 1, name: 'The patient is paying at the terminal' })
		).toBeInTheDocument();
	});
});

describe('the screen of «Η πληρωμή δεν ολοκληρώθηκε» (wave 6.2, screen 114; D-W62-D4, card w62-w13)', () => {
	const FROM = FROM_CART;
	const uncertain = {
		phase: 'UNCERTAIN',
		outcome: 'UNCERTAIN',
		expiresAt: null,
		awaitsDecision: true,
		startedAt: '2026-11-14T10:30:00.000Z',
		providerSays: 'NO_ANSWER',
		providerCheckedAt: '2026-11-14T10:33:00.000Z'
	};

	it('🔴 D-W62-D4: the SAME address as 113 draws 114 by the payment’s outcome; `?from=<uuid>` reads the receipt that waits and «Πίσω στην πληρωμή» leads to its 112; reads only', async () => {
		attemptChange = uncertain;
		draw(`/doctor/till-sale/${CART}/payments/${ATTEMPT}?from=${FROM}`, 'run');
		await screen.findByTestId('till-sale-fail');
		await waitFor(() =>
			expect(screen.getByTestId('till-sale-fail-title')).toHaveTextContent(
				'Πρώτα μια προηγούμενη πληρωμή'
			)
		);
		expect(paths).toContain(`GET /erp-cart/carts/${FROM}`);
		expect(screen.getByTestId('till-sale-fail-to-pay')).toHaveAttribute(
			'href',
			`/doctor/till-sale/${FROM}/pay`
		);
		expect(paths.every((entry) => entry.startsWith('GET '))).toBe(true);
	});

	it('🔴 D-W62-D4 (negative): a `?from` that is no uuid is never read — the plain «Δεν ξέρουμε…» with «Δήλωση αργότερα»', async () => {
		attemptChange = uncertain;
		draw(`/doctor/till-sale/${CART}/payments/${ATTEMPT}?from=..%2F${FROM}`, 'run');
		await screen.findByTestId('till-sale-fail');
		expect(screen.getByTestId('till-sale-fail-title')).toHaveTextContent(
			'Δεν ξέρουμε αν πέρασε η κάρτα'
		);
		expect(screen.getByTestId('till-sale-fail-later')).toBeInTheDocument();
		expect(paths.some((entry) => entry.includes('/erp-cart/carts/'))).toBe(false);
	});
});

describe('the screen of «Εκδόθηκε» (wave 6.2, screen 115; D-W62-E4, card w62-w14)', () => {
	it('🔴 D-W62-E4: `/doctor/till-sale/done/<documentId>` — the issued receipt alone (no receipt of a sale, no payment, no «‹», no «✕»); «Πίσω στο ταμείο» to the tab; reads only', async () => {
		draw(`/doctor/till-sale/done/${DOCUMENT}`, 'done');
		await screen.findByTestId('till-sale-done-card');
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Εκδόθηκε');
		expect(paths).toContain(`GET /erp-financial-document/documents/${DOCUMENT}`);
		expect(paths.some((entry) => entry.includes('/erp-cart/carts/'))).toBe(false);
		expect(paths.some((entry) => entry.includes('/payment-attempts/'))).toBe(false);
		expect(paths.every((entry) => entry.startsWith('GET '))).toBe(true);
		expect(screen.getByTestId('till-sale-done-to-till')).toHaveAttribute('href', '/doctor/till');
		expect(screen.queryByTestId('till-sale-close')).toBeNull();
	});

	it('D-W62-E4: in English its words and its way back are the English ones', async () => {
		draw(`/en/doctor/till-sale/done/${DOCUMENT}`, 'done');
		await screen.findByTestId('till-sale-done-card');
		expect(screen.getByRole('heading', { level: 1, name: 'Issued' })).toBeInTheDocument();
		expect(screen.getByTestId('till-sale-done-to-till')).toHaveAttribute('href', '/en/doctor/till');
	});
});
