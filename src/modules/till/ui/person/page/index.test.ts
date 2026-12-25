import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import type { TillDocumentsPerson } from '$modules/till/api/documents';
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
import Harness from './person.harness.svelte';

/*
 * Wave 6.4 · screen 139 «Παραστατικά στον ασθενή και στην επιχείρηση» (card w64-w10; D-W64-A4 … A9, D-W64-AF): 73's
 * «Αποδείξεις» and the list of 130 for ONE person, with the server stubbed at `fetch` (`w64-b10` §2: `patientId` /
 * `patientKind` or `traderId`, `summary` with `salesCount` / `creditCount`). «now» 15:10 Athens on Sunday 6 December 2026
 * (115's samples: a pinned scenario, a pinned clock). Made-up names, ids tied to nobody.
 */

const NOW = Date.parse(at('15:10'));
const LIST_PATH = '/erp-financial-document/documents';
const PERSON = id(0xaa);
const PATIENT: TillDocumentsPerson = { kind: 'account', id: PERSON };
const BUSINESS: TillDocumentsPerson = { kind: 'business', id: PERSON };
const OFFICES = [
	{ id: OFFICE, title: 'Κηφισίας 120', town: '115 26 Αθήνα', address: 'Κηφισίας 120' }
];
const LIST_HREF = `/doctor/till-documents/for/account/${PERSON}`;

/** One row of the list as the contract answers it (`ErpFinancialDocumentListItemView`). */
const row = (n: number, change: Record<string, unknown> = {}) => ({
	id: id(n),
	officeId: OFFICE,
	issueDate: '2026-11-12T17:00:00.000Z',
	status: 'COMPLETED',
	transmissionStatus: 'CONFIRMED',
	transmissionStep: 'NONE',
	needsAttention: false,
	needsAttentionReason: null,
	netAmountInCents: 6000,
	vatAmountInCents: 0,
	totalAmountInCents: 6000,
	delayedProcessCode: null,
	createdAt: '2026-11-12T17:00:00.000Z',
	documentSeries: {
		sourceErpDocumentSeriesId: id(900),
		abbreviation: 'ΑΠΥ-Α',
		series: 'Α',
		number: n,
		myDataType: '11.2'
	},
	counterpart: null,
	customer: 'Ιωάννα Καρρά',
	kind: 'RECEIPT',
	state: 'TRANSMITTED',
	canceledByCredit: null,
	creditOf: null,
	cancelReason: null,
	deviceName: null,
	rejection: null,
	mark: null,
	paymentMethod: 'pos',
	appointmentId: null,
	...change
});

/** Ιωάννα Καρρά's documents: six in the list, five sales and one credit note (`docs.js` «5 αποδείξεις · 260,00 €»). */
const ROWS = [
	row(117, { id: DOCUMENT }),
	row(103, { issueDate: '2026-10-22T08:20:00.000Z' }),
	row(4, {
		kind: 'CREDIT',
		issueDate: '2026-10-20T08:00:00.000Z',
		documentSeries: {
			sourceErpDocumentSeriesId: id(901),
			abbreviation: 'ΠΣΛ-Α',
			series: 'Α',
			number: 4,
			myDataType: '11.4'
		},
		creditOf: { abbreviation: 'ΑΠΥ-Α', number: 35 },
		paymentMethod: 'cash'
	}),
	row(35, {
		issueDate: '2026-09-08T07:15:00.000Z',
		canceledByCredit: { abbreviation: 'ΠΣΛ-Α', number: 4 },
		paymentMethod: 'cash'
	}),
	row(21, { issueDate: '2026-05-11T07:50:00.000Z', state: 'REJECTED' }),
	row(9, { issueDate: '2026-03-03T07:50:00.000Z' })
];
const SUMMARY = {
	count: 6,
	takingsInCents: 26000,
	creditsInCents: 6000,
	netInCents: 20000,
	salesCount: 5,
	creditCount: 1
};
const pageOf = (limit: number) => ({
	items: ROWS.slice(0, limit),
	total: 6,
	nextCursor: null,
	summary: SUMMARY,
	days: [
		{ day: '2026-11-12', netInCents: 6000 },
		{ day: '2026-10-22', netInCents: 6000 },
		{ day: '2026-10-20', netInCents: -6000 },
		{ day: '2026-09-08', netInCents: 6000 },
		{ day: '2026-05-11', netInCents: 0 },
		{ day: '2026-03-03', netInCents: 6000 }
	]
});

type Call = { method: string; path: string; search: Record<string, string> };

