import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import {
	DOCUMENT,
	DOCUMENT_PATH,
	OFFICE,
	at,
	id,
	issuedView,
	ok,
	refused,
	type Reply
} from '$modules/till/ui/done/page/done.sample';
import type { TillFixStep } from '../types';
import Harness from './fix.harness.svelte';

/*
 * Wave 6.4 · screen 134 «Διόρθωση απορριφθέντος» (card w64-w5; D-W64-51 … 5C, U-245.7, U-324): the page with the server
 * stubbed at `fetch` — the refused document's 131 read (`w64-b5` §7: `rejection`, `pageActions`), the series' next number,
 * the five writes, the registry of a stored business. «now» 15:10 Athens on Sunday 6 December 2026 (a pinned scenario, a
 * pinned clock). Made-up names, ids tied to nobody; no provider and no registry is reached.
 */

const NOW = Date.parse(at('15:10'));
const TRADER = id(0x7a);
const OTHER_TRADER = id(0x7b);
const RECEIPT = id(0x7c);
const NEXT_PATH = `${DOCUMENT_PATH}/next-series-number`;
const RESTORE_PATH = `${DOCUMENT_PATH}/actions/restore-transmission`;
const DATE_PATH = `${DOCUMENT_PATH}/issue-date`;
const NUMBER_PATH = `${DOCUMENT_PATH}/series-number`;
const COUNTERPART_PATH = `${DOCUMENT_PATH}/counterpart`;
const CANCEL_PATH = `${DOCUMENT_PATH}/actions/cancel`;
const TRADERS = '/erp-trader/traders';
const LIST_PATH = '/erp-financial-document/documents';
const OFFICES = [
	{ id: OFFICE, title: 'Κηφισίας 120', town: '115 26 Αθήνα', address: 'Κηφισίας 120' }
];
const DOC_131 = `/doctor/till-documents/${DOCUMENT}`;

/** ΑΠΥ-Α 129 of 90,00 € paid by card on «iPhone 15», refused: the card payment the AADE did not find (`w64-b5` §7). */
function rejectedView(
	rejection: Record<string, unknown> = {},
	change: Record<string, unknown> = {}
) {
	return issuedView({
		status: 'FAILED_TERMINAL',
		customerName: 'Ελένη Σταύρου',
		paidWith: {
			method: 'pos',
			place: { kind: 'TARGET_DEVICE', name: 'iPhone 15', provider: 'viva' }
		},
		transmission: {
			state: 'REJECTED',
			mark: null,
			qrUrl: null,
			rejectionReason: 'CARD_PAYMENT_MISSING'
		},
		documentSeries: { myDataType: '11.2' },
		pageActions: ['CORRECT'],
		rejection: {
			reason: 'CARD_PAYMENT_NOT_FOUND',
			suggestedAction: 'RESTORE_TRANSMISSION',
			actions: ['RESTORE_TRANSMISSION', 'ISSUE_DATE', 'SERIES_NUMBER'],
			cancel: { cardPaidInCents: 9000 },
			...rejection
		},
		corrections: [],
		pollIntervalMs: null,
		...change
	});
}

/** ΤΠΥ-Α 13 of 240,00 € to «Γυμναστήριο Κίνηση Ο.Ε.», refused for its customer — an invoice of a stored business. */
function invoiceView(rejection: Record<string, unknown> = {}) {
	return rejectedView(
		{
			reason: 'CUSTOMER_DETAILS',
			suggestedAction: 'COUNTERPART',
			actions: ['COUNTERPART', 'RESTORE_TRANSMISSION', 'ISSUE_DATE', 'SERIES_NUMBER'],
			cancel: null,
			...rejection
		},
		{
			amountInCents: 24000,
			series: { name: 'Τιμολόγια', abbreviation: 'ΤΠΥ-Α', number: 13 },
			documentSeries: { myDataType: '2.1' },
			customerName: 'Γυμναστήριο Κίνηση Ο.Ε.',
			paidWith: { method: 'deposit', place: null },
			customer: { kind: 'TRADER', name: 'Γυμναστήριο Κίνηση Ο.Ε.', traderId: TRADER },
			trader: { name: 'Γυμναστήριο Κίνηση Ο.Ε.', taxNumber: '800418841', taxOffice: null }
		}
	);
}

type Call = { method: string; path: string; body: unknown };

