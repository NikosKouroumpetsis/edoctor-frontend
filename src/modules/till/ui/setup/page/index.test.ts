import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { DoctorStanding, type DoctorStandingKind } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import type { TillBusinessPrefill } from '$modules/till/lib/business';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import Harness from './till-setup.harness.svelte';

/*
 * Wave 6.1 · screen 97 «Οδηγός πρώτης ρύθμισης» (U-245.4, U-248, U-253, U-247.1; D-W61-A3, D-W61-A6 … AG; card w61-w10): the
 * wizard in the sign-up's frame, six steps in three stages, opened on the first step missing. The server stubbed at `fetch`
 * (the contract's envelopes, `w61-b10` §3 «Κωδικοί άρνησης»), its state kept here so a write changes what is read next;
 * made-up offices, items and accounts (the prototype's words, `97-setup/setup.js`), nothing of a real person.
 */

const AFM = '800000014';
const WRONG_AFM = '800000015';
const SECRET = 'typed-secret-91';
const KEY = 'typed-key-37';
const KIFISIAS: TillOfficePlace = {
	id: '0199c000-0000-7000-8000-000000000101',
	title: 'Λεωφ. Κηφισίας 120',
	town: '115 26 Αθήνα',
	address: 'Λεωφ. Κηφισίας 120, 115 26 Αθήνα'
};
const PATISION: TillOfficePlace = {
	id: '0199c000-0000-7000-8000-000000000102',
	title: 'Πατησίων 45',
	town: '106 81 Αθήνα',
	address: 'Πατησίων 45, 106 81 Αθήνα'
};
const PREFILL: TillBusinessPrefill = {
	businessName: 'Ελένη Παππά',
	activity: 'Καρδιολόγος',
	phone: '210 692 4410'
};
const DOY = 'ΚΕ.ΦΟ.Δ.Ε. Αττικής';
const ISSUER = {
	id: '0199c000-0000-7000-8000-000000000099',
	businessName: 'Ελένη Παππά',
	taxNumber: AFM,
	jobTitle: 'Καρδιολόγος',
	vatCategory: 'standard',
	telephoneNumber: null,
	others: null,
	createdAt: '2026-11-27T18:00:00.000Z',
	updatedAt: '2026-11-27T18:00:00.000Z'
};
const ESP = {
	id: '0199c000-0000-7000-8000-000000000501',
	username: 'e***a@example.gr',
	apiUserName: null,
	hasPassword: true,
	hasSubscriptionKey: true,
	hasApiLoginCode: false,
	espVerified: true,
	lastVerifiedAt: '2026-11-28T07:12:00.000Z',
	lastVerificationError: null,
	lastVerificationFailedAt: null,
	createdAt: '2026-11-20T09:00:00.000Z',
	updatedAt: '2026-11-28T07:12:00.000Z'
};
const EXEMPT = {
	vatExemption: 7,
	vatRate: 0,
	chosenByDoctor: false,
	servicesOnDefault: 0,
	issuerVatCategory: 'standard'
};
const REFERENCE = {
	itemTypes: [],
	measurementUnits: [],
	vatRates: { standard: [24, 13, 6, 0], reducedMap: { '24': 17 }, myDataCategoryMap: {} },
	vatExemptions: [{ code: 7, label: 'Χωρίς ΦΠΑ - άρθρο 22 του Κώδικα ΦΠΑ' }]
};
const CATALOGUE = [
	{ code: 'visit', description: 'Ιατρική επίσκεψη', type: 'service', vatRate: 0, vatExemption: 7 },
	{
		code: 'medical-act',
		description: 'Ιατρική πράξη',
		type: 'service',
		vatRate: 0,
		vatExemption: 7
	},
	{ code: 'recheck', description: 'Επανεξέταση', type: 'service', vatRate: 0, vatExemption: 7 },
	{ code: 'opinion', description: 'Γνωμάτευση', type: 'service', vatRate: 0, vatExemption: 7 },
	{
		code: 'consumables',
		description: 'Ιατρικά αναλώσιμα',
		type: 'good',
		vatRate: 24,
		vatExemption: null
	},
	{
		code: 'taxed-service',
		description: 'Υπηρεσία εκτός απαλλαγής',
		type: 'service',
		vatRate: 24,
		vatExemption: null
	}
];
const KINDS: [string, string][] = [
	['11.2', 'ΑΠΥ'],
	['2.1', 'ΤΠΥ'],
	['11.4', 'ΠΣΛ'],
	['5.2', 'ΠΤΜΣ'],
	['11.1', 'ΑΛΠ'],
	['1.1', 'ΤΙΠ']
];

type Reply = { status: number; body: unknown };
type Call = { method: string; path: string; search: Record<string, string>; body: unknown };
type Server = {
	issuer: unknown;
	branches: Record<string, unknown>[];
	esp: unknown;
	series: Record<string, Record<string, unknown>[]>;
	items: Record<string, unknown>[];
	menus: Record<string, { items: Record<string, unknown>[]; profileMethods: string[] }>;
	services: Record<string, unknown>[];
	espWrite?: Reply;
	bootstrapWrite?: Reply;
	seedWrite?: Reply;
};

const ok = (data: unknown, status = 200): Reply => ({
	status,
	body: { status: 'success', message: '', data }
});
const refused = (status: number, errorMessage: string, errorCode: string): Reply => ({
	status,
	body: { errorCode, errorMessage }
});

let counter = 0;
const id = () => {
	counter += 1;
	return `0199c000-0000-7000-8000-${String(900000 + counter).padStart(12, '0')}`;
};
const branchRow = (officeId: string, branch: number, extra: Record<string, unknown> = {}) => ({
	id: id(),
	officeId,
	branch,
	taxOffice: DOY,
	isHq: branch === 0,
	telephoneNumber: null,
	others: null,
	createdAt: '2026-11-27T18:00:00.000Z',
	updatedAt: '2026-11-27T18:00:00.000Z',
	officeOpen: true,
	...extra
});
const seriesRow = (
	officeId: string,
	myDataType: string,
	prefix: string,
	extra: Record<string, unknown> = {}
) => ({
	id: id(),
	financialBranchId: officeId,
	series: `${prefix}-Α`,
	abbreviation: `${prefix}-Α`,
	description: prefix,
	startNumber: 1,
	myDataType,
	type: 'retail-sale',
	isCredit: false,
	isSale: true,
	isRetail: true,
	isInvoice: false,
	isCorrelated: false,
	isTaxFee: false,
	createdAt: '2026-11-01T10:00:00.000Z',
	updatedAt: '2026-11-27T10:00:00.000Z',
	isDefault: true,
	isStart: myDataType === '11.2',
	nextNumber: 1,
	busy: false,
	archivedAt: null,
	lastDocument: null,
	...extra
});
const sixOf = (officeId: string) =>
	KINDS.map(([kind, prefix]) => seriesRow(officeId, kind, prefix));
