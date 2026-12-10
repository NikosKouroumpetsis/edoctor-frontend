import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import type { TillSalePatientChoice } from '$modules/till/lib/sale-customer';
import type { TillSalePage, TillSalePatients } from '../types';
import Harness from './sale.harness.svelte';

const id = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const CART = id(0xd1);
const SEAT = id(0xb1);
const NOW = new Date('2026-11-14T10:00:00.000Z');
const TRADERS = '/erp-trader/traders';
const CART_PATH = `/erp-cart/carts/${CART}`;
const FOUND_TAX = '090000045';

type Series = { id: string; code: string; name: string; myDataType: string; invoice: boolean };
const APY: Series = {
	id: id(0xc1),
	code: 'ΑΠΥ-Α',
	name: 'Απόδειξη παροχής υπηρεσιών',
	myDataType: '11.2',
	invoice: false
};
const TPY: Series = {
	id: id(0xc3),
	code: 'ΤΠΥ-Α',
	name: 'Τιμολόγιο παροχής υπηρεσιών',
	myDataType: '2.1',
	invoice: true
};

type Business = { id: string; name: string; tail: string; city: string; patient?: boolean };
const PHARMA: Business = {
	id: id(0x701),
	name: 'Φαρμακευτική Αττικής Α.Ε.',
	tail: '0152',
	city: 'Αθήνα'
};
const DIMOU: Business = {
	id: id(0x704),
	name: 'Αθανάσιος Δήμου',
	tail: '2290',
	city: 'Χαλάνδρι',
	patient: true
};
const ARCHIVED: Business = {
	id: id(0x709),
	name: 'Δομική Κατασκευαστική Α.Ε.',
	tail: '0045',
	city: 'Πάτρα'
};

type Patient = { kind: 'account' | 'relative' | 'record'; id: string; name: string };
const SOFIA: Patient = { kind: 'account', id: id(0x501), name: 'Σοφία Ρήγα' };
const ELPIDA: Patient = { kind: 'record', id: id(0x5c1), name: 'Ελπίδα Ιωάννου' };

type State = {
	version: number;
	series: Series;
	business: Business | null;
	patient: (Patient & { today: string | null }) | null;
	privateTarget: boolean;
	businessTarget: boolean;
	held: { active: Business[]; archived: Business[] };
	lookup: 'found' | 'not-found' | 'down';
};
type Reply = { status: number; body: unknown };
type Call = { method: string; path: string; search: string; body: unknown };
const ok = (data: unknown, status = 200): Reply => ({
	status,
	body: { status: 'success', message: '', data }
});
const refused = (status: number, errorMessage: string, details?: unknown): Reply => ({
	status,
	body: { errorCode: 'EC415', errorMessage, ...(details ? { details } : {}) }
});
const target = (series: Series) => ({
	id: series.id,
	abbreviation: series.code,
	description: series.name,
	myDataType: series.myDataType,
	nextNumberPeek: 15
});
const traderRow = (business: Business, archived = false) => ({
	id: business.id,
	name: business.name,
	taxNumberMasked: `•••••${business.tail}`,
	country: 'GR',
	city: business.city,
	patientId: business.patient ? SOFIA.id : null,
	invoiceCount: business === PHARMA ? 3 : 0,
	lastInvoiceAt: business === PHARMA ? '2026-11-14T09:00:00.000Z' : null,
	archivedAt: archived ? '2026-10-01T09:00:00.000Z' : null,
	isValidated: true,
	validationSource: 'GSIS'
});

function view(state: State) {
	return {
		id: CART,
		officeId: SEAT,
		status: 'ACTIVE',
		version: state.version,
		series: {
			...target(state.series),
			series: 'Α',
			characteristics: { isInvoice: state.series.invoice },
			serviceOnly: true,
			goodsSeries: null,
			businessSeries: !state.series.invoice && state.businessTarget ? target(TPY) : null,
			privateSeries: state.series.invoice && state.privateTarget ? target(APY) : null
		},
		counterpart: state.business
			? {
					source: 'TRADER',
					snapshot: {
						sourceErpTraderId: state.business.id,
						name: state.business.name,
						taxNumberMasked: `•••••${state.business.tail}`,
						country: 'GR',
						city: state.business.city
					}
				}
			: null,
		patient: state.patient
			? {
					key: { kind: state.patient.kind, id: state.patient.id },
					displayName: state.patient.name,
					kind: state.patient.kind === 'record' ? 'RECORD' : 'ACCOUNT',
					appointmentToday: state.patient.today ? { startTime: state.patient.today } : null
				}
			: null,
		notes: null,
		lines: [
			{
				id: id(0x101),
				lineNumber: 1,
				description: 'Ιατρική επίσκεψη',
				measurementUnit: 'piece',
				type: 'service',
				quantity: 1,
				grossUnitAmountInCents: 6000,
				vatRate: 0,
				vatExemption: 7,
				totalAmountInCents: 6000,
				warnings: []
			}
		],
		vatTable: [
			{ vatRate: 0, netAmountInCents: 6000, vatAmountInCents: 0, totalAmountInCents: 6000 }
		],
		totals: {
			netAmountInCents: 6000,
			vatAmountInCents: 0,
			feeAmountInCents: 0,
			taxAmountInCents: 0,
			totalAmountInCents: 6000
		},
		taxes: [],
		readiness: { account: { blocked: false }, checkoutBlockers: [] }
	};
}

