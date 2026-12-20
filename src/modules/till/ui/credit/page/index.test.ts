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
	MOBILE,
	OFFICE,
	PREFERENCES_PATH,
	STATIONS_PATH,
	at,
	id,
	issuedView,
	ok,
	refused,
	type Reply
} from '$modules/till/ui/done/page/done.sample';
import Harness from './credit.harness.svelte';

/*
 * Wave 6.4 · screen 132 «Πιστωτικό» (card w64-w3; D-W64-31 … 3A, U-245.7, U-324): the page with the server stubbed at
 * `fetch` — 131's read of the document (`w64-b2` §6) and the preview (`w64-b3` §7), the refund, this browser's station.
 * «now» 15:10 Athens on Sunday 6 December 2026 (115's samples: a pinned scenario, a pinned clock). Made-up names, ids tied
 * to nobody, a masked mobile; no SMS, email or provider is ever reached (U-294.2).
 */

const NOW = Date.parse(at('15:10'));
const LIST_PATH = '/erp-financial-document/documents';
const PREVIEW_PATH = `${DOCUMENT_PATH}/refund-preview`;
const REFUND_PATH = `${DOCUMENT_PATH}/actions/refund`;
const CREDIT = id(0xc4);
const OFFICES = [
	{ id: OFFICE, title: 'Κηφισίας 120', town: '115 26 Αθήνα', address: 'Κηφισίας 120' }
];
const KEY = new RegExp(`^till-credit:${DOCUMENT}:[0-9a-f-]{36}$`, 'u');

/** ΑΠΥ-Α 129 of 90,00 € in cash of «Σοφία Ρήγα» (Γ), as 131 reads it — `w64-b2` §6, synthetic. */
function documentView(change: Record<string, unknown> = {}) {
	return issuedView({
		customerName: 'Σοφία Ρήγα',
		status: 'COMPLETED',
		createdAt: at('15:08'),
		documentSeries: { abbreviation: 'ΑΠΥ-Α', myDataType: '11.2' },
		pageActions: ['SEND_AGAIN', 'DOWNLOAD_PDF', 'ISSUE_CREDIT'],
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
		...change
	});
}

/** The preview as `w64-b3` §7 «Γ, ΑΠΥ 4 μετρητά» answers it: allowed, ΠΣΛ-Α 4, cash, printed. */
function previewView(change: Record<string, unknown> = {}) {
	return {
		allowed: true,
		reason: null,
		kind: 'RETAIL_CREDIT',
		series: { id: id(0x5e), name: 'Πιστωτικά λιανικής', abbreviation: 'ΠΣΛ-Α', nextNumber: 4 },
		refundMethods: [
			{ method: 'cash', provider: null, place: null, available: true, unavailableReason: null }
		],
		delivery: { defaultMethod: 'PRINT', recipientMasked: null },
		notices: { originalNotTransmitted: false, busySeries: null },
		...change
	};
}

/** One row of 130's list as the contract answers it, the credited one among them. */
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

type Call = { method: string; path: string; headers: Headers; body: unknown };

/**
 * 🔴 D-W64-3C: the doctor's open ways (screen 128's preferences, the source of 112's), all three by default; 🔴 w64-w3d F4:
 * eDoctor sends the SMS from 239 units unless a test says otherwise.
 */
const preferences = (
	ways: string[] = ['PRINT', 'SMS', 'EMAIL'],
	receiptSms: { sender: 'PLATFORM' | 'PROVIDER'; unitsLeft: number | null } = {
		sender: 'PLATFORM',
		unitsLeft: 239
	}
) => ok({ id: null, enabledDeliveryMethods: ways, receiptSms, createdAt: null, updatedAt: null });

function serve({
	document = ok(documentView()),
	previews = [ok(previewView())],
	refunds = [],
	ways = preferences()
}: { document?: Reply; previews?: Reply[]; refunds?: Reply[]; ways?: Reply } = {}) {
	const calls: Call[] = [];
	const answers = [...previews];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(String(input));
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const method = init?.method ?? 'GET';
			const body = init?.body ? JSON.parse(String(init.body)) : undefined;
			calls.push({ method, path, headers: new Headers(init?.headers), body });
			let reply: Reply = refused(404, 'EC404');
			if (path === DOCUMENT_PATH && method === 'GET') reply = document;
			else if (path === PREFERENCES_PATH && method === 'GET') reply = ways;
			else if (path === PREVIEW_PATH && method === 'GET') {
				reply = answers.length > 1 ? (answers.shift() as Reply) : answers[0];
			} else if (path === REFUND_PATH && method === 'POST') {
				reply = refunds.shift() ?? ok({ id: CREDIT, officeId: OFFICE }, 201);
			} else if (path === STATIONS_PATH && method === 'POST') reply = ok({ id: BROWSER }, 201);
			else if (path === LIST_PATH && method === 'GET') reply = ok(LIST);
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
	return calls;
}