const itemRow = (description: string, totalAmountInCents = 0) => ({
	id: id(),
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
	doctorService: null
});
const menuRow = (officeId: string, method: string) => ({
	id: id(),
	officeId,
	method,
	provider: null,
	priority: 1,
	enabled: true,
	createdAt: '2026-11-01T10:00:00.000Z',
	updatedAt: '2026-11-27T10:00:00.000Z'
});

/**
 * 🔴 D-W62-1A: an office's menu as the checkout computes it (`bundle.office.paymentMethods`, `w62-b1` §2) — the stored
 * rows, a card or IRIS not set up (no terminal in these tests), a way without a terminal set up; nothing stored ⇒
 * «Μετρητά» first by default (D-63), so it works.
 */
const checkoutOf = (menu: Server['menus'][string] | undefined) =>
	menu?.items.length
		? menu.items.map((row) => ({
				method: row.method,
				provider: row.provider,
				priority: row.priority,
				enabled: row.enabled,
				configured: row.method !== 'pos' && row.method !== 'iris'
			}))
		: [{ method: 'cash', provider: null, priority: 1, enabled: true, configured: true }];
/** A stored menu that offers a way but none works: only a card, its terminal gone (`both-counsellor`'s second office). */
const cardOnly = (officeId: string) => ({
	items: [{ ...menuRow(officeId, 'pos'), provider: 'viva' }],
	profileMethods: []
});
/** A stored menu that offers nothing: one way, hidden and switched off. */
const offersNothing = (officeId: string, profileMethods: string[]) => ({
	items: [{ ...menuRow(officeId, 'check'), priority: -1, enabled: false }],
	profileMethods
});

/** A doctor whose till is set up but for what each test takes away (`fresh` takes everything). */
function serverOf(change: Partial<Server> = {}): Server {
	return {
		issuer: ISSUER,
		branches: [branchRow(KIFISIAS.id, 0)],
		esp: ESP,
		series: { [KIFISIAS.id]: sixOf(KIFISIAS.id) },
		items: [itemRow('Επίσκεψη', 6000)],
		menus: { [KIFISIAS.id]: { items: [menuRow(KIFISIAS.id, 'cash')], profileMethods: ['cash'] } },
		services: [],
		...change
	};
}
const fresh = (change: Partial<Server> = {}) =>
	serverOf({
		issuer: null,
		branches: [],
		esp: null,
		series: {},
		items: [],
		menus: {},
		...change
	});

/** The server of the wizard: its reads from the state kept here, each write as `w61-b10` says; every call kept. */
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
			const office = search.officeId ?? search.financialBranchId;
			if (path === '/doctor/activation/readiness') {
				// 🔴 D-W62-1E: each open branch is an office with a till; its menu works as the checkout computes it.
				const offices = server.branches
					.filter((row) => row.officeOpen !== false)
					.map((row) => String(row.officeId));
				reply = ok({
					blockers: [],
					facts: {
						payments: {
							setupExists: true,
							offices: offices.map((officeId) => ({
								officeId,
								branchExists: true,
								activeSeriesCount: (server.series[officeId] ?? []).length,
								workingPaymentMethodExists: checkoutOf(server.menus[officeId]).some(
									(row) => Number(row.priority) > 0 && row.enabled === true && row.configured
								)
							}))
						}
					}
				});
			}
			if (path === '/erp-issuer/issuer' && method === 'GET') reply = ok(server.issuer);
			if (path === '/erp-issuer/issuer' && method === 'POST') {
				server.issuer = { ...ISSUER, ...body };
				reply = ok(server.issuer, 201);
			}
			if (path === '/erp-financial-settings/doctor/gsis-settings') reply = ok(null);
			if (path === '/erp-item/items/defaults' && method === 'GET') reply = ok(EXEMPT);
			if (path === '/erp-issuer/branches' && method === 'GET') reply = ok(server.branches);
			if (path === '/erp-issuer/branches' && method === 'POST') {
				const row = branchRow(body.officeId, body.branch, { taxOffice: body.taxOffice });
				server.branches = [...server.branches, row];
				server.series[body.officeId] = sixOf(body.officeId);
				reply = ok({ ...row, createdSeries: 6 }, 201);
			}
			if (path === '/erp-financial-settings/doctor/esp-settings' && method === 'GET') {
				reply = ok(server.esp);
			}
			if (path === '/erp-financial-settings/doctor/esp-settings' && method === 'POST') {
				reply = server.espWrite ?? ok(ESP, 201);
				if (!server.espWrite) server.esp = ESP;
			}
			if (path === '/erp-document-series/document-series' && method === 'GET') {
				reply = ok(server.series[office] ?? []);
			}
			if (path === '/erp-document-series/document-series/bootstrap-defaults') {
				reply = server.bootstrapWrite ?? ok({ createdSeries: 0, skipped: 6 }, 201);
			}
			if (path === '/erp-item/items' && method === 'GET') {
				const rows = search.archived === 'true' ? [] : server.items;
				reply = ok({ rows, total: rows.length, limit: 100, offset: 0 });
			}
			if (path === '/erp-item/items/profile-services') reply = ok(server.services);
			if (path === '/erp-item/items/catalogue') reply = ok(CATALOGUE);
			if (path === '/erp-item/items/reference-data') reply = ok(REFERENCE);
			if (path === '/erp-item/items/actions/from-services') {
				const made = body.items.map((entry: { description: string; totalAmountInCents: number }) =>
					itemRow(entry.description, entry.totalAmountInCents)
				);
				server.items = [...server.items, ...made];
				reply = ok(made, 201);
			}
			if (path === '/erp-item/items/actions/seed-defaults') {
				reply = server.seedWrite ?? ok({ createdItems: 1, skipped: 0 });
				if (!server.seedWrite) server.items = [...server.items, itemRow('Έτοιμο')];
			}
			if (path === '/erp-financial-settings/office/payment-methods' && method === 'GET') {
				reply = ok(server.menus[office] ?? { items: [], profileMethods: [] });
			}
			if (path === '/erp-financial-settings/bundle' && method === 'GET') {
				reply = ok({
					doctor: { esp: null, gsis: null, worldlineDoctor: null },
					office: { paymentMethods: checkoutOf(server.menus[office]), webEcrTerminals: [] },
					health: null,
					account: { blocked: false }
				});
			}
			if (path === '/erp-financial-settings/office/payment-methods' && method === 'PUT') {
				server.menus[body.officeId] = {
					items: body.methods.map((row: Record<string, unknown>) => ({
						...menuRow(body.officeId, 'cash'),
						...row
					})),
					profileMethods: server.menus[body.officeId]?.profileMethods ?? []
				};
				reply = ok({ items: server.menus[body.officeId].items });
			}
			return new Response(JSON.stringify(reply.body), {
				status: reply.status,
				headers: { 'content-type': 'application/json' }
			});
		})
	);
	return calls;
}
const writes = (calls: Call[]) => calls.filter((call) => call.method !== 'GET');