function serve({
	document = ok(rejectedView()),
	next = ok({ nextNumber: 130, busy: null }),
	writes = [],
	check = ok({ outcome: 'SAME', provider: 'GSIS', checkedAt: at('15:10') }),
	businesses = ok({ items: [], total: 0 })
}: {
	document?: Reply;
	next?: Reply;
	writes?: Reply[];
	check?: Reply;
	businesses?: Reply;
} = {}) {
	const calls: Call[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(String(input));
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const method = init?.method ?? 'GET';
			const body = init?.body ? JSON.parse(String(init.body)) : undefined;
			calls.push({ method, path, body });
			let reply: Reply = refused(404, 'EC404');
			if (path === DOCUMENT_PATH && method === 'GET') reply = document;
			else if (path === NEXT_PATH && method === 'GET') reply = next;
			else if (
				[RESTORE_PATH, DATE_PATH, NUMBER_PATH, COUNTERPART_PATH, CANCEL_PATH].includes(path) &&
				method !== 'GET'
			) {
				reply = writes.shift() ?? ok({ id: DOCUMENT });
			} else if (path === `${TRADERS}/${TRADER}/registry-check`) reply = check;
			else if (path === `${TRADERS}/${TRADER}/registry-apply`) {
				reply = ok({ id: TRADER, name: 'Γυμναστήριο Κίνηση Ο.Ε.' });
			} else if (path === TRADERS && method === 'GET') reply = businesses;
			else if (path === LIST_PATH && method === 'GET') {
				reply = ok({ items: [], total: 0, nextCursor: null, summary: null, days: [] });
			}
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
	return calls;
}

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
		step?: TillFixStep;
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
	const standing = new DoctorStanding({
		facts: () => ({
			kind: options.kind ?? 'doctor',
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
			documentId: DOCUMENT,
			step: options.step ?? 'fix',
			offices: OFFICES
		}
	});
	return { calls, messages: () => show.mock.calls.map(([entry]) => entry.message) };
}

const ready = () =>
	waitFor(() => expect(screen.getByTestId('till-fix')).toHaveAttribute('data-view', 'ready'), {
		timeout: 2000
	});
const text = (testId: string) =>
	(screen.getByTestId(testId).textContent ?? '').replace(/\s+/gu, ' ').trim();
const writes = (calls: Call[]) => calls.filter((call) => call.method !== 'GET');
const rows = () =>
	within(screen.getByTestId('till-fix-rows'))
		.getAllByRole('button')
		.map((row) => (row.textContent ?? '').replace(/\s+/gu, ' ').trim());
const fixedTo = (tillFixed: Record<string, unknown>) =>
	expect(vi.mocked(goto)).toHaveBeenCalledWith(DOC_131, {
		replaceState: true,
		state: { tillFixed: { documentId: DOCUMENT, ...tillFixed } }
	});

beforeEach(() => {
	vi.useFakeTimers({ now: NOW, shouldAdvanceTime: true });
	vi.mocked(goto).mockClear();
});

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	vi.useRealTimers();
});