/** The width of the screen: from 1128 the list beside 132 (`MediaQuery` reads `matchMedia`). */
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
		document?: Reply;
		previews?: Reply[];
		refunds?: Reply[];
		ways?: Reply;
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
	const expire = vi.fn();
	const session = new Session({
		status: () => 'member',
		member: () => ({ firstName: 'Ελένη' }),
		signOut: async () => undefined,
		expire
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
		props: { client, session, standing, toasts, documentId: DOCUMENT, offices: OFFICES }
	});
	return { calls, client, expire, messages: () => show.mock.calls.map(([entry]) => entry.message) };
}

const ready = () =>
	waitFor(() => expect(screen.getByTestId('till-credit')).toHaveAttribute('data-view', 'ready'), {
		timeout: 2000
	});
const text = (testId: string) =>
	(screen.getByTestId(testId).textContent ?? '').replace(/\s+/gu, ' ').trim();
const writes = (calls: Call[]) => calls.filter((call) => call.method !== 'GET');
const refunds = (calls: Call[]) => calls.filter((call) => call.path === REFUND_PATH);
const ISSUED_131 = `/doctor/till-documents/${CREDIT}`;
const BACK_131 = `/doctor/till-documents/${DOCUMENT}`;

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
	window.localStorage.clear();
});