let client: QueryClient;
function draw(
	server: Server,
	{
		kind = 'doctor',
		places = [KIFISIAS],
		prefill = PREFILL,
		newReceipt = null
	}: {
		kind?: DoctorStandingKind;
		places?: TillOfficePlace[];
		prefill?: TillBusinessPrefill | null;
		newReceipt?: string | null;
	} = {}
) {
	const calls = serve(server);
	client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	const toasts = new ToastState();
	const onLeave = vi.fn();
	const onWrite = vi.fn();
	const session = new Session({
		status: () => 'member',
		member: () => ({ firstName: 'Ελένη' }),
		signOut: async () => undefined
	});
	const standing = new DoctorStanding({
		facts: () => ({
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status: 'ACTIVE', endsAt: '2027-11-17T22:00:00.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	render(Harness, {
		props: { client, session, standing, toasts, places, prefill, newReceipt, onLeave, onWrite }
	});
	return { calls, toasts, onLeave, onWrite };
}

const next = () => screen.getByTestId('till-setup-next');
const title = () => screen.getByRole('heading', { level: 1 });

beforeEach(() => {
	window.scrollTo = vi.fn();
	Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
	client?.clear();
});

describe('🔴 D-W61-A3 · D-W61-A6 · the wizard opens on the first step missing (card w61-w10)', () => {
	it.each<[string, Partial<Server>, string]>([
		['no issuer', { issuer: null }, 'Τα στοιχεία της επιχείρησής σας'],
		['no till', { branches: [] }, 'Η έδρα σας'],
		['no provider', { esp: null }, 'Συνδέστε τον πάροχο ηλεκτρονικής τιμολόγησης'],
		['an office without its six', { series: { [KIFISIAS.id]: [] } }, 'Οι σειρές παραστατικών σας'],
		['no item', { items: [] }, 'Τι χρεώνετε;'],
		// Rewrites «no menu of payment ⇒ step 6» by D-W62-1A (card w62-w1 γύρος 2): the step is judged on what WORKS — a menu
		// nobody stored works by «Μετρητά» (D-63, next test); one whose card has no terminal does not.
		[
			'🔴 D-W62-1A: a menu in which no way works (a card without its terminal)',
			{ menus: { [KIFISIAS.id]: cardOnly(KIFISIAS.id) } },
			'Πώς πληρώνουν στο ταμείο;'
		],
		[
			'🔴 D-W62-1A: nothing stored yet — «Μετρητά» by default works (D-63)',
			{ menus: {} },
			'Το ταμείο σας είναι έτοιμο'
		]
	])('D-W61-A3: %s ⇒ «%s»', async (_, change, expected) => {
		draw(serverOf(change));
		await waitFor(() => expect(title()).toHaveTextContent(expected));
	});

	it('D-W61-AD: everything set — «Το ταμείο σας είναι έτοιμο», «Στο ταμείο» alone (no «Νέα απόδειξη» on the web yet, D-W61-08), no progress, no «Αποθήκευση και έξοδος»', async () => {
		draw(serverOf());
		await waitFor(() => expect(title()).toHaveTextContent('Το ταμείο σας είναι έτοιμο'));
		expect(screen.getByTestId('till-setup-to-till')).toHaveAttribute('href', '/doctor/till');
		expect(screen.queryByTestId('till-setup-new-receipt')).toBeNull();
		expect(screen.queryByTestId('till-setup-save-exit')).toBeNull();
		expect(screen.queryByRole('progressbar')).toBeNull();
		expect(screen.getByTestId('till-setup-help')).toHaveAttribute('href', '/help');
		expect(
			within(screen.getByTestId('till-setup-done-later')).getAllByRole('listitem')
		).toHaveLength(2);
	});

	it('D-W61-AD: with a receipt of the client’s own — «Στο ταμείο» underlined and «Νέα απόδειξη»', async () => {
		draw(serverOf(), { newReceipt: '/doctor/till/receipt' });
		await waitFor(() => expect(screen.getByTestId('till-setup-new-receipt')).toBeInTheDocument());
		expect(screen.getByTestId('till-setup-new-receipt')).toHaveAttribute(
			'href',
			'/doctor/till/receipt'
		);
		expect(screen.getByTestId('till-setup-to-till')).toHaveAttribute('href', '/doctor/till');
	});
});

describe('🔴 D-W61-A7 · step 1 «Τα στοιχεία της επιχείρησής σας» — the form of 99', () => {
	it('🔴 D-W61-A7 (`m-issuer-empty.png`, `m-issuer-bad.png`): prefilled from the profile, «Επόμενο» locked until the tax number is right; a wrong check digit says so', async () => {
		const user = userEvent.setup();
		draw(fresh());
		await waitFor(() => expect(title()).toHaveTextContent('Τα στοιχεία της επιχείρησής σας'));
		const fields = await screen.findByTestId('till-business-fields');
		expect(within(fields).getByTestId('till-business-name')).toHaveValue('Ελένη Παππά');
		expect(within(fields).getByTestId('till-business-activity')).toHaveValue('Καρδιολόγος');
		expect(screen.queryByTestId('till-business-lookup')).toBeNull();
		expect(screen.queryByTestId('till-business-services')).toBeNull();
		expect(screen.getByTestId('till-business-regime')).toBeInTheDocument();
		expect(next()).toBeDisabled();
		await user.type(within(fields).getByTestId('till-business-tax-number'), WRONG_AFM);
		expect(screen.getByText('Το ΑΦΜ δεν είναι σωστό. Ελέγξτε τα 9 ψηφία.')).toBeInTheDocument();
		expect(next()).toBeDisabled();
		const progress = screen.getByRole('progressbar');
		expect(progress).toHaveAttribute('aria-label', 'Στάδιο 1 από 3');
		expect(screen.getByTestId('till-setup-back')).toHaveTextContent('Έξοδος');
	});

	it('🔴 D-W61-A7: «Επόμενο» writes the issuer as 99 does (`POST`), says nothing of its own, and moves on — «Η έδρα σας»', async () => {
		const user = userEvent.setup();
		const { calls, toasts, onWrite } = draw(fresh());
		const field = await screen.findByTestId('till-business-tax-number');
		await user.type(field, AFM);
		await waitFor(() => expect(next()).toBeEnabled());
		await user.click(next());
		await waitFor(() => expect(title()).toHaveTextContent('Η έδρα σας'));
		expect(writes(calls)).toEqual([
			{
				method: 'POST',
				path: '/erp-issuer/issuer',
				search: {},
				body: {
					businessName: 'Ελένη Παππά',
					taxNumber: AFM,
					jobTitle: 'Καρδιολόγος',
					vatCategory: 'standard',
					telephoneNumber: '210 692 4410'
				}
			}
		]);
		expect(toasts.current).toBeNull();
		expect(onWrite).toHaveBeenCalled();
	});

	it('🔴 U-65.6 (negative): letters in the tax number never reach it; markup in the name stays words', async () => {
		const user = userEvent.setup();
		draw(fresh(), { prefill: { ...PREFILL, businessName: '<img src=x onerror=alert(1)>' } });
		const field = await screen.findByTestId('till-business-tax-number');
		await user.type(field, 'ab8c00');
		expect(field).toHaveValue('800');
		expect(screen.getByTestId('till-business-name')).toHaveValue('<img src=x onerror=alert(1)>');
		expect(document.querySelector('img')).toBeNull();
	});
});

describe('🔴 D-W61-A8 · step 2 «Η έδρα σας» / «Σε ποια ιατρεία κόβετε αποδείξεις;» — 100’s rules', () => {
	it('🔴 D-W61-A8 (`m-offices.png`): one office — its address with «· έδρα», only «Δ.Ο.Υ.»; «Επόμενο» adds its till as the seat (0)', async () => {
		const user = userEvent.setup();
		const { calls } = draw(serverOf({ branches: [], series: {} }));
		await waitFor(() => expect(title()).toHaveTextContent('Η έδρα σας'));
		const one = screen.getByTestId('till-setup-offices-one');
		expect(one).toHaveTextContent('Λεωφ. Κηφισίας 120');
		expect(one).toHaveTextContent('115 26 Αθήνα · έδρα');
		expect(screen.queryByTestId(`till-setup-office-number-${KIFISIAS.id}`)).toBeNull();
		expect(screen.getByTestId('till-setup-offices-foot')).toHaveTextContent(
			'Η διεύθυνση αλλάζει από τις «Ρυθμίσεις ιατρείου».'
		);
		expect(next()).toBeDisabled();
		await user.type(screen.getByTestId(`till-setup-office-tax-office-${KIFISIAS.id}`), DOY);
		await user.click(next());
		await waitFor(() => expect(title()).not.toHaveTextContent('Η έδρα σας'));
		expect(writes(calls)).toEqual([
			{
				method: 'POST',
				path: '/erp-issuer/branches',
				search: {},
				body: { officeId: KIFISIAS.id, branch: 0, taxOffice: DOY, telephoneNumber: null }
			}
		]);
	});

	it('🔴 D-W61-A8 · U-248 (`m-offices-only.png`): the till’s licence alone — the address and a new office are his in «Έδρα και ιατρεία»', async () => {
		draw(serverOf({ branches: [], series: {} }), { kind: 'payments', prefill: null });
		await waitFor(() => expect(title()).toHaveTextContent('Η έδρα σας'));
		expect(screen.getByTestId('till-setup-offices-foot')).toHaveTextContent(
			'Διεύθυνση και νέο ιατρείο: στις «Ρυθμίσεις ταμείου», στο «Έδρα και ιατρεία».'
		);
	});

	it('🔴 D-W61-A8 · U-112 (`m-offices-multi.png`): two offices — cards one under the other, both chosen, the second with «Αριθμός εγκατάστασης»; «Ορισμός ως έδρα» moves the seat; the seat’s till first', async () => {
		const user = userEvent.setup();
		const { calls, toasts } = draw(serverOf({ branches: [], series: {} }), {
			places: [KIFISIAS, PATISION]
		});
		await waitFor(() => expect(title()).toHaveTextContent('Σε ποια ιατρεία κόβετε αποδείξεις;'));
		const cards = screen.getByTestId('till-setup-offices-cards');
		expect(within(cards).getAllByRole('checkbox')).toHaveLength(2);
		expect(
			within(cards)
				.getAllByRole('checkbox')
				.map((card) => card.getAttribute('aria-checked'))
		).toEqual(['true', 'true']);
		expect(screen.getByTestId(`till-setup-office-${KIFISIAS.id}`)).toHaveTextContent('· έδρα');
		expect(screen.queryByTestId(`till-setup-office-number-${KIFISIAS.id}`)).toBeNull();
		expect(screen.getByTestId(`till-setup-office-number-${PATISION.id}`)).toHaveValue('1');
		await user.type(screen.getByTestId(`till-setup-office-tax-office-${KIFISIAS.id}`), DOY);
		await user.type(screen.getByTestId(`till-setup-office-tax-office-${PATISION.id}`), DOY);
		await user.click(screen.getByTestId(`till-setup-office-seat-${PATISION.id}`));
		expect(toasts.current?.message).toBe('Η έδρα άλλαξε.');
		expect(screen.getByTestId(`till-setup-office-${PATISION.id}`)).toHaveTextContent('· έδρα');
		expect(screen.getByTestId(`till-setup-office-number-${KIFISIAS.id}`)).toHaveValue('1');
		await user.click(next());
		await waitFor(() => expect(writes(calls)).toHaveLength(2));
		expect(
			writes(calls).map((call) => {
				const body = call.body as { officeId: string; branch: number };
				return [body.officeId, body.branch];
			})
		).toEqual([
			[PATISION.id, 0],
			[KIFISIAS.id, 1]
		]);
	});

	it('🔴 D-W61-A8 (negative): an office left out writes nothing; none chosen ⇒ «Επόμενο» locked', async () => {
		const user = userEvent.setup();
		draw(serverOf({ branches: [], series: {} }), { places: [KIFISIAS, PATISION] });
		await waitFor(() => expect(screen.getByTestId('till-setup-offices-cards')).toBeInTheDocument());
		await user.click(screen.getByTestId(`till-setup-office-${KIFISIAS.id}`));
		await user.click(screen.getByTestId(`till-setup-office-${PATISION.id}`));
		expect(next()).toBeDisabled();
	});
});

describe('🔴 D-W61-A9 · step 3 «Συνδέστε τον πάροχο» — the form of 101', () => {
	async function typeAccount(user: ReturnType<typeof userEvent.setup>) {
		await user.type(await screen.findByTestId('till-connection-email'), 'eleni@example.gr');
		await user.type(screen.getByTestId('till-connection-password'), SECRET);
		await user.type(screen.getByTestId('till-connection-key'), KEY);
	}

	it('🔴 D-W61-A9 (`m-provider.png`): «Έλεγχος και συνέχεια», locked until the three fields; checked and stored ⇒ «Συνδέθηκε με τον πάροχο.», the series; the codes never in a cache', async () => {
		const user = userEvent.setup();
		const { calls, toasts } = draw(serverOf({ esp: null }));
		await waitFor(() => expect(title()).toHaveTextContent('Συνδέστε τον πάροχο'));
		expect(next()).toHaveTextContent('Έλεγχος και συνέχεια');
		expect(next()).toBeDisabled();
		await typeAccount(user);
		expect(next()).toBeEnabled();
		await user.click(next());
		await waitFor(() => expect(title()).toHaveTextContent('Οι σειρές παραστατικών σας'));
		expect(writes(calls)).toEqual([
			{
				method: 'POST',
				path: '/erp-financial-settings/doctor/esp-settings',
				search: {},
				body: { username: 'eleni@example.gr', password: SECRET, subscriptionKey: KEY }
			}
		]);
		expect(toasts.current?.message).toBe('Συνδέθηκε με τον πάροχο.');
		// 🔴 D-W61-4F: what was typed lives in the form's runes alone — never the query or the mutation cache.
		const cached = JSON.stringify([
			client
				.getQueryCache()
				.getAll()
				.map((query) => query.state.data),
			client
				.getMutationCache()
				.getAll()
				.map((mutation) => mutation.state.variables)
		]);
		expect(cached).not.toContain(SECRET);
		expect(cached).not.toContain(KEY);
	});

	it.each([
		[
			'refused',
			refused(422, 'Validation Error: ESP_CREDENTIALS_INVALID: status 401', 'EC422'),
			'Ο πάροχος δεν δέχεται αυτά τα στοιχεία. Ελέγξτε τα και δοκιμάστε ξανά.'
		],
		[
			'no answer',
			refused(502, 'Bad Gateway: PROVIDER_UNAVAILABLE: timeout', 'EC502'),
			'Ο πάροχος δεν απαντά αυτή τη στιγμή. Δεν άλλαξε τίποτα· δοκιμάστε σε λίγο.'
		]
	])(
		'🔴 D-W61-A9 (negative, `m-provider-bad.png`): the provider %s — the 101’s words, nothing stored, the step stays',
		async (_, reply, words) => {
			const user = userEvent.setup();
			draw(serverOf({ esp: null, espWrite: reply }));
			await waitFor(() => expect(title()).toHaveTextContent('Συνδέστε τον πάροχο'));
			await typeAccount(user);
			await user.click(next());
			expect(await screen.findByText(words)).toBeInTheDocument();
			expect(title()).toHaveTextContent('Συνδέστε τον πάροχο');
			expect(document.body.textContent).not.toContain('ESP_CREDENTIALS_INVALID');
		}
	);

	it('🔴 U-248 (`m-provider-api-empty.png`): «Έχω και χρήστη API» open — both fields needed, «Επόμενο» locked', async () => {
		const user = userEvent.setup();
		draw(serverOf({ esp: null }));
		await waitFor(() => expect(title()).toHaveTextContent('Συνδέστε τον πάροχο'));
		await typeAccount(user);
		await user.click(screen.getByRole('switch', { name: /Έχω και χρήστη API/u }));
		expect(next()).toBeDisabled();
		await user.type(screen.getByTestId('till-connection-api-account'), 'api-user');
		expect(next()).toBeDisabled();
		await user.type(screen.getByTestId('till-connection-api-code'), 'api-code-1');
		expect(next()).toBeEnabled();
	});

	it('🔴 D-W61-A9 (`m-provider-managed.png`): already connected — «Η σύνδεση με τον πάροχο είναι έτοιμη», the masked email (U-169), «Επόμενο» on without a write', async () => {
		const user = userEvent.setup();
		const { calls } = draw(serverOf({ series: { [KIFISIAS.id]: [] } }));
		await waitFor(() => expect(title()).toHaveTextContent('Οι σειρές παραστατικών σας'));
		await user.click(screen.getByTestId('till-setup-back'));
		await waitFor(() => expect(title()).toHaveTextContent('Η σύνδεση με τον πάροχο είναι έτοιμη'));
		expect(screen.getByTestId('till-setup-provider-ready')).toHaveTextContent(
			'Συνδέθηκε · e***a@example.gr'
		);
		expect(screen.queryByTestId('till-connection-password')).toBeNull();
		await user.click(next());
		await waitFor(() => expect(title()).toHaveTextContent('Οι σειρές παραστατικών σας'));
		expect(writes(calls)).toEqual([]);
	});
});

describe('🔴 D-W61-AA · D-W61-A0 · step 4 «Οι σειρές παραστατικών σας»', () => {
	it('🔴 D-W61-AA (`m-series.png`): the six of the office, nothing to do; «Επόμενο» makes the missing ones (`bootstrap-defaults` with the office alone)', async () => {
		const user = userEvent.setup();
		const { calls } = draw(serverOf({ series: { [KIFISIAS.id]: sixOf(KIFISIAS.id).slice(0, 4) } }));
		await waitFor(() => expect(title()).toHaveTextContent('Οι σειρές παραστατικών σας'));
		const list = screen.getByTestId(`till-setup-series-${KIFISIAS.id}`);
		expect(within(list).getAllByRole('listitem')).toHaveLength(6);
		expect(list).toHaveTextContent('ΑΠΥ-Α');
		expect(list).toHaveTextContent('Απόδειξη παροχής υπηρεσιών');
		expect(list).toHaveTextContent('από το 1');
		await user.click(next());
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0]).toEqual({
			method: 'POST',
			path: '/erp-document-series/document-series/bootstrap-defaults',
			search: {},
			body: { financialBranchId: KIFISIAS.id }
		});
	});

	it('🔴 D-W61-A0 · U-248 (`m-series-num.png`): «Συνεχίζω την αρίθμηση» — «Συνεχίζει από» on the ΑΠΥ and the ΤΠΥ; 0 locks «Επόμενο»; the numbers typed are sent', async () => {
		const user = userEvent.setup();
		const { calls } = draw(serverOf({ series: { [KIFISIAS.id]: sixOf(KIFISIAS.id).slice(0, 5) } }));
		await waitFor(() => expect(title()).toHaveTextContent('Οι σειρές παραστατικών σας'));
		await user.click(screen.getByRole('switch', { name: /Συνεχίζω την αρίθμηση/u }));
		const apy = screen.getByTestId(`till-setup-series-number-${KIFISIAS.id}-11.2`);
		const tpy = screen.getByTestId(`till-setup-series-number-${KIFISIAS.id}-2.1`);
		expect(apy).toHaveAccessibleName('Επόμενος αριθμός ΑΠΥ-Α');
		expect(screen.queryByTestId(`till-setup-series-number-${KIFISIAS.id}-11.4`)).toBeNull();
		await user.clear(apy);
		await user.type(apy, '0');
		expect(next()).toBeDisabled();
		await user.clear(apy);
		await user.type(apy, '12x9');
		expect(apy).toHaveValue('129');
		await user.clear(tpy);
		await user.type(tpy, '15');
		await user.click(next());
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0].body).toEqual({
			financialBranchId: KIFISIAS.id,
			startNumbers: { '11.2': 129, '2.1': 15 }
		});
	});

	it('🔴 D-W61-A0 (negative): a series that issued meanwhile — 409 `SERIES_LOCKED`, the 103’s words, the step stays', async () => {
		const user = userEvent.setup();
		draw(
			serverOf({
				series: { [KIFISIAS.id]: sixOf(KIFISIAS.id).slice(0, 5) },
				bootstrapWrite: refused(409, 'Already exist: SERIES_LOCKED: x', 'EC415')
			})
		);
		await waitFor(() => expect(title()).toHaveTextContent('Οι σειρές παραστατικών σας'));
		await user.click(next());
		expect(
			await screen.findByText(
				'Κόπηκε παραστατικό σε αυτή τη σειρά στο μεταξύ· το όνομα και ο αριθμός κλείδωσαν.'
			)
		).toBeInTheDocument();
		expect(title()).toHaveTextContent('Οι σειρές παραστατικών σας');
	});
});

