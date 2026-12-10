import { vi } from 'vitest';
import { render } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import Harness from './run.harness.svelte';

/**
 * Screen 114's test server (card w62-w13): a payment that did not end in «Πληρώθηκε» as the server tells it (D-W62-D0,
 * `w62-b13` §3), its `decision` / `verify`, the receipt of `?from`, the receipt, the office's places and the checkout of
 * «Δοκιμάστε ξανά» (D-W62-EC). Synthetic, stubbed, never live (U-294.2).
 */
export const id = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;
export const CART = id(0xd1);
export const ATTEMPT = id(0xa1);
export const FROM = id(0xd2);
export const OFFICE = id(0xb1);
export const SUNMI = id(0xe1);
export const ECR = id(0xf1);
export const BROWSER = id(0xe9);
export const NEW_ATTEMPT = id(0xa2);
export const RUN_PATH = `/erp-financial-document/payment-attempts/${ATTEMPT}`;
export const CHECKOUT_PATH = `/erp-cart/carts/${CART}/checkout`;
// The server's clock (Athens, 06/12/2026): started 15:08, last check 15:12, the device's wait until 15:18, now 15:20.
export const at = (clock: string) => `2026-12-06T${clock}:00.000+02:00`;
export const NOW = Date.parse(at('15:20'));

export type Reply = { status: number; body: unknown };
export type FailCall = { method: string; path: string; headers: Headers; body: unknown };
export type FailServer = {
	attempt: Record<string, unknown>;
	decisions?: Reply[];
	verifies?: Reply[];
	/** The receipt of `?from` (`null`: not open any more). */
	from?: Record<string, unknown> | null;
	/** The receipt itself, read again by «Δοκιμάστε ξανά» (`null`: not open any more). */
	cart?: Record<string, unknown> | null;
	checkouts?: Reply[];
};

export const ok = (data: unknown, status = 200): Reply => ({
	status,
	body: { status: 'success', message: '', data }
});
export const refused = (status: number, errorMessage: string, details?: unknown): Reply => ({
	status,
	body: { errorCode: `EC${status}`, errorMessage, ...(details ? { details } : {}) }
});

/** A payment the server ended (`q14=declined` by default): on «Sunmi V3H ρεσεψιόν», ΑΠΥ-Α 129, 90,00 €, at 15:08. */
export function ended(change: Record<string, unknown> = {}) {
	return {
		id: ATTEMPT,
		phase: 'DECLINED',
		// D-W62-DE (`w62-b14b`): the place with the server's id of it — here the device's station.
		place: { kind: 'TARGET_DEVICE', id: SUNMI, name: 'Sunmi V3H ρεσεψιόν', provider: 'viva' },
		method: 'pos',
		amountInCents: 9000,
		series: { name: 'Απόδειξη παροχής υπηρεσιών', abbreviation: 'ΑΠΥ-Α', number: 129 },
		itemCount: 2,
		customerName: null,
		delivery: { method: 'PRINT', recipientMasked: null, printsOnTarget: true },
		expiresAt: null,
		serverNow: at('15:20'),
		pollIntervalMs: 2000,
		cancellable: false,
		documentId: null,
		cartId: CART,
		outcome: 'DECLINED',
		startedAt: at('15:08'),
		awaitsDecision: false,
		decisionDeadlineAt: null,
		closesAt: null,
		providerSays: null,
		providerCheckedAt: null,
		status: 'DECLINED',
		// D-W62-EF (`w62-b14b`): no field of the page's answer any more — planted, never read (U-65.6).
		errorMessage: 'Λόγια του παρόχου',
		...change
	};
}

/** Not known (`q14=uncertain`): at «Τερματικό ρεσεψιόν», for «Σοφία Ρήγα», the provider not answering at 15:12. */
export function uncertain(change: Record<string, unknown> = {}) {
	return ended({
		phase: 'UNCERTAIN',
		place: { kind: 'WEBECR', id: ECR, name: 'Τερματικό ρεσεψιόν', provider: 'webecr' },
		customerName: 'Σοφία Ρήγα',
		delivery: { method: 'PRINT', recipientMasked: null, printsOnTarget: false },
		outcome: 'UNCERTAIN',
		awaitsDecision: true,
		decisionDeadlineAt: '2026-12-08T03:08:00.000+02:00',
		providerSays: 'NO_ANSWER',
		providerCheckedAt: at('15:12'),
		status: 'UNCERTAIN',
		...change
	});
}