const PATIENT_KEYS: Record<string, Patient> = { [SOFIA.id]: SOFIA, [ELPIDA.id]: ELPIDA };

/** The server of the test: the receipt, its writes (version first), 118's businesses, the registry and 119's writes. */
function serve(start: Partial<State>, planned: Reply[] = []) {
	const calls: Call[] = [];
	const state: State = {
		version: 4,
		series: APY,
		business: null,
		patient: null,
		privateTarget: true,
		businessTarget: true,
		held: { active: [], archived: [] },
		lookup: 'found',
		...start
	};
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(String(input));
			const method = init?.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const body = init?.body ? JSON.parse(String(init.body)) : undefined;
			calls.push({ method, path, search: url.search, body });
			let reply: Reply = refused(404, 'EC404');
			const search = url.searchParams.get('search') ?? '';
			if (path === '/doctor/activation/readiness') {
				reply = ok({
					blockers: [],
					facts: { payments: { offices: [{ officeId: SEAT, branchExists: true }] } }
				});
			} else if (path === CART_PATH && method === 'GET') {
				reply = ok(view(state));
			} else if (path === TRADERS && method === 'GET') {
				const archived = url.searchParams.get('archived') === 'true';
				const rows = /^\d{9}$/u.test(search)
					? (archived ? state.held.archived : state.held.active).filter((row) =>
							search.endsWith(row.tail)
						)
					: [PHARMA, DIMOU].filter((row) => !search || row.name.includes(search));
				reply = ok({
					items: rows.map((row) => traderRow(row, archived)),
					total: rows.length,
					archivedTotal: 0,
					offset: 0
				});
			} else if (path === `${TRADERS}/${ARCHIVED.id}` && method === 'GET') {
				reply = ok(traderRow(ARCHIVED, true));
			} else if (path === `${TRADERS}/lookup`) {
				reply =
					state.lookup === 'found'
						? ok({
								success: true,
								provider: 'GSIS',
								checkedAt: '2026-11-14T10:40:00.000Z',
								receiptId: id(0x250),
								receiptExpiresAt: '2026-11-14T10:55:00.000Z',
								trader: {
									isValidated: true,
									country: 'GR',
									name: 'Ιατρικά Εργαλεία Νότου Ι.Κ.Ε.',
									address: 'Λεωφ. Συγγρού 120',
									postalCode: '11745',
									city: 'Αθήνα',
									taxOffice: 'ΚΕΦΟΔΕ Αττικής',
									jobTitle: 'Χονδρικό εμπόριο ιατρικών ειδών'
								}
							})
						: ok({
								success: false,
								provider: 'GSIS',
								errorCode:
									state.lookup === 'not-found' ? 'TAX_NUMBER_NOT_FOUND' : 'CREDENTIALS_MISSING',
								trader: { isValidated: false }
							});
			} else if (path === TRADERS && method === 'POST') {
				reply = ok({ id: id(0x7aa), name: body.name }, 201);
			} else if (path === `${TRADERS}/${ARCHIVED.id}/restore`) {
				reply = ok({ id: ARCHIVED.id, name: ARCHIVED.name });
			} else if (method !== 'GET') {
				const next = planned.shift();
				if (next) {
					reply = next;
				} else if (body?.expectedVersion !== state.version) {
					reply = refused(409, 'Already exist: version');
				} else if (path === CART_PATH && method === 'PATCH') {
					if (body.documentSeriesId) {
						state.series = APY;
						state.business = null;
					}
					const patient = body.patient ? PATIENT_KEYS[body.patient.id] : null;
					state.patient = patient ? { ...patient, today: null } : null;
					state.version += 1;
					reply = ok(view(state));
				} else if (path === `${CART_PATH}/counterpart` && method === 'PUT') {
					if (body.documentSeriesId) state.series = TPY;
					state.business =
						body.traderId === PHARMA.id
							? PHARMA
							: body.traderId === DIMOU.id
								? DIMOU
								: body.traderId === ARCHIVED.id
									? ARCHIVED
									: body.traderId === id(0x7aa)
										? { id: id(0x7aa), name: 'Νέα Επωνυμία Ο.Ε.', tail: '0045', city: 'Αθήνα' }
										: {
												id: id(0x7ff),
												name: 'Ιατρικά Εργαλεία Νότου Ι.Κ.Ε.',
												tail: '0045',
												city: 'Αθήνα'
											};
					state.version += 1;
					reply = ok(view(state));
				}
			}
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
	return { calls, state };
}

