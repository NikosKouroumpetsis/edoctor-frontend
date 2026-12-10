import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import Harness from '$modules/till/ui/settings/page/till-settings.harness.svelte';

/*
 * Wave 6.2 · screen 120 «Τρόποι πληρωμής» (U-290, U-289; D-W62-14 … 18): the section of the third group of «Ρυθμίσεις
 * ταμείου», inside its page. The server stubbed at `fetch` (the contract's envelopes, `w62-b1` §2 «bundle», §3 «Κωδικοί
 * άρνησης»), its state kept here so a write changes what is read next; made-up offices, terminals and menus.
 */

const SEAT = '0199c000-0000-7000-8000-000000000101';
const SECOND = '0199c000-0000-7000-8000-000000000102';
const BUNDLE = '/erp-financial-settings/bundle';
const MENU = '/erp-financial-settings/office/payment-methods';

const PLACES: TillOfficePlace[] = [
	{
		id: SEAT,
		title: 'Λεωφ. Κηφισίας 120',
		town: '115 26 Αθήνα',
		address: 'Λεωφ. Κηφισίας 120, 115 26 Αθήνα'
	},
	{ id: SECOND, title: 'Πατησίων 45', town: '106 81 Αθήνα', address: 'Πατησίων 45, 106 81 Αθήνα' }
];

const branchRow = (officeId: string, branch: number) => ({
	id: `0199c000-0000-7000-8000-00000000040${branch}`,
	officeId,
	branch,
	taxOffice: 'Α΄ Πειραιά',
	isHq: branch === 0,
	telephoneNumber: null,
	others: null,
	createdAt: '2026-11-27T18:00:00.000Z',
	updatedAt: '2026-11-27T18:00:00.000Z',
	officeOpen: true
});

type Row = {
	method: string;
	provider: string | null;
	priority: number;
	enabled: boolean;
	configured: boolean;
};
const r = (
	method: string,
	provider: string | null,
	priority: number,
	enabled: boolean,
	configured: boolean
): Row => ({ method, provider, priority, enabled, configured });
const HIDDEN: Row[] = [
	r('pos', 'epay', -1, false, false),
	r('pos', 'nbg', -1, false, false),
	r('pos', 'nexi', -1, false, false),
	r('iris', 'epay', -1, false, false),
	r('iris', 'nbg', -1, false, false),
	r('iris', 'nexi', -1, false, false),
	r('iris', 'worldline', -1, false, false),
	r('iris', 'webecr', -1, false, false)
];
/** The seat (`w62-b1` §4, `demo-doctor-three-offices`): Viva and WebECR «Ρεσεψιόν», IRIS through Viva — 19 rows. */
const SEAT_MENU = (): Row[] => [
	r('cash', null, 1, true, true),
	r('pos', 'viva', 2, true, true),
	r('pos', 'webecr', 3, true, true),
	r('pos', 'worldline', 2, false, false),
	r('iris', 'viva', 4, true, true),
	r('deposit', null, 5, true, true),
	r('credit', null, -1, true, true),
	r('web-banking', null, -1, true, true),
	r('check', null, -1, true, true),
	r('free', null, -1, true, true),
	r('iris-remote', null, -1, true, true),
	...HIDDEN
];
/** The second office: no terminal; cash and deposit. */
const SECOND_MENU = (): Row[] => [
	r('cash', null, 1, true, true),
	r('deposit', null, 2, true, true),
	r('pos', 'viva', 2, false, false),
	r('iris', 'viva', 3, false, false),
	r('credit', null, -1, true, true),
	r('web-banking', null, -1, true, true),
	r('check', null, -1, true, true),
	r('free', null, -1, true, true),
	r('iris-remote', null, -1, true, true)
];
/** Only a card, its terminal gone, cash hidden (the 98's dot, `tl=setup`). */
const CARD_ONLY = (): Row[] => [
	r('pos', 'viva', 1, true, false),
	r('cash', null, -1, false, true),
	r('deposit', null, -1, true, true),
	r('iris-remote', null, -1, true, true)
];
// D-W62-3C (round 2 of card w62-w3): «Ρεσεψιόν» is the doctor's `label` (as the seed writes it); the bank's
// `friendlyName` is never a name.
const RECEPTION = {
	id: '0199c000-0000-7000-8000-000000000701',
	label: 'Ρεσεψιόν',
	friendlyName: 'POS ΤΡΑΠΕΖΑΣ',
	isEnabled: true,
	provisioned: true,
	provisionedAt: '2026-11-20T10:00:00.000Z',
	bankTerminalId: '16004533',
	apiKeyMasked: '****9a1f'
};

