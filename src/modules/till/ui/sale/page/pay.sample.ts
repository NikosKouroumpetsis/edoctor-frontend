import { vi } from 'vitest';
import { render } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import type { TillSalePage } from '../types';
import Harness from './sale.harness.svelte';

export const id = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;
export const CART = id(0xd1);
export const SEAT = id(0xb1);
export const SUNMI = id(0xe1);
export const IPHONE = id(0xe2);
export const ECR = id(0xf1);
export const STATION = id(0xe9);
export const CART_PATH = `/erp-cart/carts/${CART}`;
export const STATIONS_PATH = '/erp-print-station/office/stations';

export type Way = {
	method: string;
	provider: string | null;
	priority: number;
	enabled?: boolean;
	configured?: boolean;
	available?: boolean;
	unavailableReason?: string | null;
};

export const MENU: Way[] = [
	{ method: 'cash', provider: null, priority: 1 },
	{ method: 'pos', provider: 'viva', priority: 2 },
	{ method: 'pos', provider: 'webecr', priority: 3 },
	{ method: 'iris', provider: 'viva', priority: 4 },
	{ method: 'deposit', provider: null, priority: 5 },
	{ method: 'iris-remote', provider: null, priority: 6 },
	{ method: 'check', provider: null, priority: -1, enabled: false },
	{ method: 'credit', provider: null, priority: 7, configured: false }
];

export type PayServer = {
	version?: number;
	ways?: Way[];
	blockers?: string[];
	patient?: boolean;
	business?: boolean;
	sms?: { available: boolean; reason: string | null; unitsLeft: number | null };
	stations?: unknown[];
	terminals?: unknown[];
	checkout?: { status: number; body: unknown }[];
	station?: { status: number; body: unknown }[];
	failTerminals?: boolean;
	/** 🔴 D-W63-23 (card w63-w2): the office's station list (124's), where this browser finds its own station. */
	devices?: unknown[];
	/** 🔴 D-W63-52 (card w63-w5): the doctor's open ways of the receipt (`readiness.receiptDelivery`, PRINT always in it). */
	methods?: string[];
	/** 🔴 w64-w6c (D-W64-6H): the bundle's `account` (its block with the reason); none ⇒ the bundle is not served. */
	account?: { blocked: boolean; reason: string | null; since: string | null };
};

export type PayCall = { method: string; path: string; headers: Headers; body: unknown };

const ok = (data: unknown, status = 200) => ({
	status,
	body: { status: 'success', message: '', data }
});

export const refused = (status: number, errorMessage: string) => ({
	status,
	body: { errorCode: status === 422 ? 'EC422' : 'EC415', errorMessage }
});

export const DEVICES = [
	{
		id: SUNMI,
		name: 'Ταμείο ιατρείου',
		platform: 'android',
		prints: true,
		providers: ['viva'],
		card: { provider: 'viva', tid: 'SEEDVIVA0001' },
		cardWorks: true,
		stopsIris: false
	},
	{
		id: IPHONE,
		name: 'iPhone 15 ιατρείου',
		platform: 'ios',
		prints: false,
		providers: ['viva'],
		card: { provider: 'viva', tid: 'SEEDVIVA0002' },
		cardWorks: true,
		stopsIris: false
	}
];

export const TERMINALS = [
	{
		id: ECR,
		label: 'Ρεσεψιόν',
		acquirerType: 'nbg',
		bankTerminalId: '12345678',
		provisionedAt: '2026-11-01T09:00:00.000Z',
		isEnabled: true
	}
];

