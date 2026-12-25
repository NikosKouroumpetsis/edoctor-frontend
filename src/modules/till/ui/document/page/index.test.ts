import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { page as appPage } from '$app/state';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { writeTillStation } from '$shared/storage/till-station-storage';
import { ToastState } from '$shared/ui/molecules/toast';
import { recallTillDocuments } from '$modules/till/ui/documents';
import {
	BROWSER,
	DOCUMENT,
	DOCUMENT_PATH,
	JOB,
	MOBILE,
	OFFICE,
	at,
	id,
	issuedView,
	ok,
	refused,
	type Reply
} from '$modules/till/ui/done/page/done.sample';
import Harness from './document.harness.svelte';

/*
 * Wave 6.4 · screen 131 «Το παραστατικό» (card w64-w2; D-W64-21 … 2L, U-245.7, U-324): the page of a document with the
 * server stubbed at `fetch` — the same read as 115 (`w64-b2` §6) with what 131 adds, the list of 130 beside it from 1128,
 * the PDF. «now» 15:10 Athens on Sunday 6 December 2026 (115's samples: a pinned scenario, a pinned clock). Made-up names,
 * ids tied to nobody, a masked mobile; no SMS, email or provider is ever reached (U-294.2).
 */

const NOW = Date.parse(at('15:10'));
const LIST_PATH = '/erp-financial-document/documents';
const PDF_PATH = `/erp-print-station/documents/${DOCUMENT}/receipt`;
const OFFICES = [
	{ id: OFFICE, title: 'Κηφισίας 120', town: '115 26 Αθήνα', address: 'Κηφισίας 120' }
];
const PATIENT = id(0xa1);
const APPOINTMENT = id(0xa2);
const CREDIT = id(0xc3);
const CART = id(0xa4);
const ATTEMPT = id(0xa3);
const STATION = id(0xe2);

/** ΑΠΥ-Α 129 of 90,00 € of «Σοφία Ρήγα» (Γ: both licences) as the server answers 131 — `w64-b2` §6 «Γ», synthetic. */
function pageView(change: Record<string, unknown> = {}) {
	return issuedView({
		customerName: 'Σοφία Ρήγα',
		status: 'COMPLETED',
		createdAt: at('15:08'),
		documentSeries: { abbreviation: 'ΑΠΥ-Α', myDataType: '11.2' },
		pageActions: ['SEND_AGAIN', 'DOWNLOAD_PDF', 'ISSUE_CREDIT', 'CORRECT'],
		creditedBy: null,
		creditOf: null,
		cardInProgress: null,
		issuedFrom: { stationId: STATION, stationName: 'Sunmi V3H' },
		deliveries: [
			{
				method: 'SMS',
				status: 'DONE',
				at: at('15:09'),
				recipientMasked: MOBILE,
				stationName: null,
				printerName: null,
				isCopy: false,
				failureReason: null
			},
			{
				method: 'PRINT',
				status: 'DONE',
				at: at('15:08'),
				recipientMasked: null,
				stationName: 'Sunmi V3H',
				printerName: 'Θερμικός',
				isCopy: false,
				failureReason: null
			}
		],
		history: [
			{ kind: 'ISSUED', at: at('15:08') },
			{ kind: 'TRANSMITTED', at: at('15:08') },
			{ kind: 'SENT_BY_SMS', at: at('15:09') }
		],
		customer: {
			kind: 'PATIENT',
			name: 'Σοφία Ρήγα',
			patient: { patientId: PATIENT, patientKind: 'ACCOUNT', relativeId: null },
			traderId: null
		},
		appointment: { id: APPOINTMENT },
		items: [
			{
				description: 'Επίσκεψη',
				quantity: 1,
				selectedPriceInCents: 9000,
				vatRate: 0,
				vatExemption: 7,
				totalAmountInCents: 9000
			}
		],
		netAmountInCents: 9000,
		vatAmountInCents: 0,
		totalAmountInCents: 9000,
		payments: [{ paymentMethod: 'cash', amountInCents: 9000, cashGivenInCents: 10_000 }],
		...change
	});
}

/** One row of 130's list as the contract answers it (`ErpFinancialDocumentListItemView`), the open one among them. */
const row = (n: number, documentId = id(n)) => ({
	id: documentId,
	officeId: OFFICE,
	issueDate: at('15:08'),
	status: 'COMPLETED',
	transmissionStatus: 'CONFIRMED',
	transmissionStep: 'NONE',
	needsAttention: false,
	needsAttentionReason: null,
	netAmountInCents: 9000,
	vatAmountInCents: 0,
	totalAmountInCents: 9000,
	delayedProcessCode: null,
	createdAt: at('15:08'),
	documentSeries: {
		sourceErpDocumentSeriesId: id(900),
		abbreviation: 'ΑΠΥ-Α',
		series: 'Α',
		number: n,
		myDataType: '11.2'
	},
	counterpart: null,
	customer: 'Σοφία Ρήγα',
	kind: 'RECEIPT',
	state: 'TRANSMITTED',
	canceledByCredit: null,
	creditOf: null,
	cancelReason: null,
	deviceName: null,
	mark: null,
	paymentMethod: 'cash',
	appointmentId: null
});
const LIST = {
	items: [row(129, DOCUMENT), row(128)],
	total: 2,
	nextCursor: null,
	summary: { count: 2, takingsInCents: 18_000, creditsInCents: 0, netInCents: 18_000 },
	days: [{ day: '2026-12-06', netInCents: 18_000 }]
};

type Call = { method: string; path: string; search: Record<string, string> };

function serve({ page = ok(pageView()), pdf }: { page?: Reply; pdf?: Response } = {}) {
	const calls: Call[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(String(input));
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const method = init?.method ?? 'GET';
			calls.push({ method, path, search: Object.fromEntries(url.searchParams) });
			if (path === PDF_PATH) {
				return (
					pdf ??
					new Response(new Uint8Array([37, 80, 68, 70]), {
						status: 200,
						headers: { 'Content-Type': 'application/pdf' }
					})
				);
			}
			const reply =
				path === DOCUMENT_PATH && method === 'GET'
					? page
					: path === LIST_PATH && method === 'GET'
						? ok(LIST)
						: refused(404, 'EC404');
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
	return calls;
}

/** The width of the screen: from 1128 the list beside the document (`MediaQuery` reads `matchMedia`). */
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
	options: {
		page?: Reply;
		pdf?: Response;
		kind?: 'doctor' | 'payments';
		till?: 'ACTIVE' | 'EXPIRED';
		wide?: boolean;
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
			documentId: DOCUMENT,
			offices: OFFICES,
			marketplace: kind === 'doctor'
		}
	});
	return { calls, client, messages: () => show.mock.calls.map(([entry]) => entry.message) };
}