describe('🔴 screen 132 «Πιστωτικό» (wave 6.4, card w64-w3; D-W64-31 … 3A)', () => {
	it('🔴 D-W64-38 · D-W64-39 (`132-credit/shots/w-768.png`, `w-mweb.png`): below 1128 the page alone with «‹» to its 131 — «Πιστωτικά λιανικής · ΠΣΛ-Α 4», «Πιστωτικό», «Τι ακυρώνει», «Μετρητά», 112’s ways, the number, «Επιστροφή», the bar; reads only, no list', async () => {
		const { calls } = open();
		await ready();
		expect(screen.getByTestId('till-credit-back')).toHaveAttribute('href', BACK_131);
		expect(screen.getByTestId('till-credit-back')).toHaveAttribute(
			'aria-label',
			'Πίσω στο παραστατικό'
		);
		expect(screen.queryByTestId('till-document-list')).toBeNull();
		expect(text('till-credit-eyebrow')).toBe('Πιστωτικά λιανικής · ΠΣΛ-Α 4');
		expect(text('till-credit-number')).toBe('4');
		expect(text('till-credit-title')).toBe('Πιστωτικό');
		// Rewritten by D-W64-8C · Ε4 (w64-w8c): one minus, U+2212, as the app and the prototype (before: `Intl`'s hyphen).
		expect(text('till-credit-amount')).toBe(
			'−90,00 € Ακυρώνει ολόκληρη την ΑΠΥ-Α 129 · Σοφία Ρήγα'
		);
		expect(screen.queryByTestId('till-credit-notice')).toBeNull();
		expect(
			screen
				.getAllByTestId('till-credit-line')
				.map((line) => line.textContent?.replace(/\s+/gu, ' ').trim())
			// Rewritten by w64-w3c F1: the line says its VAT as 131 writes it.
		).toEqual(['Επίσκεψη 1 × 90,00 € · Χωρίς ΦΠΑ (άρθρο 22) 90,00 €']);
		expect(text('till-credit-lines-foot')).toBe(
			'Ολόκληρη η ΑΠΥ-Α 129 της Κυριακή 6 Δεκεμβρίου, 15:08. Μένει στα βιβλία· μαζί με το πιστωτικό μηδενίζει.'
		);
		expect(
			within(screen.getByTestId('till-credit-ways'))
				.getAllByRole('radio')
				.map((radio) => [
					radio.textContent?.replace(/\s+/gu, ' ').trim(),
					radio.getAttribute('aria-checked')
				])
		).toEqual([['Μετρητά Πληρώθηκε με μετρητά· τα δίνετε εσείς από το ταμείο.', 'true']]);
		expect(
			within(screen.getByTestId('till-credit-deliveries'))
				.getAllByRole('radio')
				.map((radio) => [
					radio.textContent?.replace(/\s+/gu, ' ').trim(),
					radio.getAttribute('aria-checked')
				])
		).toEqual([
			['Εκτύπωση Από τον browser, στον εκτυπωτή του υπολογιστή.', 'true'],
			['SMS Σε κινητό που γράφετε · μένουν 239 SMS', 'false'],
			['Email Σε email που γράφετε.', 'false']
		]);
		expect(text('till-credit-foot')).toBe(
			'Το πιστωτικό παίρνει τον αριθμό ΠΣΛ-Α 4 μόλις εκδοθεί και διαβιβάζεται συνδεδεμένο με την ΑΠΥ-Α 129.'
		);
		expect(text('till-credit-side')).toBe('Επιστροφή 90,00 € Μετρητά Έκδοση πιστωτικού');
		expect(text('till-credit-bar')).toBe('90,00 € Μετρητά Έκδοση');
		expect(calls.map((call) => `${call.method} ${call.path}`).sort()).toEqual(
			[`GET ${DOCUMENT_PATH}`, `GET ${PREVIEW_PATH}`, `GET ${PREFERENCES_PATH}`].sort()
		);
		expect(window.localStorage.length).toBe(0);
	});

	it('🔴 D-W64-38 (`132-credit/shots/w-1440.png`): from 1128 the list of 130 at the left with the credited document’s row ringed, 132 beside it', async () => {
		open({ wide: true });
		await ready();
		const list = await screen.findByTestId('till-document-list');
		await waitFor(() =>
			expect(within(list).getAllByTestId('till-documents-row').length).toBeGreaterThan(0)
		);
		const current = list.querySelector('[aria-current="page"]');
		expect(current?.getAttribute('href')).toBe(BACK_131);
		expect(screen.getByTestId('till-credit-side')).toBeInTheDocument();
	});

	it('🔴 w64-w3e F6 (`132-credit/shots/w-1440.png`, `130-docs/shots/w-1440.png`): from 1128 96’s pills where 130 has them — in the middle under the bar, OVER the list and 132, never in the list’s column (it starts with its search), «Ταμείο» 96’s; below 1128 none', async () => {
		open({ wide: true });
		await ready();
		const list = await screen.findByTestId('till-document-list');
		const pills = screen.getByRole('tablist');
		const split = screen.getByTestId('till-credit-split');
		expect(screen.getByTestId('till-document-pill-docs')).toHaveAttribute('aria-selected', 'true');
		expect(split.contains(pills)).toBe(false);
		expect(within(list).queryByRole('tablist')).toBeNull();
		expect(pills.compareDocumentPosition(split) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(split.parentElement?.contains(pills)).toBe(true);
		// The two columns fill what the bar and the pills leave, each still scrolling on its own.
		expect(split.parentElement).toHaveClass('laptop:flex-col', 'laptop:h-split');
		expect(split).toHaveClass('laptop:flex-1', 'laptop:min-h-0');
		await fireEvent.click(screen.getByTestId('till-document-pill-till'));
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till');
		cleanup();
		open();
		await ready();
		expect(screen.queryByRole('tablist')).toBeNull();
	});

	it('🔴 D-W64-3A · D-W64-35 · D-W64-32 · D-W64-34: «Έκδοση πιστωτικού» — ONE refund in cash, the way, this browser’s station, its key, NO series; then the credit note’s 131 in place of 132 with «Εκδόθηκε» in the navigation’s memory; a second press while it runs is none', async () => {
		const { calls, client } = open();
		await ready();
		const invalidated = vi.spyOn(client, 'invalidateQueries');
		const button = screen.getByTestId('till-credit-action');
		await fireEvent.click(button);
		await fireEvent.click(screen.getByTestId('till-credit-bar-action'));
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(ISSUED_131, {
				replaceState: true,
				state: { tillCreditIssued: { documentId: CREDIT } }
			})
		);
		const sent = refunds(calls);
		expect(sent).toHaveLength(1);
		expect(sent[0].body).toEqual({
			payment: { method: 'cash' },
			delivery: { method: 'PRINT' },
			print: { stationId: BROWSER }
		});
		expect(sent[0].body).not.toHaveProperty('documentSeries');
		expect(sent[0].headers.get('Idempotency-Key')).toMatch(KEY);
		expect(calls.filter((call) => call.path === STATIONS_PATH)).toHaveLength(1);
		// The lists (and 130 with them), the day and the document read again.
		expect(invalidated.mock.calls.map(([filters]) => JSON.stringify(filters?.queryKey))).toEqual(
			expect.arrayContaining([
				JSON.stringify(['till', 'documents']),
				JSON.stringify(['till', 'day']),
				JSON.stringify(['till', 'sale', 'done', DOCUMENT])
			])
		);
	});

	it('🔴 D-W62-BD (112’s rule) · D-W64-3A: an answer that never came keeps the key — the same press again is the same credit note; a refusal frees it (the next press a new one)', async () => {
		const { calls, messages } = open({
			refunds: [
				refused(500, 'Server error'),
				refused(500, 'Server error'),
				refused(429, 'Too many')
			]
		});
		await ready();
		const press = async () => {
			const before = refunds(calls).length;
			await fireEvent.click(screen.getByTestId('till-credit-action'));
			await waitFor(() => expect(refunds(calls).length).toBe(before + 1));
			await waitFor(() =>
				expect(screen.getByTestId('till-credit-action')).not.toHaveAttribute('aria-busy', 'true')
			);
		};
		await press();
		await press();
		const [first, second] = refunds(calls).map((call) => call.headers.get('Idempotency-Key'));
		expect(first).toMatch(KEY);
		expect(second).toBe(first);
		await press();
		await press();
		const keys = refunds(calls).map((call) => call.headers.get('Idempotency-Key'));
		expect(keys[2]).toBe(first);
		expect(keys[3]).not.toBe(first);
		expect(messages()).toContain('Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.');
		// The fourth, with a key of its own, goes through: the credit note's 131.
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(ISSUED_131, {
				replaceState: true,
				state: { tillCreditIssued: { documentId: CREDIT } }
			})
		);
	});

	it('🔴 D-W64-3A · D-W62-BB: an SMS to a mobile typed now — a wrong one says so in its field and nothing is sent; a right one rides with the refund', async () => {
		const { calls } = open();
		await ready();
		await fireEvent.click(screen.getByTestId('till-credit-delivery-SMS'));
		const field = screen.getByTestId('till-credit-sms-field');
		await fireEvent.input(field, { target: { value: '210 1234567' } });
		await fireEvent.click(screen.getByTestId('till-credit-action'));
		await waitFor(() =>
			expect(screen.getByText('Γράψτε ένα ελληνικό κινητό, π.χ. 69…')).toBeInTheDocument()
		);
		expect(writes(calls)).toEqual([]);
		await fireEvent.input(screen.getByTestId('till-credit-sms-field'), {
			target: { value: '69 1234 5678' }
		});
		await fireEvent.click(screen.getByTestId('till-credit-action'));
		await waitFor(() => expect(refunds(calls)).toHaveLength(1));
		expect(refunds(calls)[0].body).toMatchObject({
			payment: { method: 'cash' },
			delivery: { method: 'SMS', phone: '6912345678' }
		});
	});

	it('🔴 D-W64-39 · U-169: the server’s default way — the SMS to the mobile it masked, nothing to type, nothing of it sent back', async () => {
		const { calls } = open({
			previews: [ok(previewView({ delivery: { defaultMethod: 'SMS', recipientMasked: MOBILE } }))]
		});
		await ready();
		expect(screen.getByTestId('till-credit-delivery-SMS')).toHaveAttribute('aria-checked', 'true');
		expect(screen.getByTestId('till-credit-delivery-SMS')).toHaveTextContent(
			`Στο κινητό του ασθενή: ${MOBILE} · μένουν 239 SMS`
		);
		expect(screen.queryByTestId('till-credit-sms-field')).toBeNull();
		await fireEvent.click(screen.getByTestId('till-credit-action'));
		await waitFor(() => expect(refunds(calls)).toHaveLength(1));
		expect(refunds(calls)[0].body).toEqual({
			payment: { method: 'cash' },
			delivery: { method: 'SMS' },
			print: { stationId: BROWSER }
		});
	});

	// Rewritten by D-W64-47 (card w64-w4, screen 133): «no «Δείτε την επιστροφή» until 133» — 133 is here: the busy notice
	// opens the refund that holds the series.
	it('🔴 D-W64-39 · D-W64-47 (`q32=busy`, `c32=124`): the busy series — its warm notice with «Δείτε την επιστροφή» ⇒ 133 of its payment, «Έκδοση πιστωτικού» locked; the deferred original — its band', async () => {
		const { calls } = open({
			previews: [
				ok(
					previewView({
						notices: { originalNotTransmitted: true, busySeries: { attemptId: id(0xa3) } }
					})
				)
			]
		});
		await ready();
		expect(screen.getByTestId('till-credit')).toHaveAttribute('data-notice', 'busy');
		expect(text('till-credit-notice')).toBe(
			'Η σειρά πιστωτικών είναι πιασμένη Μια επιστροφή με κάρτα σε αυτή τη σειρά δεν έχει τελειώσει. Μόλις τελειώσει, το πιστωτικό εκδίδεται κανονικά. Δείτε την επιστροφή'
		);
		expect(screen.getByTestId('till-credit-busy-open')).toHaveAttribute(
			'href',
			`${BACK_131}/refund/${id(0xa3)}`
		);
		expect(screen.getByTestId('till-credit-action')).toBeDisabled();
		expect(screen.getByTestId('till-credit-bar-action')).toBeDisabled();
		await fireEvent.click(screen.getByTestId('till-credit-action'));
		expect(writes(calls)).toEqual([]);
		cleanup();
		open({
			previews: [ok(previewView({ notices: { originalNotTransmitted: true, busySeries: null } }))]
		});
		await ready();
		expect(text('till-credit-notice')).toBe(
			'Η ΑΠΥ-Α 129 δεν έχει διαβιβαστεί ακόμη Το πιστωτικό εκδίδεται τώρα και διαβιβάζεται αμέσως μετά από αυτήν.'
		);
		expect(screen.getByTestId('till-credit-action')).not.toBeDisabled();
	});

	it('🔴 D-W64-32 (`NO_CREDIT_SERIES`): the page stays, «Έκδοση πιστωτικού» locked with why — never a refund', async () => {
		const { calls } = open({
			previews: [ok(previewView({ allowed: false, reason: 'NO_CREDIT_SERIES', series: null }))]
		});
		await ready();
		expect(screen.getByTestId('till-credit-action')).toBeDisabled();
		expect(text('till-credit-why')).toBe(
			'Το ιατρείο δεν έχει σειρά πιστωτικών. Προσθέστε μία στις «Σειρές παραστατικών».'
		);
		expect(text('till-credit-bar-way')).toBe('Λείπει η σειρά');
		expect(writes(calls)).toEqual([]);
		expect(goto).not.toHaveBeenCalled();
	});

	it('🔴 D-W64-3A: a refusal says the till’s words — the busy series (read again: its notice), a document credited meanwhile (read again: 132 leaves for its 131), the session’s end', async () => {
		const busy = ok(
			previewView({ notices: { originalNotTransmitted: false, busySeries: { attemptId: null } } })
		);
		const first = open({
			previews: [ok(previewView()), busy],
			refunds: [
				refused(409, 'Already exist: SERIES_BUSY: a card payment of the series is pending.')
			]
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-credit-action'));
		await waitFor(() =>
			expect(first.messages()).toContain(
				'Ένα άλλο παραστατικό της σειράς δεν έχει ολοκληρωθεί ακόμη. Περιμένετε λίγο και δοκιμάστε ξανά.'
			)
		);
		await waitFor(() =>
			expect(screen.getByTestId('till-credit')).toHaveAttribute('data-notice', 'busy')
		);
		cleanup();
		vi.mocked(goto).mockClear();
		open({
			previews: [
				ok(previewView()),
				ok(previewView({ allowed: false, reason: 'ALREADY_CREDITED' }))
			],
			refunds: [refused(409, 'This ERP financial document already carries a credit note.')]
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-credit-action'));
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(BACK_131, { replaceState: true })
		);
		cleanup();
		const ended = open({ refunds: [refused(401, 'Unauthorized')] });
		await ready();
		await fireEvent.click(screen.getByTestId('till-credit-action'));
		await waitFor(() => expect(ended.expire).toHaveBeenCalled());
	});

	it('🔴 D-W64-34 (U-245.7) · D-W64-36: a document that takes no credit note now, or not the doctor’s — 132 leaves for its 131 in place; a read without an answer says «Δοκιμάστε ξανά»', async () => {
		for (const reason of ['NOT_COMPLETED', 'CREDIT_NOTE', 'ALREADY_CREDITED']) {
			open({ previews: [ok(previewView({ allowed: false, reason }))] });
			await waitFor(() =>
				expect(vi.mocked(goto), reason).toHaveBeenCalledWith(BACK_131, { replaceState: true })
			);
			cleanup();
			vi.mocked(goto).mockClear();
		}
		open({ previews: [refused(404, 'Not found')] });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(BACK_131, { replaceState: true })
		);
		cleanup();
		vi.mocked(goto).mockClear();
		open({ previews: [refused(500, 'Server error')] });
		await waitFor(() =>
			expect(screen.getByTestId('till-credit')).toHaveAttribute('data-view', 'failed')
		);
		expect(screen.getByTestId('till-credit-error')).toBeInTheDocument();
		expect(goto).not.toHaveBeenCalled();
	});

	it('🔴 U-65.6 (negative): every word of the server is a text node — a name with markup is drawn as written, nothing of it run', async () => {
		open({ document: ok(documentView({ customerName: '<img src=x onerror=alert(1)>' })) });
		await ready();
		expect(text('till-credit-amount')).toContain('<img src=x onerror=alert(1)>');
		expect(document.querySelector('img[src="x"]')).toBeNull();
	});
});

/*
 * 🔴 D-W64-36 · U-324 (`96-three-doctor-kinds-audit.md`): Α (the marketplace alone) never reaches 132 — the frame's gate
 * (`DD/lib/till-only`, `isDoctorTillCreditPage`); Β the till alone: the customer «Ιδιώτης» (the server names no patient);
 * Γ both: the patient by name; Δ an ended licence: nothing is read, 132 leaves for its 131 (U-245.7) — the server's
 * LICENCE_NOT_ACTIVE too.
 */
describe('🔴 D-W64-36 · the kinds of doctor on 132 (table, wave 6.4, card w64-w3)', () => {
	it.each([
		{
			name: 'Β (the till alone)',
			kind: 'payments' as const,
			till: 'ACTIVE' as const,
			document: ok(documentView({ customerName: null })),
			preview: ok(previewView()),
			lead: 'Ακυρώνει ολόκληρη την ΑΠΥ-Α 129 · Ιδιώτης'
		},
		{
			name: 'Γ (both licences)',
			kind: 'doctor' as const,
			till: 'ACTIVE' as const,
			document: ok(documentView()),
			preview: ok(previewView()),
			lead: 'Ακυρώνει ολόκληρη την ΑΠΥ-Α 129 · Σοφία Ρήγα'
		}
	])(
		'🔴 D-W64-36 (table) · $name: 132 opens',
		async ({ kind, till, document: view, preview, lead }) => {
			open({ kind, till, document: view, previews: [preview] });
			await ready();
			expect(text('till-credit-lead')).toBe(lead);
			expect(screen.getByTestId('till-credit-action')).not.toBeDisabled();
			expect(goto).not.toHaveBeenCalled();
			if (kind === 'payments') expect(document.body.textContent).not.toContain('Σοφία');
		}
	);

	it.each([
		['Δ (an ended licence)', 'doctor', 'EXPIRED'],
		['Δ (the till alone, ended)', 'payments', 'EXPIRED']
	] as const)(
		'🔴 D-W64-36 (table) · %s: no 132 — nothing read, its 131 in place',
		async (_name, kind, till) => {
			const { calls } = open({ kind, till });
			await waitFor(() =>
				expect(vi.mocked(goto)).toHaveBeenCalledWith(BACK_131, { replaceState: true })
			);
			expect(calls).toEqual([]);
		}
	);

	it('🔴 D-W64-36 · U-245.7: the server’s LICENCE_NOT_ACTIVE (a licence that ended under the page) — 132 leaves for its 131', async () => {
		open({ previews: [ok(previewView({ allowed: false, reason: 'LICENCE_NOT_ACTIVE' }))] });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(BACK_131, { replaceState: true })
		);
	});
});