/** The receipt as the server reads it — 2 lines, 90,00 €, its ways, the masked recipients of a patient / a business. */
export function payView(server: PayServer) {
	return {
		id: CART,
		officeId: SEAT,
		status: 'ACTIVE',
		version: server.version ?? 4,
		series: {
			id: id(0xc1),
			abbreviation: 'ΑΠΥ-Α',
			description: 'Απόδειξη παροχής υπηρεσιών',
			series: 'Α',
			myDataType: '11.2',
			nextNumberPeek: 129,
			characteristics: { isInvoice: false },
			serviceOnly: true,
			goodsSeries: null,
			businessSeries: null,
			privateSeries: null
		},
		counterpart: server.business
			? {
					source: 'TRADER',
					snapshot: {
						sourceErpTraderId: id(0x701),
						name: 'Φαρμακευτική Αττικής Α.Ε.',
						taxNumberMasked: '•••••0152',
						country: 'GR',
						city: 'Αθήνα'
					}
				}
			: null,
		patient: server.patient
			? {
					key: { kind: 'account', id: id(0x501) },
					displayName: 'Σοφία Ρήγα',
					kind: 'ACCOUNT',
					appointmentToday: null
				}
			: null,
		// D-W62-EF (`w62-b14b`): the whole mobile / email left the cart's answer — planted, never read (U-169).
		smsRecipient: server.patient ? '6971000001' : null,
		smsRecipientSource: server.patient ? 'PATIENT' : null,
		smsRecipientMasked: server.patient ? '+30 69•• ••• 001' : null,
		email: server.business ? 'farmakeio@example.test' : null,
		emailMasked: server.business ? 'f***o@example.test' : null,
		emailSource: server.business ? 'TRADER' : null,
		notes: null,
		lines: [1, 2].map((number) => ({
			id: id(0x100 + number),
			lineNumber: number,
			description: number === 1 ? 'Ιατρική επίσκεψη' : 'Ηλεκτροκαρδιογράφημα',
			measurementUnit: 'piece',
			type: 'service',
			quantity: 1,
			grossUnitAmountInCents: 4500,
			vatRate: 0,
			vatExemption: 7,
			totalAmountInCents: 4500,
			warnings: []
		})),
		vatTable: [],
		totals: {
			netAmountInCents: 9000,
			vatAmountInCents: 0,
			feeAmountInCents: 0,
			taxAmountInCents: 0,
			totalAmountInCents: 9000
		},
		taxes: [],
		allowedPaymentMethods: (server.ways ?? MENU).map((way) => ({
			enabled: true,
			configured: true,
			available: true,
			unavailableReason: null,
			...way
		})),
		readiness: {
			account: { blocked: (server.blockers ?? []).includes('ACCOUNT_BLOCKED') },
			checkoutBlockers: server.blockers ?? [],
			receiptSms: server.sms ?? { available: true, reason: null, unitsLeft: 240 },
			receiptDelivery: { enabledMethods: server.methods ?? ['PRINT', 'SMS', 'EMAIL'] }
		}
	};
}

/**
 * Screen 112 (card w62-w11): the test's server — the receipt, the office's devices (121's read) and WebECR terminals, the
 * checkout and this browser's station as planned (stubbed, never live).
 */
export function servePay(server: PayServer = {}) {
	const calls: PayCall[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(String(input));
			const method = init?.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const body = init?.body ? JSON.parse(String(init.body)) : undefined;
			calls.push({ method, path, headers: new Headers(init?.headers), body });
			let reply: { status: number; body: unknown } = refused(404, 'EC404');
			if (path === '/doctor/activation/readiness') {
				reply = ok({
					blockers: [],
					facts: { payments: { offices: [{ officeId: SEAT, branchExists: true }] } }
				});
			} else if (path === CART_PATH && method === 'GET') {
				reply = ok(payView(server));
			} else if (path === '/erp-financial-settings/office/card-terminals') {
				reply = ok({
					stations: server.stations ?? DEVICES,
					iris: { provider: 'viva', configured: true, options: ['viva'] },
					worldline: { required: false, missing: false, account: null }
				});
			} else if (path === '/erp-financial-settings/bundle' && server.account) {
				reply = ok({ doctor: {}, office: null, health: null, account: server.account });
			} else if (path === '/erp-financial-settings/doctor/webecr-terminals') {
				reply = server.failTerminals ? refused(500, 'EC500') : ok(server.terminals ?? TERMINALS);
			} else if (path === `${CART_PATH}/checkout`) {
				reply = server.checkout?.shift() ?? ok({ cartId: CART, document: { id: id(0xdd) } });
			} else if (path === STATIONS_PATH && method === 'GET' && server.devices) {
				reply = ok(server.devices);
			} else if (path === STATIONS_PATH && method === 'POST') {
				reply = server.station?.shift() ?? ok({ id: STATION, stationName: body.stationName }, 201);
			}
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
	return { calls };
}

/** 112 (or 107) of the receipt, with the till's licence of a doctor with the marketplace; its calls, writes and toasts. */
export function openPay(
	server: PayServer = {},
	page: TillSalePage = 'pay',
	offline = false,
	locale: 'el' | 'en' = 'el'
) {
	const { calls } = servePay(server);
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, gcTime: Infinity } }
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
			kind: 'doctor',
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status: 'ACTIVE', endsAt: '2027-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	render(Harness, {
		props: { client, session, standing, toasts, locale, cartId: CART, page, offline }
	});
	return {
		calls,
		client,
		writes: () => calls.filter((call) => call.method !== 'GET'),
		messages: () => show.mock.calls.map(([entry]) => entry.message),
		session
	};
}

export const words = (element: HTMLElement) =>
	(element.textContent ?? '').replace(/\s+/gu, ' ').trim();