const choice = (
	patient: Patient,
	extra: Partial<TillSalePatientChoice> = {}
): TillSalePatientChoice => ({
	key: { kind: patient.kind, id: patient.id },
	name: patient.name,
	nextAt: null,
	arrived: false,
	lastVisitAt: null,
	...extra
});

/** The doctor's patients as the screen hands them in (73's read, already searched). */
function patientsOf(choices: TillSalePatientChoice[], words = ''): TillSalePatients {
	return {
		typed: words,
		words,
		state: 'ready',
		choices,
		search: vi.fn<(typed: string) => void>(),
		retry: vi.fn<() => void>()
	};
}

const MINE = [
	choice(SOFIA, { nextAt: '2026-11-14T08:30:00.000Z', arrived: true }),
	choice(
		{ kind: 'account', id: id(0x502), name: 'Γιώργος Αλεξίου' },
		{ nextAt: '2026-11-14T09:15:00.000Z' }
	),
	choice(
		{ kind: 'relative', id: id(0x503), name: 'Μαρία Κωνσταντίνου' },
		{ lastVisitAt: '2026-10-28T09:00:00.000Z' }
	),
	choice(ELPIDA)
];

function open(
	start: Partial<State> = {},
	options: {
		page?: TillSalePage;
		tab?: 'private' | 'business';
		patients?: TillSalePatients | null;
		planned?: Reply[];
		standing?: 'doctor' | 'payments';
	} = {}
) {
	const { calls, state } = serve(start, options.planned);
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
			kind: options.standing ?? 'doctor',
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status: 'ACTIVE', endsAt: '2027-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	render(Harness, {
		props: {
			client,
			session,
			standing,
			toasts,
			cartId: CART,
			page: options.page ?? 'customer',
			customerTab: options.tab ?? 'private',
			patients: options.patients === undefined ? patientsOf(MINE) : options.patients
		}
	});
	const writes = () => calls.filter((call) => call.method !== 'GET');
	const messages = () => show.mock.calls.map(([entry]) => entry.message);
	return { calls, state, writes, messages };
}

const words = (element: HTMLElement) => (element.textContent ?? '').replace(/\s+/gu, ' ').trim();
const ready = () => screen.findByTestId('till-sale-customer-tabs');
const lastGoto = () => vi.mocked(goto).mock.calls.at(-1);