describe('🔴 D-W61-AB · D-W61-A1 · step 5 «Τι χρεώνετε;»', () => {
	const SERVICES = [
		{
			id: '0199c000-0000-7000-8000-00000000c001',
			title: 'Επίσκεψη',
			priceInCents: 6000,
			item: null
		},
		{
			id: '0199c000-0000-7000-8000-00000000c002',
			title: 'Επανέλεγχος',
			priceInCents: 4000,
			item: null
		}
	];

	it('🔴 D-W61-AB · U-245.4 (`m-items.png`): with a profile — its services, all chosen, their prices; the VAT line; «Άλλα συνηθισμένα» unticked; «Επόμενο» ⇒ `from-services` then `seed-defaults` with the ticked', async () => {
		const user = userEvent.setup();
		const { calls } = draw(serverOf({ items: [], services: SERVICES }));
		await waitFor(() => expect(title()).toHaveTextContent('Τι χρεώνετε;'));
		const rows = await screen.findByTestId('till-setup-items-rows');
		expect(
			within(rows)
				.getAllByRole('checkbox')
				.map((row) => row.getAttribute('aria-checked'))
		).toEqual(['true', 'true']);
		expect(rows).toHaveTextContent('60,00 €');
		expect(screen.getByTestId('till-setup-items-vat')).toHaveTextContent(
			'Χωρίς ΦΠΑ (άρθρο 22), όπως ισχύει για την ειδικότητά σας. Το αλλάζετε στις «Ρυθμίσεις ταμείου».'
		);
		const extras = screen.getByTestId('till-setup-items-extra-rows');
		expect(
			within(extras)
				.getAllByRole('checkbox')
				.map((row) => row.textContent)
		).toEqual([
			expect.stringContaining('Γνωμάτευση'),
			expect.stringContaining('Ιατρικά αναλώσιμα')
		]);
		expect(document.body.textContent).not.toContain('Τηλεϊατρική');
		await user.click(within(rows).getAllByRole('checkbox')[1]);
		await user.click(within(extras).getAllByRole('checkbox')[1]);
		await user.click(next());
		await waitFor(() => expect(title()).toHaveTextContent('Πώς πληρώνουν στο ταμείο;'));
		expect(writes(calls).map((call) => [call.path, call.body])).toEqual([
			[
				'/erp-item/items/actions/from-services',
				{
					items: [
						{ doctorServiceId: SERVICES[0].id, description: 'Επίσκεψη', totalAmountInCents: 6000 }
					]
				}
			],
			['/erp-item/items/actions/seed-defaults', { codes: ['consumables'] }]
		]);
	});

	it('🔴 D-W61-AB · D-W61-A1 (`m-items-only.png`): the till’s licence alone — the server’s starter items with «Τιμή για {είδος}»; locked until a price; every code sent, the priced in cents', async () => {
		const user = userEvent.setup();
		const { calls } = draw(serverOf({ items: [] }), { kind: 'payments', prefill: null });
		await waitFor(() => expect(title()).toHaveTextContent('Τι χρεώνετε;'));
		const list = await screen.findByTestId('till-setup-items-starter');
		expect(within(list).getAllByRole('listitem')).toHaveLength(6);
		expect(list).toHaveTextContent('Χωρίς ΦΠΑ (άρθρο 22)');
		expect(list).toHaveTextContent('ΦΠΑ 24 %');
		expect(screen.getByTestId('till-setup-items-price-visit')).toHaveAccessibleName(
			'Τιμή για Ιατρική επίσκεψη'
		);
		expect(next()).toBeDisabled();
		await user.type(screen.getByTestId('till-setup-items-price-visit'), '6a0');
		expect(screen.getByTestId('till-setup-items-price-visit')).toHaveValue('60');
		await user.type(screen.getByTestId('till-setup-items-price-opinion'), '30,5');
		await user.click(next());
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0]).toMatchObject({
			path: '/erp-item/items/actions/seed-defaults',
			body: {
				codes: ['visit', 'medical-act', 'recheck', 'opinion', 'consumables', 'taxed-service'],
				prices: [
					{ code: 'visit', totalAmountInCents: 6000 },
					{ code: 'opinion', totalAmountInCents: 3050 }
				]
			}
		});
	});

	it('🔴 D-W61-0A · D-W61-8G (negative): a price that is no amount — its words under it, brought to the middle, nothing sent', async () => {
		const user = userEvent.setup();
		const { calls } = draw(serverOf({ items: [] }), { kind: 'payments', prefill: null });
		await screen.findByTestId('till-setup-items-starter');
		await user.type(screen.getByTestId('till-setup-items-price-visit'), '60');
		await user.type(screen.getByTestId('till-setup-items-price-recheck'), '1,234');
		await user.click(next());
		expect(await screen.findByText('Γράψτε ποσό, π.χ. 60 ή 60,50.')).toBeInTheDocument();
		expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W61-AB: items there already — the step says how many, «Επόμενο» on without a write', async () => {
		const user = userEvent.setup();
		// D-W62-1A: step 6 is missing by a menu in which nothing works (was: none stored, which now works by D-63).
		const { calls } = draw(serverOf({ menus: { [KIFISIAS.id]: cardOnly(KIFISIAS.id) } }), {
			kind: 'payments',
			prefill: null
		});
		await waitFor(() => expect(title()).toHaveTextContent('Πώς πληρώνουν στο ταμείο;'));
		await user.click(screen.getByTestId('till-setup-back'));
		expect(await screen.findByTestId('till-setup-items-have')).toHaveTextContent(
			'Έχετε ήδη 1 είδος'
		);
		await waitFor(() => expect(next()).toBeEnabled());
		await user.click(next());
		await waitFor(() => expect(title()).toHaveTextContent('Πώς πληρώνουν στο ταμείο;'));
		expect(writes(calls)).toEqual([]);
	});
});

