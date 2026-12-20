import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import {
	BROWSER,
	DOCUMENT,
	DOCUMENT_PATH,
	OFFICE,
	STATIONS_PATH,
	at,
	id,
	issuedView,
	ok,
	refused,
	type Reply
} from '$modules/till/ui/done/page/done.sample';
import Harness from './refund.harness.svelte';

/*
 * Wave 6.4 · screen 133 «Επιστροφή σε εξέλιξη» (card w64-w4; D-W64-41 … 4E, U-245.7, U-324): the page with the server
 * stubbed at `fetch` — the refund's payment (`w64-b4` §7), the original's 131 (`issuedView`, ΑΠΥ-Α 129), «Μετρητά αντί για
 * κάρτα», «Δοκιμάστε ξανά» (the preview and the refund), «Ακύρωση», «Δήλωση», this browser's station. «now» 15:10 Athens on
 * Sunday 6 December 2026 (a pinned scenario, a pinned clock). Made-up names, ids tied to nobody; no provider is reached.
 */

const NOW = Date.parse(at('15:10'));
const ATTEMPT = id(0xa4);
const CREDIT = id(0xc4);
const CASH_CREDIT = id(0xc5);
const NEW_ATTEMPT = id(0xa5);
const SUNMI = id(0x51);
const OTHER = id(0x77);
const ATTEMPTS = '/erp-financial-document/payment-attempts';
const RUN_PATH = `${ATTEMPTS}/${ATTEMPT}`;
const CANCEL_PATH = `${RUN_PATH}/cancel`;
const CASH_PATH = `${RUN_PATH}/cash-instead`;
const DECISION_PATH = `${RUN_PATH}/decision`;
const PREVIEW_PATH = `${DOCUMENT_PATH}/refund-preview`;
const REFUND_PATH = `${DOCUMENT_PATH}/actions/refund`;
const LIST_PATH = '/erp-financial-document/documents';
const OFFICES = [
	{ id: OFFICE, title: 'Κηφισίας 120', town: '115 26 Αθήνα', address: 'Κηφισίας 120' }
];
const CASH_KEY = new RegExp(`^till-refund-cash:${ATTEMPT}:[0-9a-f-]{36}$`, 'u');
const CREDIT_KEY = new RegExp(`^till-credit:${DOCUMENT}:[0-9a-f-]{36}$`, 'u');

/** The card refund ΠΣΛ-Α 4 of 90,00 € cancelling ΑΠΥ-Α 129, sent to «Sunmi V3H» (`w64-b4` §7) — synthetic. */
function runView(change: Record<string, unknown> = {}) {
	return {
		id: ATTEMPT,
		kind: 'REFUND',
		phase: 'AWAITING_TARGET',
		place: { kind: 'TARGET_DEVICE', id: SUNMI, name: 'Sunmi V3H', provider: 'viva' },
		method: 'pos',
		amountInCents: 9000,
		series: { name: 'Πιστωτικά λιανικής', abbreviation: 'ΠΣΛ-Α', number: 4 },
		itemCount: 1,
		customerName: 'Βασιλική Θεοδώρου',
		delivery: { method: 'PRINT', recipientMasked: null, printsOnTarget: true },
		expiresAt: '2026-12-06T13:11:00.000Z',
		serverNow: '2026-12-06T13:10:05.000Z',
		pollIntervalMs: 2000,
		cancellable: true,
		documentId: null,
		cartId: null,
		outcome: null,
		startedAt: '2026-12-06T13:10:00.000Z',
		awaitsDecision: false,
		closesAt: null,
		providerSays: null,
		providerCheckedAt: null,
		refund: {
			creditNote: { id: CREDIT, abbreviation: 'ΠΣΛ-Α', number: 4 },
			original: { id: DOCUMENT, abbreviation: 'ΑΠΥ-Α', number: 129 }
		},
		...change
	};
}
const DECLINED = { phase: 'DECLINED', outcome: 'DECLINED', cancellable: false, expiresAt: null };