/** A receipt as the server reads it — open, 90,00 € (`total`), with a card on the device and at the WebECR terminal. */
export function cartView(cartId: string, total = 9000) {
	return {
		id: cartId,
		officeId: OFFICE,
		status: 'ACTIVE',
		version: 5,
		series: null,
		counterpart: null,
		patient: null,
		notes: null,
		lines: [],
		vatTable: [],
		totals: {
			netAmountInCents: total,
			vatAmountInCents: 0,
			feeAmountInCents: 0,
			taxAmountInCents: 0,
			totalAmountInCents: total
		},
		taxes: [],
		allowedPaymentMethods: [
			{ method: 'pos', provider: 'viva', priority: 1 },
			{ method: 'pos', provider: 'webecr', priority: 2 }
		].map((way) => ({
			enabled: true,
			configured: true,
			available: true,
			unavailableReason: null,
			...way
		})),
		readiness: {
			account: { blocked: false },
			checkoutBlockers: [],
			receiptSms: { available: true, reason: null, unitsLeft: null }
		}
	};
}

const DEVICES = [
	{
		id: SUNMI,
		name: 'Sunmi V3H ρεσεψιόν',
		platform: 'android',
		prints: true,
		providers: ['viva'],
		card: { provider: 'viva', tid: 'SEEDVIVA0001' },
		cardWorks: true,
		stopsIris: false
	}
];
const TERMINALS = [
	{
		id: ECR,
		label: 'Τερματικό ρεσεψιόν',
		acquirerType: 'nbg',
		bankTerminalId: '12345678',
		provisionedAt: '2026-11-01T09:00:00.000Z',
		isEnabled: true
	}
];

export function serveFail(server: FailServer) {
	const calls: FailCall[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(String(input));
			const method = init?.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const body = init?.body ? JSON.parse(String(init.body)) : undefined;
			calls.push({ method, path, headers: new Headers(init?.headers), body });
			let reply: Reply = refused(404, 'EC404');
			const attemptPath = `/erp-financial-document/payment-attempts/${String(server.attempt.id)}`;
			if (path === attemptPath && method === 'GET') {
				reply = ok(server.attempt);
			} else if (path === `${attemptPath}/decision` && method === 'POST') {
				reply = server.decisions?.shift() ?? ok(server.attempt);
			} else if (path === `${attemptPath}/verify` && method === 'POST') {
				reply = server.verifies?.shift() ?? ok(server.attempt);
			} else if (path === `/erp-cart/carts/${FROM}` && method === 'GET') {
				reply = server.from === null ? refused(404, 'EC404') : ok(server.from ?? cartView(FROM));
			} else if (path === `/erp-cart/carts/${CART}` && method === 'GET') {
				reply = server.cart === null ? refused(404, 'EC404') : ok(server.cart ?? cartView(CART));
			} else if (path === '/erp-financial-settings/office/card-terminals') {
				reply = ok({
					stations: DEVICES,
					iris: { provider: 'viva', configured: true, options: ['viva'] },
					worldline: { required: false, missing: false, account: null }
				});
			} else if (path === '/erp-financial-settings/doctor/webecr-terminals') {
				reply = ok(TERMINALS);
			} else if (path === CHECKOUT_PATH && method === 'POST') {
				reply =
					server.checkouts?.shift() ??
					ok({ cartId: CART, document: { id: id(0xdd) }, paymentAttempt: { id: NEW_ATTEMPT } });
			}
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
	return calls;
}

/** 114 at its address (`?from` when given), with the till's licence; its calls, writes and toasts. */
export function openFail(
	server: FailServer,
	options: { from?: string | null; locale?: 'el' | 'en' } = {}
) {
	const calls = serveFail(server);
	const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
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
			kind: 'payments',
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status: 'ACTIVE', endsAt: '2027-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	render(Harness, {
		props: {
			client,
			session,
			standing,
			toasts,
			locale: options.locale ?? 'el',
			cartId: String(server.attempt.cartId ?? CART),
			attemptId: String(server.attempt.id),
			from: options.from ?? null
		}
	});
	return {
		calls,
		reads: () => calls.filter((call) => call.method === 'GET'),
		writes: () => calls.filter((call) => call.method !== 'GET'),
		messages: () => show.mock.calls.map(([entry]) => entry.message),
		expire
	};
}
