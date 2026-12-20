import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import { TillCustomerMemory } from '../hooks';
import type { TillCustomerPage, TillCustomerPatients } from '../types';
import Harness from './customer.harness.svelte';

/*
 * Wave 6.2 · screen 119 «Ο πελάτης» (U-288; D-W62-55 … 5F; card w62-w5): the card, its windows, its two pages of change and
 * «Νέος πελάτης», with the server stubbed at `fetch` (the contract's envelopes, `w62-b5` §2), its state kept here so a write
 * changes what is read next. «now» Friday 4 December 2026, 12:00 Athens (a pinned scenario, a pinned clock). No registry is
 * ever reached: the registry's answers are the stub's. Made-up businesses, `example.test` emails and synthetic tax numbers
 * only (the seed's words, `w62-b5` §7).
 */

const NOW = Date.parse('2026-12-04T10:00:00.000Z');
const TRADERS = '/erp-trader/traders';
const id = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;

const doc = (n: number, patch: Record<string, unknown> = {}) => ({
	id: id(200 + n),
	abbreviation: 'ΤΠΥ',
	number: n,
	myDataType: '2.1',
	state: 'ISSUED',
	issuedAt: '2026-11-02T10:00:00.000Z',
	totalAmountInCents: 6000,
	creditOf: null,
	// Widened by D-W64-A5 (card w64-w10): each row's way of payment, for «{ποσό} · {τρόπος}».
	paymentMethod: 'pos',
	...patch
});
// Widened by D-W64-A5 (card w64-w10): the business's list's own `summary` rides with the card (its head, D-W64-A7).
const summary = (patch: Record<string, number> = {}) => ({
	count: 3,
	takingsInCents: 36000,
	creditsInCents: 0,
	netInCents: 36000,
	salesCount: 3,
	creditCount: 0,
	...patch
});

/** A card as the contract writes it (`ErpTraderCardView`): the tax number and the email only masked. */
function business(n: number, name: string, extra: Record<string, unknown> = {}) {
	return {
		id: id(n),
		patientId: null as string | null,
		name,
		taxNumberMasked: '•••••0152',
		country: 'GR',
		type: 'customer',
		vatCategory: 'standard',
		address: 'Λεωφ. Κηφισίας 12',
		jobTitle: 'Χονδρικό εμπόριο φαρμακευτικών προϊόντων',
		postalCode: '11526',
		city: 'Αθήνα',
		taxOffice: 'ΔΟΥ ΦΑΕ Αθηνών',
		phoneNumber: '2106901200',
		emailMasked: 'l***o@example.test' as string | null,
		isValidated: true,
		validationSource: 'GSIS' as string | null,
		validatedAt: '2026-11-14T10:00:00.000Z' as string | null,
		archivedAt: null as string | null,
		lastUsedAt: null,
		createdAt: '2026-03-02T10:00:00.000Z',
		updatedAt: '2026-03-02T10:00:00.000Z',
		invoices: {
			invoiceCount: 3,
			totalAmountInCents: 36000,
			firstInvoiceAt: '2026-03-02T10:00:00.000Z',
			lastInvoiceAt: '2026-11-14T10:00:00.000Z',
			documentCount: 3,
			recent: [
				doc(41, { issuedAt: '2026-11-13T10:00:00.000Z', totalAmountInCents: 12000 }),
				doc(33, { issuedAt: '2026-10-09T10:00:00.000Z', totalAmountInCents: 9000 }),
				doc(18, { issuedAt: '2026-03-02T10:00:00.000Z', totalAmountInCents: 15000 })
			],
			summary: summary()
		},
		...extra
	};
}

const PHARMA = business(1, 'Φαρμακευτική Αττικής Α.Ε.');
const INSURER = business(2, 'Ασφαλιστική Ένωση Υγείας Α.Ε.', {
	taxNumberMasked: '•••••3307',
	emailMasked: null,
	phoneNumber: '2108123000',
	invoices: {
		invoiceCount: 6,
		totalAmountInCents: 120000,
		firstInvoiceAt: '2026-01-12T10:00:00.000Z',
		lastInvoiceAt: '2026-11-02T10:00:00.000Z',
		documentCount: 7,
		recent: [
			doc(39, { totalAmountInCents: 36000 }),
			doc(2, {
				abbreviation: 'ΠΤΥ',
				myDataType: '5.2',
				state: 'CREDIT',
				issuedAt: '2026-10-22T10:00:00.000Z',
				creditOf: { abbreviation: 'ΤΠΥ', number: 35 }
			}),
			doc(35, { state: 'CANCELLED_BY_CREDIT', issuedAt: '2026-10-20T10:00:00.000Z' }),
			doc(29, { issuedAt: '2026-09-30T10:00:00.000Z' }),
			doc(21, { issuedAt: '2026-08-04T10:00:00.000Z' })
		],
		summary: summary({
			count: 7,
			takingsInCents: 126000,
			creditsInCents: 6000,
			netInCents: 120000,
			salesCount: 6,
			creditCount: 1
		})
	}
});
const FREELANCER = business(3, 'Αθανάσιος Δήμου', {
	taxNumberMasked: '•••••2290',
	patientId: id(90),
	phoneNumber: ''
});
const EU = business(5, 'MedTech Diagnostik GmbH', {
	taxNumberMasked: '•••••4471',
	country: 'DE',
	address: 'Leopoldstraße 44',
	postalCode: '80802',
	city: 'München',
	taxOffice: '',
	jobTitle: '',
	phoneNumber: '',
	validationSource: 'VIES',
	emailMasked: 'b***g@example.test'
});
const MANUAL = business(6, 'Σύλλογος Εθελοντών Υγείας Λάρισας', {
	taxNumberMasked: '•••••6610',
	address: 'Παπακυριαζή 22',
	postalCode: '41222',
	city: 'Λάρισα',
	taxOffice: '',
	jobTitle: '',
	phoneNumber: '2410553210',
	emailMasked: null,
	isValidated: false,
	validationSource: null,
	validatedAt: null
});
const GYM = business(4, 'Γυμναστήριο Κίνηση Ο.Ε.', {
	invoices: {
		invoiceCount: 0,
		totalAmountInCents: 0,
		firstInvoiceAt: null,
		lastInvoiceAt: null,
		documentCount: 0,
		recent: [],
		summary: summary({ count: 0, takingsInCents: 0, netInCents: 0, salesCount: 0 })
	}
});
const DOMIKI = business(7, 'Δομική Κατασκευαστική Α.Ε.', {
	taxNumberMasked: '•••••1203',
	archivedAt: '2026-08-06T10:00:00.000Z'
});

type Card = ReturnType<typeof business>;
type Reply = { status: number; body: unknown };
type Server = {
	cards?: Card[];
	read?: Reply;
	check?: Reply;
	apply?: Reply;
	patch?: Reply;
	archive?: Reply;
	restore?: Reply;
	lookup?: Reply;
	create?: Reply;
	links?: { patientId: string; traderId: string; name: string }[];
	/** The doctor's list (`GET …/traders`), in place of the cards found by the digits searched. */
	listRead?: Reply;
};
type Call = { method: string; path: string; search: Record<string, string>; body: unknown };

const ok = (data: unknown): Reply => ({
	status: 200,
	body: { status: 'success', message: '', data }
});
const refused = (
	status: number,
	errorMessage: string,
	errorCode: string,
	details?: Record<string, unknown>
): Reply => ({ status, body: { errorCode, errorMessage, ...(details ? { details } : {}) } });

const registry = {
	name: 'Φαρμακευτική Αττικής Α.Ε.',
	taxOffice: 'ΔΟΥ ΦΑΕ Αθηνών',
	address: 'Λεωφ. Μεσογείων 230',
	postalCode: '15561',
	city: 'Χολαργός',
	jobTitle: 'Χονδρικό εμπόριο φαρμακευτικών προϊόντων'
};
const checked = (outcome: string, trader: Card, patch: Record<string, unknown> = {}) =>
	ok({
		outcome,
		provider: trader.validationSource === 'VIES' ? 'VIES' : 'GSIS',
		checkedAt: '2026-12-04T10:40:00.000Z',
		errorCode: null,
		changes:
			outcome === 'CHANGED'
				? [{ field: 'address', current: 'Λεωφ. Κηφισίας 12', registry: 'Λεωφ. Μεσογείων 230' }]
				: [],
		registry: outcome === 'CHANGED' ? registry : null,
		receiptId: outcome === 'CHANGED' ? id(241) : null,
		receiptExpiresAt: outcome === 'CHANGED' ? '2026-12-04T10:55:00.000Z' : null,
		trader,
		...patch
	});