describe('🔴 D-W61-AC · D-W61-AG · step 6 «Πώς πληρώνουν στο ταμείο;»', () => {
	it('🔴 D-W61-AC · D-W61-AG (`m-pay.png`): starts from the profile (Μετρητά · Κάρτα · IRIS); «Ολοκλήρωση» stores cash with the card without a terminal; the end says where the terminal is set', async () => {
		const user = userEvent.setup();
		// D-W62-1A: a stored menu that offers nothing (was: none stored, which now works by D-63 and opens the end).
		const { calls } = draw(
			serverOf({ menus: { [KIFISIAS.id]: offersNothing(KIFISIAS.id, ['cash', 'pos', 'iris']) } })
		);
		await waitFor(() => expect(title()).toHaveTextContent('Πώς πληρώνουν στο ταμείο;'));
		const ways = screen.getByTestId('till-setup-pay-ways');
		expect(
			within(ways)
				.getAllByRole('checkbox')
				.map((card) => card.getAttribute('aria-checked'))
		).toEqual(['true', 'true', 'true']);
		expect(ways).toHaveTextContent(
			'Με τερματικό ή με το κινητό σας. Το συνδέετε μετά, από τις Ρυθμίσεις ταμείου.'
		);
		expect(next()).toHaveTextContent('Ολοκλήρωση');
		await user.click(next());
		await waitFor(() => expect(title()).toHaveTextContent('Το ταμείο σας είναι έτοιμο'));
		expect(writes(calls)).toEqual([
			{
				method: 'PUT',
				path: '/erp-financial-settings/office/payment-methods',
				search: {},
				body: {
					officeId: KIFISIAS.id,
					methods: [{ method: 'cash', provider: null, priority: 1, enabled: true }]
				}
			}
		]);
		expect(screen.getByTestId('till-setup-done-later')).toHaveTextContent(
			'Συνδέστε το τερματικό καρτών ή το κινητό σας, για να δέχεστε κάρτα.'
		);
	});

	it('🔴 D-W61-AC (`m-pay-more.png`): «Περισσότεροι τρόποι» adds κατάθεση, επιταγή, επί πιστώσει; at least one way — none locks «Ολοκλήρωση»', async () => {
		const user = userEvent.setup();
		const { calls } = draw(
			serverOf({ menus: { [KIFISIAS.id]: offersNothing(KIFISIAS.id, ['cash']) } })
		);
		await waitFor(() => expect(title()).toHaveTextContent('Πώς πληρώνουν στο ταμείο;'));
		await user.click(screen.getByTestId('till-setup-pay-more'));
		const ways = screen.getByTestId('till-setup-pay-ways');
		expect(within(ways).getAllByRole('checkbox')).toHaveLength(6);
		expect(ways).toHaveTextContent('Η απόδειξη εκδίδεται τώρα, η πληρωμή έρχεται αργότερα.');
		await user.click(within(ways).getAllByRole('checkbox')[0]);
		expect(next()).toBeDisabled();
		await user.click(screen.getByTestId('till-setup-pay-ways-check'));
		await user.click(next());
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0].body).toEqual({
			officeId: KIFISIAS.id,
			methods: [{ method: 'check', provider: null, priority: 1, enabled: true }]
		});
	});
});