describe('🔴 screen 134 «Διόρθωση απορριφθέντος» (wave 6.4, card w64-w5; D-W64-51 … 5C)', () => {
	it('D-W64-51 · D-W64-5A (`f34=125`, `m-card.png`): below 1128 alone — the reason in plain words, the card, «Ξανά αποστολή» «Προτείνεται» first, the next free number named, the cancel last; two reads, no write', async () => {
		const { calls } = open();
		await ready();
		expect(text('till-fix-eyebrow')).toBe('Απόδειξη παροχής υπηρεσιών · ΑΠΥ-Α 129');
		expect(text('till-fix-title')).toBe('Διόρθωση');
		expect(text('till-fix-reason')).toBe(
			'Δεν βρήκε την πληρωμή με κάρτα Η ΑΑΔΕ δεν βρήκε την πληρωμή με κάρτα που γράφει η απόδειξη. Συνήθως ο πάροχος της κάρτας τη δηλώνει λίγο αργότερα· στείλτε την ξανά σε λίγα λεπτά.'
		);
		expect(text('till-fix-code')).toBe('ΑΠΥ-Α 129 · Κυριακή 6 Δεκεμβρίου, 15:08');
		expect(text('till-fix-line')).toBe('Κάρτα · Viva · iPhone 15 · Ελένη Σταύρου');
		await waitFor(() =>
			expect(rows()).toEqual([
				'Ξανά αποστολή Προτείνεται Στέλνεται όπως είναι. Για ό,τι διορθώθηκε αλλού, π.χ. ο πάροχος δήλωσε την πληρωμή.',
				'Αλλαγή ημερομηνίας Μόνο προς τα πίσω, έως σήμερα.',
				'Αλλαγή αριθμού Παίρνει τον επόμενο ελεύθερο της σειράς: ΑΠΥ-Α 130.'
			])
		);
		expect(text('till-fix-foot')).toBe(
			'Μετά τη διόρθωση η απόδειξη στέλνεται ξανά μόνη της στην ΑΑΔΕ. Η πληρωμή μένει όπως είναι.'
		);
		expect(text('till-fix-cancel-open')).toBe('Ακύρωση της απόδειξης');
		expect(screen.getByTestId('till-fix-back')).toHaveAttribute('href', DOC_131);
		expect(screen.queryByTestId('till-document-list')).toBeNull();
		expect(writes(calls)).toEqual([]);
		expect(calls.map((call) => call.path).sort()).toEqual([DOCUMENT_PATH, NEXT_PATH].sort());
	});

	it('D-W64-5A: from 1128 the list of 130 beside it, 96’s pills over both', async () => {
		open({ wide: true });
		await ready();
		expect(screen.getByTestId('till-document-pills')).toBeInTheDocument();
		expect(screen.getByTestId('till-document-list')).toBeInTheDocument();
	});

	it('D-W64-51 · D-W64-53 · D-W64-54: «Ξανά αποστολή» — ONE write at once (no window, a second press none) with the till’s reason, then its 131 in place with «Διορθώθηκε»', async () => {
		const { calls } = open();
		await ready();
		const row = screen.getByTestId('till-fix-row-restore');
		await fireEvent.click(row);
		await fireEvent.click(row);
		await waitFor(() => fixedTo({ correction: 'restore' }));
		expect(writes(calls)).toEqual([
			{ method: 'POST', path: RESTORE_PATH, body: { reason: 'Ξανά αποστολή' } }
		]);
	});

	it('D-W64-52 · D-W64-59: «Αλλαγή ημερομηνίας» — its window opens on the day of the payment; a day ahead of the server’s today is refused here, nothing sent; a day back is ONE write as an instant with «Αλλαγή ημερομηνίας σε 13/11/2026»', async () => {
		const { calls } = open();
		await ready();
		await fireEvent.click(screen.getByTestId('till-fix-row-issue-date'));
		const dialog = await screen.findByTestId('till-fix-date');
		expect(text('till-fix-date-lead')).toBe('ΑΠΥ-Α 129 · σήμερα γράφει Κυριακή 6 Δεκεμβρίου');
		const field = within(dialog).getByLabelText('Ημερομηνία έκδοσης') as HTMLInputElement;
		expect(field.value).toBe('2026-12-06');
		await fireEvent.input(field, { target: { value: '2026-12-07' } });
		await fireEvent.click(screen.getByTestId('till-fix-date-confirm'));
		expect(dialog.textContent).toContain('Μόνο προς τα πίσω, έως σήμερα.');
		expect(writes(calls)).toEqual([]);
		await fireEvent.input(field, { target: { value: '2026-11-13' } });
		await fireEvent.click(screen.getByTestId('till-fix-date-confirm'));
		await waitFor(() => fixedTo({ correction: 'issue-date' }));
		expect(writes(calls)).toEqual([
			{
				method: 'PATCH',
				path: DATE_PATH,
				body: { issueDate: '2026-11-13T13:08:00.000Z', reason: 'Αλλαγή ημερομηνίας σε 13/11/2026' }
			}
		]);
	});

	it('D-W64-51: «Αλλαγή αριθμού» — «Σειρά / Τώρα / Νέος αριθμός» from the server, ONE write of the number seen, 131 knows the old one', async () => {
		const { calls } = open();
		await ready();
		await fireEvent.click(screen.getByTestId('till-fix-row-series-number'));
		await screen.findByTestId('till-fix-number');
		expect(text('till-fix-number-rows')).toBe(
			'Σειρά Απόδειξη παροχής υπηρεσιών · ΑΠΥ-Α Τώρα ΑΠΥ-Α 129 Νέος αριθμός ΑΠΥ-Α 130'
		);
		await fireEvent.click(screen.getByTestId('till-fix-number-confirm'));
		await waitFor(() => fixedTo({ correction: 'series-number', from: 'ΑΠΥ-Α 129' }));
		expect(writes(calls)).toEqual([
			{
				method: 'PATCH',
				path: NUMBER_PATH,
				body: { number: 130, reason: 'Αλλαγή αριθμού σε ΑΠΥ-Α 130' }
			}
		]);
	});

	it('D-W64-51 (negative): a series a card payment holds — its words, «Αλλαγή και αποστολή» refused, nothing sent', async () => {
		const { calls } = open({
			next: ok({
				nextNumber: 130,
				busy: {
					pendingDocumentId: id(0x99),
					abbreviation: 'ΑΠΥ-Α',
					number: 130,
					stationId: null,
					since: at('15:00')
				}
			})
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-fix-row-series-number'));
		await screen.findByTestId('till-fix-number-busy');
		expect(screen.getByTestId('till-fix-number-confirm')).toBeDisabled();
		expect(writes(calls)).toEqual([]);
	});

	it('D-W64-51 · D-W64-52 (`q34=cust`, `m-cust-sheet.png`): an invoice — «Αλλαγή πελάτη» first; «Ενημέρωση από το μητρώο της ΑΑΔΕ» asks the registry, the same ⇒ ONE correction with the business’s id ALONE', async () => {
		const { calls } = open({ document: ok(invoiceView()) });
		await ready();
		expect(rows()[0]).toMatch(/^Αλλαγή πελάτη Προτείνεται/u);
		expect(screen.queryByTestId('till-fix-cancel-open')).toBeNull();
		await fireEvent.click(screen.getByTestId('till-fix-row-counterpart'));
		await screen.findByTestId('till-fix-customer');
		expect(text('till-fix-customer-lead')).toBe('Γυμναστήριο Κίνηση Ο.Ε. · ΑΦΜ 800418841');
		await fireEvent.click(screen.getByTestId('till-fix-customer-confirm'));
		await waitFor(() => fixedTo({ correction: 'counterpart', registry: true }));
		expect(writes(calls)).toEqual([
			{ method: 'POST', path: `${TRADERS}/${TRADER}/registry-check`, body: {} },
			{
				method: 'PATCH',
				path: COUNTERPART_PATH,
				body: { counterpart: { id: TRADER }, reason: 'Ενημέρωση πελάτη από το μητρώο' }
			}
		]);
	});

	it('D-W64-52: the registry changed — its receipt written to the business first, then the correction; not found — the till’s words, nothing corrected', async () => {
		const changed = open({
			document: ok(invoiceView()),
			check: ok({
				outcome: 'CHANGED',
				provider: 'GSIS',
				checkedAt: at('15:10'),
				receiptId: RECEIPT
			})
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-fix-row-counterpart'));
		await fireEvent.click(await screen.findByTestId('till-fix-customer-confirm'));
		await waitFor(() => fixedTo({ correction: 'counterpart', registry: true }));
		expect(writes(changed.calls).map((call) => [call.path, call.body])).toEqual([
			[`${TRADERS}/${TRADER}/registry-check`, {}],
			[`${TRADERS}/${TRADER}/registry-apply`, { receiptId: RECEIPT }],
			[COUNTERPART_PATH, { counterpart: { id: TRADER }, reason: 'Ενημέρωση πελάτη από το μητρώο' }]
		]);
		cleanup();
		vi.mocked(goto).mockClear();
		const missing = open({
			document: ok(invoiceView()),
			check: ok({ outcome: 'NOT_FOUND', provider: 'GSIS', checkedAt: at('15:10') })
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-fix-row-counterpart'));
		await fireEvent.click(await screen.findByTestId('till-fix-customer-confirm'));
		await waitFor(() =>
			expect(missing.messages()).toEqual([
				'Ο ΑΦΜ δεν βρέθηκε στο μητρώο. Δεν άλλαξε τίποτα· διαλέξτε άλλον πελάτη.'
			])
		);
		expect(writes(missing.calls).map((call) => call.path)).toEqual([
			`${TRADERS}/${TRADER}/registry-check`
		]);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('D-W64-51 · U-102: «Άλλος πελάτης» ⇒ «Επιλογή πελάτη» opens its page one step on — nothing written', async () => {
		const { calls } = open({ document: ok(invoiceView()) });
		await ready();
		await fireEvent.click(screen.getByTestId('till-fix-row-counterpart'));
		const choices = await screen.findByTestId('till-fix-customer-choices');
		await fireEvent.click(within(choices).getByRole('radio', { name: /Άλλος πελάτης/u }));
		expect(text('till-fix-customer-confirm')).toBe('Επιλογή πελάτη');
		await fireEvent.click(screen.getByTestId('till-fix-customer-confirm'));
		expect(vi.mocked(goto)).toHaveBeenCalledWith(`${DOC_131}/fix/customer`, {
			state: { tillFix: { depth: 2 } }
		});
		expect(writes(calls)).toEqual([]);
	});

	it('D-W64-51 (`Άλλος πελάτης`): the doctor’s businesses, the invoice’s own chosen — a press is ONE correction «Αλλαγή πελάτη σε {όνομα}»', async () => {
		const { calls } = open({
			step: 'customer',
			document: ok(invoiceView()),
			businesses: ok({
				items: [
					{
						id: TRADER,
						name: 'Γυμναστήριο Κίνηση Ο.Ε.',
						taxNumberMasked: '•••••8841',
						country: 'GR',
						type: 'customer'
					},
					{
						id: OTHER_TRADER,
						name: 'Φαρμακευτική Αττικής Α.Ε.',
						taxNumberMasked: '•••••0152',
						country: 'GR',
						type: 'customer'
					}
				],
				total: 2
			})
		});
		const rowOther = await screen.findByTestId(
			`till-fix-other-business-${OTHER_TRADER}`,
			{},
			{ timeout: 2000 }
		);
		expect(screen.getByTestId(`till-fix-other-business-${TRADER}`)).toHaveAttribute(
			'aria-checked',
			'true'
		);
		expect(screen.getByTestId('till-fix-other-new')).toHaveAttribute(
			'href',
			`${DOC_131}/fix/customer/new`
		);
		await fireEvent.click(rowOther);
		await waitFor(() => fixedTo({ correction: 'counterpart', registry: false }));
		expect(writes(calls)).toEqual([
			{
				method: 'PATCH',
				path: COUNTERPART_PATH,
				body: {
					counterpart: { id: OTHER_TRADER },
					reason: 'Αλλαγή πελάτη σε Φαρμακευτική Αττικής Α.Ε.'
				}
			}
		]);
	});

	it('D-W64-51 (negative): «Άλλος πελάτης» of a document the server offers no «Αλλαγή πελάτη» for (a receipt) — back to its 131, nothing read of the businesses', async () => {
		const { calls } = open({ step: 'customer' });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(DOC_131, { replaceState: true })
		);
		expect(calls.some((call) => call.path === TRADERS)).toBe(false);
	});

	it('D-W64-55 · U-255: «Ακύρωση της απόδειξης» — its window with «Πληρώθηκε 90,00 € με κάρτα»; no reason ⇒ «Γράψτε σε λίγες λέξεις γιατί.» and nothing sent; with one ⇒ ONE cancel, its 131 in place (no «Διορθώθηκε»), «Η ΑΠΥ-Α 129 ακυρώθηκε»', async () => {
		const { calls, messages } = open();
		await ready();
		await fireEvent.click(screen.getByTestId('till-fix-cancel-open'));
		const dialog = await screen.findByTestId('till-fix-cancel');
		expect(dialog.textContent).toContain('Ακύρωση της ΑΠΥ-Α 129;');
		expect(text('till-fix-cancel-paid')).toMatch(
			/^Πληρώθηκε 90,00 € με κάρτα Η ακύρωση δεν επιστρέφει τα χρήματα\./u
		);
		await fireEvent.click(screen.getByTestId('till-fix-cancel-confirm'));
		expect(dialog.textContent).toContain('Γράψτε σε λίγες λέξεις γιατί.');
		expect(writes(calls)).toEqual([]);
		const field = within(dialog).getByLabelText('Γιατί ακυρώνεται');
		await fireEvent.input(field, { target: { value: '  Κόπηκε κατά λάθος ' } });
		await fireEvent.click(screen.getByTestId('till-fix-cancel-confirm'));
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(DOC_131, { replaceState: true })
		);
		expect(writes(calls)).toEqual([
			{ method: 'POST', path: CANCEL_PATH, body: { reason: 'Κόπηκε κατά λάθος' } }
		]);
		expect(messages()).toEqual(['Η ΑΠΥ-Α 129 ακυρώθηκε']);
	});

	it('D-W64-56: refused WITH a MARK — the reason alone, no correction, no cancel', async () => {
		const { calls } = open({
			document: ok(
				rejectedView({ suggestedAction: null, actions: [], cancel: null }, { pageActions: [] })
			)
		});
		await ready();
		expect(text('till-fix-reason')).toMatch(/^Δεν βρήκε την πληρωμή με κάρτα/u);
		expect(screen.queryByTestId('till-fix-rows')).toBeNull();
		expect(screen.queryByTestId('till-fix-cancel-open')).toBeNull();
		expect(calls.map((call) => call.path)).toEqual([DOCUMENT_PATH]);
	});

	it('🔴 w64-w5c · D-W64-5D (live: Γ ΑΠΥ-Δ 5): refused WITH a MARK — the reason’s title, then «Η απόδειξη έχει ήδη MARK {mark} από την ΑΑΔΕ, …»; never «στείλτε την ξανά»', async () => {
		open({
			document: ok(
				rejectedView(
					{ suggestedAction: null, actions: [], cancel: null },
					{ pageActions: [], signing: { uid: 'u-1', mark: '400000000134505' } }
				)
			)
		});
		await ready();
		expect(text('till-fix-reason')).toMatch(/^Δεν βρήκε την πληρωμή με κάρτα/u);
		expect(text('till-fix-reason')).toContain(
			"Η απόδειξη έχει ήδη MARK 400000000134505 από την ΑΑΔΕ, γι' αυτό δεν διορθώνεται ούτε ξαναστέλνεται από εδώ."
		);
		expect(text('till-fix-reason')).not.toMatch(/στείλτε|σε λίγα λεπτά/u);
		expect(screen.queryByTestId('till-fix-rows')).toBeNull();
		expect(screen.queryByTestId('till-fix-cancel-open')).toBeNull();
	});

	it('D-W64-51 (negative): another change first (409) — the till’s words, the window closed, the page read again; no move', async () => {
		const { calls, messages } = open({ writes: [refused(409, 'ERP: changed')] });
		await ready();
		await fireEvent.click(screen.getByTestId('till-fix-row-series-number'));
		await fireEvent.click(await screen.findByTestId('till-fix-number-confirm'));
		await waitFor(() => expect(messages()).toHaveLength(1));
		expect(messages()[0]).not.toContain('ERP');
		await waitFor(() =>
			expect(calls.filter((call) => call.path === DOCUMENT_PATH).length).toBeGreaterThan(1)
		);
		expect(screen.queryByTestId('till-fix-number-confirm')).toBeNull();
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('D-W64-5B (table, U-324): Β (the till alone) corrects as Γ — «Ιδιώτης»; Δ (an ended licence) reads nothing and goes back to its 131; a document no longer refused goes back too', async () => {
		const till = open({
			kind: 'payments',
			document: ok(rejectedView({}, { customerName: null }))
		});
		await ready();
		expect(text('till-fix-line')).toBe('Κάρτα · Viva · iPhone 15 · Ιδιώτης');
		expect(writes(till.calls)).toEqual([]);
		cleanup();
		const ended = open({ till: 'EXPIRED' });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(DOC_131, { replaceState: true })
		);
		expect(ended.calls).toEqual([]);
		cleanup();
		vi.mocked(goto).mockClear();
		open({ document: ok(issuedView()) });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(DOC_131, { replaceState: true })
		);
	});

	it('D-W64-51 · U-65.6 (negative): a category off the list and the provider’s text never show; a customer’s name with markup stays words', async () => {
		open({
			document: ok(
				rejectedView(
					{ reason: 'Λείπει ο Τ.Κ.', suggestedAction: 'COUNTERPART' },
					{ customerName: '<img src=x onerror=alert(1)>' }
				)
			)
		});
		await ready();
		const page = screen.getByTestId('till-fix');
		expect(page.textContent).not.toContain('Τ.Κ.');
		expect(page.textContent).not.toContain('Λόγια του παρόχου');
		expect(text('till-fix-reason')).toMatch(/^Δεν τη δέχτηκε η ΑΑΔΕ/u);
		expect(page.querySelector('img, script')).toBeNull();
		expect(text('till-fix-line')).toContain('<img src=x onerror=alert(1)>');
		// The suggestion the server does not take now is none — no «Προτείνεται».
		expect(screen.queryByTestId('till-fix-suggested')).toBeNull();
	});
});