/*
 * 🔴 w64-w3b · D-W64-3C (D-W63-52, the orchestrator's decision on finding Α-2 of w64-w3): 132's ways are the doctor's open
 * ones, read from the source 112 decides on (screen 128's preferences); the server's default only when open.
 */
describe('🔴 w64-w3b D-W64-3C · the doctor’s open ways on 132 (wave 6.4, card w64-w3b)', () => {
	const radios = () =>
		within(screen.getByTestId('till-credit-deliveries'))
			.getAllByRole('radio')
			.map((radio) => [radio.getAttribute('data-testid'), radio.getAttribute('aria-checked')]);

	it('🔴 w64-w3b D-W64-3C: SMS and Email closed by the doctor — «Εκτύπωση» alone; the server’s default email, closed, is never sent', async () => {
		const { calls } = open({
			ways: preferences(['PRINT']),
			previews: [
				ok(
					previewView({
						delivery: { defaultMethod: 'EMAIL', recipientMasked: 'l•••@example.test' }
					})
				)
			]
		});
		await ready();
		expect(radios()).toEqual([['till-credit-delivery-PRINT', 'true']]);
		await fireEvent.click(screen.getByTestId('till-credit-action'));
		await waitFor(() => expect(refunds(calls)).toHaveLength(1));
		expect(refunds(calls)[0].body).toMatchObject({ delivery: { method: 'PRINT' } });
	});

	it('🔴 w64-w3b D-W64-3C: Email open, SMS closed — the open ones alone, the server’s default when open', async () => {
		open({
			ways: preferences(['PRINT', 'EMAIL']),
			previews: [
				ok(
					previewView({
						delivery: { defaultMethod: 'EMAIL', recipientMasked: 'l•••@example.test' }
					})
				)
			]
		});
		await ready();
		expect(radios()).toEqual([
			['till-credit-delivery-PRINT', 'false'],
			['till-credit-delivery-EMAIL', 'true']
		]);
	});

	it('D-W64-3C (negative): a read of the ways without an answer says «Δοκιμάστε ξανά» — no way is guessed', async () => {
		open({ ways: refused(500, 'Server error') });
		await waitFor(() =>
			expect(screen.getByTestId('till-credit')).toHaveAttribute('data-view', 'failed')
		);
		expect(screen.queryByTestId('till-credit-deliveries')).toBeNull();
	});
});