/** The server of the page: the cards kept here (a write changes them), every call kept. */
function serve(server: Server) {
	const calls: Call[] = [];
	const cards = server.cards ?? [];
	const find = (traderId: string) => cards.find((entry) => entry.id === traderId);
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const method = init?.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const search = Object.fromEntries(url.searchParams);
			const body = init?.body ? JSON.parse(String(init.body)) : undefined;
			calls.push({ method, path, search, body });
			const [, , , traderId = '', action = ''] = path.split('/');
			let reply: Reply = { status: 404, body: { errorCode: 'EC404', errorMessage: 'Not found' } };
			if (path === TRADERS && method === 'GET') {
				// 🔴 D-W62-5K (α): the server finds the doctor's businesses by the digits of their tax number (its mask here).
				const words = search.search ?? '';
				const found = cards.filter(
					(entry) =>
						(search.archived === 'true') === (entry.archivedAt !== null) &&
						words.length > 4 &&
						entry.taxNumberMasked.endsWith(words.slice(-4))
				);
				reply =
					server.listRead ??
					ok({ items: found, total: found.length, archivedTotal: 0, limit: 50, offset: 0 });
			} else if (path === `${TRADERS}/patient-links` && method === 'GET') {
				const links = server.links ?? [];
				reply = ok({
					items: search.patientId
						? links.filter((link) => link.patientId === search.patientId)
						: links
				});
			} else if (path === `${TRADERS}/lookup` && method === 'POST') {
				reply =
					server.lookup ??
					ok({
						success: false,
						provider: 'GSIS',
						errorCode: 'CREDENTIALS_MISSING',
						trader: { isValidated: false }
					});
			} else if (path === TRADERS && method === 'POST') {
				reply = server.create ?? ok({ ...business(30, String(body.name)), id: id(30) });
			} else if (traderId && !action && method === 'GET') {
				const found = find(traderId);
				reply = server.read ?? (found ? ok(found) : reply);
			} else if (traderId && !action && method === 'PATCH') {
				const found = find(traderId);
				if (server.patch) reply = server.patch;
				else if (found) {
					if ('patientId' in body) found.patientId = body.patientId;
					if ('phoneNumber' in body) found.phoneNumber = body.phoneNumber ?? '';
					if ('email' in body) found.emailMasked = body.email ? 'n***w@example.test' : null;
					if ('address' in body) found.address = body.address;
					reply = ok(found);
				}
			} else if (traderId && !action && method === 'DELETE') {
				const found = find(traderId);
				if (server.archive) reply = server.archive;
				else if (found) {
					found.archivedAt = '2026-12-04T10:00:00.000Z';
					reply = ok(found);
				}
			} else if (action === 'registry-check' && method === 'POST') {
				reply = server.check ?? checked('SAME', find(traderId) ?? PHARMA);
			} else if (action === 'registry-apply' && method === 'POST') {
				const found = find(traderId);
				if (server.apply) reply = server.apply;
				else if (found) {
					found.address = registry.address;
					found.isValidated = true;
					found.validationSource = 'GSIS';
					reply = ok(found);
				}
			} else if (action === 'restore' && method === 'POST') {
				const found = find(traderId);
				if (server.restore) reply = server.restore;
				else if (found) {
					found.archivedAt = null;
					reply = ok(found);
				}
			}
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
	return calls;
}

function patientsOf(choices: { patientId: string; name: string; line: string | null }[]) {
	const open = vi.fn();
	const search = vi.fn();
	const patients: TillCustomerPatients = {
		typed: '',
		state: 'ready',
		choices,
		search,
		open,
		retry: vi.fn()
	};
	return { patients, open, search };
}

const fresh = <T>(value: T): T => structuredClone(value);

function show({
	page,
	server = {},
	till = 'ACTIVE',
	kind = 'doctor',
	patients = null,
	linked = null,
	prefill = '',
	memory = new TillCustomerMemory(),
	locale = 'el',
	businessOf = null
}: {
	page: TillCustomerPage;
	server?: Server;
	till?: 'ACTIVE' | 'EXPIRED';
	kind?: 'doctor' | 'payments';
	patients?: TillCustomerPatients | null;
	linked?: { name: string; line: string | null } | null;
	prefill?: string;
	memory?: TillCustomerMemory;
	locale?: 'el' | 'en';
	businessOf?: string | null;
}) {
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
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status: till, endsAt: '2026-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	render(Harness, {
		props: {
			client,
			session,
			standing,
			toasts,
			locale,
			page,
			patients,
			linked,
			prefill,
			memory,
			businessOf
		}
	});
	return { calls, toasts, expire };
}

const card = () => screen.getByTestId('till-customer');
const ready = () =>
	waitFor(() => expect(card()).toHaveAttribute('data-state', 'ready'), { timeout: 2000 });
const words = (element: Element) => element.textContent?.replace(/\s+/gu, ' ').trim();
const writes = (calls: Call[]) => calls.filter((call) => call.method !== 'GET');
const toastWords = (toasts: ToastState) => (toasts.current ? [toasts.current.message] : []);