/** The preview of the original now (`w64-b3` §7): allowed, ΠΣΛ-Α 5, the card of Viva on the Sunmi first. */
function previewView(change: Record<string, unknown> = {}) {
	return {
		allowed: true,
		reason: null,
		kind: 'RETAIL_CREDIT',
		series: { id: id(0x5e), name: 'Πιστωτικά λιανικής', abbreviation: 'ΠΣΛ-Α', nextNumber: 5 },
		refundMethods: [
			{
				method: 'pos',
				provider: 'viva',
				place: { kind: 'TARGET_DEVICE', id: SUNMI, name: 'Sunmi V3H', provider: 'viva' },
				available: true,
				unavailableReason: null
			},
			{ method: 'cash', provider: null, place: null, available: true, unavailableReason: null }
		],
		delivery: { defaultMethod: 'PRINT', recipientMasked: null },
		notices: { originalNotTransmitted: false, busySeries: null },
		...change
	};
}

type Call = { method: string; path: string; headers: Headers; body: unknown };

function serve({
	runs = [ok(runView())],
	document = ok(
		issuedView({ customerName: 'Βασιλική Θεοδώρου', paidWith: { method: 'pos', place: null } })
	),
	cash = [],
	preview = ok(previewView()),
	refunds = [],
	decisions = []
}: {
	runs?: Reply[];
	document?: Reply;
	cash?: Reply[];
	preview?: Reply;
	refunds?: Reply[];
	decisions?: Reply[];
} = {}) {
	const calls: Call[] = [];
	const answers = [...runs];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(String(input));
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const method = init?.method ?? 'GET';
			const body = init?.body ? JSON.parse(String(init.body)) : undefined;
			calls.push({ method, path, headers: new Headers(init?.headers), body });
			let reply: Reply = refused(404, 'EC404');
			if (path === RUN_PATH && method === 'GET') {
				reply = answers.length > 1 ? (answers.shift() as Reply) : answers[0];
			} else if (path === DOCUMENT_PATH && method === 'GET') reply = document;
			else if (path === CANCEL_PATH && method === 'POST') reply = ok(runView(), 200);
			else if (path === CASH_PATH && method === 'POST') {
				reply =
					cash.shift() ?? ok({ id: CASH_CREDIT, officeId: OFFICE, paymentAttempt: null }, 201);
			} else if (path === PREVIEW_PATH && method === 'GET') reply = preview;
			else if (path === REFUND_PATH && method === 'POST') {
				reply =
					refunds.shift() ??
					ok(
						{
							id: id(0xc6),
							officeId: OFFICE,
							paymentAttempt: {
								id: NEW_ATTEMPT,
								status: 'CREATED',
								kind: 'REFUND',
								expiresAt: null
							},
							instruction: null
						},
						201
					);
			} else if (path === DECISION_PATH && method === 'POST') {
				reply = decisions.shift() ?? ok(runView());
			} else if (path === STATIONS_PATH && method === 'POST') reply = ok({ id: BROWSER }, 201);
			else if (path === LIST_PATH && method === 'GET') {
				reply = ok({ items: [], total: 0, nextCursor: null, summary: null, days: [] });
			}
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
	return calls;
}

/** The width of the screen: from 1128 the list beside 133 (`MediaQuery` reads `matchMedia`). */
function width(wide: boolean) {
	vi.stubGlobal(
		'matchMedia',
		vi.fn((query: string) => ({
			matches: wide,
			media: query,
			addEventListener: () => undefined,
			removeEventListener: () => undefined,
			addListener: () => undefined,
			removeListener: () => undefined,
			onchange: null,
			dispatchEvent: () => false
		}))
	);
}