const ready = () =>
	waitFor(() => expect(screen.getByTestId('till-document')).toHaveAttribute('data-view', 'ready'), {
		timeout: 2000
	});
const text = (testId: string) =>
	(screen.getByTestId(testId).textContent ?? '').replace(/\s+/gu, ' ').trim();
// `text` reads every space as one (the no-break one before «€» too): an amount is written with a plain space here.
const eur = (words: string) => words;
let downloads: string[] = [];

beforeEach(() => {
	vi.useFakeTimers({ now: NOW, shouldAdvanceTime: true });
	vi.mocked(goto).mockClear();
	downloads = [];
	// jsdom has no `blob:` addresses: the download's link is what is checked (its name), never followed.
	Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() });
	vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
		this: HTMLAnchorElement
	) {
		if (this.download) downloads.push(this.download);
	});
});

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	vi.useRealTimers();
});

describe('🔴 screen 131 «Το παραστατικό» (wave 6.4, card w64-w2; D-W64-21 … 2L)', () => {
	it('🔴 D-W64-2E · D-W64-2L (`131-doc/shots/w-mweb.png`, `w-768.png`): below 1128 the page alone with «‹» — the kind, the number, when; the card with «Δόθηκαν · Ρέστα»; every row; «Τι γράφει»; «Ιστορικό»; reads only, no list', async () => {
		const { calls } = open();
		await ready();
		expect(screen.getByTestId('till-document-back')).toHaveAttribute('href', '/doctor/till');
		expect(screen.queryByTestId('till-documents')).toBeNull();
		expect(text('till-document-eyebrow')).toBe('Απόδειξη παροχής υπηρεσιών');
		expect(text('till-document-title')).toBe('ΑΠΥ-Α 129');
		expect(text('till-document-lead')).toBe('Σήμερα · Κυριακή 6 Δεκεμβρίου 2026, 15:08');
		expect(screen.queryByTestId('till-document-note')).toBeNull();
		expect(text('till-document-amount')).toBe(eur('90,00 €'));
		expect(text('till-document-way')).toBe('Μετρητά');
		expect(text('till-document-summary')).toBe('2 είδη · Σοφία Ρήγα');
		expect(text('till-document-change')).toBe(eur('Δόθηκαν 100,00 € · Ρέστα 10,00 €'));
		expect(screen.getByTestId('till-document-qr')).toBeInTheDocument();
		expect(text('till-document-row-aade')).toBe('ΑΑΔΕ Διαβιβάστηκε MARK 400001924190841');
		expect(
			within(screen.getByTestId('till-document-row-patient'))
				.getAllByTestId('till-document-send')
				.map((send) => send.textContent?.replace(/\s+/gu, ' ').trim())
			// Rewritten by w64-w2b F1 · F2 (`docs.js` `del`): oldest first, «στο».
			// Rewritten by D-W64-2S (card w64-w2e): the job names its printer — the printer is said.
		).toEqual(['Τυπώθηκε στον εκτυπωτή «Θερμικός» 15:08', `SMS στο ${MOBILE} 15:09`]);
		expect(screen.getByTestId('till-document-row-customer-open')).toHaveAttribute(
			'href',
			`/doctor/patients/account/${PATIENT}`
		);
		expect(screen.getByTestId('till-document-row-appointment-open')).toHaveAttribute(
			'href',
			`/doctor/appointments/${APPOINTMENT}`
		);
		expect(text('till-document-row-issued')).toBe(
			'Εκδόθηκε Sunmi V3H · Κηφισίας 120 Σειρά «Απόδειξη παροχής υπηρεσιών»'
		);
		expect(
			within(screen.getByTestId('till-document-lines')).getByTestId('till-document-line')
		).toHaveTextContent('Επίσκεψη');
		expect(text('till-document-total')).toBe(eur('Σύνολο 90,00 €'));
		expect(
			screen
				.getAllByTestId('till-document-history-line')
				.map((line) => line.textContent?.replace(/\s+/gu, ' ').trim())
		).toEqual(['15:08 Εκδόθηκε και διαβιβάστηκε', '15:09 Στάλθηκε με SMS']);
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
		expect(calls.some((call) => call.path === LIST_PATH)).toBe(false);
		expect(window.localStorage.length).toBe(0);
	});

	// Rewritten by D-W64-38 (card w64-w3, screen 132): «Έκδοση πιστωτικού» opens 132 now — the last, quiet link under the
	// buttons; «Διόρθωση» still draws nothing until 134.
	it('🔴 D-W64-22 · D-W64-2F · D-W64-38 (D-118): the buttons ONLY from `pageActions` — «Στείλτε ξανά» and «Λήψη PDF»; «Έκδοση πιστωτικού» the quiet link under them (132); «Διόρθωση» draws nothing until 134', async () => {
		open();
		await ready();
		expect(
			within(screen.getByTestId('till-document-actions'))
				.getAllByRole('button')
				.map((button) => button.textContent?.trim())
		).toEqual(['Στείλτε ξανά', 'Λήψη PDF']);
		expect(screen.getByTestId('till-document-credit-open')).toHaveTextContent('Έκδοση πιστωτικού');
		expect(screen.queryByText('Διόρθωση')).toBeNull();
		cleanup();
		open({ page: ok(pageView({ pageActions: [] })) });
		await ready();
		expect(screen.queryByTestId('till-document-actions')).toBeNull();
	});

	it('🔴 D-W64-22 · D-W62-E8: «Στείλτε ξανά» opens 115’s sheet — «Εκτύπωση», «SMS», «Email»', async () => {
		open();
		await ready();
		await fireEvent.click(screen.getByTestId('till-document-send-again'));
		const dialog = await screen.findByTestId('till-sale-done-again-dialog');
		expect(within(dialog).getByText('Στείλτε ξανά')).toBeInTheDocument();
	});

	it('🔴 D-W64-29 · D-W64-2I: «Λήψη PDF» downloads the server’s PDF of the document in its office — the server’s name, else its own rule; a refusal says the till’s words; a file that is no PDF is never handed over', async () => {
		const { calls } = open({
			pdf: new Response(new Uint8Array([37, 80, 68, 70]), {
				status: 200,
				headers: {
					'Content-Type': 'application/pdf',
					'Content-Disposition':
						'attachment; filename="receipt-129.pdf"; filename*=UTF-8\'\'%CE%91%CE%A0%CE%A5-%CE%91-129.pdf'
				}
			})
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-document-download-pdf'));
		await waitFor(() => expect(downloads).toEqual(['ΑΠΥ-Α-129.pdf']));
		expect(calls.find((call) => call.path === PDF_PATH)).toEqual({
			method: 'GET',
			path: PDF_PATH,
			search: { officeId: OFFICE, format: 'pdf' }
		});
		cleanup();
		downloads = [];
		// Another origin that does not expose the header: the server's own rule.
		open();
		await ready();
		await fireEvent.click(screen.getByTestId('till-document-download-pdf'));
		await waitFor(() => expect(downloads).toEqual(['ΑΠΥ-Α-129.pdf']));
		cleanup();
		downloads = [];
		const refusedPdf = open({
			pdf: new Response(JSON.stringify({ errorCode: 'EC429', errorMessage: 'Too many' }), {
				status: 429
			})
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-document-download-pdf'));
		await waitFor(() => expect(refusedPdf.messages()).toHaveLength(1));
		expect(downloads).toEqual([]);
		cleanup();
		const notPdf = open({
			pdf: new Response('<html>x</html>', { status: 200, headers: { 'Content-Type': 'text/html' } })
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-document-download-pdf'));
		await waitFor(() => expect(notPdf.messages()).toHaveLength(1));
		expect(downloads).toEqual([]);
	});

	it('🔴 D-W64-2E · D-W64-1C (`131-doc/shots/w-1440-full.png`): from 1128 the list of 130 at the left — 96’s pills, the open row ringed — and the document beside it; «Ταμείο» is 96’s', async () => {
		const { calls } = open({ wide: true });
		await ready();
		const list = await screen.findByTestId('till-document-list');
		await waitFor(() => expect(within(list).getAllByTestId('till-documents-row')).toHaveLength(2));
		const open129 = within(list)
			.getAllByTestId('till-documents-row')
			.find((entry) => entry.dataset.id === DOCUMENT);
		expect(open129?.querySelector('a')).toHaveAttribute('aria-current', 'page');
		expect(calls.some((call) => call.path === LIST_PATH)).toBe(true);
		expect(screen.getByTestId('till-document-pill-docs')).toHaveAttribute('aria-selected', 'true');
		await fireEvent.click(screen.getByTestId('till-document-pill-till'));
		expect(goto).toHaveBeenCalledWith('/doctor/till');
	});

	it('🔴 w64-w3e F6 (`131-doc/shots/w-1440-full.png`, `130-docs/shots/w-1440.png`): from 1128 96’s pills where 130 has them — in the middle under the bar, OVER the list and the document, never in the list’s column (it starts with its search); below 1128 none', async () => {
		open({ wide: true });
		await ready();
		const list = await screen.findByTestId('till-document-list');
		const pills = screen.getByRole('tablist');
		const split = screen.getByTestId('till-document-split');
		expect(screen.getByTestId('till-document-pill-docs')).toHaveAttribute('aria-selected', 'true');
		expect(split.contains(pills)).toBe(false);
		expect(within(list).queryByRole('tablist')).toBeNull();
		expect(pills.compareDocumentPosition(split) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(split.parentElement?.contains(pills)).toBe(true);
		// The two columns fill what the bar and the pills leave, each still scrolling on its own.
		expect(split.parentElement).toHaveClass('laptop:flex-col', 'laptop:h-split');
		expect(split).toHaveClass('laptop:flex-1', 'laptop:min-h-0');
		cleanup();
		open();
		await ready();
		expect(screen.queryByRole('tablist')).toBeNull();
	});

	it('🔴 D-W64-2E: «‹» goes back to the list — 96 opens «Παραστατικά» as it was (the page’s memory); opened by a link it replaces itself with 96', async () => {
		const { client } = open();
		await ready();
		await fireEvent.click(screen.getByTestId('till-document-back'));
		expect(goto).toHaveBeenCalledWith('/doctor/till', { replace: true });
		expect(recallTillDocuments(client)?.back).toBe(true);
	});

	it('🔴 D-W64-2E · D-W62-E4 (negative): a document not the doctor’s (404) leaves for the list; a read that failed says «Δοκιμάστε ξανά»', async () => {
		const { client } = open({ page: refused(404, 'EC404') });
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/doctor/till', { replace: true }));
		expect(recallTillDocuments(client)?.back).toBe(true);
		cleanup();
		vi.mocked(goto).mockClear();
		open({ page: refused(500, 'EC500') });
		await waitFor(() =>
			expect(screen.getByTestId('till-document')).toHaveAttribute('data-view', 'failed')
		);
		expect(screen.getByTestId('till-document-error')).toBeInTheDocument();
		expect(goto).not.toHaveBeenCalled();
	});

	it('🔴 w64-w4b D-W64-4F: a credit note whose card refund runs (the server’s `cardInProgress`) — «Επιστροφή με κάρτα σε εξέλιξη» and «Δείτε την επιστροφή» ⇒ 133 of the payment', async () => {
		open({
			page: ok(
				pageView({
					status: 'PAYMENT_PENDING',
					issuedAt: null,
					documentSeries: { abbreviation: 'ΠΣΛ-Α', myDataType: '11.4' },
					series: { name: 'Πιστωτικά', abbreviation: 'ΠΣΛ-Α', number: 4 },
					transmission: { state: 'NOT_ISSUED', mark: null, qrUrl: null, rejectionReason: null },
					pageActions: [],
					sourceCartId: null,
					creditOf: { documentId: CREDIT, abbreviation: 'ΑΠΥ-Α', number: 127 },
					cardInProgress: {
						attemptId: ATTEMPT,
						startedAt: at('15:07'),
						place: { kind: 'TARGET_DEVICE', id: STATION, name: 'Sunmi V3H', provider: 'viva' }
					}
				})
			)
		});
		await ready();
		expect(text('till-document-note')).toContain('Επιστροφή με κάρτα σε εξέλιξη');
		expect(text('till-document-note')).toContain(
			'Στο Sunmi V3H, από τις 15:07. Το πιστωτικό εκδίδεται μόλις γίνει η επιστροφή.'
		);
		const open133 = screen.getByTestId('till-document-note-card-open');
		expect(open133).toHaveTextContent('Δείτε την επιστροφή');
		expect(open133).toHaveAttribute('href', `/doctor/till-documents/${CREDIT}/refund/${ATTEMPT}`);
	});

	// 🔴 w64-w7d · D-W64-7D (live check of 136): 75's card row opened (D-W64-7C) the 131 of a `MANUAL_REVIEW` payment of the
	// history with no receipt of its own, and the page said «Πληρωμή με κάρτα σε εξέλιξη · Η απόδειξη εκδίδεται μόλις περάσει
	// η κάρτα». The panel follows the document's status.
	it('🔴 w64-w7d · D-W64-7D: the payment’s panel follows the document’s status — `PAYMENT_MANUAL_REVIEW` «Η πληρωμή πέρασε στην υποστήριξη» with 113’s approved sentence and no «once the card passes»; `PAYMENT_UNCERTAIN` «Δεν ξέρουμε αν πέρασε η κάρτα»; a credit note «Η επιστροφή πέρασε στην υποστήριξη»', async () => {
		const card = (status: string, extra: Record<string, unknown> = {}) =>
			ok(
				pageView({
					status,
					issuedAt: null,
					transmission: { state: 'NOT_ISSUED', mark: null, qrUrl: null, rejectionReason: null },
					pageActions: [],
					sourceCartId: null,
					cardInProgress: {
						attemptId: ATTEMPT,
						startedAt: at('15:07'),
						place: {
							kind: 'TARGET_DEVICE',
							id: STATION,
							name: 'Τερματικό ρεσεψιόν',
							provider: 'viva'
						}
					},
					...extra
				})
			);
		open({ page: card('PAYMENT_MANUAL_REVIEW') });
		await ready();
		expect(text('till-document-note')).toContain('Η πληρωμή πέρασε στην υποστήριξη');
		expect(text('till-document-note')).toContain(
			'Η υποστήριξη την ολοκληρώνει· εσείς δεν χρειάζεται να κάνετε τίποτα.'
		);
		expect(text('till-document-row-aade-title')).toBe('Δεν διαβιβάστηκε');
		expect(screen.queryByTestId('till-document-row-aade-line')).toBeNull();
		expect(text('till-document-note') + text('till-document-row-aade')).not.toMatch(
			/σε εξέλιξη|Δεν ξέρουμε|μόλις περάσει η κάρτα/u
		);
		cleanup();
		open({ page: card('PAYMENT_UNCERTAIN') });
		await ready();
		expect(text('till-document-note')).toContain('Δεν ξέρουμε αν πέρασε η κάρτα');
		expect(text('till-document-note')).toContain('Η κάρτα μπορεί να χρεώθηκε.');
		expect(text('till-document-note')).not.toContain('σε εξέλιξη');
		cleanup();
		open({
			page: card('PAYMENT_MANUAL_REVIEW', {
				documentSeries: { abbreviation: 'ΠΣΛ-Α', myDataType: '11.4' },
				series: { name: 'Πιστωτικά', abbreviation: 'ΠΣΛ-Α', number: 4 },
				creditOf: { documentId: CREDIT, abbreviation: 'ΑΠΥ-Α', number: 127 }
			})
		});
		await ready();
		expect(text('till-document-note')).toContain('Η επιστροφή πέρασε στην υποστήριξη');
		expect(text('till-document-note')).not.toMatch(/πληρωμ/iu);
		cleanup();
		// Negative: `PAYMENT_PENDING` keeps «Πληρωμή με κάρτα σε εξέλιξη» and «Φεύγει μόλις περάσει η κάρτα.».
		open({ page: card('PAYMENT_PENDING') });
		await ready();
		expect(text('till-document-note')).toContain('Πληρωμή με κάρτα σε εξέλιξη');
		expect(text('till-document-row-aade-line')).toBe('Φεύγει μόλις περάσει η κάρτα.');
	});

	it('🔴 D-W64-23 · D-W64-2H: the notes’ ways — a card running ⇒ «Δείτε την πληρωμή» (113 of its receipt), cancelled by a credit note ⇒ its page; a credit note ⇒ «Η απόδειξη»; a business ⇒ «Ο πελάτης» (119)', async () => {
		open({
			page: ok(
				pageView({
					status: 'PAYMENT_PENDING',
					issuedAt: null,
					transmission: { state: 'NOT_ISSUED', mark: null, qrUrl: null, rejectionReason: null },
					pageActions: [],
					sourceCartId: CART,
					cardInProgress: {
						attemptId: ATTEMPT,
						startedAt: at('15:07'),
						place: { kind: 'TARGET_DEVICE', id: STATION, name: 'iPhone 15', provider: 'viva' }
					}
				})
			)
		});
		await ready();
		expect(text('till-document-note')).toContain('Στο iPhone 15, από τις 15:07.');
		expect(screen.getByTestId('till-document-note-card-open')).toHaveAttribute(
			'href',
			`/doctor/till-sale/${CART}/payments/${ATTEMPT}`
		);
		cleanup();
		open({
			page: ok(
				pageView({
					creditedBy: {
						documentId: CREDIT,
						abbreviation: 'ΠΣΛ-Α',
						number: 3,
						issuedAt: at('15:09'),
						amountInCents: 9000,
						refundMethod: 'cash'
					}
				})
			)
		});
		await ready();
		expect(screen.getByTestId('till-document-note-credited-open')).toHaveAttribute(
			'href',
			`/doctor/till-documents/${CREDIT}`
		);
		cleanup();
		open({
			page: ok(
				pageView({
					documentSeries: { abbreviation: 'ΠΣΛ-Α', myDataType: '11.4' },
					creditOf: { documentId: id(0x119), abbreviation: 'ΑΠΥ-Α', number: 119 }
				})
			)
		});
		await ready();
		expect(screen.getByTestId('till-document-row-credit-of-open')).toHaveAttribute(
			'href',
			`/doctor/till-documents/${id(0x119)}`
		);
		cleanup();
		open({
			page: ok(
				pageView({
					customer: {
						kind: 'TRADER',
						name: 'Φαρμακευτική Αττικής Α.Ε.',
						patient: null,
						traderId: id(0xf1)
					},
					trader: {
						name: 'Φαρμακευτική Αττικής Α.Ε.',
						taxNumber: '094010152',
						taxOffice: 'ΦΑΕ Αθηνών',
						address: null,
						postalCode: null,
						city: null,
						phoneNumber: '2100000000'
					}
				})
			)
		});
		await ready();
		expect(screen.getByTestId('till-document-row-customer-open')).toHaveAttribute(
			'href',
			`/doctor/patients/businesses/${id(0xf1)}`
		);
		expect(text('till-document-row-customer')).toContain('ΑΦΜ 094010152 · ΔΟΥ ΦΑΕ Αθηνών');
		expect(document.body.textContent).not.toContain('2100000000');
	});

	it('🔴 D-W64-24 · U-245.7 (negative): an ended licence’s «Εκτύπωση» refused by the server (this browser has no station it may write) — the till’s words, the page stays', async () => {
		const { calls, messages } = open({
			till: 'EXPIRED',
			page: ok(pageView({ pageActions: ['PRINT', 'DOWNLOAD_PDF'] }))
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-document-print'));
		await waitFor(() => expect(messages()).toHaveLength(1));
		expect(calls.some((call) => call.method === 'POST')).toBe(true);
		expect(goto).not.toHaveBeenCalled();
		expect(screen.getByTestId('till-document')).toHaveAttribute('data-view', 'ready');
	});

	it('🔴 w64-w2b F1 · F2 · F3 · F4 · F6 · w64-w2d D-W64-2R (`w64-live/s2/after/w2-g-card-402.png` against `docs.js` 128): the card’s way provider first, the sends oldest first, «Ραντεβού» its day, time and service, «Ιστορικό» where it printed', async () => {
		open({
			page: ok(
				pageView({
					paidWith: {
						method: 'pos',
						place: { kind: 'TARGET_DEVICE', id: STATION, name: 'Sunmi V3H', provider: 'viva' }
					},
					payments: [{ paymentMethod: 'pos', amountInCents: 9000, cashGivenInCents: null }],
					deliveries: [
						{
							method: 'EMAIL',
							status: 'DONE',
							at: at('15:09'),
							recipientMasked: 'v•••@example.test',
							stationName: null,
							printerName: null,
							isCopy: false,
							failureReason: null
						},
						{
							method: 'PRINT',
							status: 'DONE',
							at: at('15:08'),
							recipientMasked: null,
							stationName: 'Sunmi V3H',
							printerName: 'Θερμικός',
							isCopy: false,
							failureReason: null
						}
					],
					history: [
						{ kind: 'PAID', at: at('15:08') },
						{ kind: 'ISSUED', at: at('15:08') },
						{ kind: 'TRANSMITTED', at: at('15:08') },
						{ kind: 'PRINTED', at: at('15:08'), stationName: 'Sunmi V3H', printerName: 'Θερμικός' },
						{ kind: 'SENT_BY_EMAIL', at: at('15:09') }
					],
					appointment: {
						id: APPOINTMENT,
						startsAt: '2026-11-14T12:00:00.000+02:00',
						serviceName: 'Επίσκεψη'
					}
				})
			)
		});
		await ready();
		expect(text('till-document-way')).toBe('Κάρτα · Viva · Sunmi V3H');
		expect(
			within(screen.getByTestId('till-document-row-patient'))
				.getAllByTestId('till-document-send')
				.map((send) => send.textContent?.replace(/\s+/gu, ' ').trim())
			// Rewritten by D-W64-2S (card w64-w2e): the job names its printer — the printer is said.
		).toEqual(['Τυπώθηκε στον εκτυπωτή «Θερμικός» 15:08', 'Email στο v•••@example.test 15:09']);
		expect(text('till-document-row-appointment')).toBe(
			'Ραντεβού Σάββατο 14 Νοεμβρίου, 12:00 · Επίσκεψη Το ραντεβού'
		);
		expect(
			screen
				.getAllByTestId('till-document-history-line')
				.map((line) => line.textContent?.replace(/\s+/gu, ' ').trim())
		).toEqual([
			'15:08 Πληρώθηκε με κάρτα · Viva',
			'15:08 Εκδόθηκε και διαβιβάστηκε',
			// Rewritten by D-W64-2R (card w64-w2d): the printer named beside the station is the one said.
			'15:08 Τυπώθηκε στον εκτυπωτή «Θερμικός»',
			'15:09 Στάλθηκε με email'
		]);
	});

	it('🔴 w64-w2e D-W64-2S (server words): a web station’s print — «Τυπώθηκε από τον browser» in «Στον ασθενή» and «Ιστορικό»; a device without a printer «Τυπώθηκε στο {συσκευή}»', async () => {
		open({
			page: ok(
				pageView({
					deliveries: [
						{
							method: 'PRINT',
							status: 'DONE',
							at: at('15:09'),
							recipientMasked: null,
							stationName: 'Ταμείο ιατρείου',
							stationKind: 'DEVICE',
							printerName: null,
							isCopy: false,
							failureReason: null
						},
						{
							method: 'PRINT',
							status: 'DONE',
							at: at('15:08'),
							recipientMasked: null,
							stationName: 'edoctor web',
							stationKind: 'BROWSER',
							printerName: null,
							isCopy: false,
							failureReason: null
						}
					],
					history: [
						{ kind: 'ISSUED', at: at('15:08') },
						{
							kind: 'PRINTED',
							at: at('15:08'),
							stationName: 'edoctor web',
							stationKind: 'BROWSER',
							printerName: null
						},
						{
							kind: 'PRINTED',
							at: at('15:09'),
							stationName: 'Ταμείο ιατρείου',
							stationKind: 'DEVICE',
							printerName: null
						}
					]
				})
			)
		});
		await ready();
		expect(
			within(screen.getByTestId('till-document-row-patient'))
				.getAllByTestId('till-document-send')
				.map((send) => send.textContent?.replace(/\s+/gu, ' ').trim())
		).toEqual(['Τυπώθηκε από τον browser 15:08', 'Τυπώθηκε στο Ταμείο ιατρείου 15:09']);
		expect(
			screen
				.getAllByTestId('till-document-history-line')
				.map((line) => line.textContent?.replace(/\s+/gu, ' ').trim())
		).toEqual([
			'15:08 Εκδόθηκε',
			'15:08 Τυπώθηκε από τον browser',
			'15:09 Τυπώθηκε στο Ταμείο ιατρείου'
		]);
	});

	it('🔴 U-65.6 (negative): every word of the server a text node — a name with HTML stays words', async () => {
		open({
			page: ok(
				pageView({
					customerName: '<img src=x onerror=alert(1)>',
					customer: {
						kind: 'PATIENT',
						name: '<img src=x onerror=alert(1)>',
						patient: null,
						traderId: null
					}
				})
			)
		});
		await ready();
		expect(text('till-document-row-customer')).toContain('<img src=x onerror=alert(1)>');
		expect(screen.getByTestId('till-document').querySelector('img, script')).toBeNull();
	});
});

/*
 * 🔴 D-W64-2K · U-324 (`96-three-doctor-kinds-audit.md`): Α (the marketplace alone) never reaches 131 — the frame's gate
 * (`DD/lib/till-only`, `isDoctorTillDocumentPage`); Β the till alone: the server tells no patient and no appointment, the
 * screen gives no link to them; Γ both: everything; Δ an ended licence: the page stays — «Εκτύπωση» and «Λήψη PDF» with
 * the licence's sentence.
 */
describe('🔴 D-W64-2K · the kinds of doctor on 131 (table, wave 6.4, card w64-w2)', () => {
	const EXPIRED =
		'Με άδεια που έληξε, τα παραστατικά φαίνονται, τυπώνονται και κατεβαίνουν· πιστωτικά και διορθώσεις δεν γίνονται.';
	it.each([
		{
			name: 'Β (the till alone)',
			kind: 'payments' as const,
			till: 'ACTIVE' as const,
			view: pageView({
				customerName: null,
				patientId: null,
				appointmentId: null,
				customer: { kind: 'PRIVATE', name: null, patient: null, traderId: null },
				appointment: null
			}),
			customer: 'Πελάτης Ιδιώτης Η απόδειξη δεν συνδέθηκε με ασθενή.',
			appointment: false,
			buttons: ['Στείλτε ξανά', 'Λήψη PDF'],
			licenceNote: null
		},
		{
			name: 'Γ (both licences)',
			kind: 'doctor' as const,
			till: 'ACTIVE' as const,
			view: pageView(),
			customer: 'Ασθενής Σοφία Ρήγα Η καρτέλα του ασθενή',
			appointment: true,
			buttons: ['Στείλτε ξανά', 'Λήψη PDF'],
			licenceNote: null
		},
		{
			name: 'Δ (an ended licence of the till)',
			kind: 'doctor' as const,
			till: 'EXPIRED' as const,
			view: pageView({ pageActions: ['PRINT', 'DOWNLOAD_PDF'] }),
			customer: 'Ασθενής Σοφία Ρήγα Η καρτέλα του ασθενή',
			appointment: true,
			buttons: ['Εκτύπωση', 'Λήψη PDF'],
			licenceNote: EXPIRED
		}
	])(
		'🔴 D-W64-2K (table) · $name',
		async ({ kind, till, view, customer, appointment, buttons, licenceNote }) => {
			open({ kind, till, page: ok(view) });
			await ready();
			expect(text('till-document-row-customer')).toBe(customer);
			expect(Boolean(screen.queryByTestId('till-document-row-appointment'))).toBe(appointment);
			expect(
				within(screen.getByTestId('till-document-actions'))
					.getAllByRole('button')
					.map((button) => button.textContent?.trim())
			).toEqual(buttons);
			if (licenceNote) expect(text('till-document-licence-note')).toBe(licenceNote);
			else expect(screen.queryByTestId('till-document-licence-note')).toBeNull();
			// 🔴 U-245.7: an ended licence stays on the page (115 leaves for «Ταμείο»).
			expect(goto).not.toHaveBeenCalled();
			if (kind === 'payments') expect(document.body.textContent).not.toContain('Σοφία');
		}
	);
});

/*
 * 🔴 Wave 6.4 · screen 132 «Πιστωτικό» on 131 (card w64-w3; D-W64-34, D-W64-36, D-W64-38): «Έκδοση πιστωτικού» opens 132
 * one step on; the credit note 132 just issued says «Εκδόθηκε» (the navigation's memory alone).
 */
describe('🔴 D-W64-38 · D-W64-34 · 132 on 131 (wave 6.4, card w64-w3)', () => {
	afterEach(() => {
		appPage.state = {};
	});

	it('🔴 D-W64-38 (`131-doc/shots/w-1440-full.png`): «Έκδοση πιστωτικού» last, quiet, with its line — its address 132 of THIS document; a press opens it one step on (its «‹» comes back here), nothing written', async () => {
		const { calls } = open();
		await ready();
		const link = screen.getByTestId('till-document-credit-open');
		expect(link).toHaveAttribute('href', `/doctor/till-documents/${DOCUMENT}/credit`);
		expect(text('till-document-credit-line')).toBe(
			'Ακυρώνει ολόκληρη την απόδειξη και επιστρέφει τα χρήματα.'
		);
		await fireEvent.click(link);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-documents/${DOCUMENT}/credit`, {
			state: { tillCredit: { depth: 1 } },
			persistState: true
		});
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
	});

	// 🔴 D-W64-36 (table) · U-324: Β and Γ reach 132 from 131; Δ never (no ISSUE_CREDIT — nor with a server that sent one).
	it.each([
		[
			'Β (the till alone)',
			'payments',
			'ACTIVE',
			['SEND_AGAIN', 'DOWNLOAD_PDF', 'ISSUE_CREDIT'],
			true
		],
		['Γ (both licences)', 'doctor', 'ACTIVE', ['SEND_AGAIN', 'DOWNLOAD_PDF', 'ISSUE_CREDIT'], true],
		['Δ (an ended licence)', 'doctor', 'EXPIRED', ['PRINT', 'DOWNLOAD_PDF'], false],
		['Δ with a server that offered it', 'payments', 'EXPIRED', ['PRINT', 'ISSUE_CREDIT'], false]
	] as const)('🔴 D-W64-36 (table) · %s', async (_name, kind, till, pageActions, shown) => {
		open({ kind, till, page: ok(pageView({ pageActions })) });
		await ready();
		expect(Boolean(screen.queryByTestId('till-document-credit-open'))).toBe(shown);
	});

	it('🔴 D-W64-34 (`w-1440-done.png`): the credit note 132 just issued — the green «Εκδόθηκε το πιστωτικό …» on top; a reload (no memory) has none', async () => {
		const credit = () =>
			ok(
				pageView({
					documentSeries: { abbreviation: 'ΠΣΛ-Α', myDataType: '11.4' },
					series: { name: 'Πιστωτικά', abbreviation: 'ΠΣΛ-Α', number: 4 },
					pageActions: ['SEND_AGAIN', 'DOWNLOAD_PDF'],
					creditOf: { documentId: CREDIT, abbreviation: 'ΑΠΥ-Α', number: 127 }
				})
			);
		appPage.state = { tillCreditIssued: { documentId: DOCUMENT } };
		open({ page: credit() });
		await ready();
		const note = screen.getByTestId('till-document-note');
		expect(screen.getByTestId('till-document')).toHaveAttribute('data-note', 'credit-issued');
		expect(note).toHaveTextContent('Εκδόθηκε το πιστωτικό ΠΣΛ-Α 4');
		expect(note).toHaveTextContent(
			'Δώστε 90,00 € στον ασθενή σε μετρητά. Η ΑΠΥ-Α 127 ακυρώθηκε και μένει στα βιβλία.'
		);
		cleanup();
		appPage.state = { tillCreditIssued: { documentId: CREDIT } };
		open({ page: credit() });
		await ready();
		expect(screen.queryByTestId('till-document-note')).toBeNull();
	});
});

/*
 * 🔴 Wave 6.4 · screen 133 «Επιστροφή σε εξέλιξη» ⇒ 131 (card w64-w4; D-W64-46): the credit note 133 saw paid back to the
 * card opens with the green «Εκδόθηκε» that names the card, and «Επιστροφή: Κάρτα · {πάροχος} · {συσκευή}».
 */
describe('🔴 D-W64-46 · 133 on 131 (wave 6.4, card w64-w4)', () => {
	afterEach(() => {
		appPage.state = {};
	});

	it('🔴 D-W64-46 (`133-refund/shots/w-1440-done.png`): «Εκδόθηκε το πιστωτικό ΠΣΛ-Α 4» · «Τα 90,00 € επιστράφηκαν στην κάρτα του ασθενή (Viva · Sunmi V3H). Η ΑΠΥ-Α 127 ακυρώθηκε…», «Επιστροφή: Κάρτα · Viva · Sunmi V3H 90,00 €»', async () => {
		appPage.state = { tillCreditIssued: { documentId: DOCUMENT } };
		open({
			page: ok(
				pageView({
					documentSeries: { abbreviation: 'ΠΣΛ-Α', myDataType: '11.4' },
					series: { name: 'Πιστωτικά', abbreviation: 'ΠΣΛ-Α', number: 4 },
					pageActions: ['SEND_AGAIN', 'DOWNLOAD_PDF'],
					creditOf: { documentId: CREDIT, abbreviation: 'ΑΠΥ-Α', number: 127 },
					paidWith: {
						method: 'pos',
						place: { kind: 'TARGET_DEVICE', id: null, name: 'Sunmi V3H', provider: 'viva' }
					},
					payments: [{ paymentMethod: 'pos', amountInCents: 9000 }]
				})
			)
		});
		await ready();
		const note = screen.getByTestId('till-document-note');
		expect(screen.getByTestId('till-document')).toHaveAttribute('data-note', 'credit-issued');
		expect(note).toHaveTextContent('Εκδόθηκε το πιστωτικό ΠΣΛ-Α 4');
		expect(note).toHaveTextContent(
			'Τα 90,00 € επιστράφηκαν στην κάρτα του ασθενή (Viva · Sunmi V3H). Η ΑΠΥ-Α 127 ακυρώθηκε και μένει στα βιβλία.'
		);
		expect(screen.getByTestId('till-document')).toHaveTextContent(
			'Επιστροφή: Κάρτα · Viva · Sunmi V3H 90,00 €'
		);
	});
});

/*
 * 🔴 w64-w3b · D-W64-3B (the orchestrator's decision on finding Α-1 of w64-w3): the credit note 132 just issued with
 * «Εκτύπωση» prints as a sale's receipt — on its 131, right after the issue, «Στον ασθενή» is 115's row «μόλις εκδόθηκε»
 * («Εκτύπωση από τον browser» with «Εκτύπωση»), beside the green «Εκδόθηκε»; later the 131 as always.
 */
describe('🔴 w64-w3b D-W64-3B · the credit note prints as a receipt (wave 6.4, card w64-w3b)', () => {
	afterEach(() => {
		appPage.state = {};
		window.localStorage.clear();
	});

	/** ΠΣΛ-Α 4 that 132 just issued with «Εκτύπωση»: its print waiting on THIS browser's station (115's `browserPrint`). */
	const creditWaiting = () =>
		ok(
			pageView({
				documentSeries: { abbreviation: 'ΠΣΛ-Α', myDataType: '11.4' },
				series: { name: 'Πιστωτικά', abbreviation: 'ΠΣΛ-Α', number: 4 },
				pageActions: ['SEND_AGAIN', 'DOWNLOAD_PDF'],
				creditOf: { documentId: CREDIT, abbreviation: 'ΑΠΥ-Α', number: 127 },
				delivery: {
					method: 'PRINT',
					status: 'PENDING',
					doneAt: null,
					recipientMasked: null,
					printerName: null,
					stationName: 'edoctor web',
					jobId: JOB,
					failureReason: null,
					isCopy: false,
					takenAt: null,
					offerExpiresAt: null,
					stationId: BROWSER,
					createdAt: at('15:08'),
					printKind: 'BROWSER'
				},
				deliveries: [
					{
						method: 'PRINT',
						status: 'PENDING',
						at: at('15:08'),
						recipientMasked: null,
						stationName: 'edoctor web',
						stationKind: 'BROWSER',
						printerName: null,
						isCopy: false,
						failureReason: null
					}
				]
			})
		);

	it('🔴 w64-w3b D-W64-3B: right after 132 — «Στον ασθενή» «Εκτύπωση από τον browser» with 115’s «Εκτύπωση», the green «Εκδόθηκε» on top; nothing written by opening', async () => {
		writeTillStation(OFFICE, BROWSER);
		appPage.state = { tillCreditIssued: { documentId: DOCUMENT } };
		const { calls } = open({ page: creditWaiting() });
		await ready();
		expect(screen.getByTestId('till-document')).toHaveAttribute('data-note', 'credit-issued');
		expect(text('till-document-row-patient')).toBe(
			'Στον ασθενή Εκτύπωση από τον browser Ανοίγει το παράθυρο εκτύπωσης του υπολογιστή. Εκτύπωση'
		);
		expect(
			within(screen.getByTestId('till-document-row-patient')).getByTestId('till-sale-done-print')
		).toBeInTheDocument();
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
	});

	it('D-W64-3B (negative): the same credit note opened later (no memory: a reload, a link) — 131 as always, no 115 button', async () => {
		writeTillStation(OFFICE, BROWSER);
		open({ page: creditWaiting() });
		await ready();
		expect(screen.queryByTestId('till-sale-done-print')).toBeNull();
		expect(screen.queryByTestId('till-document-note')).toBeNull();
		expect(screen.getAllByTestId('till-document-send')).toHaveLength(1);
	});
});

describe('🔴 screen 131 ⇒ 134 «Διόρθωση απορριφθέντος» (wave 6.4, card w64-w5; D-W64-5A · D-W64-54 · D-W64-58 · D-W64-5B)', () => {
	const refusedView = (change: Record<string, unknown> = {}) =>
		pageView({
			status: 'FAILED_TERMINAL',
			transmission: {
				state: 'REJECTED',
				mark: null,
				qrUrl: null,
				rejectionReason: 'CARD_PAYMENT_MISSING'
			},
			pageActions: ['CORRECT'],
			rejection: {
				reason: 'CARD_PAYMENT_NOT_FOUND',
				suggestedAction: 'RESTORE_TRANSMISSION',
				actions: ['RESTORE_TRANSMISSION', 'ISSUE_DATE'],
				cancel: { cardPaidInCents: 9000 }
			},
			...change
		});

	it('D-W64-5A · D-W64-58: refused — the reason by its category in the note and in «ΑΑΔΕ», «Διόρθωση» the strong way on ⇒ 134, one step on (its «‹» comes back here)', async () => {
		appPage.state = {};
		open({ page: ok(refusedView()) });
		await ready();
		expect(text('till-document-note')).toContain(
			'Δεν βρήκε την πληρωμή με κάρτα. Η απόδειξη μετρά στο ταμείο· διορθώνεται χωρίς νέα πληρωμή.'
		);
		expect(text('till-document-row-aade-title')).toBe(
			'Δεν τη δέχτηκε η ΑΑΔΕ · δεν βρήκε την πληρωμή με κάρτα'
		);
		const fix = screen.getByTestId('till-document-note-rejected-open');
		expect(fix).toHaveTextContent('Διόρθωση');
		expect(fix).toHaveAttribute('href', `/doctor/till-documents/${DOCUMENT}/fix`);
		await fireEvent.click(fix);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-documents/${DOCUMENT}/fix`, {
			state: { tillFix: { depth: 1 } },
			persistState: true
		});
	});

	it('D-W64-5B · D-W64-56 (negative): Δ (an ended licence) and a refusal with a MARK (no CORRECT) — no «Διόρθωση»', async () => {
		appPage.state = {};
		open({ page: ok(refusedView()), till: 'EXPIRED' });
		await ready();
		expect(screen.queryByTestId('till-document-note-rejected-open')).toBeNull();
		cleanup();
		open({ page: ok(refusedView({ pageActions: [] })) });
		await ready();
		expect(screen.queryByTestId('till-document-note-rejected-open')).toBeNull();
	});

	it('🔴 w64-w5c · D-W64-5D (live: Γ ΑΠΥ-Δ 5): refused WITH a MARK — the note says the MARK stops any correction or send from here, never «διορθώνεται χωρίς νέα πληρωμή»; no «Διόρθωση»', async () => {
		appPage.state = {};
		open({
			page: ok(
				refusedView({
					pageActions: [],
					rejection: {
						reason: 'CARD_PAYMENT_NOT_FOUND',
						suggestedAction: null,
						actions: [],
						cancel: null
					},
					signing: { uid: 'u-1', mark: '400000000134505' }
				})
			)
		});
		await ready();
		expect(text('till-document-note')).toContain(
			"Δεν βρήκε την πληρωμή με κάρτα. Η απόδειξη έχει ήδη MARK, γι' αυτό δεν διορθώνεται ούτε ξαναστέλνεται από εδώ."
		);
		expect(text('till-document-note')).not.toContain('χωρίς νέα πληρωμή');
		expect(screen.queryByTestId('till-document-note-rejected-open')).toBeNull();
	});

	it('🔴 w64-w5e · D-W64-5E (live: Δ ΑΠΥ-Δ 1): refused with an ended licence — the note says it is corrected from here after the renewal (the foot’s rule), never «διορθώνεται χωρίς νέα πληρωμή»; no «Διόρθωση»', async () => {
		appPage.state = {};
		open({ page: ok(refusedView({ pageActions: [] })), till: 'EXPIRED' });
		await ready();
		expect(text('till-document-note')).toContain(
			'Δεν βρήκε την πληρωμή με κάρτα. Με άδεια που έληξε δεν διορθώνεται· μετά την ανανέωση, διορθώνεται από εδώ.'
		);
		expect(text('till-document-note')).not.toContain('χωρίς νέα πληρωμή');
		expect(screen.queryByTestId('till-document-note-rejected-open')).toBeNull();
	});

	it('D-W64-54: back from 134 — green «Διορθώθηκε και ξαναστάλθηκε» (the navigation’s memory, this document alone) and ΑΑΔΕ «Διαβιβάζεται…»; another document’s memory says nothing', async () => {
		appPage.state = { tillFixed: { documentId: DOCUMENT, correction: 'restore' } };
		open({
			page: ok(
				pageView({
					transmission: { state: 'TRANSMITTING', mark: null, qrUrl: null, rejectionReason: null },
					corrections: [{ action: 'RESTORE_TRANSMISSION', at: at('15:09') }],
					pollIntervalMs: 2000
				})
			)
		});
		await ready();
		expect(screen.getByTestId('till-document')).toHaveAttribute('data-note', 'fixed');
		expect(text('till-document-note')).toBe(
			'Διορθώθηκε και ξαναστάλθηκε Ξαναστάλθηκε όπως είναι. Θα δείτε εδώ όταν τη δεχτεί η ΑΑΔΕ.'
		);
		expect(text('till-document-row-aade-title')).toBe('Διαβιβάζεται…');
		cleanup();
		appPage.state = { tillFixed: { documentId: CREDIT, correction: 'restore' } };
		open({ page: ok(pageView()) });
		await ready();
		expect(screen.queryByTestId('till-document-note')).toBeNull();
		appPage.state = {};
	});
});

describe('🔴 D-W64-8C · «Αναφορές» of the list beside the document (wave 6.4, card w64-w8b Ε2)', () => {
	it('🔴 D-W64-8C: from 1128 the list’s period total has the same «Αναφορές» as 96’s pill — 137 on the same period and days, one step on (its «‹» comes back to this 131)', async () => {
		open({ wide: true });
		await ready();
		const list = await screen.findByTestId('till-document-list');
		await waitFor(() => expect(within(list).getAllByTestId('till-documents-row')).toHaveLength(2));
		expect(within(list).queryByTestId('till-documents-band-reports')).toBeNull();
		await fireEvent.click(within(list).getByTestId('till-documents-period-open'));
		const dialog = await screen.findByTestId('till-documents-period');
		await fireEvent.click(within(dialog).getByRole('radio', { name: 'Αυτή την εβδομάδα' }));
		const reports = await within(list).findByTestId('till-documents-band-reports');
		expect(reports).toHaveTextContent('Αναφορές');
		expect(reports).toHaveAttribute(
			'href',
			'/doctor/till-reports?period=week&from=2026-11-30&to=2026-12-06'
		);
		vi.mocked(goto).mockClear();
		await fireEvent.click(reports);
		expect(goto).toHaveBeenCalledWith(
			'/doctor/till-reports?period=week&from=2026-11-30&to=2026-12-06',
			{ state: { tillReports: { depth: 1 } }, persistState: true }
		);
	});
});