beforeEach(() => {
	vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
	vi.mocked(goto).mockClear();
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('🔴 screen 111 «Πελάτης» · «Ιδιώτης» (wave 6.2, card w62-w10; D-W62-A7, A8, AB)', () => {
	it('🔴 D-W62-AB (negative): opening 111 only reads — the receipt, nothing written; the series over the title, the tabs', async () => {
		const { calls, writes } = open();
		await ready();
		await screen.findByTestId('till-sale-customer-private');
		expect(writes()).toEqual([]);
		expect(calls.every((call) => call.method === 'GET')).toBe(true);
		expect(screen.getByTestId('till-sale-customer-series')).toHaveTextContent(
			'Απόδειξη παροχής υπηρεσιών · ΑΠΥ-Α'
		);
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Πελάτης');
		expect(screen.getByTestId('till-sale-customer-tab-private')).toHaveTextContent('Ιδιώτης');
		expect(screen.getByTestId('till-sale-customer-tab-business')).toHaveTextContent('Επιχείρηση');
	});

	it('`q11=priv`: the lead, «Χωρίς όνομα» chosen, «Ραντεβού σήμερα» / «Οι ασθενείς μου» with their lines, the foot', async () => {
		open();
		const section = await screen.findByTestId('till-sale-customer-private');
		expect(screen.getByTestId('till-sale-customer-private-lead')).toHaveTextContent(
			'Η απόδειξη λιανικής δεν γράφει στοιχεία πελάτη. Αν διαλέξετε ασθενή, μπαίνει στο ιστορικό του και προτείνεται το κινητό του για να τη στείλετε.'
		);
		const none = screen.getByTestId('till-sale-customer-none');
		expect(none).toHaveAttribute('aria-checked', 'true');
		expect(words(none)).toBe('Χωρίς όνομα Ιδιώτης· η απόδειξη δεν συνδέεται με ασθενή.');
		const today = screen.getByTestId('till-sale-customer-patients-today');
		expect(words(today)).toBe(
			'Ραντεβού σήμερα Σοφία Ρήγα Σήμερα 10:30 · Έφτασε Γιώργος Αλεξίου Σήμερα 11:15'
		);
		expect(words(screen.getByTestId('till-sale-customer-patients-mine'))).toBe(
			'Οι ασθενείς μου Μαρία Κωνσταντίνου Τελευταίο ραντεβού 28 Οκτωβρίου Ελπίδα Ιωάννου'
		);
		expect(section).toHaveTextContent('Φαίνονται όσοι έχουν κλείσει ραντεβού μαζί σας.');
		expect(section.innerHTML).not.toMatch(/hover:/u);
	});

	it('`q11=privsearch`: the server’s answer for the words — one group «Ασθενείς», or «Κανένας ασθενής για «…».»', async () => {
		open({}, { patients: patientsOf([choice(SOFIA)], 'μαρ') });
		const found = await screen.findByTestId('till-sale-customer-patients-found');
		expect(words(found)).toBe('Ασθενείς Σοφία Ρήγα');
		cleanup();
		open({}, { patients: patientsOf([], 'ζζζ') });
		expect(await screen.findByTestId('till-sale-customer-patients-none')).toHaveTextContent(
			'Κανένας ασθενής για «ζζζ».'
		);
	});

	it('🔴 D-W62-AB: a patient = ONE `PATCH` with its key ⇒ 107 + «Πελάτης: {όνομα}»; the same patient again ⇒ 107, nothing written', async () => {
		const { writes, messages } = open();
		await screen.findByTestId('till-sale-customer-private');
		await fireEvent.click(screen.getByTestId(`till-sale-customer-patient-account:${SOFIA.id}`));
		await waitFor(() => expect(messages()).toContain('Πελάτης: Σοφία Ρήγα'));
		expect(writes().map((call) => [call.method, call.path, call.body])).toEqual([
			['PATCH', CART_PATH, { expectedVersion: 4, patient: { kind: 'account', id: SOFIA.id } }]
		]);
		expect(lastGoto()).toEqual([`/doctor/till-sale/${CART}`, { replaceState: true }]);
		expect(screen.getByTestId(`till-sale-customer-patient-account:${SOFIA.id}`)).toHaveAttribute(
			'aria-checked',
			'true'
		);
		await fireEvent.click(screen.getByTestId(`till-sale-customer-patient-account:${SOFIA.id}`));
		await waitFor(() => expect(vi.mocked(goto)).toHaveBeenCalledTimes(2));
		expect(writes()).toHaveLength(1);
	});

	it('🔴 D-W62-AB: another patient, then «Χωρίς όνομα» — one write each («Πελάτης: Ιδιώτης»); a patient without an account is keyed `record`', async () => {
		const { writes, messages } = open({ patient: { ...SOFIA, today: null } });
		await screen.findByTestId('till-sale-customer-private');
		expect(screen.getByTestId('till-sale-customer-none')).toHaveAttribute('aria-checked', 'false');
		await fireEvent.click(screen.getByTestId(`till-sale-customer-patient-record:${ELPIDA.id}`));
		await waitFor(() => expect(messages()).toContain('Πελάτης: Ελπίδα Ιωάννου'));
		await fireEvent.click(screen.getByTestId('till-sale-customer-none'));
		await waitFor(() => expect(messages()).toContain('Πελάτης: Ιδιώτης'));
		expect(writes().map((call) => call.body)).toEqual([
			{ expectedVersion: 4, patient: { kind: 'record', id: ELPIDA.id } },
			{ expectedVersion: 5, patient: null }
		]);
	});

	it('🔴 D-W62-A8 · D-W62-45: the till’s licence alone — «Χωρίς όνομα» and the short lead only, no search, no patient', async () => {
		open({}, { patients: null, standing: 'payments' });
		await screen.findByTestId('till-sale-customer-private');
		expect(screen.getByTestId('till-sale-customer-private-lead').textContent?.trim()).toBe(
			'Η απόδειξη λιανικής δεν γράφει στοιχεία πελάτη.'
		);
		expect(screen.getByTestId('till-sale-customer-none')).toBeInTheDocument();
		expect(screen.queryByTestId('till-sale-customer-patient-search')).toBeNull();
		expect(screen.queryByTestId('till-sale-customer-patients-foot')).toBeNull();
	});

	it('`q11=patinv` · 🔴 D-W62-AB: a patient on an invoice — the red line; «Χωρίς όνομα» = ONE `PATCH` with the private series ⇒ «Ιδιώτης · η απόδειξη έγινε …»', async () => {
		const { writes, messages } = open({ series: TPY, patient: { ...SOFIA, today: null } });
		await screen.findByTestId('till-sale-customer-private');
		expect(screen.getByTestId('till-sale-customer-private-lead')).toHaveTextContent(
			'Ιδιώτης παίρνει απόδειξη: αν διαλέξετε εδώ, η απόδειξη γυρίζει σε Απόδειξη παροχής υπηρεσιών (ΑΠΥ-Α).'
		);
		expect(screen.getByTestId('till-sale-customer-private-required')).toHaveTextContent(
			'Το τιμολόγιο θέλει ΑΦΜ: για ασθενή που θέλει τιμολόγιο, «Επιχείρηση» με τον ΑΦΜ του.'
		);
		await fireEvent.click(screen.getByTestId('till-sale-customer-none'));
		await waitFor(() =>
			expect(messages()).toContain('Ιδιώτης · η απόδειξη έγινε Απόδειξη παροχής υπηρεσιών (ΑΠΥ-Α)')
		);
		expect(writes().map((call) => call.body)).toEqual([
			{ expectedVersion: 4, patient: null, documentSeriesId: APY.id }
		]);
	});

	it('🔴 D-W62-AB: a 409 — read again with no word, the page stays; a receipt that closed meanwhile ⇒ «Ταμείο»', async () => {
		const { writes, messages, calls } = open(
			{},
			{ planned: [refused(409, 'Already exist: version')] }
		);
		await screen.findByTestId('till-sale-customer-private');
		const reads = calls.filter((call) => call.path === CART_PATH && call.method === 'GET').length;
		await fireEvent.click(screen.getByTestId(`till-sale-customer-patient-account:${SOFIA.id}`));
		await waitFor(() =>
			expect(calls.filter((call) => call.path === CART_PATH && call.method === 'GET').length).toBe(
				reads + 1
			)
		);
		expect(writes()).toHaveLength(1);
		expect(messages()).toEqual([]);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
		cleanup();
		open({}, { planned: [refused(404, 'Not found')] });
		await screen.findByTestId('till-sale-customer-private');
		await fireEvent.click(screen.getByTestId(`till-sale-customer-patient-account:${SOFIA.id}`));
		await waitFor(() => expect(lastGoto()).toEqual(['/doctor/till', { replaceState: true }]));
	});
});

describe('🔴 screen 111 «Πελάτης» · «Επιχείρηση» (wave 6.2, card w62-w10; D-W62-A9, AB)', () => {
	it('`q11=bizretail` · 🔴 D-W62-AB: a business on a receipt = ONE `PUT counterpart` with the invoice series ⇒ «{όνομα} · η απόδειξη έγινε …»', async () => {
		const { writes, messages } = open({}, { tab: 'business' });
		const section = await screen.findByTestId('till-sale-customer-business');
		expect(screen.getByTestId('till-sale-customer-business-lead')).toHaveTextContent(
			'Για επιχείρηση κόβεται τιμολόγιο: η απόδειξη θα γίνει Τιμολόγιο παροχής υπηρεσιών (ΤΠΥ-Α).'
		);
		const rows = await screen.findByTestId('till-sale-customer-businesses');
		expect(words(rows)).toBe(
			'Οι πελάτες σας 2 Φαρμακευτική Αττικής Α.Ε. ΑΦΜ •••••0152 · Αθήνα · Τελευταίο τιμολόγιο 14 Νοεμβρίου Αθανάσιος Δήμου ΑΦΜ •••••2290 · Χαλάνδρι · ασθενής σας'
		);
		expect(within(section).getByTestId('till-sale-customer-new')).toHaveAttribute(
			'href',
			`/doctor/till-sale/${CART}/customer/new`
		);
		await fireEvent.click(screen.getByTestId(`till-sale-customer-business-${PHARMA.id}`));
		await waitFor(() =>
			expect(messages()).toContain(
				'Φαρμακευτική Αττικής Α.Ε. · η απόδειξη έγινε Τιμολόγιο παροχής υπηρεσιών (ΤΠΥ-Α)'
			)
		);
		expect(writes().map((call) => [call.method, call.path, call.body])).toEqual([
			[
				'PUT',
				`${CART_PATH}/counterpart`,
				{ expectedVersion: 4, source: 'TRADER', traderId: PHARMA.id, documentSeriesId: TPY.id }
			]
		]);
	});

	it('`q11=biz` · `chosenbiz`: an invoice — its lead, the business it has marked; another = one `PUT` without a series ⇒ «Πελάτης: {όνομα}»', async () => {
		const { writes, messages } = open({ series: TPY, business: PHARMA }, { tab: 'business' });
		await screen.findByTestId('till-sale-customer-businesses');
		expect(screen.getByTestId('till-sale-customer-business-lead')).toHaveTextContent(
			'Το τιμολόγιο γράφει την επωνυμία, τον ΑΦΜ και τη διεύθυνση του πελάτη.'
		);
		expect(screen.getByTestId(`till-sale-customer-business-${PHARMA.id}`)).toHaveAttribute(
			'aria-checked',
			'true'
		);
		await fireEvent.click(screen.getByTestId(`till-sale-customer-business-${PHARMA.id}`));
		await waitFor(() => expect(vi.mocked(goto)).toHaveBeenCalledTimes(1));
		expect(writes()).toEqual([]);
		await fireEvent.click(screen.getByTestId(`till-sale-customer-business-${DIMOU.id}`));
		await waitFor(() => expect(messages()).toContain('Πελάτης: Αθανάσιος Δήμου'));
		expect(writes().map((call) => call.body)).toEqual([
			{ expectedVersion: 4, source: 'TRADER', traderId: DIMOU.id }
		]);
	});

	it('`q11=bizsearch` · D-W62-A9: the server searched from three characters only, a moment after the last key; none ⇒ «Κανένας πελάτης για «…». Αν είναι νέος…»', async () => {
		const { calls } = open({}, { tab: 'business' });
		await screen.findByTestId('till-sale-customer-businesses');
		const searched = () =>
			calls.filter((call) => call.path === TRADERS && call.search.includes('search='));
		const field = screen.getByTestId('till-sale-customer-business-search');
		await fireEvent.input(field, { target: { value: 'αε' } });
		await new Promise((done) => setTimeout(done, 450));
		expect(searched()).toEqual([]);
		await fireEvent.input(field, { target: { value: 'ζζζ' } });
		await waitFor(() => expect(searched()).toHaveLength(1));
		expect(await screen.findByTestId('till-sale-customer-businesses-none')).toHaveTextContent(
			'Κανένας πελάτης για «ζζζ». Αν είναι νέος, βρείτε τον με τον ΑΦΜ του.'
		);
	});

	it('🔴 D-W62-A9: an office without an invoice series — its note ⇒ «Σειρές παραστατικών», no «Νέος πελάτης με ΑΦΜ», rows that write nothing', async () => {
		const { writes } = open({ businessTarget: false }, { tab: 'business' });
		const note = await screen.findByTestId('till-sale-customer-no-series');
		expect(note).toHaveTextContent(
			'Το ιατρείο δεν έχει σειρά τιμολογίου. Προσθέστε μία στις «Σειρές παραστατικών».'
		);
		expect(screen.getByTestId('till-sale-customer-no-series-action')).toHaveAttribute(
			'href',
			'/doctor/till-settings/series'
		);
		expect(screen.queryByTestId('till-sale-customer-new')).toBeNull();
		const row = await screen.findByTestId(`till-sale-customer-business-${PHARMA.id}`);
		expect(row).toBeDisabled();
		await fireEvent.click(row);
		expect(writes()).toEqual([]);
	});
});

describe('🔴 screen 111 «Νέος πελάτης» — 119’s flow with the receipt’s end (wave 6.2, card w62-w10; D-W62-AA, AE)', () => {
	async function lookUp(tax: string) {
		const field = await screen.findByTestId('till-customer-new-tax-number');
		await fireEvent.input(field, { target: { value: tax } });
		await fireEvent.click(screen.getByTestId('till-customer-new-save'));
	}

	it('`q11=afm` · `afmerr`: the series over «Νέος πελάτης», «Χώρα · Ελλάδα»; eight digits ⇒ «Ο ΑΦΜ έχει 9 ψηφία.», nothing asked', async () => {
		const { writes } = open({ series: TPY }, { page: 'customer-new' });
		const page = await screen.findByTestId('till-customer-new');
		await waitFor(() => expect(page).toHaveTextContent('Τιμολόγιο παροχής υπηρεσιών · ΤΠΥ-Α'));
		expect(page).toHaveTextContent('Γράψτε τον ΑΦΜ· τα υπόλοιπα έρχονται από το μητρώο της ΑΑΔΕ.');
		await lookUp('80123441');
		expect(page).toHaveTextContent('Ο ΑΦΜ έχει 9 ψηφία.');
		expect(writes()).toEqual([]);
	});

	it('`q11=notfound` · `down` · `manual` · `manualerr`: not found ⇒ 111’s words; no answer ⇒ «Στοιχεία με το χέρι» ⇒ the four details first ⇒ «Να μείνει» off = ONE `PUT` `MANUAL` with them', async () => {
		const { state, writes, messages } = open(
			{ series: TPY, lookup: 'not-found' },
			{ page: 'customer-new' }
		);
		await lookUp(FOUND_TAX);
		await waitFor(() =>
			expect(screen.getByTestId('till-customer-new')).toHaveTextContent(
				'Δεν βρέθηκε στο μητρώο της ΑΑΔΕ. Ελέγξτε τα ψηφία.'
			)
		);
		state.lookup = 'down';
		await fireEvent.click(screen.getByTestId('till-customer-new-save'));
		await fireEvent.click(await screen.findByTestId('till-customer-new-manual-open'));
		const manual = await screen.findByTestId('till-customer-new-manual');
		expect(screen.getByTestId('till-customer-new')).toHaveTextContent(
			'Χωρίς το μητρώο, το τιμολόγιο γράφει τα στοιχεία όπως τα γράψετε· ελέγξτε τα.'
		);
		await fireEvent.click(screen.getByTestId('till-customer-new-save'));
		expect(manual).toHaveTextContent('Γράψτε την επωνυμία.');
		const lookups = writes().length;
		for (const [field, value] of [
			['name', 'Νέα Επωνυμία Ο.Ε.'],
			['address', 'Σταδίου 40'],
			['postalCode', '10564'],
			['city', 'Αθήνα']
		]) {
			await fireEvent.input(screen.getByTestId(`till-customer-new-${field}`), {
				target: { value }
			});
		}
		await fireEvent.click(
			within(screen.getByTestId('till-customer-new-keep')).getByRole('checkbox')
		);
		await fireEvent.click(screen.getByTestId('till-customer-new-save'));
		await waitFor(() => expect(messages()).toContain('Πελάτης: Ιατρικά Εργαλεία Νότου Ι.Κ.Ε.'));
		expect(
			writes()
				.slice(lookups)
				.map((call) => [call.method, call.path, call.body])
		).toEqual([
			[
				'PUT',
				`${CART_PATH}/counterpart`,
				{
					expectedVersion: 4,
					source: 'MANUAL',
					details: {
						name: 'Νέα Επωνυμία Ο.Ε.',
						taxNumber: FOUND_TAX,
						country: 'GR',
						address: 'Σταδίου 40',
						postalCode: '10564',
						city: 'Αθήνα',
						type: 'customer',
						vatCategory: 'standard'
					}
				}
			]
		]);
	});

	it('`q11=found`: the registry’s details («•••••0045», never whole) ⇒ «Να μείνει…» on ⇒ «Χρήση στην απόδειξη» = ONE `PUT` with the receipt (`TRADER`) ⇒ «… · μπήκε στους πελάτες σας»', async () => {
		const { writes, messages } = open({ series: TPY }, { page: 'customer-new' });
		await lookUp(FOUND_TAX);
		const found = await screen.findByTestId('till-customer-new-found');
		const page = screen.getByTestId('till-customer-new');
		expect(page).toHaveTextContent('Βρέθηκε στο μητρώο της ΑΑΔΕ. Έτσι θα γραφτεί στο τιμολόγιο.');
		expect(found).toHaveTextContent('•••••0045');
		expect(found).toHaveTextContent('Από το μητρώο της ΑΑΔΕ, σήμερα 12:40.');
		expect(words(screen.getByTestId('till-customer-new-keep'))).toBe(
			'Να μείνει στους πελάτες σας Την επόμενη φορά τον βρίσκετε με το όνομα.'
		);
		expect(screen.getByTestId('till-customer-new-save')).toHaveTextContent('Χρήση στην απόδειξη');
		expect(page.textContent).not.toContain(FOUND_TAX);
		await fireEvent.click(screen.getByTestId('till-customer-new-save'));
		await waitFor(() =>
			expect(messages()).toContain(
				'Πελάτης: Ιατρικά Εργαλεία Νότου Ι.Κ.Ε. · μπήκε στους πελάτες σας'
			)
		);
		const sent = writes().filter((call) => call.path === `${CART_PATH}/counterpart`);
		expect(sent.map((call) => call.body)).toEqual([
			{ expectedVersion: 4, source: 'TRADER', registry: { receiptId: id(0x250) } }
		]);
		expect(writes().some((call) => call.method === 'POST' && call.path === TRADERS)).toBe(false);
		expect(lastGoto()).toEqual([`/doctor/till-sale/${CART}`, { replaceState: true }]);
		expect(JSON.stringify(vi.mocked(goto).mock.calls)).not.toContain(FOUND_TAX);
		expect(document.body.textContent).not.toContain(FOUND_TAX);
	});

	it('`q11=found` · «Να μείνει» off ⇒ `MANUAL` with the receipt, for this receipt only; on a receipt with the invoice series in the same write', async () => {
		const { writes } = open({}, { page: 'customer-new' });
		await lookUp(FOUND_TAX);
		await screen.findByTestId('till-customer-new-found');
		await fireEvent.click(
			within(screen.getByTestId('till-customer-new-keep')).getByRole('checkbox')
		);
		await fireEvent.click(screen.getByTestId('till-customer-new-save'));
		await waitFor(() => expect(vi.mocked(goto)).toHaveBeenCalled());
		expect(
			writes()
				.filter((call) => call.method === 'PUT')
				.map((call) => call.body)
		).toEqual([
			{
				expectedVersion: 4,
				source: 'MANUAL',
				registry: { receiptId: id(0x250) },
				documentSeriesId: TPY.id
			}
		]);
	});

	it('🔴 D-W62-AA: a number the doctor holds goes on the receipt at once (no registry); an archived one ⇒ its note ⇒ «Επαναφορά» ⇒ on the receipt', async () => {
		const held = { ...PHARMA, tail: '0045' };
		const { writes, messages } = open(
			{ series: TPY, held: { active: [held], archived: [] } },
			{ page: 'customer-new' }
		);
		await lookUp(FOUND_TAX);
		await waitFor(() => expect(messages()).toContain('Πελάτης: Φαρμακευτική Αττικής Α.Ε.'));
		expect(writes().map((call) => [call.method, call.path, call.body])).toEqual([
			[
				'PUT',
				`${CART_PATH}/counterpart`,
				{ expectedVersion: 4, source: 'TRADER', traderId: PHARMA.id }
			]
		]);
		cleanup();
		const archived = open(
			{ series: TPY, held: { active: [], archived: [ARCHIVED] } },
			{ page: 'customer-new' }
		);
		await lookUp(FOUND_TAX);
		const note = await screen.findByTestId('till-customer-new-archived');
		await waitFor(() => expect(note).toHaveTextContent('Ο ΑΦΜ είναι στους αρχειοθετημένους'));
		await fireEvent.click(await screen.findByTestId('till-customer-new-restore'));
		await waitFor(() =>
			expect(archived.messages()).toContain(
				'Πελάτης: Δομική Κατασκευαστική Α.Ε. · μπήκε στους πελάτες σας'
			)
		);
		expect(archived.writes().map((call) => [call.method, call.path])).toEqual([
			['POST', `${TRADERS}/${ARCHIVED.id}/restore`],
			['PUT', `${CART_PATH}/counterpart`]
		]);
	});

	it('🔴 D-W62-A3: a receipt of the registry the server archived meanwhile (409 + `details`) ⇒ the archived note; an expired receipt ⇒ the words of 107, the number searched again', async () => {
		open(
			{ series: TPY },
			{
				page: 'customer-new',
				planned: [
					refused(409, 'Already exist: ERP_TRADER_TAX_NUMBER_ARCHIVED: archived', {
						traderId: ARCHIVED.id,
						archived: true
					})
				]
			}
		);
		await lookUp(FOUND_TAX);
		await screen.findByTestId('till-customer-new-found');
		await fireEvent.click(screen.getByTestId('till-customer-new-save'));
		expect(await screen.findByTestId('till-customer-new-archived')).toBeInTheDocument();
		cleanup();
		const expired = open(
			{ series: TPY },
			{
				page: 'customer-new',
				planned: [refused(409, 'Conflict: ERP_TRADER_REGISTRY_RECEIPT_EXPIRED: expired')]
			}
		);
		await lookUp(FOUND_TAX);
		await screen.findByTestId('till-customer-new-found');
		await fireEvent.click(screen.getByTestId('till-customer-new-save'));
		await waitFor(() => expect(screen.queryByTestId('till-customer-new-found')).toBeNull());
		expect(screen.getByTestId('till-customer-new-tax-number')).toBeInTheDocument();
		expect(expired.messages().length).toBe(1);
	});
});

describe('🔴 screen 107 «Πελάτης» after 111 (wave 6.2, card w62-w10; D-W62-AC)', () => {
	it.each([
		[{}, 'Προσθήκη', 'customer', 'Ιδιώτης Για ιδιώτη δεν χρειάζονται στοιχεία.'],
		[
			{ series: TPY },
			'Προσθήκη',
			'customer?tab=business',
			'Λείπει Το τιμολόγιο θέλει επιχείρηση με ΑΦΜ.'
		],
		[
			{ patient: { ...SOFIA, today: '2026-11-14T08:30:00.000Z' } },
			'Αλλαγή',
			'customer',
			'Σοφία Ρήγα Ασθενής · ραντεβού σήμερα 10:30'
		],
		[
			{ patient: { ...ELPIDA, today: null } },
			'Αλλαγή',
			'customer',
			'Ελπίδα Ιωάννου Ασθενής χωρίς λογαριασμό eDoctor'
		],
		[
			{ series: TPY, business: PHARMA },
			'Αλλαγή',
			'customer?tab=business',
			'Φαρμακευτική Αττικής Α.Ε. ΑΦΜ •••••0152 · Αθήνα'
		]
	] as const)('D-W62-AC: %o ⇒ «%s» to 111 (`%s`)', async (start, label, address, shown) => {
		open(start as Partial<State>, { page: 'cart' });
		const row = await screen.findByTestId('till-sale-customer');
		const pill = within(row).getByTestId('till-sale-customer-change');
		expect(pill.tagName).toBe('A');
		expect(pill).toHaveTextContent(label);
		expect(pill).toHaveAttribute('href', `/doctor/till-sale/${CART}/${address}`);
		expect(pill).toHaveAttribute('aria-label', `${label}, Πελάτης`);
		expect(words(row).replace(label, '').replace(/\s+/gu, ' ').trim()).toBe(`Πελάτης ${shown}`);
	});

	it('D-W62-AC: «Προσθήκη» on an invoice without a customer is the dark one (it needs one)', async () => {
		open({ series: TPY }, { page: 'cart' });
		const pill = await screen.findByTestId('till-sale-customer-change');
		expect(pill).toHaveAttribute('data-must');
		expect(pill.innerHTML).toContain('bg-foreground');
	});
});
