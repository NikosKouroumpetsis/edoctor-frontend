import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import Harness from './sale.harness.svelte';

const CART = '0199a0d0-0000-7000-8000-0000000000d1';
const SEAT = '0199a0d0-0000-7000-8000-0000000000b1';
const RULE = '0199a0d0-0000-7000-8000-000000000301';
const NOW = new Date('2026-11-14T10:00:00.000Z');
const SERIES_PATH = '/erp-document-series/document-series';
const CATALOGUE_PATH = '/erp-document-series/options/series-tax-categories';

type Policy = 'ask' | 'over' | 'auto' | 'fee';
type Row = {
	id: string;
	abbreviation: string;
	description: string;
	myDataType: string;
	isRetail: boolean;
	isInvoice: boolean;
	isCredit: boolean;
	isDefault: boolean;
	isStart: boolean;
	serviceOnly: boolean;
	nextNumber: number;
	archivedAt: string | null;
};

const seriesRow = (code: string, n: number, extra: Partial<Row> = {}): Row => ({
	id: `0199a0d0-0000-7000-8000-0000000000c${n}`,
	abbreviation: code,
	description: 'Απόδειξη παροχής υπηρεσιών',
	myDataType: '11.2',
	isRetail: true,
	isInvoice: false,
	isCredit: false,
	isDefault: true,
	isStart: false,
	serviceOnly: true,
	nextNumber: 129,
	archivedAt: null,
	...extra
});

const APY = seriesRow('ΑΠΥ-Α', 1, { isStart: true });
const ALP = seriesRow('ΑΛΠ-Α', 2, {
	description: 'Απόδειξη λιανικής πώλησης',
	myDataType: '11.1',
	serviceOnly: false,
	nextNumber: 41
});
const TPY = seriesRow('ΤΠΥ-Α', 3, {
	description: 'Τιμολόγιο παροχής υπηρεσιών',
	myDataType: '2.1',
	isRetail: false,
	isInvoice: true,
	nextNumber: 15
});
const TIP = seriesRow('ΤΙΠ-Α', 4, {
	description: 'Τιμολόγιο πώλησης',
	myDataType: '1.1',
	isRetail: false,
	isInvoice: true,
	serviceOnly: false,
	nextNumber: 3
});
const PSL = seriesRow('ΠΣΛ-Α', 5, {
	description: 'Πιστωτικό στοιχείο λιανικής',
	myDataType: '11.4',
	isCredit: true,
	isDefault: true,
	serviceOnly: false,
	nextNumber: 2
});
const APYK = seriesRow('ΑΠΥ-Κ', 6, {
	description: 'Απόδειξη παροχής υπηρεσιών κατ’ οίκον',
	isDefault: false,
	nextNumber: 12
});
const OFFICE = [APY, ALP, TPY, TIP, PSL];

type Line = {
	lineNumber: number;
	description: string;
	type: string;
	quantity: number;
	cents: number;
};
type State = {
	version: number;
	series: Row;
	business: boolean;
	lines: Line[];
	policy: Policy;
	answer: 'GRANTED_AT_ASKED' | 'NOT_GRANTED_AT_ASKED' | null;
};

const service = (quantity = 1, cents = 3000): Line => ({
	lineNumber: 1,
	description: 'Ιατρική γνωμάτευση / πιστοποιητικό',
	type: 'service',
	quantity,
	cents
});

const taxIdOf = (version: number) =>
	`0199a0d0-0000-7000-8000-0000000002${String(version).padStart(2, '0')}`;