describe('🔴 D-W62-1A · D-W62-1E · step 6 is judged by the readiness (card w62-w1 γύροι 2, 4)', () => {
	// Rewrites «D-W62-1A (`both-counsellor`): … the wizard opens on step 6» by D-W62-1E (card w62-w1 γύρος 4): one office
	// with a till that takes payment is enough — the end opens; walked to step 6, the office that does not work is written.
	it('🔴 D-W62-1E (`both-counsellor`): the seat takes payment, the second office’s card has no terminal — step 6 is done, the end opens, nothing written', async () => {
		const { calls } = draw(
			serverOf({
				branches: [branchRow(KIFISIAS.id, 0), branchRow(PATISION.id, 1)],
				series: { [KIFISIAS.id]: sixOf(KIFISIAS.id), [PATISION.id]: sixOf(PATISION.id) },
				menus: {
					[KIFISIAS.id]: { items: [menuRow(KIFISIAS.id, 'cash')], profileMethods: ['cash'] },
					[PATISION.id]: cardOnly(PATISION.id)
				}
			}),
			{ places: [KIFISIAS, PATISION] }
		);
		await waitFor(() => expect(title()).toHaveTextContent('Το ταμείο σας είναι έτοιμο'));
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W62-1A · D-W62-1D (`both-counsellor`, walked from step 5): «Ολοκλήρωση» unchanged writes ONLY the office that does not work — «Μετρητά», the card without its terminal not stored', async () => {
		const user = userEvent.setup();
		const { calls } = draw(
			serverOf({
				branches: [branchRow(KIFISIAS.id, 0), branchRow(PATISION.id, 1)],
				series: { [KIFISIAS.id]: sixOf(KIFISIAS.id), [PATISION.id]: sixOf(PATISION.id) },
				items: [],
				services: [
					{
						id: '0199c000-0000-7000-8000-00000000c001',
						title: 'Επίσκεψη',
						priceInCents: 6000,
						item: null
					}
				],
				menus: {
					[KIFISIAS.id]: { items: [menuRow(KIFISIAS.id, 'cash')], profileMethods: ['cash'] },
					[PATISION.id]: cardOnly(PATISION.id)
				}
			}),
			{ places: [KIFISIAS, PATISION] }
		);
		await waitFor(() => expect(title()).toHaveTextContent('Τι χρεώνετε;'));
		await screen.findByTestId('till-setup-items-rows');
		await user.click(next());
		await waitFor(() => expect(title()).toHaveTextContent('Πώς πληρώνουν στο ταμείο;'));
		await waitFor(() => expect(next()).toBeEnabled());
		await user.click(next());
		await waitFor(() => expect(title()).toHaveTextContent('Το ταμείο σας είναι έτοιμο'));
		expect(
			writes(calls).filter((call) => call.path === '/erp-financial-settings/office/payment-methods')
		).toEqual([
			{
				method: 'PUT',
				path: '/erp-financial-settings/office/payment-methods',
				search: {},
				body: {
					officeId: PATISION.id,
					methods: [{ method: 'cash', provider: null, priority: 1, enabled: true }]
				}
			}
		]);
	});

	it('🔴 D-W62-1D (`w62-w1` R2-4): the seat stored only a card and its terminal went — the step starts from «Κάρτα»; «Ολοκλήρωση» unchanged sends «Μετρητά» (never a menu the server refuses), the end says where the terminal is set', async () => {
		const user = userEvent.setup();
		const { calls } = draw(serverOf({ menus: { [KIFISIAS.id]: cardOnly(KIFISIAS.id) } }));
		await waitFor(() => expect(title()).toHaveTextContent('Πώς πληρώνουν στο ταμείο;'));
		await waitFor(() =>
			expect(
				within(screen.getByTestId('till-setup-pay-ways'))
					.getAllByRole('checkbox')
					.map((card) => card.getAttribute('aria-checked'))
			).toEqual(['false', 'true', 'false'])
		);
		await user.click(next());
		await waitFor(() => expect(title()).toHaveTextContent('Το ταμείο σας είναι έτοιμο'));
		expect(writes(calls)).toEqual([
			{
				method: 'PUT',
				path: '/erp-financial-settings/office/payment-methods',
				search: {},
				body: {
					officeId: KIFISIAS.id,
					methods: [{ method: 'cash', provider: null, priority: 1, enabled: true }]
				}
			}
		]);
		expect(screen.getByTestId('till-setup-done-later')).toHaveTextContent(
			'Συνδέστε το τερματικό καρτών ή το κινητό σας, για να δέχεστε κάρτα.'
		);
	});

	it('🔴 D-W62-1A (negative): every office works — the end opens, nothing is written', async () => {
		const { calls } = draw(
			serverOf({
				branches: [branchRow(KIFISIAS.id, 0), branchRow(PATISION.id, 1)],
				series: { [KIFISIAS.id]: sixOf(KIFISIAS.id), [PATISION.id]: sixOf(PATISION.id) },
				menus: {
					[KIFISIAS.id]: { items: [menuRow(KIFISIAS.id, 'cash')], profileMethods: ['cash'] }
				}
			}),
			{ places: [KIFISIAS, PATISION] }
		);
		await waitFor(() => expect(title()).toHaveTextContent('Το ταμείο σας είναι έτοιμο'));
		expect(writes(calls)).toEqual([]);
	});
});