beforeEach(() => {
	vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW });
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('🔴 D-W62-55 · D-W62-59 · the card (`119-customer/shots/m-card.png`, `w-card-1440.png`)', () => {
	it('the head, «Κλήση» only, «Στοιχεία τιμολογίου» with the tax number masked, «Επικοινωνία» with the email masked, «Ασθενής», «Τιμολόγια», «Αρχειοθέτηση πελάτη»', async () => {
		const { patients } = patientsOf([]);
		show({
			page: { kind: 'card', traderId: PHARMA.id },
			server: { cards: [fresh(PHARMA)] },
			patients
		});
		await ready();
		expect(screen.getByTestId('till-customer-name')).toHaveTextContent('Φαρμακευτική Αττικής Α.Ε.');
		expect(screen.getByTestId('till-customer-name').tagName).toBe('H1');
		expect(screen.getByTestId('till-customer-stats')).toHaveTextContent(
			'3 τιμολόγια · 360,00 € · πρώτο 2 Μαρτίου 2026'
		);
		expect(screen.getByTestId('till-customer-tag-check')).toHaveTextContent(
			'Από το μητρώο της ΑΑΔΕ'
		);
		// 🔴 D-W62-59: «Κλήση» with the phone (`tel:`), no «Email», no «Νέο τιμολόγιο».
		expect(screen.getByTestId('till-customer-call')).toHaveAttribute('href', 'tel:2106901200');
		// Rewritten by D-W64-A7 (card w64-w10, screen 139; before, no «Όλα τα τιμολόγια» up to five): «Νέο τιμολόγιο» still never.
		expect(card()).not.toHaveTextContent(/Νέο τιμολόγιο/u);
		expect(within(screen.getByTestId('till-customer-contact')).getAllByRole('link')).toHaveLength(
			1
		);
		const data = screen.getByTestId('till-customer-data');
		expect(words(within(data).getByTestId('till-customer-row-tax'))).toBe(
			'ΑΦΜ •••••0152 Ο ΑΦΜ δεν αλλάζει· άλλος ΑΦΜ είναι άλλος πελάτης.'
		);
		expect(within(data).getByTestId('till-customer-row-tax-office')).toHaveTextContent(
			'ΔΟΥ ΦΑΕ Αθηνών'
		);
		expect(within(data).getByTestId('till-customer-row-address')).toHaveTextContent(
			'Λεωφ. Κηφισίας 12, 115 26 Αθήνα'
		);
		expect(within(data).getByTestId('till-customer-row-activity')).toHaveTextContent(
			'Χονδρικό εμπόριο φαρμακευτικών προϊόντων'
		);
		expect(screen.getByTestId('till-customer-source')).toHaveTextContent(
			'Από το μητρώο της ΑΑΔΕ, έλεγχος 14 Νοεμβρίου 2026. Αλλάζουν μόνο με ενημέρωση από το μητρώο· τα τιμολόγια που έχουν κοπεί μένουν όπως είναι.'
		);
		expect(screen.getByTestId('till-customer-refresh')).toHaveTextContent(
			'Ενημέρωση από το μητρώο'
		);
		expect(screen.queryByTestId('till-customer-edit')).toBeNull();
		expect(screen.queryByTestId('till-customer-check')).toBeNull();
		expect(screen.getByTestId('till-customer-row-phone')).toHaveTextContent('210 690 1200');
		expect(screen.getByTestId('till-customer-row-email')).toHaveTextContent('l***o@example.test');
		expect(screen.getByTestId('till-customer-contact-edit')).toHaveAttribute(
			'href',
			`/doctor/patients/businesses/${PHARMA.id}/contact`
		);
		const patient = screen.getByTestId('till-customer-patient');
		expect(patient).toHaveTextContent(
			'Αν ο πελάτης είναι και ασθενής σας, π.χ. ελεύθερος επαγγελματίας, συνδέστε τους· θα τον βρίσκετε και από τις δύο πλευρές.'
		);
		expect(screen.getByTestId('till-customer-link')).toHaveTextContent('Σύνδεση με ασθενή');
		// Rewritten by D-W64-A7 (card w64-w10, screen 139; before, D-W62-5A: no row a link, no «›»): each invoice ONE link to
		// its 131 in the business's list for one, 73's rows' look («{ποσό} · {τρόπος}»), and «Όλα τα τιμολόγια (3)».
		const invoices = screen.getByTestId('till-customer-invoices');
		const rows = within(invoices)
			.getAllByRole('link')
			.filter((link) => link.getAttribute('data-slot') === 'status-row');
		expect(rows).toHaveLength(3);
		expect(words(rows[0])).toBe('ΤΠΥ 41 · Παρασκευή 13 Νοεμβρίου 120,00 € · Κάρτα Εκδόθηκε');
		expect(rows[0]).toHaveAttribute(
			'href',
			`/doctor/till-documents/for/business/${PHARMA.id}/${id(241)}`
		);
		expect(screen.getByTestId('till-customer-invoices-all')).toHaveTextContent(
			'Όλα τα τιμολόγια (3)'
		);
		expect(screen.getByTestId('till-customer-invoices-all')).toHaveAttribute(
			'href',
			`/doctor/till-documents/for/business/${PHARMA.id}`
		);
		const archive = screen.getByTestId('till-customer-archive');
		expect(archive).toHaveTextContent('Αρχειοθέτηση πελάτη');
		expect(archive.outerHTML).toMatch(/underline/u);
		// 🔴 U-243.1: «‹» never from 950.
		expect(screen.getByTestId('till-customer-back')).toHaveClass('split:hidden');
		// U-100: no colour under the pointer in what the card draws (a link's underline aside; «‹» is 73's shared button).
		for (const testId of [
			'till-customer-head',
			'till-customer-contact',
			'till-customer-data',
			'till-customer-contact-section',
			'till-customer-patient',
			'till-customer-invoices'
		]) {
			expect(screen.getByTestId(testId).innerHTML, testId).not.toMatch(
				/hover:(?:bg|text|border)-/u
			);
		}
	});

	// Rewritten by D-W64-A7 (card w64-w10, screen 139; before, the card's own count, the amount less the credit notes and
	// «Πιστωτικό του …» under a credit note): the head is the list's `summary` in 73's words, the rows 73's rows.
	it('🔴 D-W64-A7 · «Πολλά τιμολόγια»: «6 τιμολόγια · 1.260,00 € · 1 πιστωτικό −60,00 € · πρώτο …» from the list’s summary; the five latest in 73’s rows; «Όλα τα τιμολόγια (7)», the list’s `total`', async () => {
		show({ page: { kind: 'card', traderId: INSURER.id }, server: { cards: [fresh(INSURER)] } });
		await ready();
		expect(screen.getByTestId('till-customer-stats')).toHaveTextContent(
			'6 τιμολόγια · 1.260,00 € · 1 πιστωτικό −60,00 € · πρώτο 12 Ιανουαρίου 2026'
		);
		const rows = within(screen.getByTestId('till-customer-invoices')).getAllByRole('link');
		// Rewritten by D-W64-8C · Ε4 (w64-w8c): one minus, U+2212, as the app and the prototype (before: `Intl`'s hyphen).
		expect(rows.map((row) => words(row))).toEqual([
			'ΤΠΥ 39 · Δευτέρα 2 Νοεμβρίου 360,00 € · Κάρτα Εκδόθηκε',
			'ΠΤΥ 2 · Πέμπτη 22 Οκτωβρίου −60,00 € · Κάρτα Πιστωτικό',
			'ΤΠΥ 35 · Τρίτη 20 Οκτωβρίου 60,00 € · Κάρτα Ακυρώθηκε με πιστωτικό',
			'ΤΠΥ 29 · Τετάρτη 30 Σεπτεμβρίου 60,00 € · Κάρτα Εκδόθηκε',
			'ΤΠΥ 21 · Τρίτη 4 Αυγούστου 60,00 € · Κάρτα Εκδόθηκε',
			'Όλα τα τιμολόγια (7)'
		]);
		// No email ⇒ «Δεν έχει δοθεί», muted.
		expect(screen.getByTestId('till-customer-row-email')).toHaveTextContent('Δεν έχει δοθεί');
	});

	it('🔴 D-W64-A7 · D-W64-A8 (U-309): an invoice opens its 131 in the business’s list for one, «Όλα τα τιμολόγια» that list — each one step on (`tillPerson` 1), so its «‹» comes back to this card', async () => {
		show({ page: { kind: 'card', traderId: PHARMA.id }, server: { cards: [fresh(PHARMA)] } });
		await ready();
		vi.mocked(goto).mockClear();
		const first = within(screen.getByTestId('till-customer-invoices')).getAllByRole('link')[0];
		await fireEvent.click(first);
		expect(vi.mocked(goto)).toHaveBeenLastCalledWith(
			`/doctor/till-documents/for/business/${PHARMA.id}/${id(241)}`,
			{ state: { tillPerson: { depth: 1 } } }
		);
		await fireEvent.click(screen.getByTestId('till-customer-invoices-all'));
		expect(vi.mocked(goto)).toHaveBeenLastCalledWith(
			`/doctor/till-documents/for/business/${PHARMA.id}`,
			{ state: { tillPerson: { depth: 1 } } }
		);
		// The address names the business by its id alone — never its name (D-W64-A8).
		for (const [href] of vi.mocked(goto).mock.calls) {
			expect(String(href)).not.toMatch(/Φαρμακευτική|%CE/u);
		}
	});

	it('«Κανένα ακόμη.» and «Κανένα τιμολόγιο ακόμη» for a business never invoiced', async () => {
		show({ page: { kind: 'card', traderId: GYM.id }, server: { cards: [fresh(GYM)] } });
		await ready();
		expect(screen.getByTestId('till-customer-stats')).toHaveTextContent('Κανένα τιμολόγιο ακόμη');
		expect(screen.getByTestId('till-customer-invoices-none')).toHaveTextContent('Κανένα ακόμη.');
		// 🔴 D-W64-A7: «Όλα τα τιμολόγια» only when the list has one.
		expect(screen.queryByTestId('till-customer-invoices-all')).toBeNull();
	});

	it('«Γραμμένος με το χέρι»: «Χωρίς έλεγχο στο μητρώο», «Επεξεργασία» (its page) and «Έλεγχος στο μητρώο»; none of the registry’s update', async () => {
		show({ page: { kind: 'card', traderId: MANUAL.id }, server: { cards: [fresh(MANUAL)] } });
		await ready();
		expect(screen.getByTestId('till-customer-tag-check')).toHaveTextContent(
			'Χωρίς έλεγχο στο μητρώο'
		);
		expect(screen.getByTestId('till-customer-edit')).toHaveAttribute(
			'href',
			`/doctor/patients/businesses/${MANUAL.id}/edit`
		);
		expect(screen.getByTestId('till-customer-check')).toHaveTextContent('Έλεγχος στο μητρώο');
		expect(screen.queryByTestId('till-customer-refresh')).toBeNull();
		expect(screen.getByTestId('till-customer-source')).toHaveTextContent(/^Γράφτηκαν με το χέρι/u);
		expect(screen.getByTestId('till-customer-row-tax-office')).toHaveTextContent('Δεν έχει δοθεί');
	});

	it('«ΕΕ (VIES)»: «ΑΦΜ ΕΕ», «Χώρα» for «ΔΟΥ», no «Δραστηριότητα», «Ενημέρωση από το VIES»; 🔴 D-W62-5D no «Ασθενής» abroad', async () => {
		const { patients } = patientsOf([]);
		show({ page: { kind: 'card', traderId: EU.id }, server: { cards: [fresh(EU)] }, patients });
		await ready();
		expect(screen.getByTestId('till-customer-tag-check')).toHaveTextContent('Ελέγχθηκε στο VIES');
		expect(words(screen.getByTestId('till-customer-row-tax'))).toMatch(/^ΑΦΜ ΕΕ •••••4471/u);
		expect(screen.getByTestId('till-customer-row-country')).toHaveTextContent('Γερμανία');
		expect(screen.queryByTestId('till-customer-row-tax-office')).toBeNull();
		expect(screen.queryByTestId('till-customer-row-activity')).toBeNull();
		expect(screen.getByTestId('till-customer-refresh')).toHaveTextContent('Ενημέρωση από το VIES');
		expect(screen.queryByTestId('till-customer-patient')).toBeNull();
		expect(screen.queryByTestId('till-customer-call')).toBeNull();
	});

	it('«Και ασθενής»: the tag, the patient’s row to 73’s card with its words, «Αποσύνδεση»', async () => {
		const { patients } = patientsOf([]);
		show({
			page: { kind: 'card', traderId: FREELANCER.id },
			server: { cards: [fresh(FREELANCER)] },
			patients,
			linked: { name: 'Αθανάσιος Δήμου', line: '3 επισκέψεις · πρώτη 28 Οκτωβρίου 2026' }
		});
		await ready();
		expect(screen.getByTestId('till-customer-tag-patient')).toHaveTextContent('Και ασθενής σας');
		const row = screen.getByTestId('till-customer-patient-row');
		expect(row).toHaveAttribute('href', `/doctor/patients/account/${id(90)}`);
		expect(words(row)).toBe('Αθανάσιος Δήμου 3 επισκέψεις · πρώτη 28 Οκτωβρίου 2026');
		expect(screen.getByTestId('till-customer-unlink')).toHaveTextContent('Αποσύνδεση');
		expect(screen.getByTestId('till-customer-patient')).toHaveTextContent(
			'Ο ίδιος άνθρωπος, ως ασθενής και ως επιχείρηση. Όταν του κόβετε απόδειξη ως ασθενή, προτείνεται και το τιμολόγιο.'
		);
		// No phone ⇒ no «Κλήση».
		expect(screen.queryByTestId('till-customer-call')).toBeNull();
	});

	it('🔴 D-W62-45 / 5D: the till’s licence alone (no patients from the screen) never shows «Ασθενής»', async () => {
		show({
			page: { kind: 'card', traderId: FREELANCER.id },
			server: { cards: [fresh(FREELANCER)] },
			kind: 'payments'
		});
		await ready();
		expect(screen.queryByTestId('till-customer-patient')).toBeNull();
	});

	it('🔴 U-245.7 · D-W62-5B: an ended licence reads only — «Κλήση» stays, no change, no link, no archive', async () => {
		const { patients } = patientsOf([]);
		const { calls } = show({
			page: { kind: 'card', traderId: PHARMA.id },
			server: { cards: [fresh(PHARMA)] },
			till: 'EXPIRED',
			patients
		});
		await ready();
		expect(card()).toHaveAttribute('data-readonly');
		expect(screen.getByTestId('till-customer-call')).toBeInTheDocument();
		for (const testId of [
			'till-customer-refresh',
			'till-customer-edit',
			'till-customer-check',
			'till-customer-contact-edit',
			'till-customer-link',
			'till-customer-archive',
			'till-customer-restore'
		]) {
			expect(screen.queryByTestId(testId), testId).toBeNull();
		}
		expect(writes(calls)).toHaveLength(0);
	});

	it('🔴 D-W62-5H: an archived business opens read only, «δεν προτείνεται πια στα τιμολόγια», «Επαναφορά» ⇒ «Επανήλθε: …»', async () => {
		const { calls, toasts } = show({
			page: { kind: 'card', traderId: DOMIKI.id },
			server: { cards: [fresh(DOMIKI)] }
		});
		await ready();
		expect(card()).toHaveAttribute('data-archived');
		expect(screen.getByTestId('till-customer-tag-archived')).toHaveTextContent(
			'δεν προτείνεται πια στα τιμολόγια'
		);
		expect(screen.queryByTestId('till-customer-archive')).toBeNull();
		expect(screen.queryByTestId('till-customer-refresh')).toBeNull();
		await fireEvent.click(screen.getByTestId('till-customer-restore'));
		await waitFor(() =>
			expect(toastWords(toasts)).toContain('Επανήλθε: Δομική Κατασκευαστική Α.Ε.')
		);
		expect(writes(calls)).toEqual([
			expect.objectContaining({ method: 'POST', path: `${TRADERS}/${DOMIKI.id}/restore`, body: {} })
		]);
		await waitFor(() => expect(card()).not.toHaveAttribute('data-archived'));
	});

	it('a business not the doctor’s (404) «Ο πελάτης δεν βρέθηκε στους πελάτες σας.» with the way to the list; a read that failed «Δοκιμάστε ξανά»', async () => {
		show({ page: { kind: 'card', traderId: id(99) }, server: { cards: [] } });
		await waitFor(() => expect(card()).toHaveAttribute('data-state', 'missing'));
		const missing = screen.getByTestId('till-customer-missing');
		expect(missing).toHaveTextContent('Ο πελάτης δεν βρέθηκε στους πελάτες σας.');
		expect(within(missing).getByRole('link')).toHaveAttribute(
			'href',
			'/doctor/patients/businesses'
		);
	});

	it('(negative) a read the server could not answer, then again', async () => {
		show({
			page: { kind: 'card', traderId: PHARMA.id },
			server: { cards: [fresh(PHARMA)], read: { status: 500, body: {} } }
		});
		await waitFor(() => expect(card()).toHaveAttribute('data-state', 'failed'));
		expect(screen.getByTestId('till-customer-failed')).toHaveTextContent('Δοκιμάστε ξανά');
	});

	it('🔴 U-169 (negative, planted): a whole email or tax number in the answer never reaches the page; markup stays words', async () => {
		const planted = fresh(
			business(8, '<img src=x onerror=alert(1)>', {
				taxNumberMasked: '094123456',
				emailMasked: 'logistirio@example.test',
				taxNumber: '094123456',
				email: 'logistirio@example.test'
			})
		);
		show({ page: { kind: 'card', traderId: planted.id }, server: { cards: [planted] } });
		await ready();
		expect(card().textContent).not.toMatch(/094123|logistirio/u);
		expect(screen.getByTestId('till-customer-row-email')).toHaveTextContent('l***o@example.test');
		expect(screen.getByTestId('till-customer-name')).toHaveTextContent(
			'<img src=x onerror=alert(1)>'
		);
		expect(card().querySelector('img')).toBeNull();
	});
});