/** The server's invoice tax of ΤΠΥ-Α (the rule: 20 % of the net; «over» from 300,00 € gross; the fee 1,2 %). */
function taxesOf(state: State, net: number) {
	if (state.series.myDataType !== '2.1') return [];
	const fee = state.policy === 'fee';
	const ifGranted = Math.round((net * (fee ? 1.2 : 20)) / 100);
	const asks = state.policy === 'ask' || fee;
	const proceed = asks
		? (state.answer ?? 'NOT_ASKED_YET')
		: state.policy === 'auto'
			? 'AUTO_GRANTED'
			: 'AUTO_GRANTED_OVER';
	const on = asks ? state.answer === 'GRANTED_AT_ASKED' : state.policy === 'auto' || net > 30000;
	return [
		{
			id: taxIdOf(state.version),
			sourceDocumentSeriesTaxId: RULE,
			category: fee ? 'DIGITAL_TRANSACTION_FEE' : 'WITHHOLDING_TAX',
			categoryCode: fee ? 4 : 1,
			taxCategory: fee ? 1 : 3,
			taxPercent: fee ? 1.2 : 20,
			proceed,
			needsAnswer: proceed === 'NOT_ASKED_YET',
			thresholdGrossAmountInCents: state.policy === 'over' ? 30000 : 0,
			taxAmountInCents: !fee && on ? ifGranted : 0,
			feeAmountInCents: fee && on ? ifGranted : 0,
			amountIfGrantedInCents: ifGranted,
			underlyingAmountInCents: net,
			willBePaid: on,
			isWithholding: !fee,
			isFee: fee
		}
	];
}

function view(state: State) {
	const net = state.lines.reduce((sum, entry) => sum + entry.quantity * entry.cents, 0);
	const taxes = taxesOf(state, net);
	const tax = taxes.reduce((sum, entry) => sum + entry.taxAmountInCents, 0);
	const fee = taxes.reduce((sum, entry) => sum + entry.feeAmountInCents, 0);
	const invoice = state.series.isInvoice;
	const blockers = [
		...(invoice && !state.business ? ['COUNTERPART_REQUIRED'] : []),
		...(taxes.some((entry) => entry.needsAnswer) ? ['TAX_ANSWER_MISSING'] : [])
	];
	return {
		id: CART,
		officeId: SEAT,
		status: 'ACTIVE',
		version: state.version,
		series: {
			id: state.series.id,
			series: 'Α',
			abbreviation: state.series.abbreviation,
			description: state.series.description,
			nextNumberPeek: state.series.nextNumber,
			characteristics: { isInvoice: invoice },
			serviceOnly: state.series.serviceOnly,
			goodsSeries: null
		},
		counterpart: state.business
			? {
					source: 'TRADER',
					snapshot: {
						name: 'Φαρμακευτική Αττικής Α.Ε.',
						taxNumberMasked: '•••••0152',
						country: 'GR',
						city: 'Αθήνα'
					}
				}
			: null,
		notes: null,
		lines: state.lines.map((entry) => ({
			id: `0199a0d0-0000-7000-8000-0000000001${String(entry.lineNumber).padStart(2, '0')}`,
			lineNumber: entry.lineNumber,
			description: entry.description,
			measurementUnit: 'piece',
			type: entry.type,
			quantity: entry.quantity,
			grossUnitAmountInCents: entry.cents,
			vatRate: 0,
			vatExemption: 7,
			totalAmountInCents: entry.quantity * entry.cents,
			maxSellingPriceInCents: null,
			maxSellingQuantity: null,
			warnings: []
		})),
		vatTable: [{ vatRate: 0, netAmountInCents: net, vatAmountInCents: 0, totalAmountInCents: net }],
		totals: {
			netAmountInCents: net,
			vatAmountInCents: 0,
			feeAmountInCents: fee,
			taxAmountInCents: tax,
			totalAmountInCents: net + fee - tax
		},
		taxes,
		readiness: { account: { blocked: false }, checkoutBlockers: blockers }
	};
}

type Reply = { status: number; body: unknown };
type Call = { method: string; path: string; body: unknown };
const ok = (data: unknown): Reply => ({
	status: 200,
	body: { status: 'success', message: '', data }
});
const refused = (status: number, errorCode: string): Reply => ({
	status,
	body: { errorCode, errorMessage: 'refused' }
});

const CATALOGUE = {
	categories: [
		{
			category: 'WITHHOLDING_TAX',
			code: 1,
			label: 'Παρακρατούμενοι φόροι',
			subcategories: [
				{ taxCategory: 3, label: "Περιπτ. δ' - Αμοιβές συμβουλών διοίκησης - 20%", percent: 20 }
			]
		},
		{
			category: 'DIGITAL_TRANSACTION_FEE',
			code: 4,
			label: 'Τέλος ψηφιακής συναλλαγής',
			subcategories: [{ taxCategory: 1, label: 'Τέλος ψηφιακής συναλλαγής 1,2%', percent: 1.2 }]
		}
	],
	policies: []
};

