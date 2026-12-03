import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import Harness from '$modules/till/ui/settings/page/till-settings.harness.svelte';
import type { TillSeriesPage } from '../types';

/*
 * Wave 6.1 · screen 103 «Η σειρά» (U-251, U-255, U-259; D-W61-69 … 6H): the pages under «Σειρές παραστατικών» — a new
 * series, one series, one of its taxes — inside the page of «Ρυθμίσεις ταμείου». The server stubbed at `fetch` (the
 * contract's envelopes, `w61-b6` «Σχήματα» and «Κωδικοί άρνησης»), its state kept here so a write changes what is read
 * next; made-up offices, series and taxes.
 */

const PIRAEUS = '0199c000-0000-7000-8000-000000000101';
const ATHENS = '0199c000-0000-7000-8000-000000000102';
const GLYFADA = '0199c000-0000-7000-8000-000000000103';
const SERIES_PATH = '/erp-document-series/document-series';
const CATALOGUE_PATH = '/erp-document-series/options/series-tax-categories';

const PLACES: TillOfficePlace[] = [
	{
		id: PIRAEUS,
		title: 'Λεωφ. Κηφισίας 120',
		town: '115 26 Αθήνα',
		address: 'Λεωφ. Κηφισίας 120, 115 26 Αθήνα'
	},
	{ id: ATHENS, title: 'Πατησίων 45', town: '106 81 Αθήνα', address: 'Πατησίων 45, 106 81 Αθήνα' },
	{
		id: GLYFADA,
		title: 'Ηρώων Πολυτεχνείου 8',
		town: '185 36 Πειραιάς',
		address: 'Ηρώων Πολυτεχνείου 8, 185 36 Πειραιάς'
	}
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
const BRANCHES = [branchRow(PIRAEUS, 0), branchRow(ATHENS, 1)];

const KINDS = {
	apy: ['11.2', 'Απόδειξη παροχής υπηρεσιών', { isRetail: true }],
	alp: ['11.1', 'Απόδειξη λιανικής πώλησης', { isRetail: true }],
	tpy: ['2.1', 'Τιμολόγιο παροχής υπηρεσιών', { isInvoice: true, isTaxFee: true }],
	tip: ['1.1', 'Τιμολόγιο πώλησης', { isInvoice: true }],
	psl: ['11.4', 'Πιστωτικό στοιχείο λιανικής', { isRetail: true, isCredit: true }],
	ptms: ['5.2', 'Πιστωτικό τιμολόγιο', { isInvoice: true, isCredit: true }]
} as const;

/** A made-up series of the contract's shape (`GET …/{id}`): the list's row and the three facts of screen 103. */
function seriesRow(
	id: string,
	kind: keyof typeof KINDS,
	code: string,
	extra: Record<string, unknown> = {}
): Record<string, unknown> {
	const [myDataType, description, flags] = KINDS[kind];
	return {
		id,
		financialBranchId: PIRAEUS,
		series: code,
		abbreviation: code,
		description,
		startNumber: 1,
		myDataType,
		type: 'retail-sale',
		isCredit: false,
		isSale: true,
		isRetail: false,
		isInvoice: false,
		isCorrelated: false,
		isTaxFee: false,
		createdAt: '2026-11-01T10:00:00.000Z',
		updatedAt: '2026-11-27T10:00:00.000Z',
		isDefault: true,
		isStart: false,
		nextNumber: 1,
		busy: false,
		archivedAt: null,
		lastDocument: null,
		issuedCount: 0,
		isOnlyOfKind: true,
		afterRemoval: { defaultSeries: null, startSeries: null },
		...flags,
		...extra
	};
}

const APY = '0199c000-0000-7000-8000-000000000201';
const ALP = '0199c000-0000-7000-8000-000000000202';
const TPY = '0199c000-0000-7000-8000-000000000203';
const APY_K = '0199c000-0000-7000-8000-000000000204';

/** The seat of `demo-doctor-three-offices`: its six, with what they issued (`w61-b6` «Seed»). */
function seatSeries(): Record<string, Record<string, unknown>> {
	return {
		[APY]: seriesRow(APY, 'apy', 'ΑΠΥ-Α', {
			issuedCount: 128,
			nextNumber: 129,
			isStart: true,
			afterRemoval: { defaultSeries: null, startSeries: { id: TPY, name: 'ΤΠΥ-Α' } }
		}),
		[ALP]: seriesRow(ALP, 'alp', 'ΑΛΠ-Α'),
		[TPY]: seriesRow(TPY, 'tpy', 'ΤΠΥ-Α', { issuedCount: 14, nextNumber: 15 })
	};
}

const WITHHOLDING = {
	id: '0199c000-0000-7000-8000-000000000301',
	documentSeriesId: TPY,
	category: 'WITHHOLDING_TAX',
	categoryCode: 1,
	taxCategory: 3,
	taxPercent: 20,
	policy: 'AUTO_OVER_THRESHOLD',
	policyCode: 3,
	thresholdGrossAmountInCents: 30000,
	defaultAmountInCents: 0,
	createdAt: '2026-11-01T10:00:00.000Z',
	updatedAt: '2026-11-01T10:00:00.000Z'
};
// The server's own words (`'` where the prototype writes `΄`): shown as they are, never translated.
const CATALOGUE = {
	categories: [
		{
			category: 'WITHHOLDING_TAX',
			code: 1,
			label: 'Παρακρατούμενοι φόροι',
			subcategories: [
				{ taxCategory: 1, label: "Περιπτ. β' - Τόκοι - 15%", percent: 15 },
				{ taxCategory: 2, label: "Περιπτ. γ' - Δικαιώματα - 20%", percent: 20 },
				{ taxCategory: 3, label: "Περιπτ. δ' - Αμοιβές συμβουλών διοίκησης - 20%", percent: 20 }
			]
		},
		{
			category: 'DIGITAL_TRANSACTION_FEE',
			code: 4,
			label: 'Τέλος ψηφιακής συναλλαγής',
			subcategories: [
				{ taxCategory: 1, label: 'Τέλος ψηφιακής συναλλαγής 1,2%', percent: 1.2 },
				{ taxCategory: 2, label: 'Τέλος ψηφιακής συναλλαγής 2,4%', percent: 2.4 }
			]
		}
	],
	policies: []
};
const NAMES = {
	'11.2': 'ΑΠΥ-Γ',
	'11.1': 'ΑΛΠ-Γ',
	'2.1': 'ΤΠΥ-Γ',
	'1.1': 'ΤΙΠ-Γ',
	'11.4': 'ΠΣΛ-Γ',
	'5.2': 'ΠΤΜΣ-Γ'
};

type Reply = { status: number; body: unknown };
type Server = {
	branches?: unknown[];
	series?: Record<string, Record<string, unknown>>;
	taxes?: Record<string, unknown[]>;
	names?: Reply;
	detailRead?: Reply;
	create?: Reply;
	update?: Reply;
	remove?: Reply;
	archive?: Reply;
	put?: Reply;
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

/** The server of the pages: its reads from the state kept here, its writes as the spec says; every call kept. */
function serve(server: Server) {
	const calls: Call[] = [];
	const all = () => Object.values(server.series ?? {});
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const method = init?.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const search = Object.fromEntries(url.searchParams);
			const body = init?.body ? JSON.parse(String(init.body)) : undefined;
			calls.push({ method, path, search, body });
			const tail = path.startsWith(`${SERIES_PATH}/`) ? path.slice(SERIES_PATH.length + 1) : '';
			const [id, sub, category] = tail.split('/');
			let reply: Reply = { status: 404, body: {} };
			if (path === '/doctor/activation/readiness') reply = ok({ blockers: [] });
			else if (path === '/erp-issuer/branches') reply = ok(server.branches ?? BRANCHES);
			else if (path === CATALOGUE_PATH) reply = ok(CATALOGUE);
			else if (path === SERIES_PATH && method === 'GET') {
				reply = ok(
					search.archived === 'true'
						? []
						: all().filter((row) => row.financialBranchId === search.financialBranchId)
				);
			} else if (path === SERIES_PATH && method === 'POST') {
				reply = server.create ?? ok(seriesRow(APY_K, 'apy', String(body?.abbreviation)), 201);
			} else if (tail === 'new-names') reply = server.names ?? ok(NAMES);
			else if (id && !sub && method === 'GET') {
				reply = server.detailRead ?? (server.series?.[id] ? ok(server.series[id]) : reply);
			} else if (id && !sub && method === 'PATCH') {
				reply = server.update ?? ok(server.series?.[id]);
			} else if (id && !sub && method === 'DELETE') reply = server.remove ?? ok({ id });
			else if (id && sub === 'archive') reply = server.archive ?? ok(server.series?.[id]);
			else if (id && sub === 'taxes' && method === 'GET') reply = ok(server.taxes?.[id] ?? []);
			else if (id && sub === 'taxes' && category && method === 'PUT') {
				reply = server.put ?? ok(server.taxes?.[id] ?? []);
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
	page,
	wide = false,
	till = 'ACTIVE',
	seriesOffice = null
}: {
	server?: Server;
	page: TillSeriesPage;
	wide?: boolean;
	till?: 'ACTIVE' | 'EXPIRED';
	seriesOffice?: string | null;
}) {
	media(wide);
	// The same object the test keeps: what it changes later is what the server answers next.
	server.series ??= seatSeries();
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
	render(Harness, {
		props: {
			client,
			session,
			standing,
			toasts,
			section: 'series',
			places: PLACES,
			seriesOffice,
			seriesPage: page,
			onWrite
		}
	});
	return { calls, toasts, onWrite, expire };
}

const user = () => userEvent.setup({ delay: null });
const writes = (calls: Call[]) => calls.filter((call) => call.method !== 'GET');
/** A field of the page: its test id is its input's own. */
const field = (testId: string) => screen.getByTestId(testId) as HTMLInputElement;
const radios = (testId: string) => within(screen.getByTestId(testId)).getAllByRole('radio');
const checked = (testId: string) =>
	radios(testId)
		.filter((radio) => radio.getAttribute('aria-checked') === 'true')
		.map((radio) => radio.textContent?.replace(/\s+/gu, ' ').trim());
const NEW: TillSeriesPage = { kind: 'new' };
const pageOf = (seriesId: string, tax: 'withholding' | 'fee' | null = null): TillSeriesPage => ({
	kind: 'series',
	seriesId,
	tax
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('«Νέα σειρά» (wave 6.1 · screen 103, D-W61-6B)', () => {
	const ready = () => waitFor(() => expect(field('till-series-name').value).toBe('ΑΠΥ-Γ'));

	it('🔴 D-W61-6B (`m-new.png`): «Νέα σειρά», «Για το ιατρείο …», the six kinds one under another with their line, the next free name, the kind’s words at rest in «Περιγραφή», 1, «Προεπιλογή» beside another of the kind, «Άκυρο · Δημιουργία σειράς»', async () => {
		open({ page: NEW, seriesOffice: PIRAEUS });
		await ready();
		const page = screen.getByTestId('till-series-create');
		expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent('Νέα σειρά');
		expect(page).toHaveTextContent('Για το ιατρείο Λεωφ. Κηφισίας 120.');
		expect(page).toHaveTextContent('Είδος παραστατικού');
		expect(
			radios('till-series-kinds').map((radio) => radio.textContent?.replace(/\s+/gu, ' ').trim())
		).toEqual([
			'Απόδειξη παροχής υπηρεσιών Για ιδιώτες · ΑΠΥ · myDATA 11.2',
			'Απόδειξη λιανικής πώλησης Αγαθά σε ιδιώτη, π.χ. αναλώσιμα · ΑΛΠ · myDATA 11.1',
			'Τιμολόγιο παροχής υπηρεσιών Για επιχειρήσεις και επαγγελματίες · ΤΠΥ · myDATA 2.1',
			'Τιμολόγιο πώλησης Αγαθά σε επιχείρηση · ΤΙΠ · myDATA 1.1',
			'Πιστωτικό στοιχείο λιανικής Ακυρώνει απόδειξη · ΠΣΛ · myDATA 11.4',
			'Πιστωτικό τιμολόγιο Ακυρώνει τιμολόγιο · ΠΤΜΣ · myDATA 5.2'
		]);
		expect(checked('till-series-kinds')).toEqual([
			'Απόδειξη παροχής υπηρεσιών Για ιδιώτες · ΑΠΥ · myDATA 11.2'
		]);
		expect(page).toHaveTextContent(
			'Αυτό γράφει η απόδειξη πριν από τον αριθμό. Βάλαμε το επόμενο ελεύθερο· αλλάξτε το αν θέλετε.'
		);
		expect(field('till-series-description').value).toBe('');
		expect(field('till-series-description').placeholder).toBe('Απόδειξη παροχής υπηρεσιών');
		expect(field('till-series-start-number').value).toBe('1');
		expect(page).toHaveTextContent('Το 1, εκτός αν συνεχίζετε την αρίθμηση από άλλο πρόγραμμα.');
		const swap = screen.getByTestId('till-series-default');
		expect(swap).toHaveTextContent('Προεπιλογή σε αυτό το ιατρείο');
		expect(swap).toHaveTextContent(
			'Όταν χρειάζεται απόδειξη παροχής υπηρεσιών, μπαίνει αυτή η σειρά. Η άλλη μένει για να τη διαλέγετε εσείς.'
		);
		expect(screen.getByTestId('till-series-create-save')).toHaveTextContent('Δημιουργία σειράς');
		expect(screen.getByTestId('till-series-create-cancel')).toHaveTextContent('Άκυρο');
		expect(screen.getByTestId('till-series-create-back')).toHaveAttribute(
			'href',
			`/doctor/till-settings/series?office=${PIRAEUS}`
		);
	});

	it('🔴 D-W61-61 / 6B: the name follows the kind while the doctor wrote none; once written it stays; «Προεπιλογή» only beside another of the kind', async () => {
		open({
			page: NEW,
			seriesOffice: PIRAEUS,
			server: { series: { [APY]: seatSeries()[APY] } }
		});
		await ready();
		expect(screen.getByTestId('till-series-default')).toBeInTheDocument();
		await user().click(radios('till-series-kinds')[1]);
		expect(field('till-series-name').value).toBe('ΑΛΠ-Γ');
		expect(field('till-series-description').placeholder).toBe('Απόδειξη λιανικής πώλησης');
		// No ΑΛΠ in the office: nothing to choose between.
		expect(screen.queryByTestId('till-series-default')).toBeNull();
		await user().clear(field('till-series-name'));
		await user().type(field('till-series-name'), 'ΑΛΠ-Χ');
		await user().click(radios('till-series-kinds')[2]);
		expect(field('till-series-name').value).toBe('ΑΛΠ-Χ');
	});

	it('🔴 D-W61-60: «Δημιουργία σειράς» ⇒ `POST` with ONE name as `series` and `abbreviation` ⇒ «Η σειρά δημιουργήθηκε» ⇒ the list of that office, in place of this page', async () => {
		const { calls, toasts, onWrite } = open({ page: NEW, seriesOffice: PIRAEUS });
		await ready();
		await user().type(field('till-series-description'), ' Κατ’ οίκον ');
		await user().clear(field('till-series-start-number'));
		await user().type(field('till-series-start-number'), '12');
		await user().click(screen.getByTestId('till-series-default-switch'));
		await user().click(screen.getByTestId('till-series-create-save'));
		await waitFor(() => expect(toasts.current?.message).toBe('Η σειρά δημιουργήθηκε'));
		expect(writes(calls)).toEqual([
			{
				method: 'POST',
				path: SERIES_PATH,
				search: {},
				body: {
					financialBranchId: PIRAEUS,
					series: 'ΑΠΥ-Γ',
					abbreviation: 'ΑΠΥ-Γ',
					startNumber: 12,
					myDataType: '11.2',
					description: 'Κατ’ οίκον',
					isDefault: true
				}
			}
		]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-settings/series?office=${PIRAEUS}`, {
			replaceState: true
		});
		expect(onWrite).toHaveBeenCalled();
	});

	it('🔴 D-W61-6F: a name the office has — under its field at once (any case), «Δημιουργία σειράς» refused; the server’s `SERIES_NAME_TAKEN` the same', async () => {
		const { calls } = open({ page: NEW, seriesOffice: PIRAEUS });
		await ready();
		await user().clear(field('till-series-name'));
		await user().type(field('till-series-name'), 'απυ-α');
		expect(screen.getByTestId('till-series-create')).toHaveTextContent(
			'Υπάρχει ήδη σειρά με αυτό το όνομα σε αυτό το ιατρείο.'
		);
		expect(screen.getByTestId('till-series-create-save')).toBeDisabled();
		cleanup();
		const second = open({
			page: NEW,
			seriesOffice: PIRAEUS,
			server: {
				create: refused(409, 'Already exist: SERIES_NAME_TAKEN: the name is taken.', 'EC415')
			}
		});
		await ready();
		await user().click(screen.getByTestId('till-series-create-save'));
		await waitFor(() =>
			expect(screen.getByTestId('till-series-create')).toHaveTextContent(
				'Υπάρχει ήδη σειρά με αυτό το όνομα σε αυτό το ιατρείο.'
			)
		);
		expect(screen.getByTestId('till-series-create')).not.toHaveTextContent('Already exist');
		expect(writes(second.calls)).toHaveLength(1);
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W61-6F (negative): no name, no number from 1 — the page’s words under each, nothing sent; the number takes digits only', async () => {
		const { calls } = open({ page: NEW, seriesOffice: PIRAEUS });
		await ready();
		await user().clear(field('till-series-name'));
		await user().clear(field('till-series-start-number'));
		await user().type(field('till-series-start-number'), 'a0b');
		expect(field('till-series-start-number').value).toBe('0');
		await user().click(screen.getByTestId('till-series-create-save'));
		const page = screen.getByTestId('till-series-create');
		expect(page).toHaveTextContent('Γράψτε το όνομα της σειράς.');
		expect(page).toHaveTextContent('Γράψτε αριθμό από το 1 και πάνω.');
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W61-6F: 429 and any other refusal in the till’s words under the form — never the server’s', async () => {
		open({
			page: NEW,
			seriesOffice: PIRAEUS,
			server: { create: refused(429, 'Too many requests', 'EC429') }
		});
		await ready();
		await user().click(screen.getByTestId('till-series-create-save'));
		await waitFor(() =>
			expect(screen.getByTestId('till-series-create-failure')).toHaveTextContent(
				'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'
			)
		);
		cleanup();
		open({
			page: NEW,
			seriesOffice: PIRAEUS,
			server: {
				create: refused(
					403,
					'Doctor PAYMENTS license must be active before ERP module access.',
					'EC403'
				)
			}
		});
		await ready();
		await user().click(screen.getByTestId('till-series-create-save'));
		await waitFor(() =>
			expect(screen.getByTestId('till-series-create-failure')).toHaveTextContent(
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			)
		);
		expect(screen.getByTestId('till-series-create')).not.toHaveTextContent('PAYMENTS');
	});

	it('(negative) U-65.6 · D-W61-59: an office that is not the doctor’s in the search — the seat; an office without a till — the 102’s note, nothing of it read', async () => {
		const foreign = '0199c000-0000-7000-8000-000000000999';
		const first = open({ page: NEW, seriesOffice: foreign });
		await ready();
		expect(screen.getByTestId('till-series-create')).toHaveTextContent(
			'Για το ιατρείο Λεωφ. Κηφισίας 120.'
		);
		expect(first.calls.some((call) => call.search.financialBranchId === foreign)).toBe(false);
		cleanup();
		const opened = open({ page: NEW, seriesOffice: GLYFADA });
		const note = await screen.findByTestId('till-series-create-no-till');
		expect(note).toHaveTextContent('Αυτό το ιατρείο δεν έχει ταμείο');
		expect(screen.queryByTestId('till-series-create-save')).toBeNull();
		expect(opened.calls.some((call) => call.search.financialBranchId === GLYFADA)).toBe(false);
	});

	it('🔴 D-W61-6H · D-W61-6A: with an ended licence there is no «Νέα σειρά» — the section stands in its place (the screen sends the address back)', async () => {
		const { calls } = open({ page: NEW, seriesOffice: PIRAEUS, till: 'EXPIRED' });
		await waitFor(() => expect(screen.getByTestId('till-series')).toBeInTheDocument());
		expect(screen.queryByTestId('till-series-create')).toBeNull();
		expect(calls.some((call) => call.path.endsWith('/new-names'))).toBe(false);
	});
});

describe('one series (wave 6.1 · screen 103, D-W61-6C / 6D / 6F)', () => {
	const shown = () =>
		waitFor(() => expect(screen.getByTestId('till-series-status')).toBeInTheDocument());

	it('🔴 D-W61-6C (`m-open.png`): a series that issued — its code, «{είδος} · {ιατρείο}», what it issued and its next number; the name and the kind locked and why; the only one of its kind; the two taxes of an invoice; «Αρχειοθέτηση σειράς»; «Αποθήκευση» off without a change', async () => {
		open({ page: pageOf(TPY), server: { taxes: { [TPY]: [WITHHOLDING] } } });
		await shown();
		const page = screen.getByTestId('till-series-detail');
		expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent('ΤΠΥ-Α');
		expect(page).toHaveTextContent('Τιμολόγιο παροχής υπηρεσιών · Λεωφ. Κηφισίας 120');
		const status = screen.getByTestId('till-series-status');
		expect(status).toHaveTextContent('Έχει κόψει 14 παραστατικά');
		expect(status).toHaveTextContent('Επόμενος αριθμός: ΤΠΥ-Α 15.');
		expect(status.querySelector('[data-icon="receipt-text-outline"]')).not.toBeNull();
		expect(field('till-series-name').value).toBe('ΤΠΥ-Α');
		expect(field('till-series-name')).toHaveAttribute('readonly');
		expect(field('till-series-description').value).toBe('Τιμολόγιο παροχής υπηρεσιών');
		expect(field('till-series-description')).not.toHaveAttribute('readonly');
		expect(screen.getByLabelText('Είδος παραστατικού · myDATA 2.1')).toBe(
			field('till-series-kind')
		);
		expect(field('till-series-kind').value).toBe('Τιμολόγιο παροχής υπηρεσιών');
		expect(field('till-series-kind')).toHaveAttribute('readonly');
		expect(page).toHaveTextContent(
			'Το όνομα και το είδος κλειδώνουν με το πρώτο παραστατικό, για να μη σπάσει η αρίθμηση. Για άλλο όνομα φτιάξτε νέα σειρά.'
		);
		expect(screen.queryByTestId('till-series-start-number')).toBeNull();
		expect(screen.getByTestId('till-series-only')).toHaveTextContent(
			'Είναι η μόνη σειρά αυτού του είδους στο ιατρείο, άρα μπαίνει πάντα αυτή.'
		);
		expect(page).toHaveTextContent('Φόροι του τιμολογίου');
		expect(page).toHaveTextContent('Μπαίνουν στο τιμολόγιο και αφαιρούνται από το πληρωτέο.');
		await waitFor(() =>
			expect(screen.getByTestId('till-series-tax-withholding')).toHaveTextContent(
				'Παρακράτηση φόρου 20% · πάνω από 300,00 €'
			)
		);
		expect(screen.getByTestId('till-series-tax-fee')).toHaveTextContent(
			'Τέλος ψηφιακής συναλλαγής Όχι'
		);
		expect(within(screen.getByTestId('till-series-tax-fee')).getByRole('link')).toHaveAttribute(
			'href',
			`/doctor/till-settings/series/${TPY}/taxes/fee`
		);
		expect(screen.getByTestId('till-series-remove')).toHaveTextContent('Αρχειοθέτηση σειράς');
		expect(screen.getByTestId('till-series-detail-save')).toBeDisabled();
		expect(screen.getByTestId('till-series-detail-back')).toHaveAttribute(
			'href',
			`/doctor/till-settings/series?office=${PIRAEUS}`
		);
	});

	it('🔴 D-W61-6C (`m-unused.png`): a series that issued nothing — «Δεν έχει κόψει ακόμη παραστατικό», the name and «Ξεκινά από τον αριθμό» change, «Το είδος δεν αλλάζει…», «Διαγραφή σειράς»; no taxes for a receipt', async () => {
		open({ page: pageOf(ALP) });
		await shown();
		expect(screen.getByTestId('till-series-status')).toHaveTextContent(
			'Δεν έχει κόψει ακόμη παραστατικό Επόμενος αριθμός: ΑΛΠ-Α 1.'
		);
		expect(field('till-series-name')).not.toHaveAttribute('readonly');
		expect(field('till-series-start-number').value).toBe('1');
		expect(screen.getByTestId('till-series-detail')).toHaveTextContent(
			'Το είδος δεν αλλάζει. Αν χρειάζεστε άλλο, διαγράψτε τη σειρά και φτιάξτε νέα.'
		);
		expect(screen.getByTestId('till-series-remove')).toHaveTextContent('Διαγραφή σειράς');
		expect(screen.queryByTestId('till-series-taxes')).toBeNull();
	});

	it('🔴 D-W61-63: «Αποθήκευση» sends ONLY what changed — a new name as both, a description written away as `null`, a start ⇒ «Αποθηκεύτηκε.» ⇒ the list of its office', async () => {
		const { calls, toasts, onWrite } = open({ page: pageOf(ALP) });
		await shown();
		await user().clear(field('till-series-name'));
		await user().type(field('till-series-name'), 'ΑΛΠ-Ζ');
		await user().clear(field('till-series-description'));
		await user().clear(field('till-series-start-number'));
		await user().type(field('till-series-start-number'), '40');
		expect(screen.getByTestId('till-series-detail-save')).toBeEnabled();
		await user().click(screen.getByTestId('till-series-detail-save'));
		await waitFor(() => expect(toasts.current?.message).toBe('Αποθηκεύτηκε.'));
		expect(writes(calls)).toEqual([
			{
				method: 'PATCH',
				path: `${SERIES_PATH}/${ALP}`,
				search: {},
				body: { series: 'ΑΛΠ-Ζ', abbreviation: 'ΑΛΠ-Ζ', description: null, startNumber: 40 }
			}
		]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-settings/series?office=${PIRAEUS}`, {
			replaceState: true
		});
		expect(onWrite).toHaveBeenCalled();
	});

	it('🔴 U-251 · D-W61-63 (`m-apy.png`): two of a kind — the switch «Προεπιλογή σε αυτό το ιατρείο» with what it means; on ⇒ `PATCH { isDefault: true }`', async () => {
		const apyK = seriesRow(APY_K, 'apy', 'ΑΠΥ-Κ', {
			isDefault: false,
			isOnlyOfKind: false,
			issuedCount: 11,
			nextNumber: 12,
			description: 'Απόδειξη παροχής υπηρεσιών · κατ’ οίκον'
		});
		const { calls } = open({
			page: pageOf(APY_K),
			server: { series: { ...seatSeries(), [APY_K]: apyK } }
		});
		await shown();
		const swap = screen.getByTestId('till-series-default');
		expect(swap).toHaveTextContent('Προεπιλογή σε αυτό το ιατρείο');
		expect(swap).toHaveTextContent(
			'Όταν χρειάζεται απόδειξη παροχής υπηρεσιών, μπαίνει αυτή η σειρά. Η άλλη μένει για να τη διαλέγετε εσείς.'
		);
		expect(screen.queryByTestId('till-series-only')).toBeNull();
		await user().click(screen.getByTestId('till-series-default-switch'));
		await user().click(screen.getByTestId('till-series-detail-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0]).toMatchObject({ method: 'PATCH', body: { isDefault: true } });
	});

	it('🔴 D-W61-6F: a name the office has — under its field (the server’s too); a document issued meanwhile (`SERIES_LOCKED`) ⇒ the series read again and the page’s words', async () => {
		const first = open({ page: pageOf(ALP) });
		await shown();
		await user().clear(field('till-series-name'));
		await user().type(field('till-series-name'), 'ΤΠΥ-α');
		expect(screen.getByTestId('till-series-detail')).toHaveTextContent(
			'Υπάρχει ήδη σειρά με αυτό το όνομα σε αυτό το ιατρείο.'
		);
		expect(screen.getByTestId('till-series-detail-save')).toBeDisabled();
		expect(writes(first.calls)).toEqual([]);
		cleanup();
		const server: Server = {
			update: refused(409, 'Already exist: SERIES_LOCKED: the series issued a document.', 'EC415')
		};
		const opened = open({ page: pageOf(ALP), server });
		await shown();
		await user().clear(field('till-series-name'));
		await user().type(field('till-series-name'), 'ΑΛΠ-Ζ');
		const before = opened.calls.filter((call) => call.path === `${SERIES_PATH}/${ALP}`).length;
		server.series![ALP] = { ...server.series![ALP], issuedCount: 1, nextNumber: 2 };
		await user().click(screen.getByTestId('till-series-detail-save'));
		await waitFor(() =>
			expect(screen.getByTestId('till-series-detail-failure')).toHaveTextContent(
				'Κόπηκε παραστατικό σε αυτή τη σειρά στο μεταξύ· το όνομα και ο αριθμός κλείδωσαν.'
			)
		);
		await waitFor(() => expect(field('till-series-name').value).toBe('ΑΛΠ-Α'));
		expect(field('till-series-name')).toHaveAttribute('readonly');
		expect(
			opened.calls.filter((call) => call.path === `${SERIES_PATH}/${ALP}`).length
		).toBeGreaterThan(before + 1);
		expect(screen.getByTestId('till-series-detail')).not.toHaveTextContent('Already exist');
	});

	it('🔴 D-W61-6C (`m-busy.png`): a card payment waits — «Περιμένει μια πληρωμή με κάρτα.» before the next number, and its note in place of «Αρχειοθέτηση σειράς»', async () => {
		const series = seatSeries();
		series[APY] = { ...series[APY], busy: true };
		open({ page: pageOf(APY), server: { series } });
		await shown();
		expect(screen.getByTestId('till-series-status')).toHaveTextContent(
			'Περιμένει μια πληρωμή με κάρτα. Επόμενος αριθμός: ΑΠΥ-Α 129.'
		);
		expect(screen.queryByTestId('till-series-remove')).toBeNull();
		expect(screen.getByTestId('till-series-busy')).toHaveTextContent(
			'Η σειρά περιμένει μια πληρωμή με κάρτα. Αρχειοθετείται μόλις ολοκληρωθεί ή ακυρωθεί η πληρωμή.'
		);
	});

	it('🔴 U-255 · D-W61-6D (`m-delstart.png`): «Αρχειοθέτηση σειράς» asks first — what stops, what stays, the kind’s only one, where «Νέα απόδειξη» opens; «Άκυρο» sends nothing; the window’s button ⇒ `archive` with `{}` ⇒ «Η σειρά ΑΠΥ-Α αρχειοθετήθηκε» ⇒ the list', async () => {
		const { calls, toasts } = open({ page: pageOf(APY) });
		await shown();
		await user().click(screen.getByTestId('till-series-remove'));
		const dialog = await screen.findByTestId('till-series-dialog');
		expect(dialog).toHaveTextContent('Αρχειοθέτηση σειράς;');
		expect(screen.getByTestId('till-series-dialog-body')).toHaveTextContent(
			'Η ΑΠΥ-Α δεν θα κόβει πια. Τα 128 παραστατικά της μένουν όπως είναι, και την επαναφέρετε όποτε θέλετε από τις «Αρχειοθετημένες». Είναι η μόνη σειρά για «απόδειξη παροχής υπηρεσιών» στο ιατρείο: μέχρι να φτιάξετε άλλη, δεν θα κόβεται τέτοιο παραστατικό εδώ. Η «Νέα απόδειξη» θα ανοίγει με την ΤΠΥ-Α.'
		);
		await user().click(screen.getByTestId('till-series-dialog-cancel'));
		await waitFor(() => expect(screen.queryByTestId('till-series-dialog')).toBeNull());
		expect(writes(calls)).toEqual([]);
		await user().click(screen.getByTestId('till-series-remove'));
		await user().click(await screen.findByTestId('till-series-dialog-confirm'));
		await waitFor(() => expect(toasts.current?.message).toBe('Η σειρά ΑΠΥ-Α αρχειοθετήθηκε'));
		expect(writes(calls)).toEqual([
			{ method: 'POST', path: `${SERIES_PATH}/${APY}/archive`, search: {}, body: {} }
		]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-settings/series?office=${PIRAEUS}`, {
			replaceState: true
		});
		// The series that went is never read again.
		const after = calls.filter(
			(call) => call.path === `${SERIES_PATH}/${APY}` && call.method === 'GET'
		);
		expect(after).toHaveLength(1);
	});

	it('🔴 U-259 · D-W61-64: a series that issued nothing — «Διαγραφή σειράς;», gone for good, the default it leaves to; ⇒ `DELETE` with `{}` ⇒ «Η σειρά ΑΠΥ-Κ διαγράφηκε»', async () => {
		const apyK = seriesRow(APY_K, 'apy', 'ΑΠΥ-Κ', {
			isDefault: false,
			isOnlyOfKind: false,
			afterRemoval: {
				defaultSeries: { id: APY, name: 'ΑΠΥ-Α' },
				startSeries: { id: APY, name: 'ΑΠΥ-Α' }
			}
		});
		const { calls, toasts } = open({
			page: pageOf(APY_K),
			server: { series: { ...seatSeries(), [APY_K]: apyK } }
		});
		await shown();
		await user().click(screen.getByTestId('till-series-remove'));
		expect(await screen.findByTestId('till-series-dialog')).toHaveTextContent('Διαγραφή σειράς;');
		expect(screen.getByTestId('till-series-dialog-body')).toHaveTextContent(
			'Η ΑΠΥ-Κ δεν έχει κόψει παραστατικό, άρα σβήνεται οριστικά. Προεπιλογή γίνεται η ΑΠΥ-Α.'
		);
		await user().click(screen.getByTestId('till-series-dialog-confirm'));
		await waitFor(() => expect(toasts.current?.message).toBe('Η σειρά ΑΠΥ-Κ διαγράφηκε'));
		expect(writes(calls)).toEqual([
			{ method: 'DELETE', path: `${SERIES_PATH}/${APY_K}`, search: {}, body: {} }
		]);
	});

	it('🔴 D-W61-6F: a refusal of the window in a toast — a card payment (its note), a document issued meanwhile; the series read again, never the server’s words', async () => {
		let opened = open({
			page: pageOf(APY),
			server: { archive: refused(409, 'Already exist: SERIES_BUSY: a card payment.', 'EC415') }
		});
		await shown();
		await user().click(screen.getByTestId('till-series-remove'));
		await user().click(await screen.findByTestId('till-series-dialog-confirm'));
		await waitFor(() =>
			expect(opened.toasts.current?.message).toBe(
				'Η σειρά περιμένει μια πληρωμή με κάρτα. Αρχειοθετείται μόλις ολοκληρωθεί ή ακυρωθεί η πληρωμή.'
			)
		);
		await waitFor(() => expect(screen.queryByTestId('till-series-dialog')).toBeNull());
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
		cleanup();
		opened = open({
			page: pageOf(ALP),
			server: { remove: refused(409, 'Already exist: SERIES_HAS_DOCUMENTS: archive it.', 'EC415') }
		});
		await shown();
		await user().click(screen.getByTestId('till-series-remove'));
		await user().click(await screen.findByTestId('till-series-dialog-confirm'));
		await waitFor(() =>
			expect(opened.toasts.current?.message).toBe(
				'Κόπηκε παραστατικό σε αυτή τη σειρά στο μεταξύ· το όνομα και ο αριθμός κλείδωσαν.'
			)
		);
	});

	it('🔴 D-W61-6H · U-245.7 (`m-expired.png`): an ended licence — everything shown, nothing changes: the note, fields that read only, the switch locked, tax rows without «›», no «Αρχειοθέτηση», no bar', async () => {
		const apyK = seriesRow(APY_K, 'apy', 'ΑΠΥ-Κ', { isDefault: false, isOnlyOfKind: false });
		const { calls } = open({
			page: pageOf(TPY),
			till: 'EXPIRED',
			server: { taxes: { [TPY]: [WITHHOLDING] } }
		});
		await shown();
		expect(screen.getByTestId('till-section-note')).toHaveTextContent(
			'Η άδεια ταμείου έληξε στις 31 Οκτωβρίου 2026'
		);
		expect(field('till-series-description')).toHaveAttribute('readonly');
		expect(screen.queryByTestId('till-series-remove')).toBeNull();
		expect(screen.queryByTestId('till-series-detail-save')).toBeNull();
		expect(screen.queryByTestId('till-series-detail-cancel')).toBeNull();
		const tax = screen.getByTestId('till-series-tax-withholding');
		expect(within(tax).queryByRole('link')).toBeNull();
		expect(tax.querySelector('[data-icon="chevron-forward"]')).toBeNull();
		expect(screen.getByTestId('till-series-detail')).not.toHaveTextContent(
			'Το όνομα και το είδος κλειδώνουν'
		);
		expect(writes(calls)).toEqual([]);
		cleanup();
		open({
			page: pageOf(APY_K),
			till: 'EXPIRED',
			server: { series: { ...seatSeries(), [APY_K]: apyK } }
		});
		await shown();
		expect(screen.getByTestId('till-series-default-switch')).toBeDisabled();
		expect(field('till-series-name')).toHaveAttribute('readonly');
	});

	it('a series that is not there (another doctor’s, archived or deleted meanwhile) — the section, in its place', async () => {
		open({ page: pageOf('0199c000-0000-7000-8000-000000000999') });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings/series', {
				replaceState: true
			})
		);
	});

	it('🔴 U-65.6: the server’s words are text — markup in a code or a description is shown as it is', async () => {
		const series = seatSeries();
		series[ALP] = { ...series[ALP], abbreviation: '<b>ΑΛΠ</b>', description: '<img src=x>' };
		open({ page: pageOf(ALP), server: { series } });
		await shown();
		const page = screen.getByTestId('till-series-detail');
		expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent('<b>ΑΛΠ</b>');
		expect(page.querySelector('b')).toBeNull();
		expect(page.querySelector('img')).toBeNull();
		expect(field('till-series-description').value).toBe('<img src=x>');
	});

	it('🔴 U-217: from 950 beside the list — «Σειρές παραστατικών» over the title, no «‹», its row the current one', async () => {
		open({ page: pageOf(TPY), wide: true });
		await shown();
		const eyebrow = screen
			.getByTestId('till-series-detail')
			.querySelector('[data-slot="step-screen-eyebrow"]');
		expect(eyebrow).toHaveTextContent('Σειρές παραστατικών');
		expect(screen.getByTestId('till-series-detail-back').parentElement).toHaveClass('split:hidden');
		expect(screen.getByTestId('till-settings-series')).toHaveAttribute('aria-current', 'page');
	});
});

describe('one tax of a series’ invoice (wave 6.1 · screen 103, D-W61-6E / 6F)', () => {
	const shown = () =>
		waitFor(() => expect(screen.getByTestId('till-series-tax-policies')).toBeInTheDocument());

	it('🔴 D-W61-6E (`m-tax.png`): «Παρακράτηση φόρου» and what it means, the four policies, «Μόνο πάνω από ένα ποσό» with its amount (two decimals), the server’s catalogue in its order and words with ITS code chosen', async () => {
		open({ page: pageOf(TPY, 'withholding'), server: { taxes: { [TPY]: [WITHHOLDING] } } });
		await shown();
		const page = screen.getByTestId('till-series-tax');
		expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent('Παρακράτηση φόρου');
		expect(page).toHaveTextContent(
			'Πότε το τιμολόγιο αυτής της σειράς παρακρατεί φόρο από την αμοιβή σας.'
		);
		expect(checked('till-series-tax-policies')).toEqual([
			'Μόνο πάνω από ένα ποσό Μπαίνει μόνη της όταν το τιμολόγιο το ξεπερνά.'
		]);
		expect(radios('till-series-tax-policies')[0]).toHaveTextContent(
			'Όχι Η σειρά δεν παρακρατεί φόρο.'
		);
		expect(field('till-series-tax-amount').value).toBe('300,00');
		expect(page).toHaveTextContent('Μετρά το σύνολο του τιμολογίου μαζί με τον ΦΠΑ.');
		expect(page).toHaveTextContent('Είδος παρακράτησης');
		expect(page).toHaveTextContent(
			'Από τον επίσημο κατάλογο της ΑΑΔΕ. Ρωτήστε τον λογιστή σας ποιο ισχύει για εσάς.'
		);
		expect(radios('till-series-tax-codes').map((radio) => radio.textContent?.trim())).toEqual([
			"Περιπτ. β' - Τόκοι - 15%",
			"Περιπτ. γ' - Δικαιώματα - 20%",
			"Περιπτ. δ' - Αμοιβές συμβουλών διοίκησης - 20%"
		]);
		expect(checked('till-series-tax-codes')).toEqual([
			"Περιπτ. δ' - Αμοιβές συμβουλών διοίκησης - 20%"
		]);
		expect(screen.getByTestId('till-series-tax-back')).toHaveAttribute(
			'href',
			`/doctor/till-settings/series/${TPY}`
		);
	});

	it('🔴 D-W61-65: «Αποθήκευση» ⇒ `PUT …/taxes/WITHHOLDING_TAX` with the amount in cents ⇒ «Αποθηκεύτηκε.» ⇒ the series’ page', async () => {
		const { calls, toasts } = open({
			page: pageOf(TPY, 'withholding'),
			server: { taxes: { [TPY]: [WITHHOLDING] } }
		});
		await shown();
		await user().clear(field('till-series-tax-amount'));
		await user().type(field('till-series-tax-amount'), '500,5');
		await user().click(radios('till-series-tax-codes')[1]);
		await user().click(screen.getByTestId('till-series-tax-save'));
		await waitFor(() => expect(toasts.current?.message).toBe('Αποθηκεύτηκε.'));
		expect(writes(calls)).toEqual([
			{
				method: 'PUT',
				path: `${SERIES_PATH}/${TPY}/taxes/WITHHOLDING_TAX`,
				search: {},
				body: { policy: 'AUTO_OVER_THRESHOLD', taxCategory: 2, thresholdGrossAmountInCents: 50050 }
			}
		]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-settings/series/${TPY}`, {
			replaceState: true
		});
	});

	it('🔴 D-W61-65: «Όχι» — no amount, no catalogue; ⇒ `PUT { policy: "DISABLED" }`', async () => {
		const { calls } = open({
			page: pageOf(TPY, 'withholding'),
			server: { taxes: { [TPY]: [WITHHOLDING] } }
		});
		await shown();
		await user().click(radios('till-series-tax-policies')[0]);
		expect(screen.queryByTestId('till-series-tax-amount')).toBeNull();
		expect(screen.queryByTestId('till-series-tax-codes')).toBeNull();
		await user().click(screen.getByTestId('till-series-tax-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0].body).toEqual({ policy: 'DISABLED' });
	});

	it('🔴 U-259 · U-214 (`m-fee.png`): «Τέλος ψηφιακής συναλλαγής» starts at «Όχι»; «Πάντα» shows the catalogue with NONE chosen; «Αποθήκευση» without a choice ⇒ «Διαλέξτε ένα από τη λίστα.», nothing sent; a choice ⇒ `PUT`', async () => {
		const { calls } = open({ page: pageOf(TPY, 'fee') });
		await shown();
		expect(screen.getByTestId('till-series-tax')).toHaveTextContent(
			'Πότε το τιμολόγιο αυτής της σειράς βάζει τέλος ψηφιακής συναλλαγής.'
		);
		expect(checked('till-series-tax-policies')).toEqual(['Όχι Η σειρά δεν βάζει τέλος.']);
		await user().click(radios('till-series-tax-policies')[2]);
		expect(screen.getByTestId('till-series-tax')).toHaveTextContent('Ποσοστό');
		expect(checked('till-series-tax-codes')).toEqual([]);
		await user().click(screen.getByTestId('till-series-tax-save'));
		expect(screen.getByTestId('till-series-tax-pick')).toHaveTextContent(
			'Διαλέξτε ένα από τη λίστα.'
		);
		expect(writes(calls)).toEqual([]);
		await user().click(radios('till-series-tax-codes')[0]);
		expect(screen.queryByTestId('till-series-tax-pick')).toBeNull();
		await user().click(screen.getByTestId('till-series-tax-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0]).toMatchObject({
			path: `${SERIES_PATH}/${TPY}/taxes/DIGITAL_TRANSACTION_FEE`,
			body: { policy: 'AUTO', taxCategory: 1 }
		});
	});

	it('🔴 U-214 · D-W61-6F: «Μόνο πάνω από ένα ποσό» from «Όχι» starts EMPTY (no amount of ours); none, 0 or a third decimal ⇒ «Γράψτε ποσό μεγαλύτερο από 0.», nothing sent; the server’s refusal of it the same', async () => {
		const server: Server = {};
		const { calls } = open({ page: pageOf(TPY, 'withholding'), server });
		await shown();
		await user().click(radios('till-series-tax-policies')[3]);
		expect(field('till-series-tax-amount').value).toBe('');
		await user().click(radios('till-series-tax-codes')[2]);
		await user().click(screen.getByTestId('till-series-tax-save'));
		expect(screen.getByTestId('till-series-tax')).toHaveTextContent(
			'Γράψτε ποσό μεγαλύτερο από 0.'
		);
		await user().type(field('till-series-tax-amount'), '0,001');
		await user().click(screen.getByTestId('till-series-tax-save'));
		expect(writes(calls)).toEqual([]);
		await user().clear(field('till-series-tax-amount'));
		await user().type(field('till-series-tax-amount'), 'abc300');
		expect(field('till-series-tax-amount').value).toBe('300');
		server.put = refused(
			422,
			'Validation Error: thresholdGrossAmountInCents must be greater than 0 for the AUTO_OVER_THRESHOLD policy.',
			'EC422'
		);
		await user().click(screen.getByTestId('till-series-tax-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		await waitFor(() =>
			expect(screen.getByTestId('till-series-tax')).toHaveTextContent(
				'Γράψτε ποσό μεγαλύτερο από 0.'
			)
		);
		expect(screen.getByTestId('till-series-tax')).not.toHaveTextContent(
			'thresholdGrossAmountInCents'
		);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 D-W61-6F: a code the catalogue lost (422) ⇒ «Διαλέξτε ένα από τη λίστα.» and the catalogue read again; 429 in the till’s words', async () => {
		const server: Server = {
			taxes: { [TPY]: [WITHHOLDING] },
			put: refused(
				422,
				'Validation Error: taxCategory 3 is not available for category WITHHOLDING_TAX.',
				'EC422'
			)
		};
		const { calls } = open({ page: pageOf(TPY, 'withholding'), server });
		await shown();
		await user().click(screen.getByTestId('till-series-tax-save'));
		await waitFor(() =>
			expect(screen.getByTestId('till-series-tax-pick')).toHaveTextContent(
				'Διαλέξτε ένα από τη λίστα.'
			)
		);
		expect(calls.filter((call) => call.path === CATALOGUE_PATH).length).toBeGreaterThanOrEqual(2);
		server.put = refused(429, 'Too many', 'EC429');
		await user().click(radios('till-series-tax-codes')[0]);
		await user().click(screen.getByTestId('till-series-tax-save'));
		await waitFor(() =>
			expect(screen.getByTestId('till-series-tax-failure')).toHaveTextContent(
				'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'
			)
		);
	});

	it('🔴 D-W61-6H: an ended licence — the tax shown, nothing chosen or sent: radios locked, the amount reads only, no bar', async () => {
		const { calls } = open({
			page: pageOf(TPY, 'withholding'),
			till: 'EXPIRED',
			server: { taxes: { [TPY]: [WITHHOLDING] } }
		});
		await shown();
		for (const radio of radios('till-series-tax-policies')) expect(radio).toBeDisabled();
		for (const radio of radios('till-series-tax-codes')) expect(radio).toBeDisabled();
		expect(field('till-series-tax-amount')).toHaveAttribute('readonly');
		expect(screen.queryByTestId('till-series-tax-save')).toBeNull();
		expect(writes(calls)).toEqual([]);
	});

	it('a series that carries no taxes (not 2.1) — its own page, in place of this one; from 950 the series’ code over the title', async () => {
		open({ page: pageOf(ALP, 'fee') });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-settings/series/${ALP}`, {
				replaceState: true
			})
		);
		cleanup();
		vi.mocked(goto).mockClear();
		open({ page: pageOf(TPY, 'fee'), wide: true });
		await shown();
		expect(
			screen.getByTestId('till-series-tax').querySelector('[data-slot="step-screen-eyebrow"]')
		).toHaveTextContent('ΤΠΥ-Α');
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});
});