/*
 * 🔴 w64-w3c F1 (live check of 132, `w64-live/s3/after/w3-c-busy-402.png`): a line with VAT under «Τι ακυρώνει» says its VAT
 * as 131's «Τι γράφει» — its total of 49,60 € is explained.
 */
describe('🔴 w64-w3c F1 · a line with VAT on 132 (wave 6.4, card w64-w3c)', () => {
	it('🔴 w64-w3c F1: «Ιατρική επίσκεψη 1 × 40,00 € · ΦΠΑ 24 % 49,60 €» — the VAT said, as on 131', async () => {
		open({
			document: ok(
				documentView({
					amountInCents: 4960,
					items: [
						{
							description: 'Ιατρική επίσκεψη',
							quantity: 1,
							selectedPriceInCents: 4000,
							vatRate: 24,
							vatExemption: null,
							totalAmountInCents: 4960
						}
					],
					netAmountInCents: 4000,
					vatAmountInCents: 960,
					totalAmountInCents: 4960
				})
			)
		});
		await ready();
		expect(
			screen
				.getAllByTestId('till-credit-line')
				.map((line) => line.textContent?.replace(/\s+/gu, ' ').trim())
		).toEqual(['Ιατρική επίσκεψη 1 × 40,00 € · ΦΠΑ 24 % 49,60 €']);
	});
});