describe('🔴 D-W62-52 · «Ενημέρωση από το μητρώο» and «Έλεγχος στο μητρώο» (`m-refresh.png`, `m-same.png`, `m-down.png`, `m-check.png`)', () => {
	it('«άλλαξαν»: the window with the field and «Τώρα στο μητρώο» ⇒ «Ενημέρωση στοιχείων» sends ONLY the receipt ⇒ «Ενημερώθηκε από το μητρώο.»', async () => {
		const pharma = fresh(PHARMA);
		const { calls } = show({
			page: { kind: 'card', traderId: pharma.id },
			server: { cards: [pharma], check: checked('CHANGED', pharma) }
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-customer-refresh'));
		const window = await screen.findByTestId('till-customer-changed');
		expect(window).toHaveTextContent('Στο μητρώο άλλαξαν');
		expect(window).toHaveTextContent(
			'Με την ενημέρωση, τα επόμενα τιμολόγια γράφουν τα νέα στοιχεία. Όσα έχουν κοπεί μένουν όπως είναι.'
		);
		expect(words(await within(window).findByTestId('till-customer-changes'))).toBe(
			'Διεύθυνση Λεωφ. Κηφισίας 12 Τώρα στο μητρώο Λεωφ. Μεσογείων 230'
		);
		expect(window).toHaveTextContent('Από το μητρώο της ΑΑΔΕ, σήμερα 12:40.');
		await fireEvent.click(screen.getByTestId('till-customer-changed-confirm'));
		await waitFor(() =>
			expect(screen.getByTestId('till-customer-done')).toHaveTextContent(
				'Ενημερώθηκε από το μητρώο.'
			)
		);
		expect(writes(calls).map((call) => [call.path, call.body])).toEqual([
			[`${TRADERS}/${pharma.id}/registry-check`, {}],
			[`${TRADERS}/${pharma.id}/registry-apply`, { receiptId: id(241) }]
		]);
		expect(screen.getByTestId('till-customer-row-address')).toHaveTextContent(
			'Λεωφ. Μεσογείων 230'
		);
	});

	it('«ίδια»: «Τα στοιχεία είναι ίδια» with «Εντάξει»; VIES says VIES; nothing applied', async () => {
		const eu = fresh(EU);
		const { calls } = show({ page: { kind: 'card', traderId: eu.id }, server: { cards: [eu] } });
		await ready();
		await fireEvent.click(screen.getByTestId('till-customer-refresh'));
		const window = await screen.findByTestId('till-customer-same');
		expect(window).toHaveTextContent('Τα στοιχεία είναι ίδια');
		expect(window).toHaveTextContent(
			'Όσα γράφει το VIES σήμερα είναι ίδια με του πελάτη. Η ημερομηνία ελέγχου γίνεται σήμερα.'
		);
		await fireEvent.click(screen.getByTestId('till-customer-same-confirm'));
		await waitFor(() => expect(screen.queryByTestId('till-customer-same')).toBeNull());
		expect(writes(calls)).toHaveLength(1);
	});

	it('«δεν απαντά» / «δεν βρέθηκε»: the note in the card, nothing written', async () => {
		const pharma = fresh(PHARMA);
		const server: Server = {
			cards: [pharma],
			check: checked('UNAVAILABLE', pharma, { errorCode: 'CREDENTIALS_MISSING' })
		};
		const { calls } = show({ page: { kind: 'card', traderId: pharma.id }, server });
		await ready();
		await fireEvent.click(screen.getByTestId('till-customer-refresh'));
		const down = await screen.findByTestId('till-customer-down');
		expect(words(down)).toBe(
			'Το μητρώο της ΑΑΔΕ δεν απαντά τώρα Τα στοιχεία μένουν όπως είναι. Δοκιμάστε ξανά σε λίγο.'
		);
		server.check = checked('NOT_FOUND', pharma, { errorCode: 'TAX_NUMBER_NOT_FOUND' });
		await fireEvent.click(screen.getByTestId('till-customer-refresh'));
		expect(await screen.findByTestId('till-customer-not-found')).toHaveTextContent(
			'Δεν βρέθηκε στο μητρώο της ΑΑΔΕ. Ελέγξτε τα ψηφία.'
		);
		expect(writes(calls).every((call) => call.path.endsWith('/registry-check'))).toBe(true);
	});

	it('typed by hand: «Έλεγχος στο μητρώο» ⇒ «Βρέθηκε στο μητρώο της ΑΑΔΕ» with the registry’s details ⇒ «Χρήση στοιχείων μητρώου» ⇒ «Τα στοιχεία είναι πλέον από το μητρώο της ΑΑΔΕ.»', async () => {
		const manual = fresh(MANUAL);
		const { calls } = show({
			page: { kind: 'card', traderId: manual.id },
			server: { cards: [manual], check: checked('CHANGED', manual) }
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-customer-check'));
		const window = await screen.findByTestId('till-customer-found');
		expect(window).toHaveTextContent('Βρέθηκε στο μητρώο της ΑΑΔΕ');
		expect(window).toHaveTextContent(
			'Έτσι θα γράφεται στα επόμενα τιμολόγια, αντί για όσα γράψατε με το χέρι.'
		);
		const found = await within(window).findByTestId('till-customer-found-card');
		expect(found).toHaveTextContent('Φαρμακευτική Αττικής Α.Ε.');
		expect(found).toHaveTextContent('•••••6610');
		expect(found).toHaveTextContent('Λεωφ. Μεσογείων 230, 155 61 Χολαργός');
		await fireEvent.click(screen.getByTestId('till-customer-found-confirm'));
		await waitFor(() =>
			expect(screen.getByTestId('till-customer-done')).toHaveTextContent(
				'Τα στοιχεία είναι πλέον από το μητρώο της ΑΑΔΕ.'
			)
		);
		expect(writes(calls).at(-1)?.body).toEqual({ receiptId: id(241) });
	});

	it('(negative) a receipt the server no longer takes (409) — the till’s words, the card read again, nothing of the server’s', async () => {
		const pharma = fresh(PHARMA);
		const { toasts } = show({
			page: { kind: 'card', traderId: pharma.id },
			server: {
				cards: [pharma],
				check: checked('CHANGED', pharma),
				apply: refused(409, 'Already exist: ERP_TRADER_REGISTRY_RECEIPT_EXPIRED: expired', 'EC415')
			}
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-customer-refresh'));
		await screen.findByTestId('till-customer-changes');
		await fireEvent.click(screen.getByTestId('till-customer-changed-confirm'));
		await waitFor(() =>
			expect(toastWords(toasts)).toEqual([
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			])
		);
		expect(screen.queryByTestId('till-customer-done')).toBeNull();
	});
});

describe('🔴 D-W62-53 · D-W62-5D · «Σύνδεση με ασθενή» and «Αποσύνδεση» (`m-link.png`, `m-linkerr.png`, `m-unlink.png`)', () => {
	const CHOICES = [
		{ patientId: id(91), name: 'Σοφία Ρήγα', line: 'Σήμερα 10:30' },
		{ patientId: id(92), name: 'Μαρία Κωνσταντίνου', line: '2 επισκέψεις' },
		{ patientId: id(93), name: 'Νίκος Παππάς', line: null }
	];

	it('the window reads the doctor’s patients; one another business is marked «Συνδεδεμένος με άλλον πελάτη» and never chosen; none chosen ⇒ «Διαλέξτε έναν ασθενή.»; chosen ⇒ `patientId` ⇒ «Συνδέθηκε με …»', async () => {
		const { patients, open } = patientsOf(CHOICES);
		const pharma = fresh(PHARMA);
		const { calls } = show({
			page: { kind: 'card', traderId: pharma.id },
			server: {
				cards: [pharma],
				links: [{ patientId: id(92), traderId: id(2), name: 'Ασφαλιστική' }]
			},
			patients
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-customer-link'));
		const window = await screen.findByTestId('till-customer-link-dialog');
		expect(open).toHaveBeenLastCalledWith(true);
		expect(window).toHaveTextContent(
			'Ο ασθενής που είναι και η επιχείρηση «Φαρμακευτική Αττικής Α.Ε.». Ένας ασθενής συνδέεται με έναν πελάτη.'
		);
		const taken = await screen.findByTestId(`till-customer-link-choice-${id(92)}`);
		await waitFor(() => expect(taken).toBeDisabled());
		expect(taken).toHaveTextContent('Συνδεδεμένος με άλλον πελάτη');
		await fireEvent.click(screen.getByTestId('till-customer-link-confirm'));
		expect(screen.getByTestId('till-customer-link-error')).toHaveTextContent(
			'Διαλέξτε έναν ασθενή.'
		);
		await fireEvent.click(taken);
		expect(taken).toHaveAttribute('aria-checked', 'false');
		await fireEvent.click(screen.getByTestId(`till-customer-link-choice-${id(91)}`));
		await fireEvent.click(screen.getByTestId('till-customer-link-confirm'));
		await waitFor(() =>
			expect(screen.getByTestId('till-customer-done')).toHaveTextContent('Συνδέθηκε με Σοφία Ρήγα.')
		);
		expect(writes(calls)).toEqual([
			expect.objectContaining({
				method: 'PATCH',
				path: `${TRADERS}/${pharma.id}`,
				body: { patientId: id(91) }
			})
		]);
		await waitFor(() => expect(open).toHaveBeenLastCalledWith(false));
	});

	it('(negative) the server says the patient is another business’s (409): «Συνδεδεμένος με άλλον πελάτη» in the window, the links read again, nothing linked', async () => {
		const { patients } = patientsOf(CHOICES);
		const pharma = fresh(PHARMA);
		const { calls } = show({
			page: { kind: 'card', traderId: pharma.id },
			server: {
				cards: [pharma],
				patch: refused(409, 'Already exist: ERP trader is already linked to this patient.', 'EC415')
			},
			patients
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-customer-link'));
		await fireEvent.click(await screen.findByTestId(`till-customer-link-choice-${id(91)}`));
		await fireEvent.click(screen.getByTestId('till-customer-link-confirm'));
		await waitFor(() =>
			expect(screen.getByTestId('till-customer-link-error')).toHaveTextContent(
				'Συνδεδεμένος με άλλον πελάτη'
			)
		);
		expect(screen.queryByTestId('till-customer-done')).toBeNull();
		expect(calls.filter((call) => call.path === `${TRADERS}/patient-links`).length).toBeGreaterThan(
			1
		);
	});

	it('«Αποσύνδεση»: its window says what stays ⇒ `patientId: null` ⇒ «Η σύνδεση με τον ασθενή καταργήθηκε.»', async () => {
		const { patients } = patientsOf([]);
		const freelancer = fresh(FREELANCER);
		const { calls } = show({
			page: { kind: 'card', traderId: freelancer.id },
			server: { cards: [freelancer] },
			patients,
			linked: { name: 'Αθανάσιος Δήμου', line: null }
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-customer-unlink'));
		const window = await screen.findByTestId('till-customer-unlink-dialog');
		expect(window).toHaveTextContent('Αποσύνδεση από τον ασθενή;');
		expect(window).toHaveTextContent(
			'Αθανάσιος Δήμου μένει στους ασθενείς σας και η επιχείρηση στους πελάτες σας, χωριστά. Τα τιμολόγια και οι αποδείξεις δεν αλλάζουν.'
		);
		await fireEvent.click(screen.getByTestId('till-customer-unlink-dialog-confirm'));
		await waitFor(() =>
			expect(screen.getByTestId('till-customer-done')).toHaveTextContent(
				'Η σύνδεση με τον ασθενή καταργήθηκε.'
			)
		);
		expect(writes(calls)[0].body).toEqual({ patientId: null });
		await waitFor(() => expect(screen.getByTestId('till-customer-link')).toBeInTheDocument());
	});
});

describe('🔴 U-255 · D-W62-5B · «Αρχειοθέτηση πελάτη» (`m-arch.png`)', () => {
	it('its window first (what stops, what stays) ⇒ `DELETE` with `{}` ⇒ the list and «Αρχειοθετήθηκε: …»', async () => {
		const pharma = fresh(PHARMA);
		const { calls, toasts } = show({
			page: { kind: 'card', traderId: pharma.id },
			server: { cards: [pharma] }
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-customer-archive'));
		const window = await screen.findByTestId('till-customer-archive-dialog');
		expect(window).toHaveTextContent('Αρχειοθέτηση της «Φαρμακευτική Αττικής Α.Ε.»;');
		expect(window).toHaveTextContent(
			'Δεν θα προτείνεται στα τιμολόγια. Τα τιμολόγια που έχουν κοπεί μένουν. Την επαναφέρετε όποτε θέλετε από τους «Αρχειοθετημένους».'
		);
		expect(writes(calls)).toHaveLength(0);
		await fireEvent.click(screen.getByTestId('till-customer-archive-dialog-confirm'));
		await waitFor(() =>
			expect(toastWords(toasts)).toContain('Αρχειοθετήθηκε: Φαρμακευτική Αττικής Α.Ε.')
		);
		expect(writes(calls)).toEqual([
			expect.objectContaining({ method: 'DELETE', path: `${TRADERS}/${pharma.id}`, body: {} })
		]);
		expect(vi.mocked(goto)).toHaveBeenLastCalledWith('/doctor/patients/businesses', {
			replaceState: true,
			noScroll: true,
			keepFocus: true
		});
	});

	it('(negative) too many (429) says only that; the session ended (401) ends it, no toast', async () => {
		const pharma = fresh(PHARMA);
		const server: Server = { cards: [pharma], archive: refused(429, 'Too many', 'EC429') };
		const { toasts, expire } = show({ page: { kind: 'card', traderId: pharma.id }, server });
		await ready();
		await fireEvent.click(screen.getByTestId('till-customer-archive'));
		await fireEvent.click(await screen.findByTestId('till-customer-archive-dialog-confirm'));
		await waitFor(() =>
			expect(toastWords(toasts)).toEqual(['Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'])
		);
		server.archive = refused(401, 'Unauthorized', 'EC401');
		await fireEvent.click(screen.getByTestId('till-customer-archive'));
		await fireEvent.click(await screen.findByTestId('till-customer-archive-dialog-confirm'));
		await waitFor(() => expect(expire).toHaveBeenCalled());
		expect(toastWords(toasts)).toHaveLength(1);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});
});

describe('🔴 U-102 · D-W62-5B · «Επικοινωνία» and «Στοιχεία τιμολογίου» (`m-contact.png`, `m-contacterr.png`, `m-edit.png`, `m-editerr.png`)', () => {
	it('«Επικοινωνία»: the phone, the email EMPTY with «Τώρα: l***o@example.test…», «Αφαίρεση του email»; problems under their fields; only what changed ⇒ the card and «Αποθηκεύτηκε.»', async () => {
		const pharma = fresh(PHARMA);
		const memory = new TillCustomerMemory();
		const { calls } = show({
			page: { kind: 'contact', traderId: pharma.id },
			server: { cards: [pharma] },
			memory
		});
		const phone = await screen.findByTestId('till-customer-phone');
		expect(phone).toHaveValue('2106901200');
		const email = screen.getByTestId('till-customer-email');
		expect(email).toHaveValue('');
		expect(screen.getByTestId('till-customer-contact')).toHaveTextContent(
			'Τώρα: l***o@example.test. Γράψτε νέο για να αλλάξει.'
		);
		expect(screen.getByTestId('till-customer-email-remove')).toHaveTextContent(
			'Αφαίρεση του email Δεν θα προτείνεται email σε αυτόν τον πελάτη.'
		);
		await fireEvent.input(phone, { target: { value: '210 69' } });
		await fireEvent.input(email, { target: { value: 'not-an-email' } });
		await fireEvent.click(screen.getByTestId('till-customer-step-save'));
		expect(screen.getByTestId('till-customer-contact')).toHaveTextContent(
			'Γράψτε 10 ψηφία, π.χ. 210 690 1200.'
		);
		expect(screen.getByTestId('till-customer-contact')).toHaveTextContent(
			'Το email δεν είναι σωστό.'
		);
		expect(writes(calls)).toHaveLength(0);
		await fireEvent.input(phone, { target: { value: '210 690 1300' } });
		await fireEvent.input(email, { target: { value: 'New@Example.test' } });
		await fireEvent.click(screen.getByTestId('till-customer-step-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0].body).toEqual({ phoneNumber: '2106901300', email: 'new@example.test' });
		await waitFor(() => expect(memory.savedOf(pharma.id)).toBe(true));
		expect(vi.mocked(goto)).toHaveBeenLastCalledWith(`/doctor/patients/businesses/${pharma.id}`, {
			replaceState: true
		});
	});

	it('«Αφαίρεση του email» sends `email: null`; nothing changed goes back without a write', async () => {
		const pharma = fresh(PHARMA);
		const { calls } = show({
			page: { kind: 'contact', traderId: pharma.id },
			server: { cards: [pharma] }
		});
		await screen.findByTestId('till-customer-email-remove');
		await fireEvent.click(screen.getByTestId('till-customer-step-save'));
		expect(writes(calls)).toHaveLength(0);
		expect(vi.mocked(goto)).toHaveBeenCalledTimes(1);
		await fireEvent.click(
			within(screen.getByTestId('till-customer-email-remove')).getByRole('checkbox')
		);
		expect(screen.getByTestId('till-customer-email')).toBeDisabled();
	});

	it('🔴 U-65.6 (negative): a hidden character or an over-long paste never reaches the server; a 422 is the till’s words', async () => {
		const manual = fresh(MANUAL);
		const { calls, toasts } = show({
			page: { kind: 'edit', traderId: manual.id },
			server: { cards: [manual], patch: refused(422, 'Validation Error: address', 'EC422') }
		});
		const address = await screen.findByTestId('till-customer-edit-address');
		expect(address).toHaveValue('Παπακυριαζή 22');
		expect(screen.getByTestId('till-customer-edit-tax')).toHaveTextContent('•••••6610');
		await fireEvent.input(address, { target: { value: '' } });
		await fireEvent.click(screen.getByTestId('till-customer-step-save'));
		expect(screen.getByTestId('till-customer-edit')).toHaveTextContent('Γράψτε τη διεύθυνση.');
		expect(writes(calls)).toHaveLength(0);
		await fireEvent.input(address, {
			target: { value: `Παπα\u202Eκυριαζή\u200B 24\t${'α'.repeat(300)}` }
		});
		await fireEvent.click(screen.getByTestId('till-customer-step-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		const sent = String((writes(calls)[0].body as { address: string }).address);
		expect(Object.keys(writes(calls)[0].body as object)).toEqual(['address']);
		expect(sent.length).toBeLessThanOrEqual(255);
		// eslint-disable-next-line no-control-regex
		expect(sent).not.toMatch(/[\u0000-\u001F\u200B\u202E]/u);
		await waitFor(() =>
			expect(toastWords(toasts)).toEqual([
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			])
		);
	});

	it('🔴 D-W62-52: «Στοιχεία τιμολογίου» of a business the registry checked, and any page of change with an ended licence, go back to the card', async () => {
		show({ page: { kind: 'edit', traderId: PHARMA.id }, server: { cards: [fresh(PHARMA)] } });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenLastCalledWith(`/doctor/patients/businesses/${PHARMA.id}`, {
				replaceState: true
			})
		);
	});
});

describe('🔴 D-W62-54 · D-W62-5C · «Νέος πελάτης» (`m-new.png`, `m-newerr.png`, `m-newfound.png`, `m-newexists.png`, `m-newarch.png`, `m-newdown.png`, `m-newmanual.png`)', () => {
	// 🔴 D-W62-A3 (card w62-w10): the registry's answer carries the receipt a write brings back.
	const FOUND = ok({
		success: true,
		provider: 'GSIS',
		checkedAt: '2026-12-04T10:40:00.000Z',
		receiptId: id(250),
		trader: {
			isValidated: true,
			country: 'GR',
			taxNumber: '090000045',
			name: 'Ιατρικά Εργαλεία Νότου Ι.Κ.Ε.',
			address: 'Λεωφ. Συγγρού 120',
			postalCode: '11745',
			city: 'Αθήνα',
			taxOffice: 'ΚΕΦΟΔΕ Αττικής',
			jobTitle: 'Χονδρικό εμπόριο ιατρικών ειδών'
		}
	});

	it('«Χώρα · Ελλάδα», the tax number, «Αναζήτηση στο μητρώο»: 8 digits ⇒ «Ο ΑΦΜ έχει 9 ψηφία.», a check digit that does not fit ⇒ its words; no registry asked', async () => {
		const { calls } = show({ page: { kind: 'new' } });
		const page = await screen.findByTestId('till-customer-new');
		expect(page).toHaveTextContent('Νέος πελάτης');
		expect(page).toHaveTextContent('Γράψτε τον ΑΦΜ· τα υπόλοιπα έρχονται από το μητρώο της ΑΑΔΕ.');
		expect(screen.getByTestId('till-customer-new-country')).toHaveTextContent(
			'Χώρα Ελλάδα Για επιχείρηση άλλης χώρας της ΕΕ ο έλεγχος γίνεται στο VIES.'
		);
		const tax = screen.getByTestId('till-customer-new-tax-number');
		await fireEvent.input(tax, { target: { value: '09412345' } });
		await fireEvent.click(screen.getByTestId('till-customer-new-save'));
		expect(page).toHaveTextContent('Ο ΑΦΜ έχει 9 ψηφία.');
		await fireEvent.input(tax, { target: { value: '094123450' } });
		await fireEvent.click(screen.getByTestId('till-customer-new-save'));
		expect(page).toHaveTextContent('Το ΑΦΜ δεν είναι σωστό. Ελέγξτε τα 9 ψηφία.');
		expect(writes(calls)).toHaveLength(0);
	});

	it('found ⇒ the registry’s details («•••••0045», never whole) ⇒ «Αποθήκευση πελάτη» ⇒ its card, «Ο πελάτης αποθηκεύτηκε.» — 🔴 D-W62-AE (card w62-w10): the receipt alone, never the registry’s values', async () => {
		const { calls, toasts } = show({ page: { kind: 'new' }, server: { lookup: FOUND } });
		await fireEvent.input(await screen.findByTestId('till-customer-new-tax-number'), {
			target: { value: '090000045' }
		});
		await fireEvent.click(screen.getByTestId('till-customer-new-save'));
		const found = await screen.findByTestId('till-customer-new-found');
		expect(screen.getByTestId('till-customer-new')).toHaveTextContent(
			'Βρέθηκε στο μητρώο της ΑΑΔΕ. Έτσι θα γράφεται στα τιμολόγια.'
		);
		expect(found).toHaveTextContent('Ιατρικά Εργαλεία Νότου Ι.Κ.Ε.');
		expect(found).toHaveTextContent('•••••0045');
		expect(found).toHaveTextContent('Λεωφ. Συγγρού 120, 117 45 Αθήνα');
		expect(found).toHaveTextContent('Από το μητρώο της ΑΑΔΕ, σήμερα 12:40.');
		expect(screen.getByTestId('till-customer-new').textContent).not.toContain('090000045');
		await fireEvent.click(screen.getByTestId('till-customer-new-save'));
		await waitFor(() => expect(toastWords(toasts)).toContain('Ο πελάτης αποθηκεύτηκε.'));
		expect(writes(calls).map((call) => [call.path, call.body])).toEqual([
			[`${TRADERS}/lookup`, { country: 'GR', taxNumber: '090000045' }],
			[
				TRADERS,
				{
					taxNumber: '090000045',
					country: 'GR',
					type: 'customer',
					vatCategory: 'standard',
					receiptId: id(250)
				}
			]
		]);
		expect(vi.mocked(goto)).toHaveBeenLastCalledWith(`/doctor/patients/businesses/${id(30)}`, {
			replaceState: true,
			noScroll: true,
			keepFocus: true
		});
	});

	it('🔴 D-W62-54: the number is already a customer (409 + its id) ⇒ «Ο ΑΦΜ είναι ήδη στους πελάτες σας» with its name ⇒ «Άνοιγμα πελάτη»', async () => {
		show({
			page: { kind: 'new' },
			prefill: '090000045',
			server: {
				lookup: FOUND,
				cards: [fresh(PHARMA)],
				create: refused(
					409,
					'Already exist: ERP trader taxNumber already exists for doctor.',
					'EC415',
					{
						traderId: PHARMA.id
					}
				)
			}
		});
		expect(await screen.findByTestId('till-customer-new-tax-number')).toHaveValue('090000045');
		await fireEvent.click(screen.getByTestId('till-customer-new-save'));
		await screen.findByTestId('till-customer-new-found');
		await fireEvent.click(screen.getByTestId('till-customer-new-save'));
		const exists = await screen.findByTestId('till-customer-new-exists');
		await waitFor(() =>
			expect(words(exists)).toContain(
				'Ο ΑΦΜ είναι ήδη στους πελάτες σας Φαρμακευτική Αττικής Α.Ε. · ΑΦΜ •••••0152. Ένας ΑΦΜ είναι ένας πελάτης.'
			)
		);
		await fireEvent.click(screen.getByTestId('till-customer-new-open'));
		expect(vi.mocked(goto)).toHaveBeenLastCalledWith(`/doctor/patients/businesses/${PHARMA.id}`, {
			replaceState: true,
			noScroll: true,
			keepFocus: true
		});
	});

	it('🔴 D-W62-54: an archived one (409 + `archived`) ⇒ «Ο ΑΦΜ είναι στους αρχειοθετημένους» ⇒ «Επαναφορά» ⇒ «Επανήλθε: …» and its card', async () => {
		const { calls, toasts } = show({
			page: { kind: 'new' },
			prefill: '090000045',
			server: {
				lookup: FOUND,
				cards: [fresh(DOMIKI)],
				create: refused(409, 'Already exist: ERP_TRADER_TAX_NUMBER_ARCHIVED: archived', 'EC415', {
					traderId: DOMIKI.id,
					archived: true
				})
			}
		});
		await fireEvent.click(await screen.findByTestId('till-customer-new-save'));
		await screen.findByTestId('till-customer-new-found');
		await fireEvent.click(screen.getByTestId('till-customer-new-save'));
		const archived = await screen.findByTestId('till-customer-new-archived');
		await waitFor(() =>
			expect(words(archived)).toContain(
				'Δομική Κατασκευαστική Α.Ε. · ΑΦΜ •••••1203. Με την επαναφορά προτείνεται ξανά στα τιμολόγια, με τα παλιά του τιμολόγια.'
			)
		);
		await fireEvent.click(screen.getByTestId('till-customer-new-restore'));
		await waitFor(() =>
			expect(toastWords(toasts)).toContain('Επανήλθε: Δομική Κατασκευαστική Α.Ε.')
		);
		expect(writes(calls).at(-1)).toMatchObject({
			path: `${TRADERS}/${DOMIKI.id}/restore`,
			body: {}
		});
		expect(vi.mocked(goto).mock.calls.at(-1)?.[0]).toBe(`/doctor/patients/businesses/${DOMIKI.id}`);
	});

	it('not found ⇒ 111’s words under the field; the registry out ⇒ its note and «Στοιχεία με το χέρι» ⇒ the four details first ⇒ saved unchecked', async () => {
		const server: Server = {
			lookup: ok({
				success: false,
				provider: 'GSIS',
				errorCode: 'TAX_NUMBER_NOT_FOUND',
				trader: { isValidated: false }
			})
		};
		const { calls } = show({ page: { kind: 'new' }, prefill: '090000045', server });
		await fireEvent.click(await screen.findByTestId('till-customer-new-save'));
		await waitFor(() =>
			expect(screen.getByTestId('till-customer-new')).toHaveTextContent(
				'Δεν βρέθηκε στο μητρώο της ΑΑΔΕ. Ελέγξτε τα ψηφία.'
			)
		);
		server.lookup = undefined;
		await fireEvent.click(screen.getByTestId('till-customer-new-save'));
		const down = await screen.findByTestId('till-customer-new-down');
		expect(words(down)).toContain(
			'Το μητρώο της ΑΑΔΕ δεν απαντά τώρα Δοκιμάστε ξανά σε λίγο ή γράψτε τα στοιχεία με το χέρι.'
		);
		await fireEvent.click(screen.getByTestId('till-customer-new-manual-open'));
		const manual = await screen.findByTestId('till-customer-new-manual');
		expect(screen.getByTestId('till-customer-new')).toHaveTextContent(
			'Χωρίς το μητρώο, το τιμολόγιο γράφει τα στοιχεία όπως τα γράψετε· ελέγξτε τα. Ο πελάτης θα φαίνεται «χωρίς έλεγχο στο μητρώο» μέχρι να τον ελέγξετε.'
		);
		expect(screen.getByTestId('till-customer-new-tax')).toHaveTextContent('•••••0045');
		await fireEvent.click(screen.getByTestId('till-customer-new-save'));
		for (const text of [
			'Γράψτε την επωνυμία.',
			'Γράψτε τη διεύθυνση.',
			'Γράψτε τον Τ.Κ.',
			'Γράψτε την πόλη.'
		]) {
			expect(manual).toHaveTextContent(text);
		}
		expect(writes(calls).filter((call) => call.path === TRADERS)).toHaveLength(0);
		await fireEvent.input(screen.getByTestId('till-customer-new-name'), {
			target: { value: 'Νότος Ι.Κ.Ε.' }
		});
		await fireEvent.input(screen.getByTestId('till-customer-new-address'), {
			target: { value: 'Συγγρού 120' }
		});
		await fireEvent.input(screen.getByTestId('till-customer-new-postalCode'), {
			target: { value: '11745' }
		});
		await fireEvent.input(screen.getByTestId('till-customer-new-city'), {
			target: { value: 'Αθήνα' }
		});
		await fireEvent.click(screen.getByTestId('till-customer-new-save'));
		await waitFor(() =>
			expect(writes(calls).filter((call) => call.path === TRADERS)).toHaveLength(1)
		);
		expect(writes(calls).at(-1)?.body).toEqual({
			name: 'Νότος Ι.Κ.Ε.',
			taxNumber: '090000045',
			country: 'GR',
			type: 'customer',
			vatCategory: 'standard',
			address: 'Συγγρού 120',
			postalCode: '11745',
			city: 'Αθήνα'
		});
	});

	it('another state of the EU: «Αλλαγή» ⇒ the 27 ⇒ «Γερμανία», «ΑΦΜ ΕΕ», asked of VIES; VIES out ⇒ its note and never «Στοιχεία με το χέρι»', async () => {
		const { calls } = show({ page: { kind: 'new' } });
		await fireEvent.click(await screen.findByTestId('till-customer-new-country-change'));
		const countries = await screen.findByTestId('till-customer-new-countries');
		await fireEvent.click(within(countries).getByRole('radio', { name: /Γερμανία/u }));
		await waitFor(() =>
			expect(screen.getByTestId('till-customer-new-country')).toHaveTextContent('Γερμανία')
		);
		expect(screen.getByTestId('till-customer-new')).toHaveTextContent(
			'Γράψτε τον ΑΦΜ ΕΕ· τα υπόλοιπα έρχονται από το VIES.'
		);
		await fireEvent.input(screen.getByTestId('till-customer-new-tax-number'), {
			target: { value: 'de 814 474 471' }
		});
		await fireEvent.click(screen.getByTestId('till-customer-new-save'));
		const down = await screen.findByTestId('till-customer-new-down');
		expect(down).toHaveTextContent('Το VIES δεν απαντά τώρα');
		expect(screen.queryByTestId('till-customer-new-manual-open')).toBeNull();
		expect(writes(calls)[0].body).toEqual({ country: 'DE', taxNumber: 'DE814474471' });
		// 🔴 D-W62-5K (α): his businesses searched first by the number without its prefix.
		expect(
			calls.filter((call) => call.path === TRADERS && call.method === 'GET')[0]?.search
		).toMatchObject({
			type: 'customer',
			search: '814474471'
		});
	});

	describe('🔴 D-W62-5K (α) (live 04/12, `w62-live/s5/after/w5g-newexists-1440.png`): a number the doctor already has shows ONLY its note', () => {
		const lists = (calls: Call[]) =>
			calls.filter((call) => call.path === TRADERS && call.method === 'GET');

		it('one of his active businesses ⇒ «Ο ΑΦΜ είναι ήδη στους πελάτες σας» + «Άνοιγμα πελάτη» alone — the registry never asked, no «δεν απαντά», no «Στοιχεία με το χέρι»', async () => {
			const { calls } = show({
				page: { kind: 'new' },
				prefill: '100093307',
				server: { cards: [fresh(INSURER)] }
			});
			await fireEvent.click(await screen.findByTestId('till-customer-new-save'));
			const exists = await screen.findByTestId('till-customer-new-exists');
			await waitFor(() =>
				expect(words(exists)).toContain(
					'Ο ΑΦΜ είναι ήδη στους πελάτες σας Ασφαλιστική Ένωση Υγείας Α.Ε. · ΑΦΜ •••••3307. Ένας ΑΦΜ είναι ένας πελάτης.'
				)
			);
			expect(screen.getByTestId('till-customer-new-open')).toBeInTheDocument();
			for (const testId of [
				'till-customer-new-down',
				'till-customer-new-manual-open',
				'till-customer-new-found',
				'till-customer-new-archived'
			]) {
				expect(screen.queryByTestId(testId), testId).toBeNull();
			}
			expect(screen.getByTestId('till-customer-new')).not.toHaveTextContent(
				/μητρώο της ΑΑΔΕ δεν απαντά/u
			);
			expect(writes(calls)).toEqual([]);
			expect(lists(calls).map((call) => call.search)).toEqual([
				{ type: 'customer', search: '100093307', limit: '50', offset: '0' },
				{ type: 'customer', search: '100093307', archived: 'true', limit: '50', offset: '0' }
			]);
			await fireEvent.click(screen.getByTestId('till-customer-new-open'));
			expect(vi.mocked(goto).mock.calls.at(-1)?.[0]).toBe(
				`/doctor/patients/businesses/${INSURER.id}`
			);
		});

		it('one of his archived businesses ⇒ «Ο ΑΦΜ είναι στους αρχειοθετημένους» + «Επαναφορά» alone ⇒ «Επανήλθε: …»', async () => {
			const { calls, toasts } = show({
				page: { kind: 'new' },
				prefill: '100181203',
				server: { cards: [fresh(DOMIKI)] }
			});
			await fireEvent.click(await screen.findByTestId('till-customer-new-save'));
			const archived = await screen.findByTestId('till-customer-new-archived');
			await waitFor(() =>
				expect(words(archived)).toContain('Δομική Κατασκευαστική Α.Ε. · ΑΦΜ •••••1203.')
			);
			expect(screen.queryByTestId('till-customer-new-down')).toBeNull();
			expect(screen.queryByTestId('till-customer-new-manual-open')).toBeNull();
			expect(screen.queryByTestId('till-customer-new-exists')).toBeNull();
			expect(calls.some((call) => call.path === `${TRADERS}/lookup`)).toBe(false);
			await fireEvent.click(screen.getByTestId('till-customer-new-restore'));
			await waitFor(() =>
				expect(toastWords(toasts)).toContain('Επανήλθε: Δομική Κατασκευαστική Α.Ε.')
			);
			expect(writes(calls)).toEqual([
				expect.objectContaining({ method: 'POST', path: `${TRADERS}/${DOMIKI.id}/restore` })
			]);
		});

		it('a number none of his is (a business the search found by its name, another tail) ⇒ the registry asked, as before: «δεν απαντά» + «Στοιχεία με το χέρι»', async () => {
			const { calls } = show({
				page: { kind: 'new' },
				prefill: '200185555',
				server: {
					cards: [fresh(INSURER)],
					listRead: ok({ items: [fresh(PHARMA)], total: 1, archivedTotal: 0, limit: 50, offset: 0 })
				}
			});
			await fireEvent.click(await screen.findByTestId('till-customer-new-save'));
			expect(await screen.findByTestId('till-customer-new-down')).toBeInTheDocument();
			expect(screen.getByTestId('till-customer-new-manual-open')).toBeInTheDocument();
			expect(screen.queryByTestId('till-customer-new-exists')).toBeNull();
			expect(writes(calls)).toEqual([
				expect.objectContaining({
					path: `${TRADERS}/lookup`,
					body: { country: 'GR', taxNumber: '200185555' }
				})
			]);
			expect(lists(calls)).toHaveLength(2);
		});

		it('(negative) his list unreadable ⇒ the registry asked; out ⇒ by hand ⇒ the save’s 409 names his ⇒ ONLY its note (the «δεν απαντά» of before gone)', async () => {
			const { calls } = show({
				page: { kind: 'new' },
				prefill: '100093307',
				server: {
					cards: [fresh(INSURER)],
					listRead: { status: 500, body: {} },
					create: refused(
						409,
						'Already exist: ERP trader taxNumber already exists for doctor.',
						'EC415',
						{
							traderId: INSURER.id
						}
					)
				}
			});
			await fireEvent.click(await screen.findByTestId('till-customer-new-save'));
			await fireEvent.click(await screen.findByTestId('till-customer-new-manual-open'));
			await screen.findByTestId('till-customer-new-manual');
			await fireEvent.input(screen.getByTestId('till-customer-new-name'), {
				target: { value: 'Ασφαλιστική' }
			});
			await fireEvent.input(screen.getByTestId('till-customer-new-address'), {
				target: { value: 'Κηφισίας 1' }
			});
			await fireEvent.input(screen.getByTestId('till-customer-new-postalCode'), {
				target: { value: '15123' }
			});
			await fireEvent.input(screen.getByTestId('till-customer-new-city'), {
				target: { value: 'Μαρούσι' }
			});
			await fireEvent.click(screen.getByTestId('till-customer-new-save'));
			const exists = await screen.findByTestId('till-customer-new-exists');
			await waitFor(() =>
				expect(words(exists)).toContain('Ασφαλιστική Ένωση Υγείας Α.Ε. · ΑΦΜ •••••3307.')
			);
			expect(screen.queryByTestId('till-customer-new-down')).toBeNull();
			expect(screen.queryByTestId('till-customer-new-manual-open')).toBeNull();
			expect(writes(calls).map((call) => call.path)).toEqual([`${TRADERS}/lookup`, TRADERS]);
		});
	});

	it('🔴 D-W62-01: an ended licence makes no new business — the page goes back to the list', async () => {
		show({ page: { kind: 'new' }, till: 'EXPIRED' });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenLastCalledWith('/doctor/patients/businesses', {
				replaceState: true
			})
		);
	});
});

describe('🔴 D-W62-58 · D-W62-5F · beside the list, and on 73’s card', () => {
	it('nothing chosen: «Ο πελάτης · Διαλέξτε μια επιχείρηση από τη λίστα.»', () => {
		show({ page: { kind: 'choose' } });
		expect(words(screen.getByTestId('till-customer-choose'))).toBe(
			'Ο πελάτης Διαλέξτε μια επιχείρηση από τη λίστα.'
		);
	});

	it('🔴 D-W62-5F: a patient who is also a business — «Επιχείρηση · {επωνυμία}» to its card; none for one who is not', async () => {
		const { calls } = show({
			page: { kind: 'choose' },
			businessOf: id(90),
			server: { links: [{ patientId: id(90), traderId: id(3), name: 'Αθανάσιος Δήμου' }] }
		});
		const row = await screen.findByTestId('till-patient-business');
		expect(words(row)).toBe('Επιχείρηση · Αθανάσιος Δήμου');
		expect(row).toHaveAttribute('href', `/doctor/patients/businesses/${id(3)}`);
		expect(calls[0].search).toEqual({ patientId: id(90) });
	});

	it('(negative) a patient no business is: nothing drawn', async () => {
		const { calls } = show({ page: { kind: 'choose' }, businessOf: id(91), server: { links: [] } });
		await waitFor(() => expect(calls).toHaveLength(1));
		expect(screen.queryByTestId('till-patient-business')).toBeNull();
	});
});