describe('🔴 D-W61-A6 · the frame — «Πίσω», «Αποθήκευση και έξοδος»', () => {
	it('🔴 D-W61-A6: «Πίσω» writes nothing; «Έξοδος» of the first step leaves', async () => {
		const user = userEvent.setup();
		const { calls, onLeave } = draw(serverOf({ branches: [], series: {} }));
		await waitFor(() => expect(title()).toHaveTextContent('Η έδρα σας'));
		await user.click(screen.getByTestId('till-setup-back'));
		await waitFor(() => expect(title()).toHaveTextContent('Τα στοιχεία της επιχείρησής σας'));
		await user.click(screen.getByTestId('till-setup-back'));
		expect(onLeave).toHaveBeenCalledTimes(1);
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W61-A6: «Αποθήκευση και έξοδος» stores a complete step as «Επόμενο» would, says so and leaves; an incomplete one leaves without a write', async () => {
		const user = userEvent.setup();
		const { calls, toasts, onLeave } = draw(serverOf({ branches: [], series: {} }));
		await waitFor(() => expect(title()).toHaveTextContent('Η έδρα σας'));
		await user.type(screen.getByTestId(`till-setup-office-tax-office-${KIFISIAS.id}`), DOY);
		await user.click(screen.getByTestId('till-setup-save-exit'));
		await waitFor(() => expect(onLeave).toHaveBeenCalledTimes(1));
		expect(writes(calls).map((call) => call.path)).toEqual(['/erp-issuer/branches']);
		expect(toasts.current?.message).toBe(
			'Όσα βήματα τελείωσαν έχουν αποθηκευτεί. Επιστροφή στο «Ταμείο».'
		);
	});

	it('(negative) an incomplete step — «Αποθήκευση και έξοδος» leaves, nothing written', async () => {
		const user = userEvent.setup();
		const { calls, onLeave } = draw(fresh());
		await screen.findByTestId('till-business-tax-number');
		await user.click(screen.getByTestId('till-setup-save-exit'));
		await waitFor(() => expect(onLeave).toHaveBeenCalledTimes(1));
		expect(writes(calls)).toEqual([]);
	});
});