/*
 * 🔴 w64-w3d F4 (comparison with the application): the SMS of 132 is `receiptSms`'s (112's source), never the units of
 * 131's «Στείλτε ξανά» — the provider's SMS goes (Γ `demo-doctor-active`); eDoctor's without units is off with 112's words.
 */
describe('🔴 w64-w3d F4 · the SMS of 132 by `receiptSms` (wave 6.4, card w64-w3d)', () => {
	const smsDefault = () =>
		ok(previewView({ delivery: { defaultMethod: 'SMS', recipientMasked: MOBILE } }));

	it('🔴 w64-w3d F4: the provider sends it — with 0 units on the document’s read the SMS still goes, chosen, no count, and it is what is sent', async () => {
		const { calls } = open({
			document: ok(documentView({ smsUnits: 0 })),
			previews: [smsDefault()],
			ways: preferences(undefined, { sender: 'PROVIDER', unitsLeft: null })
		});
		await ready();
		const row = screen.getByTestId('till-credit-delivery-SMS');
		expect(row).toHaveAttribute('aria-checked', 'true');
		expect(row).not.toBeDisabled();
		expect(row.textContent?.replace(/\s+/gu, ' ').trim()).toBe(
			`SMS Στο κινητό του ασθενή: ${MOBILE}`
		);
		await fireEvent.click(screen.getByTestId('till-credit-action'));
		await waitFor(() => expect(refunds(calls)).toHaveLength(1));
		expect(refunds(calls)[0].body).toMatchObject({ delivery: { method: 'SMS' } });
	});

	it('🔴 w64-w3d F4: eDoctor sends it and none is left — SMS off with 112’s words, «Εκτύπωση» chosen', async () => {
		open({
			document: ok(documentView({ smsUnits: 239 })),
			previews: [smsDefault()],
			ways: preferences(undefined, { sender: 'PLATFORM', unitsLeft: 0 })
		});
		await ready();
		const row = screen.getByTestId('till-credit-delivery-SMS');
		expect(row).toBeDisabled();
		expect(row).toHaveTextContent('Δεν έχετε διαθέσιμα SMS. Μπορείτε να τη στείλετε με email.');
		expect(screen.getByTestId('till-credit-delivery-PRINT')).toHaveAttribute(
			'aria-checked',
			'true'
		);
	});
});