function serve(list: (search: Record<string, string>) => Reply) {
	const calls: Call[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(String(input));
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const method = init?.method ?? 'GET';
			const search = Object.fromEntries(url.searchParams);
			calls.push({ method, path, search });
			const reply =
				path === LIST_PATH && method === 'GET'
					? list(search)
					: path === DOCUMENT_PATH && method === 'GET'
						? ok(issuedView({ customerName: 'Ιωάννα Καρρά', pageActions: [] }))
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
		part?: 'page' | 'receipts';
		person?: TillDocumentsPerson;
		name?: string | null;
		documentId?: string | null;
		wide?: boolean;
		till?: 'ACTIVE' | 'EXPIRED';
		list?: (search: Record<string, string>) => Reply;
	} = {}
) {
	width(options.wide ?? false);
	const calls = serve(options.list ?? ((search) => ok(pageOf(Number(search.limit)))));
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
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
			toasts: new ToastState(),
			part: options.part ?? 'page',
			person: options.person ?? PATIENT,
			name: options.name === undefined ? 'Ιωάννα Καρρά' : options.name,
			documentId: options.documentId ?? null,
			offices: OFFICES
		}
	});
	return { calls, client };
}

const text = (element: Element | null) => (element?.textContent ?? '').replace(/\s+/gu, ' ').trim();
const byId = (testId: string) => text(screen.getByTestId(testId));
const listCalls = (calls: Call[]) => calls.filter((call) => call.path === LIST_PATH);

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

describe('🔴 screen 139 · 73’s «Αποδείξεις» (wave 6.4, card w64-w10; D-W64-A6)', () => {
	const ready = () =>
		waitFor(() => expect(screen.getByTestId('till-person-receipts-totals')).toBeInTheDocument());

	it('🔴 D-W64-A6 (`139-person/shots/w-1440-pt-full.png`): ONE read of three — the line of the money, the three latest (each ONE link to its 131) and «Όλες οι αποδείξεις (6)»', async () => {
		const { calls } = open({ part: 'receipts' });
		await ready();
		expect(listCalls(calls).map((call) => call.search)).toEqual([
			{ pageByCursor: 'true', limit: '3', patientId: PERSON, patientKind: 'ACCOUNT' }
		]);
		expect(byId('till-person-receipts-totals')).toBe(
			'5 αποδείξεις · 260,00 € · 1 πιστωτικό −60,00 €'
		);
		const section = screen.getByTestId('till-person-receipts');
		const rows = within(section)
			.getAllByRole('link')
			.filter((link) => link.getAttribute('data-slot') === 'status-row');
		expect(rows.map((link) => text(link))).toEqual([
			'ΑΠΥ-Α 117 · Πέμπτη 12 Νοεμβρίου 60,00 € · Κάρτα Εκδόθηκε',
			'ΑΠΥ-Α 103 · Πέμπτη 22 Οκτωβρίου 60,00 € · Κάρτα Εκδόθηκε',
			'ΠΣΛ-Α 4 · Τρίτη 20 Οκτωβρίου −60,00 € · Μετρητά Πιστωτικό'
		]);
		expect(rows[0]).toHaveAttribute('href', `${LIST_HREF}/${DOCUMENT}`);
		expect(byId('till-person-receipts-all')).toBe('Όλες οι αποδείξεις (6)');
		expect(screen.getByTestId('till-person-receipts-all')).toHaveAttribute('href', LIST_HREF);
		// The order of the card (`docs.js` `ptDocs`): the over-title, the line, the rows, «Όλες».
		expect(text(section).startsWith('Αποδείξεις 5 αποδείξεις')).toBe(true);
		expect(calls.every((call) => call.method === 'GET')).toBe(true);
	});

	it('🔴 D-W64-A4 · D-W64-AF (U-309): the line and the «(ν)» are the server’s `summary` — never counted again from the three rows', async () => {
		open({
			part: 'receipts',
			list: () =>
				ok({
					...pageOf(3),
					summary: { ...SUMMARY, count: 41, salesCount: 37, takingsInCents: 222000 }
				})
		});
		await ready();
		expect(byId('till-person-receipts-totals')).toBe(
			'37 αποδείξεις · 2.220,00 € · 1 πιστωτικό −60,00 €'
		);
		expect(byId('till-person-receipts-all')).toBe('Όλες οι αποδείξεις (41)');
	});

	it('🔴 D-W64-A8: a receipt opens its 131 and «Όλες …» the list for one — each one step on (`tillPerson` 1), so «‹» comes back to the card; ids alone in the address', async () => {
		open({ part: 'receipts' });
		await ready();
		const first = within(screen.getByTestId('till-person-receipts')).getAllByRole('link')[0];
		await fireEvent.click(first);
		expect(vi.mocked(goto)).toHaveBeenLastCalledWith(`${LIST_HREF}/${DOCUMENT}`, {
			state: { tillPerson: { depth: 1 } },
			persistState: true
		});
		await fireEvent.click(screen.getByTestId('till-person-receipts-all'));
		expect(vi.mocked(goto)).toHaveBeenLastCalledWith(LIST_HREF, {
			state: { tillPerson: { depth: 1 } },
			persistState: true
		});
		for (const [href] of vi.mocked(goto).mock.calls) {
			expect(String(href)).not.toMatch(/Ιωάννα|Καρρά|%CE/u);
		}
	});

	it('🔴 D-W64-A6: a relative and a record are read by their own key (the one who was examined)', async () => {
		for (const kind of ['relative', 'record'] as const) {
			const { calls } = open({ part: 'receipts', person: { kind, id: PERSON } });
			await ready();
			expect(listCalls(calls)[0]?.search.patientKind).toBe(kind.toUpperCase());
			cleanup();
			vi.unstubAllGlobals();
		}
	});

	it('🔴 D-W64-A6: none yet — «Καμία ακόμη.», no line, no «Όλες …»', async () => {
		open({
			part: 'receipts',
			list: () =>
				ok({
					items: [],
					total: 0,
					nextCursor: null,
					summary: { ...SUMMARY, count: 0, salesCount: 0, creditCount: 0, takingsInCents: 0 },
					days: []
				})
		});
		await waitFor(() =>
			expect(screen.getByTestId('till-person-receipts-none')).toBeInTheDocument()
		);
		expect(byId('till-person-receipts-none')).toBe('Καμία ακόμη.');
		expect(screen.queryByTestId('till-person-receipts-all')).toBeNull();
		expect(screen.queryByTestId('till-person-receipts-totals')).toBeNull();
	});

	it('🔴 D-W64-A6 (U-309): a read that failed is the error line with «Ξανά» — never «Καμία ακόμη.»; «Ξανά» reads again', async () => {
		let answer: Reply = refused(500, 'EC500');
		const { calls } = open({ part: 'receipts', list: () => answer });
		await waitFor(() =>
			expect(screen.getByTestId('till-person-receipts-error')).toBeInTheDocument()
		);
		expect(screen.queryByTestId('till-person-receipts-none')).toBeNull();
		expect(byId('till-person-receipts-error')).toContain('Δεν φορτώθηκαν οι αποδείξεις.');
		expect(byId('till-person-receipts-retry')).toBe('Ξανά');
		// The read tries once more by itself (not after an answer that refuses, `isFinalTillRefusal`); «Ξανά» asks again.
		const before = listCalls(calls).length;
		answer = ok(pageOf(3));
		await fireEvent.click(screen.getByTestId('till-person-receipts-retry'));
		await ready();
		expect(listCalls(calls)).toHaveLength(before + 1);
	});
});