function open(
	options: Parameters<typeof serve>[0] & {
		kind?: 'doctor' | 'payments';
		till?: 'ACTIVE' | 'EXPIRED';
		wide?: boolean;
		documentId?: string;
	} = {}
) {
	width(options.wide ?? false);
	const calls = serve(options);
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
	const kind = options.kind ?? 'doctor';
	const standing = new DoctorStanding({
		facts: () => ({
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till:
				options.till === 'EXPIRED'
					? { status: 'EXPIRED', endsAt: '2026-11-30T21:59:59.000Z' }
					: { status: 'ACTIVE', endsAt: '2027-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	render(Harness, {
		props: {
			client,
			session,
			standing,
			toasts,
			documentId: options.documentId ?? DOCUMENT,
			attemptId: ATTEMPT,
			offices: OFFICES
		}
	});
	return { calls, messages: () => show.mock.calls.map(([entry]) => entry.message) };
}

const ready = () =>
	waitFor(() => expect(screen.getByTestId('till-refund')).toHaveAttribute('data-view', 'ready'), {
		timeout: 2000
	});
const text = (testId: string) =>
	(screen.getByTestId(testId).textContent ?? '').replace(/\s+/gu, ' ').trim();
const writes = (calls: Call[]) => calls.filter((call) => call.method !== 'GET');
const CREDIT_131 = `/doctor/till-documents/${CREDIT}`;
const ORIGINAL_131 = `/doctor/till-documents/${DOCUMENT}`;
const ORIGINAL_132 = `${ORIGINAL_131}/credit`;

beforeEach(() => {
	vi.useFakeTimers({ now: NOW, shouldAdvanceTime: true });
	vi.mocked(goto).mockClear();
	window.localStorage.clear();
});

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	vi.useRealTimers();
});

describe('🔴 screen 133 «Επιστροφή σε εξέλιξη» (wave 6.4, card w64-w4; D-W64-41 … 4E)', () => {
	// Rewritten by w64-w4e W-F2 (D-W62-CD): a device / terminal inside a sentence is «στη συσκευή «…»» / «του τερματικού «…»».
	it('🔴 D-W64-48 · D-W64-4C (`q33=pick`, `w-mweb.png`): below 1128 alone — «Πιστωτικά λιανικής · ΠΣΛ-Α 4», «Στάλθηκε στη συσκευή «Sunmi V3H»», the card, the steps, «Ακύρωση», the print there; two reads, no write', async () => {
		const { calls } = open();
		await ready();
		expect(screen.getByTestId('till-refund')).toHaveAttribute('data-state', 'pick');
		expect(text('till-sale-run-eyebrow')).toBe('Πιστωτικά λιανικής · ΠΣΛ-Α 4');
		expect(text('till-sale-run-title')).toBe('Στάλθηκε στη συσκευή «Sunmi V3H»');
		expect(text('till-sale-run-lead')).toBe(
			'Εκεί πληρώθηκε η απόδειξη. Μόλις η συσκευή ανοίξει την επιστροφή, ο ασθενής ακουμπά την ίδια κάρτα.'
		);
		expect(text('till-sale-run-amount')).toBe('90,00 €');
		expect(text('till-sale-run-where')).toBe('Επιστροφή στην κάρτα · Sunmi V3H · Viva');
		expect(text('till-sale-run-summary')).toBe('Ακυρώνει την ΑΠΥ-Α 129 · Βασιλική Θεοδώρου');
		expect(
			within(screen.getByTestId('till-sale-run-steps'))
				.getAllByRole('listitem')
				.map((item) => item.textContent?.replace(/\s+/gu, ' ').trim())
		).toEqual([
			'Αποστολή στη συσκευή «Sunmi V3H»',
			'Η συσκευή ανοίγει τη Viva',
			'Ο ασθενής ακουμπά την ίδια κάρτα',
			'Έκδοση πιστωτικού'
		]);
		expect(screen.getByTestId('till-sale-run-steps')).toHaveAttribute(
			'aria-label',
			'Βήματα της επιστροφής'
		);
		expect(text('till-sale-run-delivery')).toBe(
			'Το πιστωτικό τυπώνεται στη συσκευή «Sunmi V3H», μόλις γίνει η επιστροφή.'
		);
		expect(text('till-sale-run-cancel')).toBe('Ακύρωση');
		expect(screen.queryByTestId('till-document-list')).toBeNull();
		expect(screen.queryByTestId('till-document-pills')).toBeNull();
		expect(calls.map((call) => `${call.method} ${call.path}`).sort()).toEqual(
			[`GET ${RUN_PATH}`, `GET ${DOCUMENT_PATH}`].sort()
		);
		expect(window.localStorage.length).toBe(0);
	});

	it('🔴 D-W64-4C (`w-1440.png`): from 1128 96’s pills over the list of 130 with the original’s row ringed, 133 beside it', async () => {
		open({ wide: true });
		await ready();
		expect(screen.getByTestId('till-document-pills')).toBeInTheDocument();
		expect(screen.getByTestId('till-document-list')).toBeInTheDocument();
		expect(screen.getByTestId('till-refund-split')).toContainElement(
			screen.getByTestId('till-refund')
		);
	});

	it('🔴 D-W64-46 · D-W64-4C (`q33=done`): paid back — «Επιστράφηκε · Εκδίδεται το πιστωτικό ΠΣΛ-Α 4…», then 2″ later the credit note’s 131 in place of 133 with «Εκδόθηκε» (the navigation’s memory)', async () => {
		open({ runs: [ok(runView({ phase: 'APPROVED', documentId: CREDIT, cancellable: false }))] });
		await ready();
		expect(text('till-sale-run-title')).toBe('Επιστράφηκε');
		expect(text('till-sale-run-lead')).toBe('Εκδίδεται το πιστωτικό ΠΣΛ-Α 4…');
		expect(goto).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(2100);
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(CREDIT_131, {
				replaceState: true,
				state: { tillCreditIssued: { documentId: CREDIT } }
			})
		);
		expect(goto).toHaveBeenCalledTimes(1);
	});

	it('🔴 D-W64-48 · D-W62-C9 (`docs.js` `z-rfcancel`): «Ακύρωση» — ONE cancel with the press’s id, then 132 of the original in place with «Η επιστροφή ακυρώθηκε· δεν επιστράφηκε τίποτα»', async () => {
		const { calls, messages } = open();
		await ready();
		await fireEvent.click(screen.getByTestId('till-sale-run-cancel'));
		await waitFor(() => expect(goto).toHaveBeenCalledWith(ORIGINAL_132, { replaceState: true }));
		const cancels = writes(calls).filter((call) => call.path === CANCEL_PATH);
		expect(cancels).toHaveLength(1);
		expect(cancels[0].body).toMatchObject({ reason: 'user_cancelled_before_launch' });
		expect(messages()).toEqual(['Η επιστροφή ακυρώθηκε· δεν επιστράφηκε τίποτα']);
	});

	// Rewritten by w64-w4e W-F2 (D-W62-CD): a device / terminal inside a sentence is «στη συσκευή «…»» / «του τερματικού «…»».
	it('🔴 D-W64-44 (`q33=nopick`): «Η συσκευή «Sunmi V3H» δεν την άνοιξε ακόμη» — «Μετρητά αντί για κάρτα · 90,00 €» ONE write with its key and this browser’s station, then the cash credit note’s 131 with «Εκδόθηκε»; «Συνέχεια αναμονής» waits', async () => {
		const { calls } = open({
			runs: [ok(runView({ expiresAt: '2026-12-06T13:10:25.000Z' }))]
		});
		await ready();
		expect(text('till-sale-run-title')).toBe('Η συσκευή «Sunmi V3H» δεν την άνοιξε ακόμη');
		expect(text('till-sale-run-cash')).toBe('Μετρητά αντί για κάρτα · 90,00 €');
		await fireEvent.click(screen.getByTestId('till-sale-run-keep-waiting'));
		expect(text('till-sale-run-title')).toBe('Στάλθηκε στη συσκευή «Sunmi V3H»');
		cleanup();
		vi.mocked(goto).mockClear();
		const again = open({ runs: [ok(runView({ expiresAt: '2026-12-06T13:10:25.000Z' }))] });
		await ready();
		const button = screen.getByTestId('till-sale-run-cash');
		await fireEvent.click(button);
		await fireEvent.click(button);
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`/doctor/till-documents/${CASH_CREDIT}`, {
				replaceState: true,
				state: { tillCreditIssued: { documentId: CASH_CREDIT } }
			})
		);
		const cash = writes(again.calls).filter((call) => call.path === CASH_PATH);
		expect(cash).toHaveLength(1);
		expect(cash[0].headers.get('Idempotency-Key')).toMatch(CASH_KEY);
		expect(cash[0].body).toEqual({ print: { stationId: BROWSER } });
		expect(writes(calls).filter((call) => call.path === CASH_PATH)).toHaveLength(0);
	});

	// Rewritten by w64-w4e W-F2 (D-W62-CD): a device / terminal inside a sentence is «στη συσκευή «…»» / «του τερματικού «…»».
	it('D-W64-44 (negative): the device opened it meanwhile (409 `CASH_INSTEAD_REFUND_OPENED`) — no credit note, no leaving, the refund read again and shown as it is', async () => {
		const { calls } = open({
			runs: [
				ok(runView({ expiresAt: '2026-12-06T13:10:25.000Z' })),
				ok(
					runView({
						phase: 'AT_PROVIDER',
						cancellable: false,
						expiresAt: '2026-12-06T13:14:05.000Z'
					})
				)
			],
			cash: [refused(409, 'Already exist: CASH_INSTEAD_REFUND_OPENED')]
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-sale-run-cash'));
		await waitFor(() =>
			expect(text('till-sale-run-title')).toBe(
				'Ο ασθενής παίρνει πίσω τα χρήματα στη συσκευή «Sunmi V3H»'
			)
		);
		expect(goto).not.toHaveBeenCalled();
		expect(calls.filter((call) => call.path === RUN_PATH).length).toBeGreaterThan(1);
	});

	it('🔴 D-W64-48 · D-W64-43 (`q33=declined`, `w-1440-declined.png`): «Η επιστροφή δεν έγινε» with «Δοκιμάστε ξανά», «Μετρητά αντί για κάρτα · 90,00 €», «Πίσω στην απόδειξη» (the original’s 131)', async () => {
		open({ runs: [ok(runView(DECLINED))] });
		await ready();
		expect(screen.getByTestId('till-refund')).toHaveAttribute('data-kind', 'declined');
		expect(text('till-sale-fail-title')).toBe('Η επιστροφή δεν έγινε');
		expect(text('till-sale-fail-lead')).toBe(
			'Η τράπεζα δεν τη δέχτηκε. Δεν επιστράφηκε τίποτα· το πιστωτικό δεν κόπηκε και η απόδειξη μένει όπως ήταν.'
		);
		expect(text('till-sale-fail-again')).toBe('Δοκιμάστε ξανά');
		expect(text('till-sale-fail-cash')).toBe('Μετρητά αντί για κάρτα · 90,00 €');
		expect(screen.getByTestId('till-sale-fail-to-cart')).toHaveAttribute('href', ORIGINAL_131);
		expect(screen.queryByTestId('till-sale-run-steps')).toBeNull();
	});

	it('🔴 D-W64-48 · D-W64-41 (`docs.js` `z-rfretry`): «Δοκιμάστε ξανά» — the preview read again, ONE new refund to the same card and device with its key ⇒ 133 of its payment in place', async () => {
		const { calls } = open({ runs: [ok(runView(DECLINED))] });
		await ready();
		await fireEvent.click(screen.getByTestId('till-sale-fail-again'));
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`${ORIGINAL_131}/refund/${NEW_ATTEMPT}`, {
				replaceState: true
			})
		);
		const refund = writes(calls).filter((call) => call.path === REFUND_PATH);
		expect(refund).toHaveLength(1);
		expect(refund[0].headers.get('Idempotency-Key')).toMatch(CREDIT_KEY);
		expect(refund[0].body).toEqual({
			payment: { method: 'pos', provider: 'viva', targetStationId: SUNMI },
			delivery: { method: 'PRINT' },
			print: { stationId: BROWSER }
		});
		expect(calls.some((call) => call.method === 'GET' && call.path === PREVIEW_PATH)).toBe(true);
	});

	it('D-W64-48 (negative): «Δοκιμάστε ξανά» when the card no longer takes it — no write, 132 of the original opens', async () => {
		const { calls } = open({
			runs: [ok(runView(DECLINED))],
			preview: ok(
				previewView({
					refundMethods: [
						{
							method: 'cash',
							provider: null,
							place: null,
							available: true,
							unavailableReason: null
						}
					]
				})
			)
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-sale-fail-again'));
		await waitFor(() => expect(goto).toHaveBeenCalledWith(ORIGINAL_132, { replaceState: true }));
		expect(writes(calls).filter((call) => call.path === REFUND_PATH)).toEqual([]);
	});

	// Rewritten by w64-w4e W-F2 (D-W62-CD): a device / terminal inside a sentence is «στη συσκευή «…»» / «του τερματικού «…»».
	it('🔴 D-W64-45 (`q33=uncertain`): «Δεν ξέρουμε αν έγινε η επιστροφή» — no call without a pick; «Επιστράφηκε» ⇒ «Δήλωση: επιστράφηκε» ONE statement ⇒ the credit note’s 131 with «Εκδόθηκε»', async () => {
		const ecr = { kind: 'WEBECR', id: id(0xf1), name: 'Τερματικό ρεσεψιόν', provider: 'webecr' };
		const uncertain = runView({
			phase: 'UNCERTAIN',
			outcome: 'UNCERTAIN',
			place: ecr,
			cancellable: false,
			expiresAt: null,
			awaitsDecision: true
		});
		const { calls } = open({
			runs: [ok(uncertain)],
			decisions: [
				ok(runView({ phase: 'APPROVED', place: ecr, documentId: CREDIT, cancellable: false }))
			]
		});
		await ready();
		expect(text('till-sale-fail-title')).toBe('Δεν ξέρουμε αν έγινε η επιστροφή');
		expect(text('till-sale-fail-notice')).toBe(
			'Μην επιστρέψετε ξανά. Το τερματικό «Τερματικό ρεσεψιόν» δεν δέχεται νέα χρέωση ή επιστροφή μέχρι τη δήλωση. Η δήλωση ελέγχεται μετά με τον πάροχο.'
		);
		await fireEvent.click(screen.getByTestId('till-sale-fail-declare'));
		expect(text('till-sale-fail-choose')).toBe('Διαλέξτε τι έδειξε το τερματικό.');
		expect(writes(calls)).toEqual([]);
		await fireEvent.click(screen.getByRole('radio', { name: /^Επιστράφηκε/u }));
		expect(text('till-sale-fail-declare')).toBe('Δήλωση: επιστράφηκε');
		await fireEvent.click(screen.getByTestId('till-sale-fail-declare'));
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(CREDIT_131, {
				replaceState: true,
				state: { tillCreditIssued: { documentId: CREDIT } }
			})
		);
		const decision = writes(calls).filter((call) => call.path === DECISION_PATH);
		expect(decision).toHaveLength(1);
		expect(decision[0].body).toEqual({ decision: 'approve' });
	});

	it('🔴 D-W64-4C: the address names the original the server names — another one moves the page to its own address, in place', async () => {
		open({ documentId: OTHER });
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`${ORIGINAL_131}/refund/${ATTEMPT}`, { replaceState: true })
		);
	});

	it('D-W64-42 · D-W64-4D (negative): a sale at a refund’s address, a payment not there (404) — back to the document’s 131, nothing drawn of it', async () => {
		open({ runs: [ok(runView({ kind: 'SALE', refund: null, cartId: id(0xd1) }))] });
		await waitFor(() => expect(goto).toHaveBeenCalledWith(ORIGINAL_131, { replaceState: true }));
		expect(screen.queryByTestId('till-sale-run-title')).toBeNull();
		cleanup();
		vi.mocked(goto).mockClear();
		open({ runs: [refused(404, 'Not found')] });
		await waitFor(() => expect(goto).toHaveBeenCalledWith(ORIGINAL_131, { replaceState: true }));
	});

	it('🔴 w64-w4d D-W64-4H (`w64-live/s4/after/w4-c-busy-open-402.png`): a refund the application runs on its named station — «Η επιστροφή περιμένει στη Viva», «Επιστροφή στην κάρτα · Ταμείο ιατρείου · Viva», never «Στην εφαρμογή»', async () => {
		open({
			runs: [
				ok(
					runView({
						phase: 'AT_PROVIDER',
						place: { kind: 'THIS_DEVICE', id: id(0xe9), name: 'Ταμείο ιατρείου', provider: 'viva' },
						cancellable: false,
						expiresAt: '2026-12-06T13:14:05.000Z'
					})
				)
			]
		});
		await ready();
		expect(screen.getByTestId('till-refund')).toHaveAttribute('data-state', 'away');
		expect(text('till-sale-run-title')).toBe('Η επιστροφή περιμένει στη Viva');
		expect(text('till-sale-run-where')).toBe('Επιστροφή στην κάρτα · Ταμείο ιατρείου · Viva');
	});

	/**
	 * 🔴 w64-w4e W-F2 (D-W62-CD, `w64-live/s4/after/w4-*`): with a real name the sentences read «Στάλθηκε στη συσκευή
	 * «Ταμείο ιατρείου»», never «Στάλθηκε στο Ταμείο ιατρείου» — 113’s words; «{συσκευή} · {πάροχος}» stays.
	 */
	it('🔴 w64-w4e W-F2: «Στάλθηκε στη συσκευή «Ταμείο ιατρείου»», «Αποστολή στη συσκευή «Ταμείο ιατρείου»», «Το πιστωτικό τυπώνεται στη συσκευή «Ταμείο ιατρείου», …»', async () => {
		const place = { kind: 'TARGET_DEVICE', id: SUNMI, name: 'Ταμείο ιατρείου', provider: 'viva' };
		open({ runs: [ok(runView({ place }))] });
		await ready();
		expect(text('till-sale-run-title')).toBe('Στάλθηκε στη συσκευή «Ταμείο ιατρείου»');
		expect(
			within(screen.getByTestId('till-sale-run-steps')).getByText(
				'Αποστολή στη συσκευή «Ταμείο ιατρείου»'
			)
		).toBeInTheDocument();
		expect(text('till-sale-run-delivery')).toBe(
			'Το πιστωτικό τυπώνεται στη συσκευή «Ταμείο ιατρείου», μόλις γίνει η επιστροφή.'
		);
		expect(text('till-sale-run-where')).toBe('Επιστροφή στην κάρτα · Ταμείο ιατρείου · Viva');
		expect(text('till-refund')).not.toMatch(/(?:στο|Το) Ταμείο ιατρείου/u);
	});

	it('🔴 U-65.6 (negative): a planted script in a name of the answer is text — no element of it', async () => {
		open({ runs: [ok(runView({ customerName: '<img src=x onerror=alert(1)>' }))] });
		await ready();
		expect(text('till-sale-run-summary')).toBe(
			'Ακυρώνει την ΑΠΥ-Α 129 · <img src=x onerror=alert(1)>'
		);
		expect(screen.getByTestId('till-refund').querySelector('img')).toBeNull();
	});

	// 🔴 D-W64-4A (table) · U-324 · U-245.7: Β (the till alone) and Γ (both) — the page and its writes; Δ (the till ended) —
	// the refund that runs reads as it is, nothing written (no «Ακύρωση», no «Μετρητά αντί για κάρτα», no «Δοκιμάστε ξανά»).
	// Α (no till) never reaches it: the frame's gate (`DD/ui/frame`).
	// Rewritten by w64-w4e W-F2 (D-W62-CD): a device / terminal inside a sentence is «στη συσκευή «…»» / «του τερματικού «…»».
	it.each([
		['Β (the till alone)', 'payments', 'ACTIVE', true],
		['Γ (both)', 'doctor', 'ACTIVE', true],
		['Δ (the till ended)', 'doctor', 'EXPIRED', false]
	] as const)('🔴 D-W64-4A (table) · %s', async (_name, kind, till, writes_) => {
		open({ kind, till });
		await ready();
		expect(text('till-sale-run-title')).toBe('Στάλθηκε στη συσκευή «Sunmi V3H»');
		expect(screen.queryByTestId('till-sale-run-cancel') !== null).toBe(writes_);
		cleanup();
		open({ kind, till, runs: [ok(runView(DECLINED))] });
		await ready();
		expect(screen.queryByTestId('till-sale-fail-cash') !== null).toBe(writes_);
		expect(screen.queryByTestId('till-sale-fail-again') !== null).toBe(writes_);
		expect(screen.getByTestId('till-sale-fail-to-cart')).toHaveAttribute('href', ORIGINAL_131);
	});
});