/**
 * 🔴 D-W64-47 (card w64-w4, screen 133 · `132-credit.html` «Νέα κείμενα»): 132 takes the card — «Στην κάρτα» by default,
 * «Επιστροφή 90,00 € στην κάρτα», ONE refund to the device it was paid on (`payment.targetStationId`) with its key ⇒ 133 of
 * its payment in place of 132; Nexi off, cash. Synthetic ids and names.
 */
describe('🔴 D-W64-47 · 132 takes the card (card w64-w4)', () => {
	const SUNMI = id(0x51);
	const ATTEMPT = id(0xa4);
	const cardPreview = (card: Record<string, unknown> = {}) =>
		ok(
			previewView({
				refundMethods: [
					{
						method: 'pos',
						provider: 'viva',
						place: { kind: 'TARGET_DEVICE', id: SUNMI, name: 'Sunmi V3H', provider: 'viva' },
						available: true,
						unavailableReason: null,
						...card
					},
					{ method: 'cash', provider: null, place: null, available: true, unavailableReason: null }
				]
			})
		);
	const PAID_ON_SUNMI = ok(
		documentView({
			paidWith: {
				method: 'pos',
				place: { kind: 'TARGET_DEVICE', id: SUNMI, name: 'Sunmi V3H', provider: 'viva' }
			}
		})
	);

	// Rewritten by w64-w4e W-F2 (D-W62-CD): a device / terminal inside a sentence is «στη συσκευή «…»» / «του τερματικού «…»».
	it('🔴 D-W64-47 · D-W64-41 (`c32=128`): «Στην κάρτα» chosen, «Επιστροφή 90,00 € στην κάρτα» — ONE refund to the Sunmi with its key, then 133 of its payment in place of 132', async () => {
		const { calls } = open({
			document: PAID_ON_SUNMI,
			previews: [cardPreview()],
			refunds: [
				ok(
					{
						id: CREDIT,
						officeId: OFFICE,
						paymentAttempt: { id: ATTEMPT, status: 'CREATED', kind: 'REFUND', expiresAt: null },
						instruction: null
					},
					201
				)
			]
		});
		await ready();
		expect(
			within(screen.getByTestId('till-credit-ways'))
				.getAllByRole('radio')
				.map((radio) => [
					radio.textContent?.replace(/\s+/gu, ' ').trim(),
					radio.getAttribute('aria-checked')
				])
		).toEqual([
			[
				'Στην κάρτα Viva · ανοίγει στη συσκευή «Sunmi V3H», όπου πληρώθηκε. Ο ασθενής ακουμπά την ίδια κάρτα.',
				'true'
			],
			['Μετρητά Τα δίνετε εσείς από το ταμείο.', 'false']
		]);
		expect(text('till-credit-side')).toBe(
			'Επιστροφή 90,00 € Κάρτα · Viva Επιστροφή 90,00 € στην κάρτα'
		);
		expect(text('till-credit-bar')).toBe('90,00 € Στην κάρτα Επιστροφή');
		await fireEvent.click(screen.getByTestId('till-credit-action'));
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(`${BACK_131}/refund/${ATTEMPT}`, { replaceState: true })
		);
		const sent = refunds(calls);
		expect(sent).toHaveLength(1);
		expect(sent[0].headers.get('Idempotency-Key')).toMatch(KEY);
		expect(sent[0].body).toEqual({
			payment: { method: 'pos', provider: 'viva', targetStationId: SUNMI },
			delivery: { method: 'PRINT' },
			print: { stationId: BROWSER }
		});
	});

	it('🔴 D-W64-47: «Μετρητά» chosen ⇒ the refund of before, in cash, and the credit note’s 131 with «Εκδόθηκε»', async () => {
		const { calls } = open({ document: PAID_ON_SUNMI, previews: [cardPreview()] });
		await ready();
		await fireEvent.click(screen.getByTestId('till-credit-way-cash'));
		expect(text('till-credit-side')).toBe('Επιστροφή 90,00 € Μετρητά Έκδοση πιστωτικού');
		await fireEvent.click(screen.getByTestId('till-credit-action'));
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith(ISSUED_131, {
				replaceState: true,
				state: { tillCreditIssued: { documentId: CREDIT } }
			})
		);
		expect(refunds(calls)[0].body).toMatchObject({ payment: { method: 'cash' } });
	});

	it('🔴 D-W64-47 (Nexi, `c32=123`): «Στην κάρτα» off with «Η Nexi δεν κάνει επιστροφές από το eDoctor.» and the way to do it at Nexi; «Μετρητά» chosen', async () => {
		open({
			document: PAID_ON_SUNMI,
			previews: [
				cardPreview({
					provider: 'nexi',
					available: false,
					unavailableReason: 'REFUND_PROVIDER_UNSUPPORTED'
				})
			]
		});
		await ready();
		expect(screen.getByTestId('till-credit-way-card')).toBeDisabled();
		expect(text('till-credit-way-card')).toBe(
			'Στην κάρτα Η Nexi δεν κάνει επιστροφές από το eDoctor.'
		);
		expect(screen.getByTestId('till-credit-way-cash')).toHaveAttribute('aria-checked', 'true');
		expect(text('till-credit-ways-foot')).toBe(
			'Αν θέλετε να γυρίσουν στην κάρτα, κάντε την επιστροφή από την εφαρμογή ή το τερματικό της Nexi και εδώ διαλέξτε «Μετρητά»· το πιστωτικό γράφει ότι επιστράφηκαν.'
		);
		expect(text('till-credit-action')).toBe('Έκδοση πιστωτικού');
	});
});