describe('🔴 screen 139 · the list for one (wave 6.4, card w64-w10; D-W64-A8)', () => {
	const listed = () =>
		waitFor(() => expect(screen.getAllByTestId('till-person-day').length).toBeGreaterThan(0));

	it('🔴 D-W64-A8 (`139-person/shots/m-who-pt.png`, `w-768.png`): below 1128 the list alone under 96’s pills — «‹», «Ασθενής», the name, the card’s line; the days of 130 with the server’s net; no search, filters, period or total; no document read', async () => {
		const { calls } = open();
		await listed();
		expect(screen.getByTestId('till-document-pills')).toBeInTheDocument();
		expect(screen.getByTestId('till-person-back')).toHaveAttribute(
			'href',
			`/doctor/patients/account/${PERSON}`
		);
		expect(screen.getByTestId('till-person-back')).toHaveAttribute(
			'aria-label',
			'Πίσω στην καρτέλα'
		);
		expect(byId('till-person-eyebrow')).toBe('Ασθενής');
		expect(byId('till-person-name')).toBe('Ιωάννα Καρρά');
		expect(screen.getByTestId('till-person-name').tagName).toBe('H1');
		expect(byId('till-person-totals')).toBe('5 αποδείξεις · 260,00 € · 1 πιστωτικό −60,00 €');
		const days = screen.getAllByTestId('till-person-day');
		expect(days.map((day) => text(day.querySelector('h2')))).toEqual([
			'Πέμπτη 12 Νοεμβρίου 60,00 €',
			'Πέμπτη 22 Οκτωβρίου 60,00 €',
			'Τρίτη 20 Οκτωβρίου −60,00 €',
			'Τρίτη 8 Σεπτεμβρίου 60,00 €',
			'Δευτέρα 11 Μαΐου',
			'Τρίτη 3 Μαρτίου 60,00 €'
		]);
		const rows = screen.getAllByTestId('till-documents-row');
		expect(rows).toHaveLength(6);
		expect(rows[0].querySelector('a')).toHaveAttribute('href', `${LIST_HREF}/${DOCUMENT}`);
		for (const absent of [
			'till-documents-search',
			'till-documents-filters-open',
			'till-documents-period-open',
			'till-documents-band'
		]) {
			expect(screen.queryByTestId(absent), absent).toBeNull();
		}
		expect(listCalls(calls).map((call) => call.search)).toEqual([
			{ pageByCursor: 'true', limit: '25', patientId: PERSON, patientKind: 'ACCOUNT' }
		]);
		expect(calls.some((call) => call.path === DOCUMENT_PATH)).toBe(false);
	});

	it('🔴 D-W64-A8: below 1128 a row opens its document one step more; the list’s «‹» goes back to the card (in place when opened from a link)', async () => {
		open();
		await listed();
		await fireEvent.click(screen.getAllByTestId('till-documents-row')[1].querySelector('a')!);
		expect(vi.mocked(goto)).toHaveBeenLastCalledWith(`${LIST_HREF}/${id(103)}`, {
			state: { tillPerson: { depth: 1 } },
			persistState: true
		});
		await fireEvent.click(screen.getByTestId('till-person-back'));
		expect(vi.mocked(goto)).toHaveBeenLastCalledWith(`/doctor/patients/account/${PERSON}`, {
			replace: true
		});
	});

	it('🔴 D-W64-A8: below 1128 a document of the list alone with «‹» to the list — the list not read, no pills', async () => {
		const { calls } = open({ documentId: DOCUMENT });
		await waitFor(() =>
			expect(screen.getByTestId('till-document')).toHaveAttribute('data-view', 'ready')
		);
		expect(screen.getByTestId('till-document-back')).toHaveAttribute('href', LIST_HREF);
		expect(listCalls(calls)).toEqual([]);
		expect(screen.queryByTestId('till-document-pills')).toBeNull();
		await fireEvent.click(screen.getByTestId('till-document-back'));
		expect(vi.mocked(goto)).toHaveBeenLastCalledWith(LIST_HREF, { replace: true });
	});

	it('🔴 D-W64-A8 (`w-1440-who-pt.png`): from 1128 the list at the left and the document at the right — the first one when the address names none, its row ringed; another row opens in place, the steps kept', async () => {
		open({ wide: true });
		await listed();
		await waitFor(() =>
			expect(screen.getByTestId('till-document')).toHaveAttribute('data-view', 'ready')
		);
		expect(screen.getByTestId('till-person-split')).toBeInTheDocument();
		const rows = screen.getAllByTestId('till-documents-row');
		expect(rows[0].querySelector('a')).toHaveAttribute('aria-current', 'page');
		expect(screen.getByTestId('till-document-pills')).toBeInTheDocument();
		await fireEvent.click(rows[1].querySelector('a')!);
		expect(vi.mocked(goto)).toHaveBeenLastCalledWith(`${LIST_HREF}/${id(103)}`, {
			replace: true,
			reset: false,
			state: {},
			persistState: true
		});
	});

	it('🔴 D-W64-A8 · D-W64-A9: an ended licence of the till reads, with 130’s notice', async () => {
		open({ till: 'EXPIRED' });
		await listed();
		expect(byId('till-person-expired')).toContain('Βλέπετε, τυπώνετε και κατεβάζετε');
	});

	it('🔴 D-W64-A8: a business — «Πελάτης», «… τιμολόγια …», read by its `traderId` alone', async () => {
		const { calls } = open({ person: BUSINESS, name: 'Φαρμακευτική Αττικής Α.Ε.' });
		await listed();
		expect(byId('till-person-eyebrow')).toBe('Πελάτης');
		expect(byId('till-person-totals')).toBe('5 τιμολόγια · 260,00 € · 1 πιστωτικό −60,00 €');
		expect(screen.getByTestId('till-person-back')).toHaveAttribute(
			'href',
			`/doctor/patients/businesses/${PERSON}`
		);
		expect(listCalls(calls)[0]?.search).toEqual({
			pageByCursor: 'true',
			limit: '25',
			traderId: PERSON
		});
	});

	it('🔴 D-W64-A8 (negative): the name only from the card’s read — none yet ⇒ its wait, never a word of the address', async () => {
		open({ name: null });
		await listed();
		expect(screen.queryByTestId('till-person-name')).toBeNull();
		expect(screen.getByTestId('till-person-name-loading')).toBeInTheDocument();
	});

	it('🔴 D-W64-A8: a read that failed — 130’s error line with «Δοκιμάστε ξανά»; nothing at all — «Καμία ακόμη.»', async () => {
		open({ list: () => refused(500, 'EC500') });
		await waitFor(() => expect(screen.getByTestId('till-person-error')).toBeInTheDocument());
		cleanup();
		vi.unstubAllGlobals();
		open({
			list: () =>
				ok({ items: [], total: 0, nextCursor: null, summary: { ...SUMMARY, count: 0 }, days: [] })
		});
		await waitFor(() => expect(screen.getByTestId('till-person-none')).toBeInTheDocument());
		expect(byId('till-person-none')).toBe('Καμία ακόμη.');
	});
});