function serve(start: Partial<State>, options: { office?: Row[]; writes?: Reply[] } = {}) {
	const calls: Call[] = [];
	const state: State = {
		version: 4,
		series: APY,
		business: false,
		lines: [service(), { ...service(), lineNumber: 2, description: 'Ηλεκτροκαρδιογράφημα' }],
		policy: 'ask',
		answer: null,
		...start
	};
	const office = options.office ?? OFFICE;
	const planned = [...(options.writes ?? [])];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(String(input));
			const method = init?.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const body = init?.body ? JSON.parse(String(init.body)) : undefined;
			calls.push({ method, path, body });
			let reply: Reply = refused(404, 'EC404');
			if (path === '/doctor/activation/readiness') {
				reply = ok({
					blockers: [],
					facts: { payments: { offices: [{ officeId: SEAT, branchExists: true }] } }
				});
			} else if (path === `/erp-cart/carts/${CART}` && method === 'GET') {
				reply = ok(view(state));
			} else if (path === SERIES_PATH && url.searchParams.get('financialBranchId') === SEAT) {
				reply = ok(office);
			} else if (path === CATALOGUE_PATH) {
				reply = ok(CATALOGUE);
			} else if (method === 'PUT') {
				const next = planned.shift();
				if (next) {
					reply = next;
				} else if (body?.expectedVersion !== state.version) {
					reply = refused(409, 'EC415');
				} else if (path.endsWith('/series')) {
					const chosen = office.find((row) => row.id === body.documentSeriesId);
					if (!chosen) {
						reply = refused(404, 'EC404');
					} else {
						if (chosen.id !== state.series.id) state.answer = null;
						if (!chosen.isInvoice) state.business = false;
						state.series = chosen;
						state.version += 1;
						reply = ok(view(state));
					}
				} else if (path.endsWith('/taxes/answers')) {
					const [answer] = body.answers;
					if (answer.taxId !== taxIdOf(state.version)) {
						reply = refused(404, 'EC404');
					} else {
						state.answer = answer.proceed;
						state.version += 1;
						reply = ok(view(state));
					}
				}
			}
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
	return { calls, state };
}

function open(start: Partial<State> = {}, options: { office?: Row[]; writes?: Reply[] } = {}) {
	const { calls, state } = serve(start, options);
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
			kind: 'doctor',
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status: 'ACTIVE', endsAt: '2027-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	render(Harness, { props: { client, session, standing, toasts, cartId: CART, places: null } });
	const writes = () => calls.filter((call) => call.method !== 'GET');
	const reads = (path: string) =>
		calls.filter((call) => call.method === 'GET' && call.path === path);
	const messages = () => show.mock.calls.map(([entry]) => entry.message);
	return { calls, state, writes, reads, messages };
}

/** The words of an element, the currency's no-break space as a space. */
const words = (element: HTMLElement) => (element.textContent ?? '').replace(/\s+/gu, ' ').trim();
const ready = () => screen.findByTestId('till-sale-total');
const rowOf = (series: Row) => screen.getByTestId(`till-sale-series-sheet-row-${series.id}`);

async function openSheet() {
	await fireEvent.click(screen.getByTestId('till-sale-series-change'));
	return screen.findByTestId('till-sale-series-sheet-body');
}