type Reply = { status: number; body: unknown };
type Server = {
	branches?: unknown[];
	menus?: Record<string, Row[]>;
	terminals?: Record<string, unknown[]>;
	/** 🔴 D-W62-2D: screen 121's read of an office (its devices); none ⇒ 404 (the line falls back to the providers). */
	devices?: Record<string, unknown>;
	put?: Reply;
	bundleRead?: Reply;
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

/** The server of the page: the menus kept here (a `PUT` stores its body, `configured` as it was), every call kept. */
function serve(server: Server) {
	const calls: Call[] = [];
	const menus: Record<string, Row[]> = server.menus ?? {
		[SEAT]: SEAT_MENU(),
		[SECOND]: SECOND_MENU()
	};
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
			if (path === '/erp-issuer/branches') {
				reply = ok(server.branches ?? [branchRow(SEAT, 0), branchRow(SECOND, 1)]);
			}
			if (path === BUNDLE) {
				const office = search.officeId;
				reply =
					server.bundleRead ??
					ok({
						doctor: { esp: null, gsis: null, worldlineDoctor: null },
						office: {
							viva: { id: 'v', officeId: office, tid: '16004533' },
							paymentMethods: menus[office] ?? [],
							webEcrTerminals: server.terminals?.[office] ?? (office === SEAT ? [RECEPTION] : [])
						},
						health: null,
						account: { blocked: false }
					});
			}
			if (
				path === '/erp-financial-settings/office/card-terminals' &&
				server.devices?.[search.officeId]
			) {
				reply = ok(server.devices[search.officeId]);
			}
			if (path === MENU && method === 'PUT') {
				reply = server.put ?? ok({ items: [] });
				if (reply.status === 200) {
					const before = menus[body.officeId] ?? [];
					menus[body.officeId] = (body.methods as Row[]).map((entry) => ({
						...entry,
						configured:
							before.find(
								(known) => known.method === entry.method && known.provider === entry.provider
							)?.configured ?? false
					}));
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
	wide = false,
	till = 'ACTIVE',
	places = PLACES,
	payOffice = null
}: {
	server?: Server;
	wide?: boolean;
	till?: 'ACTIVE' | 'EXPIRED';
	places?: TillOfficePlace[] | null;
	payOffice?: string | null;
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
			kind: 'doctor',
			notice: null,
			lastMode: 'DOCTOR',
			card: { firstName: 'Ελένη', lastName: 'Παππά', specialtyName: 'Καρδιολόγος' },
			till: { status: till, endsAt: '2026-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	const onWrite = vi.fn();
	const props = {
		client,
		session,
		standing,
		toasts,
		section: 'pay' as const,
		places,
		payOffice,
		onWrite
	};
	const { rerender } = render(Harness, { props });
	// The address names another office (what `goto` does in the app).
	const reopen = (next: string | null) => rerender({ ...props, payOffice: next });
	return { calls, toasts, onWrite, expire, client, reopen };
}

const user = () => userEvent.setup({ delay: null });
const words = (element: Element | null | undefined) =>
	element?.textContent?.replace(/\s+/gu, ' ').trim() ?? '';
const ready = async () => {
	const body = await screen.findByTestId('till-pay-methods-body', {}, { timeout: 2000 });
	return body;
};
const rowsOf = (list: string) =>
	within(screen.getByTestId(list))
		.getAllByRole('listitem')
		.map((row) =>
			[
				'[data-slot="till-pay-method-place"]',
				'[data-slot="till-pay-method-name"]',
				'[data-slot="till-pay-method-line"]'
			]
				.map((slot) => words(row.querySelector(slot)))
				.filter(Boolean)
				.join(' · ')
		);
const switchOf = (kind: string) => screen.getByTestId(`till-pay-method-${kind}-switch`);
const shownHeading = () =>
	words(within(screen.getByTestId('till-pay-methods-shown')).getByRole('heading', { level: 3 }));
const writes = (calls: Call[]) => calls.filter((call) => call.method !== 'GET');
/** The body a `PUT` sent (the contract's: the office and its whole menu). */
const putOf = (call: Call | undefined) =>
	(call?.body ?? {}) as { officeId?: string; methods?: Omit<Row, 'configured'>[] };

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('«Τρόποι πληρωμής» — the page (wave 6.2 · screen 120, D-W62-14)', () => {
	it('🔴 D-W62-14 · U-290 (`120-pay-methods/shots/m-pay.png`): below 950 a page — «‹» to the list, the title and its line, the box «Ιατρείο», «Στην πληρωμή 4» numbered (ONE «Κάρτα» for Viva and WebECR «Ρεσεψιόν», IRIS «Μέσω Viva»), «Δεν φαίνονται 4», the line of the order, «Άκυρο · Αποθήκευση» muted', async () => {
		const { calls } = open();
		const body = await ready();
		await waitFor(() => expect(body).toHaveAttribute('data-office', SEAT));
		expect(screen.getByTestId('till-pay-methods-back')).toHaveAttribute(
			'href',
			'/doctor/till-settings'
		);
		const page = screen.getByTestId('till-pay-methods');
		expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent('Τρόποι πληρωμής');
		expect(page).toHaveTextContent(
			'Κάθε ιατρείο έχει τους δικούς του. Όσοι φαίνονται στην «Πληρωμή» της απόδειξης, με αυτή τη σειρά.'
		);
		expect(words(screen.getByTestId('till-pay-methods-office'))).toBe('Ιατρείο Λεωφ. Κηφισίας 120');
		expect(shownHeading()).toBe('Στην πληρωμή 4');
		expect(screen.getByTestId('till-pay-methods-sort')).toHaveTextContent('Αλλαγή σειράς');
		expect(rowsOf('till-pay-methods-shown-list')).toEqual([
			'1 · Μετρητά',
			'2 · Κάρτα · Viva · WebECR «Ρεσεψιόν»',
			'3 · IRIS · Μέσω Viva',
			'4 · Κατάθεση σε λογαριασμό · Ο ασθενής έχει ήδη καταθέσει στον λογαριασμό σας.'
		]);
		expect(words(screen.getByTestId('till-pay-methods-hidden'))).toBe('Δεν φαίνονται 4');
		expect(rowsOf('till-pay-methods-hidden-list')).toEqual([
			'IRIS από απόσταση · Ο ασθενής πλήρωσε με IRIS από την τράπεζά του, χωρίς να είναι στο ιατρείο.',
			'Web banking · Ο ασθενής πληρώνει από το web banking της τράπεζάς του.',
			'Επιταγή',
			'Επί πιστώσει · Η απόδειξη κόβεται τώρα και πληρώνεται αργότερα.'
		]);
		for (const kind of ['cash', 'pos', 'iris', 'deposit']) {
			expect(switchOf(kind), kind).toHaveAttribute('aria-checked', 'true');
			expect(switchOf(kind), kind).not.toBeDisabled();
		}
		for (const kind of ['iris-remote', 'web-banking', 'check', 'credit']) {
			expect(switchOf(kind), kind).toHaveAttribute('aria-checked', 'false');
			expect(switchOf(kind), kind).not.toBeDisabled();
		}
		expect(screen.getByTestId('till-pay-methods-foot')).toHaveTextContent(
			'Ο πρώτος είναι αυτός που βλέπετε πρώτο στην «Πληρωμή». Η κάρτα και το IRIS ανοίγουν μόνο όταν το ιατρείο έχει τερματικό· το «IRIS από απόσταση» δεν θέλει τερματικό.'
		);
		expect(screen.getByTestId('till-pay-methods-save')).toBeDisabled();
		expect(screen.getByTestId('till-pay-methods-cancel')).toBeDisabled();
		// 🔴 D-W62-14 (negative): never `free`, never «Χωρίς χρέωση»; 🔴 D-W62-08: no «Τερματικά καρτών» before 121.
		// Widened by D-W62-2D (card w62-w2): with 121 «Τερματικά καρτών» stands only under a card / IRIS without a terminal
		// and in the note «κανένας τρόπος» — none here; never «σε αυτή τη συσκευή» on the web (D-W62-2E).
		expect(body).not.toHaveTextContent(/Χωρίς χρέωση|Τερματικά καρτών|σε αυτή τη συσκευή/u);
		// 🔴 D-W62-13: the office's bundle and nothing else of the menu — no read of its own.
		expect(calls.find((call) => call.path === BUNDLE)?.search).toEqual({ officeId: SEAT });
		expect(calls.some((call) => call.path === MENU)).toBe(false);
		expect(writes(calls)).toEqual([]);
		// U-169: no TID, no key's mask anywhere on the page.
		expect(document.body).not.toHaveTextContent(/16004533|9a1f/u);
	});

	// Rewrites «one office of a till (of two offices) — no box» by D-W62-1G (card w62-w1 γύρος 5): the box is 102's, every
	// office of the doctor's; with ONE office there is none.
	it('🔴 D-W62-14 · D-W62-1G (`q20=one`): one office — no box, the line without «Κάθε ιατρείο…»', async () => {
		open({ server: { branches: [branchRow(SEAT, 0)] }, places: [PLACES[0]] });
		await ready();
		await waitFor(() =>
			expect(screen.getByTestId('till-pay-methods-shown-list')).toBeInTheDocument()
		);
		expect(screen.queryByTestId('till-pay-methods-office')).toBeNull();
		const page = screen.getByTestId('till-pay-methods');
		expect(page).toHaveTextContent(
			'Όσοι φαίνονται στην «Πληρωμή» της απόδειξης, με αυτή τη σειρά.'
		);
		expect(page).not.toHaveTextContent('Κάθε ιατρείο έχει τους δικούς του.');
	});

	it('🔴 D-W62-14 (`q20=o2`, `m-o2.png`): an office without a terminal — «Κάρτα» and «IRIS» in «Δεν φαίνονται» with «Χρειάζεται τερματικό…», their switches take no press', async () => {
		const { calls } = open({ payOffice: SECOND });
		const body = await ready();
		await waitFor(() => expect(body).toHaveAttribute('data-office', SECOND));
		await waitFor(() =>
			expect(rowsOf('till-pay-methods-shown-list')).toEqual([
				'1 · Μετρητά',
				'2 · Κατάθεση σε λογαριασμό · Ο ασθενής έχει ήδη καταθέσει στον λογαριασμό σας.'
			])
		);
		expect(rowsOf('till-pay-methods-hidden-list').slice(0, 2)).toEqual([
			'Κάρτα · Χρειάζεται τερματικό καρτών σε αυτό το ιατρείο.',
			'IRIS · Χρειάζεται τερματικό με IRIS σε αυτό το ιατρείο.'
		]);
		expect(words(screen.getByTestId('till-pay-methods-hidden'))).toBe('Δεν φαίνονται 6');
		expect(switchOf('pos')).toBeDisabled();
		expect(switchOf('iris')).toBeDisabled();
		await user().click(switchOf('pos'));
		expect(switchOf('pos')).toHaveAttribute('aria-checked', 'false');
		expect(screen.getByTestId('till-pay-methods-save')).toBeDisabled();
		expect(calls.find((call) => call.path === BUNDLE)?.search).toEqual({ officeId: SECOND });
	});

	it('🔴 D-W62-14 (`q20=dirty`): a way that comes on goes LAST, numbered; «Αποθήκευση» and «Άκυρο» light up; «Άκυρο» puts the saved menu back', async () => {
		open();
		await ready();
		await waitFor(() => expect(switchOf('credit')).toBeInTheDocument());
		await user().click(switchOf('credit'));
		expect(rowsOf('till-pay-methods-shown-list').at(-1)).toBe(
			'5 · Επί πιστώσει · Η απόδειξη κόβεται τώρα και πληρώνεται αργότερα.'
		);
		expect(shownHeading()).toBe('Στην πληρωμή 5');
		expect(words(screen.getByTestId('till-pay-methods-hidden'))).toBe('Δεν φαίνονται 3');
		expect(screen.getByTestId('till-pay-methods-save')).not.toBeDisabled();
		expect(screen.getByTestId('till-pay-methods-cancel')).not.toBeDisabled();
		await user().click(screen.getByTestId('till-pay-methods-cancel'));
		expect(rowsOf('till-pay-methods-shown-list')).toHaveLength(4);
		expect(screen.getByTestId('till-pay-methods-save')).toBeDisabled();
	});

	it('🔴 D-W62-14 (`q20=lastoff`, `m-lastoff.png`): the last way never goes — «Χρειάζεται τουλάχιστον ένας τρόπος πληρωμής.», nothing changes, nothing sent', async () => {
		const { calls } = open({
			server: {
				menus: {
					[SEAT]: SEAT_MENU(),
					[SECOND]: [r('deposit', null, 1, true, true), r('cash', null, -1, false, true)]
				}
			},
			payOffice: SECOND
		});
		await ready();
		await waitFor(() => expect(switchOf('deposit')).toHaveAttribute('aria-checked', 'true'));
		expect(screen.queryByTestId('till-pay-methods-sort')).toBeNull();
		await user().click(switchOf('deposit'));
		const line = screen.getByTestId('till-pay-methods-last');
		expect(line).toHaveTextContent('Χρειάζεται τουλάχιστον ένας τρόπος πληρωμής.');
		expect(line).toHaveAttribute('role', 'alert');
		expect(switchOf('deposit')).toHaveAttribute('aria-checked', 'true');
		expect(screen.getByTestId('till-pay-methods-save')).toBeDisabled();
		// Another press that changes something takes the words away.
		await user().click(switchOf('cash'));
		expect(screen.queryByTestId('till-pay-methods-last')).toBeNull();
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W62-14 (`q20=sort`, `m-sort.png`): «Αλλαγή σειράς» ⇒ «Πιο πάνω» / «Πιο κάτω» in the switches’ place (the first never up, the last never down), «Δεν φαίνονται» keeps its switches; «Τέλος» brings them back', async () => {
		open();
		await ready();
		await waitFor(() => expect(screen.getByTestId('till-pay-methods-sort')).toBeInTheDocument());
		await user().click(screen.getByTestId('till-pay-methods-sort'));
		expect(screen.getByTestId('till-pay-methods-sort')).toHaveTextContent('Τέλος');
		expect(screen.getByTestId('till-pay-methods-sort')).toHaveAttribute('aria-pressed', 'true');
		expect(screen.queryByTestId('till-pay-method-cash-switch')).toBeNull();
		expect(screen.getByTestId('till-pay-method-cash-up')).toBeDisabled();
		expect(screen.getByTestId('till-pay-method-cash-down')).not.toBeDisabled();
		expect(screen.getByTestId('till-pay-method-deposit-down')).toBeDisabled();
		expect(screen.getByTestId('till-pay-method-pos-up')).toHaveAccessibleName('Πιο πάνω');
		expect(screen.getByTestId('till-pay-method-pos-down')).toHaveAccessibleName('Πιο κάτω');
		expect(switchOf('credit')).toBeInTheDocument();
		await user().click(screen.getByTestId('till-pay-method-pos-up'));
		expect(
			rowsOf('till-pay-methods-shown-list').map((row) => row.split(' · ').slice(0, 2).join(' · '))
		).toEqual(['1 · Κάρτα', '2 · Μετρητά', '3 · IRIS', '4 · Κατάθεση σε λογαριασμό']);
		expect(screen.getByTestId('till-pay-methods-save')).not.toBeDisabled();
		await user().click(screen.getByTestId('till-pay-methods-sort'));
		expect(screen.getByTestId('till-pay-methods-sort')).toHaveTextContent('Αλλαγή σειράς');
		expect(switchOf('pos')).toBeInTheDocument();
		expect(screen.queryByTestId('till-pay-method-pos-up')).toBeNull();
	});

	it('🔴 D-W62-17 · U-290: «Αποθήκευση» — ONE `PUT` of the WHOLE menu (EVERY pair of the card at consecutive places, its two terminals first, the new way last, the rest as it was), «Αποθηκεύτηκε. Η «Πληρωμή» δείχνει …», the menu and the readiness read again, `onWrite`', async () => {
		const { calls, toasts, onWrite } = open();
		await ready();
		await waitFor(() => expect(screen.getByTestId('till-pay-methods-sort')).toBeInTheDocument());
		await user().click(screen.getByTestId('till-pay-methods-sort'));
		await user().click(screen.getByTestId('till-pay-method-pos-up'));
		await user().click(switchOf('iris-remote'));
		const bundles = calls.filter((call) => call.path === BUNDLE).length;
		const readiness = calls.filter((call) => call.path === '/doctor/activation/readiness').length;
		await user().click(screen.getByTestId('till-pay-methods-save'));
		await waitFor(() =>
			expect(toasts.current?.message).toBe(
				'Αποθηκεύτηκε. Η «Πληρωμή» δείχνει τους τρόπους με αυτή τη σειρά.'
			)
		);
		const sent = writes(calls);
		expect(sent).toHaveLength(1);
		expect(sent[0]).toMatchObject({ method: 'PUT', path: MENU, search: {} });
		expect(Object.keys(putOf(sent[0]))).toEqual(['officeId', 'methods']);
		expect(putOf(sent[0]).officeId).toBe(SEAT);
		const place = (method: string, provider: string | null = null) =>
			putOf(sent[0]).methods?.find(
				(entry) => entry.method === method && entry.provider === provider
			);
		expect(place('pos', 'viva')).toEqual({
			method: 'pos',
			provider: 'viva',
			priority: 1,
			enabled: true
		});
		expect(place('pos', 'webecr')).toMatchObject({ priority: 2, enabled: true });
		expect(['worldline', 'epay', 'nbg', 'nexi'].map((provider) => place('pos', provider))).toEqual(
			[3, 4, 5, 6].map((priority) => expect.objectContaining({ priority, enabled: true }))
		);
		expect(place('cash')).toMatchObject({ priority: 7, enabled: true });
		expect(place('iris', 'viva')).toMatchObject({ priority: 8, enabled: true });
		expect(place('iris', 'webecr')).toMatchObject({ priority: 13, enabled: true });
		expect(place('deposit')).toMatchObject({ priority: 14, enabled: true });
		expect(place('iris-remote')).toMatchObject({ priority: 15, enabled: true });
		expect(place('free')).toMatchObject({ priority: -1, enabled: true });
		expect(place('credit')).toMatchObject({ priority: -1, enabled: true });
		expect(putOf(sent[0]).methods).toHaveLength(19);
		await waitFor(() =>
			expect(calls.filter((call) => call.path === BUNDLE).length).toBeGreaterThan(bundles)
		);
		await waitFor(() =>
			expect(
				calls.filter((call) => call.path === '/doctor/activation/readiness').length
			).toBeGreaterThan(readiness)
		);
		expect(onWrite).toHaveBeenCalled();
		expect(screen.getByTestId('till-pay-methods-save')).toBeDisabled();
		expect(screen.getByTestId('till-pay-methods-sort')).toHaveTextContent('Αλλαγή σειράς');
		expect(rowsOf('till-pay-methods-shown-list').at(-1)).toMatch(/^5 · IRIS από απόσταση/u);
	});

	it.each([
		[
			'🔴 D-W62-10: 422 `PAYMENT_METHODS_NONE_OFFERED` (none works) — the last way’s words under the list',
			refused(
				422,
				'Validation Error: PAYMENT_METHODS_NONE_OFFERED: no method of the menu works',
				'EC422'
			),
			null
		],
		[
			'429 — the bound’s words',
			refused(429, 'Too Many Requests', 'EC429'),
			'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'
		],
		[
			'409 (a twin) — not saved',
			refused(409, 'Already exist: PAYMENT_METHOD_DUPLICATE_PRIORITY', 'EC415'),
			'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
		],
		[
			'403 (an ended licence) — not saved',
			refused(403, 'Doctor PAYMENTS license must be active', 'EC403'),
			'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
		],
		[
			'404 (the office gone) — not saved',
			refused(404, 'Not found', 'EC404'),
			'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
		],
		[
			'422 (the server’s check) — not saved',
			refused(422, 'Validation failed', 'EC422'),
			'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
		]
	] as const)('%s; never the server’s words, what was changed stays', async (_, put, toast) => {
		const { toasts } = open({ server: { put } });
		await ready();
		await waitFor(() => expect(switchOf('credit')).toBeInTheDocument());
		await user().click(switchOf('credit'));
		await user().click(screen.getByTestId('till-pay-methods-save'));
		if (toast === null) {
			await waitFor(() =>
				expect(screen.getByTestId('till-pay-methods-last')).toHaveTextContent(
					'Χρειάζεται τουλάχιστον ένας τρόπος πληρωμής.'
				)
			);
			expect(toasts.current).toBeFalsy();
		} else {
			await waitFor(() => expect(toasts.current?.message).toBe(toast));
		}
		expect(document.body).not.toHaveTextContent(
			/PAYMENT_METHOD|Validation|Too Many|license|Not found/u
		);
		expect(switchOf('credit')).toHaveAttribute('aria-checked', 'true');
		expect(screen.getByTestId('till-pay-methods-save')).not.toBeDisabled();
	});

	it('401 — the session ends; no network — not saved', async () => {
		const { expire } = open({ server: { put: refused(401, 'Unauthorized', 'EC401') } });
		await ready();
		await waitFor(() => expect(switchOf('credit')).toBeInTheDocument());
		await user().click(switchOf('credit'));
		await user().click(screen.getByTestId('till-pay-methods-save'));
		await waitFor(() => expect(expire).toHaveBeenCalled());
	});

	it('🔴 D-W62-14 (`q20=pick`, `m-pick.png`): the box opens 102’s window — the offices of a till, «έδρα» for the seat; with a change not saved it says «Οι αλλαγές που δεν αποθηκεύσατε σε αυτό το ιατρείο χάνονται.»; another office is its address', async () => {
		open();
		await ready();
		await waitFor(() => expect(screen.getByTestId('till-pay-methods-office')).toBeInTheDocument());
		await user().click(screen.getByTestId('till-pay-methods-office'));
		let dialog = await screen.findByTestId('till-pay-methods-offices');
		expect(within(dialog).getAllByRole('radio').map(words)).toEqual([
			'Λεωφ. Κηφισίας 120 115 26 Αθήνα · έδρα',
			'Πατησίων 45 106 81 Αθήνα'
		]);
		expect(within(dialog).queryByTestId('till-pay-methods-offices-note')).toBeNull();
		await user().keyboard('{Escape}');
		await user().click(switchOf('credit'));
		await user().click(screen.getByTestId('till-pay-methods-office'));
		dialog = await screen.findByTestId('till-pay-methods-offices');
		await waitFor(() =>
			expect(within(dialog).getByTestId('till-pay-methods-offices-note')).toHaveTextContent(
				'Οι αλλαγές που δεν αποθηκεύσατε σε αυτό το ιατρείο χάνονται.'
			)
		);
		await user().click(within(dialog).getAllByRole('radio')[1]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-settings/pay?office=${SECOND}`, {
			replaceState: true,
			keepFocus: true
		});
		// What was changed in this office is dropped.
		expect(screen.getByTestId('till-pay-methods-save')).toBeDisabled();
	});

	it('🔴 D-W62-1G: an office without a till — 102’s box (every office, «χωρίς ταμείο» under it), 102’s note «Αυτό το ιατρείο δεν έχει ταμείο» alone with «Έδρα και ιατρεία»; no lists, no bar, its menu never read', async () => {
		const { calls } = open({ server: { branches: [branchRow(SEAT, 0)] }, payOffice: SECOND });
		const body = await ready();
		await waitFor(() => expect(body).toHaveAttribute('data-office', SECOND));
		expect(body).toHaveAttribute('data-no-till', 'true');
		const note = screen.getByTestId('till-pay-methods-no-till');
		// Its title alone: 102's line speaks of series (no new words here).
		expect(words(note)).toBe('Αυτό το ιατρείο δεν έχει ταμείο Έδρα και ιατρεία');
		expect(within(note).getByTestId('till-pay-methods-to-offices')).toHaveAttribute(
			'href',
			'/doctor/till-settings/offices'
		);
		for (const testId of [
			'till-pay-methods-none',
			'till-pay-methods-shown',
			'till-pay-methods-hidden',
			'till-pay-methods-foot',
			'till-pay-methods-save',
			'till-pay-methods-cancel'
		]) {
			expect(screen.queryByTestId(testId), testId).toBeNull();
		}
		expect(calls.some((call) => call.path === BUNDLE && call.search.officeId === SECOND)).toBe(
			false
		);
		await user().click(screen.getByTestId('till-pay-methods-office'));
		const dialog = await screen.findByTestId('till-pay-methods-offices');
		expect(within(dialog).getAllByRole('radio').map(words)).toEqual([
			'Λεωφ. Κηφισίας 120 115 26 Αθήνα · έδρα',
			'Πατησίων 45 106 81 Αθήνα · χωρίς ταμείο'
		]);
	});

	it('🔴 D-W62-1G (`demo-doctor-payments-till-unset`): no office with a till — the first office with 102’s note, nothing read of a menu; an unknown office in the address the same', async () => {
		const { calls } = open({
			server: { branches: [] },
			payOffice: '0199c000-0000-7000-8000-0000000009ff'
		});
		const body = await ready();
		await waitFor(() => expect(body).toHaveAttribute('data-office', SEAT));
		expect(screen.getByTestId('till-pay-methods-no-till')).toHaveTextContent(
			'Αυτό το ιατρείο δεν έχει ταμείο'
		);
		expect(screen.queryByTestId('till-pay-methods-shown')).toBeNull();
		expect(screen.queryByTestId('till-pay-methods-save')).toBeNull();
		expect(calls.some((call) => call.path === BUNDLE)).toBe(false);
	});

	it('🔴 D-W62-1G: from an office without a till to one with a till — its address, then its lists and the bar', async () => {
		const { reopen } = open({ server: { branches: [branchRow(SEAT, 0)] }, payOffice: SECOND });
		await screen.findByTestId('till-pay-methods-no-till');
		await user().click(screen.getByTestId('till-pay-methods-office'));
		const dialog = await screen.findByTestId('till-pay-methods-offices');
		await user().click(within(dialog).getAllByRole('radio')[0]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-settings/pay?office=${SEAT}`, {
			replaceState: true,
			keepFocus: true
		});
		await reopen(SEAT);
		const body = await ready();
		await waitFor(() => expect(body).toHaveAttribute('data-office', SEAT));
		await waitFor(() =>
			expect(screen.getByTestId('till-pay-methods-shown-list')).toBeInTheDocument()
		);
		expect(screen.queryByTestId('till-pay-methods-no-till')).toBeNull();
		expect(screen.getByTestId('till-pay-methods-hidden-list')).toBeInTheDocument();
		expect(screen.getByTestId('till-pay-methods-save')).toBeDisabled();
	});

	// Rewrites «… and NO button until 121» by D-W62-2D (card w62-w2, screen 121): the note's way on is «Τερματικά καρτών».
	it('🔴 D-W62-14 · D-W62-2D (`tl=setup`, `m-setup.png`): nothing works — the note «Η «Πληρωμή» δεν έχει κανέναν τρόπο σε αυτό το ιατρείο» with its line and «Τερματικά καρτών»; «Μετρητά» on takes it away and sends cash first, the card hidden', async () => {
		const { calls } = open({
			server: { branches: [branchRow(SEAT, 0)], menus: { [SEAT]: CARD_ONLY() } }
		});
		await ready();
		const note = await screen.findByTestId('till-pay-methods-none');
		expect(note).toHaveTextContent('Η «Πληρωμή» δεν έχει κανέναν τρόπο σε αυτό το ιατρείο');
		expect(note).toHaveTextContent(
			'Η κάρτα θέλει τερματικό, που το ιατρείο δεν έχει πια. Ανοίξτε έναν τρόπο, π.χ. τα μετρητά, ή προσθέστε τερματικό.'
		);
		expect(within(note).getByRole('link', { name: 'Τερματικά καρτών' })).toHaveAttribute(
			'href',
			`/doctor/till-settings/terminals?office=${SEAT}`
		);
		expect(screen.getByTestId('till-pay-methods-to-terminals')).toBe(
			within(note).getByRole('link', { name: 'Τερματικά καρτών' })
		);
		// 🔴 D-W62-2D: the card without its terminal links the same section under its line.
		expect(screen.getByTestId('till-pay-method-pos-terminals')).toHaveAttribute(
			'href',
			`/doctor/till-settings/terminals?office=${SEAT}`
		);
		expect(screen.queryByTestId('till-pay-methods-shown')).toBeNull();
		// «Δεν φαίνονται» in the page's order (D-W62-14): cash first, then the card without its terminal.
		expect(rowsOf('till-pay-methods-hidden-list').slice(0, 2)).toEqual([
			'Μετρητά',
			'Κάρτα · Χρειάζεται τερματικό καρτών σε αυτό το ιατρείο.'
		]);
		expect(switchOf('pos')).toBeDisabled();
		await user().click(switchOf('cash'));
		expect(screen.queryByTestId('till-pay-methods-none')).toBeNull();
		expect(rowsOf('till-pay-methods-shown-list')).toEqual(['1 · Μετρητά']);
		await user().click(screen.getByTestId('till-pay-methods-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(putOf(writes(calls)[0]).methods).toEqual([
			{ method: 'pos', provider: 'viva', priority: -1, enabled: true },
			{ method: 'cash', provider: null, priority: 1, enabled: true },
			{ method: 'deposit', provider: null, priority: -1, enabled: true },
			{ method: 'iris-remote', provider: null, priority: -1, enabled: true }
		]);
	});

	it('🔴 D-W62-01 · U-245.7 (`m-expired.png`, `w-expired-1440.png`): an ended licence — the note, every way shown, no switch takes a press, no «Αλλαγή σειράς», no bar; nothing written', async () => {
		const { calls } = open({ till: 'EXPIRED' });
		await ready();
		await waitFor(() => expect(switchOf('cash')).toBeInTheDocument());
		expect(screen.getByTestId('till-section-note')).toHaveTextContent(
			'Η άδεια ταμείου έληξε στις 31 Οκτωβρίου 2026'
		);
		expect(screen.getByTestId('till-pay-methods-body')).toHaveAttribute('data-readonly', 'true');
		for (const kind of ['cash', 'pos', 'iris', 'deposit', 'iris-remote', 'credit']) {
			expect(switchOf(kind), kind).toBeDisabled();
		}
		expect(screen.queryByTestId('till-pay-methods-sort')).toBeNull();
		expect(screen.queryByTestId('till-pay-methods-save')).toBeNull();
		expect(screen.queryByTestId('till-pay-methods-cancel')).toBeNull();
		await user().click(switchOf('credit'));
		expect(switchOf('credit')).toHaveAttribute('aria-checked', 'false');
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 U-215.3 · U-217: from 950 the page beside the list — its row the current one, no «‹»', async () => {
		open({ wide: true });
		await ready();
		const row = screen.getByTestId('till-settings-pay');
		expect(row).toHaveAttribute('aria-current', 'page');
		expect(screen.getByTestId('till-pay-methods-back').parentElement).toHaveClass('split:hidden');
	});

	it('a read without an answer says so, with «Δοκιμάστε ξανά» — and asks again', async () => {
		const { calls } = open({ server: { bundleRead: { status: 500, body: {} } } });
		const error = await screen.findByTestId('till-pay-methods-error', {}, { timeout: 2000 });
		expect(error).toHaveTextContent('Δεν μπορέσαμε να φορτώσουμε τη σελίδα.');
		const before = calls.filter((call) => call.path === BUNDLE).length;
		await user().click(screen.getByTestId('till-pay-methods-retry'));
		await waitFor(() =>
			expect(calls.filter((call) => call.path === BUNDLE).length).toBe(before + 1)
		);
	});

	// D-W62-3C (round 2 of card w62-w3): the markup moved to the doctor's `label`, the one name the page shows.
	it('U-65.6 (negative): markup in a terminal’s name stays words — nothing drawn as HTML', async () => {
		open({
			server: {
				terminals: {
					[SEAT]: [{ ...RECEPTION, label: '<img src=x onerror=alert(1)>' }]
				}
			}
		});
		await ready();
		await waitFor(() =>
			expect(screen.getByTestId('till-pay-method-pos')).toHaveTextContent(
				'Viva · WebECR «<img src=x onerror=alert(1)>»'
			)
		);
		expect(screen.getByTestId('till-pay-methods-body').querySelector('img')).toBeNull();
	});

	it('🔴 D-W62-3C (round 2 of card w62-w3): a WebECR terminal without the doctor’s name is «Τερματικό {TID}» — never the bank’s name', async () => {
		open({
			server: {
				terminals: {
					[SEAT]: [{ ...RECEPTION, label: null, bankTerminalId: 'SEEDBANK0001' }]
				}
			}
		});
		await ready();
		await waitFor(() =>
			expect(screen.getByTestId('till-pay-method-pos')).toHaveTextContent(
				'Viva · WebECR «Τερματικό SEEDBANK0001»'
			)
		);
		expect(screen.getByTestId('till-pay-methods-body')).not.toHaveTextContent('POS ΤΡΑΠΕΖΑΣ');
	});
});

describe('«Τρόποι πληρωμής» with screen 121 (wave 6.2, card w62-w2, D-W62-2D)', () => {
	const station = (id: string, name: string, provider: string | null, cardWorks = true) => ({
		id,
		name,
		platform: 'android',
		providers: ['viva', 'worldline', 'nexi', 'nbg', 'epay'],
		card: provider ? { provider, tid: '16004521' } : null,
		cardWorks,
		stopsIris: false
	});
	const DEVICES = {
		officeId: SEAT,
		stations: [
			station('0199c000-0000-7000-8000-0000000000a1', 'iPhone 15', 'viva'),
			station('0199c000-0000-7000-8000-0000000000a2', 'Sunmi V3H', 'viva'),
			station('0199c000-0000-7000-8000-0000000000a3', 'Samsung Galaxy A54', null, false)
		],
		iris: { provider: 'viva', configured: true, options: ['viva', 'webecr'] },
		worldline: { required: false, missing: false, account: null }
	};

	it('🔴 D-W62-2D · D-W62-2E: the line of «Κάρτα» names each device whose card works («Viva «iPhone 15» · Viva «Sunmi V3H»») and the WebECR terminal — never «σε αυτή τη συσκευή», never a TID; the office’s devices read once (121’s read)', async () => {
		const { calls } = open({ server: { devices: { [SEAT]: DEVICES } } });
		await ready();
		await waitFor(() =>
			expect(rowsOf('till-pay-methods-shown-list')[1]).toBe(
				'2 · Κάρτα · Viva «iPhone 15» · Viva «Sunmi V3H» · WebECR «Ρεσεψιόν»'
			)
		);
		expect(rowsOf('till-pay-methods-shown-list')[2]).toBe('3 · IRIS · Μέσω Viva');
		expect(screen.getByTestId('till-pay-methods-body')).not.toHaveTextContent(
			/σε αυτή τη συσκευή|Samsung|16004521|Τερματικά καρτών/u
		);
		expect(
			calls
				.filter((call) => call.path === '/erp-financial-settings/office/card-terminals')
				.map((call) => call.search)
		).toEqual([{ officeId: SEAT }]);
	});

	it('🔴 D-W62-2D (`q20=o2`, `sale.js` `q-pmlink`): a card / IRIS without a terminal links «Τερματικά καρτών» under its line, with this office; no other way does', async () => {
		open({ payOffice: SECOND });
		const body = await ready();
		await waitFor(() => expect(body).toHaveAttribute('data-office', SECOND));
		await waitFor(() =>
			expect(screen.getByTestId('till-pay-method-pos-terminals')).toBeInTheDocument()
		);
		for (const kind of ['pos', 'iris']) {
			const link = screen.getByTestId(`till-pay-method-${kind}-terminals`);
			expect(link, kind).toHaveTextContent('Τερματικά καρτών');
			expect(link, kind).toHaveAttribute(
				'href',
				`/doctor/till-settings/terminals?office=${SECOND}`
			);
			expect(link.className, kind).not.toMatch(/hover:(?:bg|text)-/u);
		}
		for (const kind of ['cash', 'deposit', 'iris-remote', 'web-banking', 'check', 'credit']) {
			expect(screen.queryByTestId(`till-pay-method-${kind}-terminals`), kind).toBeNull();
		}
		expect(screen.queryByTestId('till-pay-methods-none')).toBeNull();
	});

	it('🔴 D-W62-01 · D-W62-2D (negative): an ended licence — no link under a card without a terminal, no button in the note', async () => {
		open({
			till: 'EXPIRED',
			server: { branches: [branchRow(SEAT, 0)], menus: { [SEAT]: CARD_ONLY() } }
		});
		await ready();
		const note = await screen.findByTestId('till-pay-methods-none');
		expect(within(note).queryByRole('link')).toBeNull();
		expect(screen.queryByTestId('till-pay-methods-to-terminals')).toBeNull();
		expect(screen.queryByTestId('till-pay-method-pos-terminals')).toBeNull();
	});
});