beforeEach(() => {
	vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('🔴 screen 110 «Παραστατικό για αυτή την απόδειξη» (wave 6.2, card w62-w9; D-W62-94 … 97)', () => {
	it('🔴 D-W62-94 (negative): nothing written on opening 107 nor the window; the office’s series read only with «Αλλαγή», no new address', async () => {
		const { calls, writes, reads } = open();
		await ready();
		expect(reads(SERIES_PATH)).toHaveLength(0);
		expect(reads(CATALOGUE_PATH)).toHaveLength(0);
		expect(screen.getByTestId('till-sale-series-change').tagName).toBe('BUTTON');
		expect(screen.getByTestId('till-sale-series-change')).toHaveAttribute(
			'aria-haspopup',
			'dialog'
		);
		await openSheet();
		expect(reads(SERIES_PATH)).toHaveLength(1);
		expect(writes()).toEqual([]);
		expect(calls.every((call) => call.method === 'GET')).toBe(true);
	});

	it('D-W62-95 (`q10=sheet`): the title, «Μόνο για αυτή…», «Αποδείξεις» / «Τιμολόγια» + «Θέλουν πελάτη…»; no credit; chip, words, «θα πάρει τον αριθμό **{ν}**» (U-275) with «ανοίγει πρώτη» / «προεπιλογή για επιχείρηση»; the receipt’s series chosen; «Κλείσιμο»', async () => {
		open();
		await ready();
		const body = await openSheet();
		const dialog = screen.getByTestId('till-sale-series-sheet');
		expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Παραστατικό για αυτή την απόδειξη'
		);
		expect(body).toHaveTextContent(
			'Μόνο για αυτή. Οι επόμενες ανοίγουν πάλι με ΑΠΥ-Α· την προεπιλογή την αλλάζετε στις «Σειρές παραστατικών».'
		);
		const receipts = screen.getByTestId('till-sale-series-sheet-group-receipts');
		const invoices = screen.getByTestId('till-sale-series-sheet-group-invoices');
		expect(within(receipts).getByRole('heading', { level: 3 })).toHaveTextContent('Αποδείξεις');
		expect(within(invoices).getByRole('heading', { level: 3 })).toHaveTextContent('Τιμολόγια');
		expect(within(invoices).getByTestId('till-sale-series-sheet-group-hint')).toHaveTextContent(
			'Θέλουν πελάτη επιχείρηση με ΑΦΜ.'
		);
		expect(within(receipts).getByRole('radiogroup', { name: 'Αποδείξεις' })).toBeInTheDocument();
		expect(within(body).queryByText('ΠΣΛ-Α')).toBeNull();
		expect(
			within(body)
				.getAllByRole('radio')
				.map((radio) => words(radio))
		).toEqual([
			'ΑΠΥ-Α Απόδειξη παροχής υπηρεσιών θα πάρει τον αριθμό 129 · ανοίγει πρώτη',
			'ΑΛΠ-Α Απόδειξη λιανικής πώλησης θα πάρει τον αριθμό 41',
			'ΤΠΥ-Α Τιμολόγιο παροχής υπηρεσιών θα πάρει τον αριθμό 15 · προεπιλογή για επιχείρηση',
			'ΤΙΠ-Α Τιμολόγιο πώλησης θα πάρει τον αριθμό 3'
		]);
		const number = within(rowOf(TPY)).getByTestId(`till-sale-series-sheet-row-${TPY.id}-number`);
		expect(number.tagName).toBe('B');
		expect(number).toHaveClass('font-semibold', 'text-foreground');
		expect(within(rowOf(APY)).getByText('ΑΠΥ-Α')).toHaveAttribute('data-slot', 'code-chip');
		expect(rowOf(APY)).toHaveAttribute('aria-checked', 'true');
		expect(rowOf(TPY)).toHaveAttribute('aria-checked', 'false');
		for (const radio of within(body).getAllByRole('radio')) {
			expect(radio).toHaveClass('min-h-control-xl');
			expect(radio.className).not.toMatch(/hover:/u);
		}
		await fireEvent.click(screen.getByTestId('till-sale-series-sheet-close-button'));
		await waitFor(() => expect(screen.queryByTestId('till-sale-series-sheet-body')).toBeNull());
	});

	it('D-W62-95 (`q10=two`): a second series of services follows the first, with no mark', async () => {
		open({}, { office: [APY, APYK, ALP, TPY, TIP] });
		await ready();
		const body = await openSheet();
		const receipts = within(body).getByTestId('till-sale-series-sheet-group-receipts');
		expect(
			within(receipts)
				.getAllByRole('radio')
				.map((radio) => words(radio))
		).toEqual([
			'ΑΠΥ-Α Απόδειξη παροχής υπηρεσιών θα πάρει τον αριθμό 129 · ανοίγει πρώτη',
			'ΑΠΥ-Κ Απόδειξη παροχής υπηρεσιών κατ’ οίκον θα πάρει τον αριθμό 12',
			'ΑΛΠ-Α Απόδειξη λιανικής πώλησης θα πάρει τον αριθμό 41'
		]);
	});

	it('🔴 D-W62-96 (`q10=goods`): with goods, the series of services only are closed with their reason, no number — and a press on one writes NOTHING', async () => {
		const { writes } = open({
			series: ALP,
			lines: [service(), { ...service(), lineNumber: 2, description: 'Αναλώσιμα', type: 'good' }]
		});
		await ready();
		await openSheet();
		for (const series of [APY, TPY]) {
			expect(rowOf(series)).toBeDisabled();
			expect(rowOf(series)).toHaveAttribute('data-closed', 'true');
			expect(words(rowOf(series))).toContain('Δέχεται μόνο υπηρεσίες· η απόδειξη έχει αγαθά.');
			expect(within(rowOf(series)).queryByText(String(series.nextNumber))).toBeNull();
		}
		expect(rowOf(ALP)).not.toBeDisabled();
		expect(rowOf(TIP)).not.toBeDisabled();
		await fireEvent.click(rowOf(APY));
		expect(writes()).toEqual([]);
	});

	it('🔴 D-W62-97: the series the receipt has — the window closes, NOTHING written, no toast', async () => {
		const { writes, messages } = open();
		await ready();
		await openSheet();
		await fireEvent.click(rowOf(APY));
		await waitFor(() => expect(screen.queryByTestId('till-sale-series-sheet-body')).toBeNull());
		expect(writes()).toEqual([]);
		expect(messages()).toEqual([]);
	});

	it('🔴 D-W62-97 (ΑΠΥ ⇒ ΤΠΥ): ONE `PUT series` with the version, the window closes, «Αυτή η απόδειξη: …»; «Λείπει» and the taxes’ card show — (ΤΠΥ ⇒ ΑΠΥ) the card leaves', async () => {
		const { writes, messages } = open();
		await ready();
		await openSheet();
		await fireEvent.click(rowOf(TPY));
		await waitFor(() =>
			expect(messages()).toEqual(['Αυτή η απόδειξη: Τιμολόγιο παροχής υπηρεσιών (ΤΠΥ-Α)'])
		);
		expect(writes()).toEqual([
			{
				method: 'PUT',
				path: `/erp-cart/carts/${CART}/series`,
				body: { expectedVersion: 4, documentSeriesId: TPY.id }
			}
		]);
		expect(screen.queryByTestId('till-sale-series-sheet-body')).toBeNull();
		expect(screen.getByTestId('till-sale-document')).toHaveAttribute('data-series', 'ΤΠΥ-Α');
		expect(screen.getByTestId('till-sale-customer-missing')).toHaveTextContent(
			'Το τιμολόγιο θέλει επιχείρηση με ΑΦΜ.'
		);
		expect(await screen.findByTestId('till-sale-taxes')).toHaveTextContent('Φόροι του τιμολογίου');
		expect(screen.getByTestId('till-sale-tax-withholding-required')).toHaveTextContent(
			'Απαντήστε πριν από την πληρωμή.'
		);
		await openSheet();
		await fireEvent.click(rowOf(APY));
		await waitFor(() => expect(screen.queryByTestId('till-sale-taxes')).toBeNull());
		expect(writes().map((call) => call.body)).toEqual([
			{ expectedVersion: 4, documentSeriesId: TPY.id },
			{ expectedVersion: 5, documentSeriesId: APY.id }
		]);
		expect(screen.queryByTestId('till-sale-total-tax')).toBeNull();
		expect(screen.queryByTestId('till-sale-customer-missing')).toBeNull();
	});

	it('🔴 D-W62-97: a 409 says nothing and reads the receipt again (no second write); a 429 says 107’s words, the series stays; the list is read again at the next opening', async () => {
		const first = open({}, { writes: [refused(409, 'EC415')] });
		await ready();
		await openSheet();
		await fireEvent.click(rowOf(TPY));
		await waitFor(() => expect(first.reads(`/erp-cart/carts/${CART}`)).toHaveLength(2));
		expect(first.writes()).toHaveLength(1);
		expect(first.messages()).toEqual([]);
		await openSheet();
		await waitFor(() => expect(first.reads(SERIES_PATH)).toHaveLength(2));
		cleanup();
		vi.unstubAllGlobals();
		const second = open({}, { writes: [refused(429, 'EC429')] });
		await ready();
		await openSheet();
		await fireEvent.click(rowOf(TPY));
		await waitFor(() => expect(second.messages()).toHaveLength(1));
		expect(second.messages()[0]).not.toMatch(/Αυτή η απόδειξη/u);
		expect(screen.getByTestId('till-sale-document')).toHaveAttribute('data-series', 'ΑΠΥ-Α');
		expect(second.writes()).toHaveLength(1);
	});
});

describe('🔴 «Φόροι του τιμολογίου» and «Σύνολο» on 107 (wave 6.2, card w62-w9; D-W62-90, D-W62-98, D-W62-99)', () => {
	const invoice = (
		policy: Policy,
		quantity: number,
		extra: Partial<State> = {}
	): Partial<State> => ({
		series: TPY,
		business: true,
		policy,
		lines: [service(quantity)],
		...extra
	});

	it('D-W62-98 · D-W62-99 (`q10=over`): above its threshold «−72,00 €», «…όπως ορίσατε στη σειρά ΤΠΥ-Α.»; «Σύνολο» «Παρακράτηση φόρου 20 % −72,00 €» before «Πληρωτέο 288,00 €»', async () => {
		open(invoice('over', 12));
		await ready();
		const card = screen.getByTestId('till-sale-tax-withholding');
		expect(words(within(card).getByTestId('till-sale-tax-withholding-title'))).toBe(
			'Παρακράτηση φόρου 20 %'
		);
		expect(words(within(card).getByTestId('till-sale-tax-withholding-value'))).toBe('−72,00 €');
		expect(words(within(card).getByTestId('till-sale-tax-withholding-line'))).toBe(
			'Μπαίνει μόνη της πάνω από 300,00 €, όπως ορίσατε στη σειρά ΤΠΥ-Α.'
		);
		expect(within(card).queryByRole('radio')).toBeNull();
		expect(words(screen.getByTestId('till-sale-total-tax'))).toBe(
			'Παρακράτηση φόρου 20 % −72,00 €'
		);
		const total = screen.getByTestId('till-sale-total');
		const rows = [...total.querySelectorAll('[data-testid]')].map((row) =>
			row.getAttribute('data-testid')
		);
		expect(rows.indexOf('till-sale-total-tax')).toBeLessThan(
			rows.indexOf('till-sale-total-payable')
		);
		expect(rows.indexOf('till-sale-total-tax')).toBeGreaterThan(
			rows.indexOf('till-sale-total-vat')
		);
		expect(words(screen.getByTestId('till-sale-total-payable'))).toBe('Πληρωτέο 288,00 €');
		const order = [
			...screen.getByTestId('till-sale-receipt').querySelectorAll('[data-testid]')
		].map((node) => node.getAttribute('data-testid'));
		expect(order.indexOf('till-sale-taxes')).toBeGreaterThan(order.indexOf('till-sale-adds'));
		expect(order.indexOf('till-sale-taxes')).toBeLessThan(order.indexOf('till-sale-note'));
	});

	it('D-W62-98 (`q10=under`): «Όχι σε αυτό το τιμολόγιο», «…πάνω από 300,00 €· αυτό είναι 240,00 €.»; no row in «Σύνολο»', async () => {
		open(invoice('over', 8));
		await ready();
		expect(words(screen.getByTestId('till-sale-tax-withholding-value'))).toBe(
			'Όχι σε αυτό το τιμολόγιο'
		);
		expect(words(screen.getByTestId('till-sale-tax-withholding-line'))).toBe(
			'Μπαίνει μόνη της πάνω από 300,00 €· αυτό είναι 240,00 €.'
		);
		expect(screen.queryByTestId('till-sale-total-tax')).toBeNull();
		expect(words(screen.getByTestId('till-sale-total-payable'))).toBe('Πληρωτέο 240,00 €');
	});

	it('D-W62-98: «Πάντα» — «−72,00 €», «Μπαίνει μόνη της, όπως ορίσατε στη σειρά ΤΠΥ-Α.»', async () => {
		open(invoice('auto', 12));
		await ready();
		expect(words(screen.getByTestId('till-sale-tax-withholding-value'))).toBe('−72,00 €');
		expect(words(screen.getByTestId('till-sale-tax-withholding-line'))).toBe(
			'Μπαίνει μόνη της, όπως ορίσατε στη σειρά ΤΠΥ-Α.'
		);
	});

	it('D-W62-98 (the fee): 103’s word, «Ναι · +{ποσό}», «Σύνολο» «+{ποσό}» once it goes on', async () => {
		open(invoice('fee', 12, { answer: 'GRANTED_AT_ASKED' }));
		await ready();
		const card = await screen.findByTestId('till-sale-tax-fee');
		expect(words(within(card).getByTestId('till-sale-tax-fee-title'))).toBe(
			'Τέλος ψηφιακής συναλλαγής'
		);
		expect(
			within(card)
				.getAllByRole('radio')
				.map((radio) => words(radio))
		).toEqual(['Ναι · +4,32 €', 'Όχι']);
		expect(words(screen.getByTestId('till-sale-total-tax'))).toBe(
			'Τέλος ψηφιακής συναλλαγής +4,32 €'
		);
		expect(words(screen.getByTestId('till-sale-total-payable'))).toBe('Πληρωτέο 364,32 €');
	});

	it('🔴 D-W62-90 · D-W62-98 (`q10=ask`): the kind of the catalogue, «Απαντήστε…» in the colour of a fault; «Ναι» ⇒ «Όχι» ⇒ «Ναι» — three writes, each with the tax’s id and version of the LAST answer; «Ναι» again writes nothing', async () => {
		const { writes, reads } = open(invoice('ask', 12));
		await ready();
		const card = screen.getByTestId('till-sale-tax-withholding');
		await waitFor(() =>
			expect(words(within(card).getByTestId('till-sale-tax-withholding-line'))).toBe(
				"Περιπτ. δ' - Αμοιβές συμβουλών διοίκησης - 20%. Η σειρά ΤΠΥ-Α ρωτά σε κάθε τιμολόγιο."
			)
		);
		expect(reads(CATALOGUE_PATH)).toHaveLength(1);
		expect(within(card).getByTestId('till-sale-tax-withholding-required')).toHaveClass(
			'text-danger-text'
		);
		const group = within(card).getByRole('radiogroup', { name: 'Παρακράτηση φόρου 20 %' });
		const radio = (name: 'yes' | 'no') =>
			within(group).getAllByRole('radio')[name === 'yes' ? 0 : 1];
		expect(
			within(group)
				.getAllByRole('radio')
				.map((entry) => words(entry))
		).toEqual(['Ναι · −72,00 €', 'Όχι']);
		expect(words(screen.getByTestId('till-sale-total-payable'))).toBe('Πληρωτέο 360,00 €');

		await fireEvent.click(radio('yes'));
		await waitFor(() =>
			expect(words(screen.getByTestId('till-sale-total-payable'))).toBe('Πληρωτέο 288,00 €')
		);
		expect(radio('yes')).toHaveAttribute('aria-checked', 'true');
		expect(screen.queryByTestId('till-sale-tax-withholding-required')).toBeNull();
		expect(words(screen.getByTestId('till-sale-total-tax'))).toBe(
			'Παρακράτηση φόρου 20 % −72,00 €'
		);

		await fireEvent.click(radio('no'));
		await waitFor(() =>
			expect(words(screen.getByTestId('till-sale-total-payable'))).toBe('Πληρωτέο 360,00 €')
		);
		expect(screen.queryByTestId('till-sale-total-tax')).toBeNull();

		await fireEvent.click(radio('yes'));
		await waitFor(() =>
			expect(words(screen.getByTestId('till-sale-total-payable'))).toBe('Πληρωτέο 288,00 €')
		);
		await fireEvent.click(radio('yes'));
		await waitFor(() => expect(writes()).toHaveLength(3));
		expect(writes()).toEqual([
			{
				method: 'PUT',
				path: `/erp-cart/carts/${CART}/taxes/answers`,
				body: { expectedVersion: 4, answers: [{ taxId: taxIdOf(4), proceed: 'GRANTED_AT_ASKED' }] }
			},
			{
				method: 'PUT',
				path: `/erp-cart/carts/${CART}/taxes/answers`,
				body: {
					expectedVersion: 5,
					answers: [{ taxId: taxIdOf(5), proceed: 'NOT_GRANTED_AT_ASKED' }]
				}
			},
			{
				method: 'PUT',
				path: `/erp-cart/carts/${CART}/taxes/answers`,
				body: { expectedVersion: 6, answers: [{ taxId: taxIdOf(6), proceed: 'GRANTED_AT_ASKED' }] }
			}
		]);
	});

	it('D-W62-98 (`q10=askyes`): «Ναι» chosen, no «Απαντήστε…», the row in «Σύνολο»', async () => {
		open(invoice('ask', 12, { answer: 'GRANTED_AT_ASKED' }));
		await ready();
		const card = screen.getByTestId('till-sale-tax-withholding');
		expect(card).toHaveAttribute('data-answer', 'yes');
		expect(within(card).getAllByRole('radio')[0]).toHaveAttribute('aria-checked', 'true');
		expect(within(card).getAllByRole('radio')[1]).toHaveAttribute('aria-checked', 'false');
		expect(screen.queryByTestId('till-sale-tax-withholding-required')).toBeNull();
		expect(words(screen.getByTestId('till-sale-total-tax'))).toBe(
			'Παρακράτηση φόρου 20 % −72,00 €'
		);
	});

	it('🔴 D-W62-90 (`w62-b9` §8.2): ΤΠΥ ⇒ ΑΠΥ ⇒ ΤΠΥ — the tax asks again («Απαντήστε…»), the customer «Λείπει»', async () => {
		const { writes } = open(invoice('ask', 12, { answer: 'GRANTED_AT_ASKED' }));
		await ready();
		await openSheet();
		await fireEvent.click(rowOf(APY));
		await waitFor(() => expect(screen.queryByTestId('till-sale-taxes')).toBeNull());
		await openSheet();
		await fireEvent.click(rowOf(TPY));
		expect(await screen.findByTestId('till-sale-tax-withholding-required')).toHaveTextContent(
			'Απαντήστε πριν από την πληρωμή.'
		);
		expect(screen.getByTestId('till-sale-customer-missing')).toBeInTheDocument();
		expect(writes()).toHaveLength(2);
	});

	it('D-W62-98 (negative): no tax — no card, no row, no catalogue read', async () => {
		const { reads } = open();
		await ready();
		expect(screen.queryByTestId('till-sale-taxes')).toBeNull();
		expect(screen.queryByTestId('till-sale-total-tax')).toBeNull();
		expect(reads(CATALOGUE_PATH)).toHaveLength(0);
	});

	it('D-W62-98 (English): the card in the reader’s language', async () => {
		const { calls } = serve(invoice('ask', 12));
		const client = new QueryClient({
			defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
		});
		render(Harness, { props: { client, cartId: CART, locale: 'en', places: null } });
		const card = await screen.findByTestId('till-sale-tax-withholding');
		expect(words(card)).toContain('Tax withholding 20 %');
		expect(words(card)).toContain('Answer before the payment.');
		expect(
			within(card)
				.getAllByRole('radio')
				.map((radio) => words(radio))
		).toEqual(['Yes · −€72.00', 'No']);
		expect(screen.getByTestId('till-sale-series-change')).toHaveAccessibleName('Change, Document');
		expect(calls.every((call) => call.method === 'GET')).toBe(true);
	});
});
