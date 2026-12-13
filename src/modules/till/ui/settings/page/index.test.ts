import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { DoctorStanding, type DoctorStandingKind } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import type { TillBusinessPrefill } from '$modules/till/lib/business';
import Harness from './till-settings.harness.svelte';

/*
 * Wave 6.1 · screens 98 «Ρυθμίσεις ταμείου» and 99 «Στοιχεία επιχείρησης» (D-W61-2G … 2K, U-250, U-253, U-254): the page of
 * the row of the doctor's «Μενού» — below 950 the list, a section a page of its own; from 950 the list on the left and the
 * section beside it. The server stubbed at `fetch` (the contract's envelopes), made-up values only; the tax numbers are
 * synthetic, computed by the rule (`server-rules` test data).
 */

const SAVED_AFM = '800000014';
const OTHER_AFM = '800000026';
const WRONG_AFM = '800000015';

const ROOT = {
	id: '0199c000-0000-7000-8000-000000000099',
	businessName: 'Ελένη Παππά',
	taxNumber: SAVED_AFM,
	jobTitle: 'Καρδιολόγος',
	vatCategory: 'standard',
	telephoneNumber: '210 692 4410',
	others: null,
	createdAt: '2026-11-27T18:00:00.000Z',
	updatedAt: '2026-11-27T18:00:00.000Z'
};
const EXEMPT = { vatExemption: 7, vatRate: 0, chosenByDoctor: false, servicesOnDefault: 5 };
const TAXED = { vatExemption: null, vatRate: 24, chosenByDoctor: false, servicesOnDefault: 6 };
const PREFILL: TillBusinessPrefill = {
	businessName: 'Ελένη Παππά',
	activity: 'Καρδιολόγος',
	phone: '2106924410'
};

type Reply = { status: number; body: unknown };
type Server = {
	issuer?: unknown;
	vat?: unknown;
	blockers?: string[];
	/** Screen 120 (card w62-w1): each office's facts of the readiness (`facts.payments.offices`). */
	offices?: unknown[];
	post?: Reply;
	patch?: Reply;
	put?: Reply;
	issuerRead?: Reply;
	/** Screen 101 (card w61-w4): the provider's and the registry's reads (absent ⇒ 404), the lookup's answer. */
	esp?: unknown;
	gsis?: unknown;
	lookup?: Reply;
};
type Call = { method: string; path: string; body: unknown };

const ok = (data: unknown): Reply => ({
	status: 200,
	body: { status: 'success', message: '', data }
});

/** The server of the page: the two reads, the readiness and the three writes; every call kept for the spec to read. */
function serve(server: Server) {
	const calls: Call[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const method = init?.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined });
			let reply: Reply = { status: 404, body: {} };
			if (path === '/erp-issuer/issuer') {
				if (method === 'GET') reply = server.issuerRead ?? ok(server.issuer ?? null);
				if (method === 'POST') reply = server.post ?? { status: 201, body: ok(ROOT).body };
				if (method === 'PATCH') reply = server.patch ?? ok(ROOT);
			}
			if (path === '/erp-item/items/defaults') {
				if (method === 'GET') reply = ok(server.vat ?? EXEMPT);
				if (method === 'PUT')
					reply = server.put ?? ok({ ...TAXED, chosenByDoctor: true, changedItems: 0 });
			}
			if (path === '/doctor/activation/readiness') {
				reply = ok({
					blockers: (server.blockers ?? []).map((code) => ({ code })),
					facts: { payments: { setupExists: true, offices: server.offices ?? [] } }
				});
			}
			if (path === '/erp-financial-settings/doctor/esp-settings' && server.esp !== undefined) {
				reply = ok(server.esp);
			}
			if (path === '/erp-financial-settings/doctor/gsis-settings' && server.gsis !== undefined) {
				reply = ok(server.gsis);
			}
			if (path === '/erp-issuer/issuer/actions/registry-lookup' && server.lookup) {
				reply = server.lookup;
			}
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
	return calls;
}

/** From 950 (`wide`) or below it: the one width the page reads in JS (the «Ρυθμίσεις ιατρείου» way). */
const media = (matches: boolean) =>
	vi.stubGlobal(
		'matchMedia',
		vi.fn(() => ({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
	);

function standingOf(kind: DoctorStandingKind, till: 'ACTIVE' | 'EXPIRED' = 'ACTIVE') {
	return new DoctorStanding({
		facts: () => ({
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: { firstName: 'Ελένη', lastName: 'Παππά', specialtyName: 'Καρδιολόγος' },
			till: { status: till, endsAt: '2026-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
}

function open({
	server = {},
	wide = false,
	section = null,
	kind = 'doctor',
	till = 'ACTIVE',
	prefill = PREFILL,
	specialty = 'Καρδιολόγος'
}: {
	server?: Server;
	wide?: boolean;
	section?: 'business' | null;
	kind?: DoctorStandingKind;
	till?: 'ACTIVE' | 'EXPIRED';
	prefill?: TillBusinessPrefill | null;
	specialty?: string | null;
} = {}) {
	media(wide);
	const calls = serve(server);
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	const toasts = new ToastState();
	const session = new Session({
		status: () => 'member',
		member: () => ({ firstName: 'Ελένη' }),
		signOut: async () => undefined,
		expire: vi.fn()
	});
	const onWrite = vi.fn();
	render(Harness, {
		props: {
			client,
			session,
			standing: standingOf(kind, till),
			toasts,
			section,
			prefill,
			specialty,
			onWrite
		}
	});
	return { calls, toasts, onWrite, client };
}

const writes = (calls: Call[]) => calls.filter((call) => call.method !== 'GET');
const field = (testId: string) => screen.getByTestId(testId) as HTMLInputElement;
const form = () => screen.findByTestId('till-business');

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('«Ρυθμίσεις ταμείου» — the list and its frame (wave 6.1 · screen 98, D-W61-2I)', () => {
	// Widened by D-W61-39 (card w61-w3, screen 100): «Έδρα και ιατρεία» joins the group, second (the pin, «›»).
	// Widened by D-W61-4D (card w61-w4, screen 101): «Σύνδεση με τον πάροχο» joins it, third (the plug).
	// Widened by D-W61-59 (card w61-w5, screen 102): a SECOND group, «Σειρές παραστατικών» alone in it (the list).
	// Widened by D-W61-77 (card w61-w7, screen 104): «Είδη και τιμές» under it in the second group (the price tag).
	// Widened by D-W62-14 (card w62-w1, screen 120): a THIRD group, «Τρόποι πληρωμής» alone in it (the wallet).
	// Widened by D-W62-2D (card w62-w2, screen 121): «Τερματικά καρτών» under it in the third group (the terminal).
	// Widened by D-W62-46 (card w62-w4, screen 118): the door «Πελατολόγιο» after «Είδη και τιμές» (the people), a link OUT
	// of the settings to the doctor's «Πελατολόγιο» at «Επιχειρήσεις».
	// Widened by D-W63-11 (card w63-w1, screen 124): a FOURTH group, «Συσκευές και εκτυπωτές» alone in it (the printer).
	// Widened by D-W63-40 (card w63-w4, screen 127): «Εμφάνιση απόδειξης» under it in the fourth group (the receipt).
	// Widened by D-W63-58 (card w63-w5, screen 128): «Αποστολή με email και SMS» third in the fourth group (the paper plane).
	it('🔴 D-W61-2I · D-W61-08 · D-W61-39 · D-W61-4D · D-W61-59 · D-W61-77 (`98-settings/shots/m-list.png`): below 950 the list — «‹» to «Μενού», the title, «Όσα ρυθμίζετε μία φορά, και τα είδη σας.», a group with «Στοιχεία επιχείρησης» (the building, «›»), «Έδρα και ιατρεία» (the pin) and «Σύνδεση με τον πάροχο» (the plug), a second with «Σειρές παραστατικών» (the list) and «Είδη και τιμές» (the price tag), each a link to its page; no section beside it', async () => {
		open({ server: { issuer: ROOT } });
		const menu = screen.getByTestId('till-settings-menu');
		expect(within(menu).getByRole('heading', { level: 1 })).toHaveTextContent('Ρυθμίσεις ταμείου');
		expect(screen.getByTestId('till-settings-back')).toHaveAttribute('href', '/doctor/menu');
		expect(screen.getByTestId('till-settings-back')).toHaveClass('split:hidden');
		expect(screen.getByTestId('till-settings-lead')).toHaveTextContent(
			'Όσα ρυθμίζετε μία φορά, και τα είδη σας.'
		);
		expect(screen.getByTestId('till-settings-lead')).toHaveClass('split:hidden');
		const rows = within(menu)
			.getAllByRole('link')
			.filter((link) => link.closest('nav'));
		expect(rows.map((row) => [row.textContent?.trim(), row.getAttribute('href')])).toEqual([
			['Στοιχεία επιχείρησης', '/doctor/till-settings/business'],
			['Έδρα και ιατρεία', '/doctor/till-settings/offices'],
			['Σύνδεση με τον πάροχο', '/doctor/till-settings/provider'],
			['Σειρές παραστατικών', '/doctor/till-settings/series'],
			['Είδη και τιμές', '/doctor/till-settings/items'],
			['Πελατολόγιο', '/doctor/patients/businesses'],
			['Τρόποι πληρωμής', '/doctor/till-settings/pay'],
			['Τερματικά καρτών', '/doctor/till-settings/terminals'],
			['Συσκευές και εκτυπωτές', '/doctor/till-settings/devices'],
			['Εμφάνιση απόδειξης', '/doctor/till-settings/look'],
			['Αποστολή με email και SMS', '/doctor/till-settings/delivery']
		]);
		expect(rows[0].querySelector('[data-icon="business-outline"]')).not.toBeNull();
		expect(rows[1].querySelector('[data-icon="location-outline"]')).not.toBeNull();
		expect(rows[2].querySelector('[data-icon="power-plug-outline"]')).not.toBeNull();
		expect(rows[3].querySelector('[data-icon="list-outline"]')).not.toBeNull();
		expect(rows[1].closest('ul')).toBe(rows[0].closest('ul'));
		expect(rows[2].closest('ul')).toBe(rows[0].closest('ul'));
		expect(rows[3].closest('ul')).toBe(screen.getByTestId('till-settings-group-1'));
		expect(rows[4].querySelector('[data-icon="pricetag-outline"]')).not.toBeNull();
		expect(rows[4].closest('ul')).toBe(screen.getByTestId('till-settings-group-1'));
		expect(screen.getByTestId('till-settings-group-1')).toHaveClass('border-t', 'border-line');
		expect(rows[0].querySelector('[data-icon="chevron-forward"]')).toHaveClass('split:hidden');
		expect(rows[0]).not.toHaveAttribute('aria-current');
		expect(rows[0].className).not.toMatch(/hover:/u);
		expect(screen.getByTestId('till-settings-group-0')).toBeInTheDocument();
		expect(rows[5].querySelector('[data-icon="people-outline"]')).not.toBeNull();
		expect(rows[5].closest('ul')).toBe(screen.getByTestId('till-settings-group-1'));
		expect(rows[5]).toHaveAttribute('data-testid', 'till-settings-customers');
		expect(rows[5]).toHaveAttribute('data-link');
		expect(rows[6].querySelector('[data-icon="wallet-outline"]')).not.toBeNull();
		expect(rows[6].closest('ul')).toBe(screen.getByTestId('till-settings-group-2'));
		expect(screen.getByTestId('till-settings-group-2')).toHaveClass('border-t', 'border-line');
		expect(rows[7].querySelector('[data-icon="calculator-outline"]')).not.toBeNull();
		expect(rows[7].closest('ul')).toBe(screen.getByTestId('till-settings-group-2'));
		expect(rows[7]).not.toHaveAttribute('data-attention');
		expect(rows[8].querySelector('[data-icon="print-outline"]')).not.toBeNull();
		expect(rows[8].closest('ul')).toBe(screen.getByTestId('till-settings-group-3'));
		expect(rows[8]).toHaveAttribute('data-testid', 'till-settings-devices');
		expect(rows[8]).not.toHaveAttribute('data-attention');
		expect(screen.getByTestId('till-settings-group-3')).toHaveClass('border-t', 'border-line');
		expect(rows[9].querySelector('[data-icon="receipt-outline"]')).not.toBeNull();
		expect(rows[9].closest('ul')).toBe(screen.getByTestId('till-settings-group-3'));
		expect(rows[9]).toHaveAttribute('data-testid', 'till-settings-look');
		expect(rows[9]).not.toHaveAttribute('data-attention');
		expect(rows[10].querySelector('[data-icon="send-outline"]')).not.toBeNull();
		expect(rows[10].closest('ul')).toBe(screen.getByTestId('till-settings-group-3'));
		expect(rows[10]).toHaveAttribute('data-testid', 'till-settings-delivery');
		expect(rows[10]).not.toHaveAttribute('data-attention');
		expect(screen.queryByTestId('till-settings-group-4')).toBeNull();
		expect(screen.getByTestId('till-settings')).not.toHaveAttribute('data-section');
		expect(screen.queryByTestId('till-business')).toBeNull();
		// 🔴 D-W61-20 / D-W61-08 / D-W61-30: nothing of the other rows of the prototype, nothing of the AADE registry.
		// Widened by D-W61-4D (card w61-w4): «πάροχο» left this list — its row is here now.
		// Widened by D-W61-59 (card w61-w5): «Σειρές» left it too (screen 102); never «Σειρές» alone (U-250).
		// Widened by D-W61-77 (card w61-w7): «Είδη» left it too (screen 104), only as «Είδη και τιμές».
		// Widened by D-W62-14 (card w62-w1): «Τρόποι» left it too (screen 120), only as «Τρόποι πληρωμής»; never
		// «Τερματικά» (D-W62-08: with screen 121).
		// Widened by D-W62-2D (card w62-w2): «Τερματικά» left it too (screen 121), only as «Τερματικά καρτών».
		// Widened by D-W63-11 (card w63-w1): «Συσκευές» left it too (screen 124), only as «Συσκευές και εκτυπωτές»; never
		// «Εμφάνιση» / «Αποστολή» (D-W63-0P: with screens 127 / 128).
		// Widened by D-W63-40 (card w63-w4): «Εμφάνιση» left it too (screen 127), only as «Εμφάνιση απόδειξης»; never
		// «Αποστολή» (D-W63-0P: with screen 128).
		// Widened by D-W63-58 (card w63-w5): «Αποστολή» left it too (screen 128), only as «Αποστολή με email και SMS».
		expect(menu).not.toHaveTextContent(
			/Είδη(?! και τιμές)|Τρόποι(?! πληρωμής)|Τερματικά(?! καρτών)|Συσκευές(?! και εκτυπωτές)|Εμφάνιση(?! απόδειξης)|Αποστολή(?! με email και SMS)|μητρώο|Σειρές(?! παραστατικών)/u
		);
	});

	it('🔴 D-W61-2I (`till.js` `tsWarn`): the dot on the glyph of «Στοιχεία επιχείρησης» while the readiness says `ERP_ISSUER_MISSING` — never before «›»', async () => {
		open({ server: { blockers: ['ERP_ISSUER_MISSING', 'ESP_MISSING'] } });
		const row = screen.getByTestId('till-settings-business');
		await waitFor(() => expect(row).toHaveAttribute('data-attention', 'true'));
		const dot = row.querySelector('[data-slot="till-settings-dot"]') as HTMLElement;
		expect(dot).toHaveAttribute('aria-hidden', 'true');
		expect(dot).toHaveClass(
			'absolute',
			'-top-0.5',
			'-right-0.5',
			'size-2',
			'rounded-full',
			'bg-accent'
		);
		expect(dot.parentElement?.querySelector('[data-icon="business-outline"]')).not.toBeNull();
	});

	it('(negative) no dot while the issuer is there — another step missing is not this row’s', async () => {
		const { calls } = open({
			server: { issuer: ROOT, blockers: ['ESP_MISSING', 'ERP_SERIES_MISSING'] }
		});
		await waitFor(() =>
			expect(calls.some((call) => call.path === '/doctor/activation/readiness')).toBe(true)
		);
		await new Promise((done) => setTimeout(done, 0));
		expect(screen.getByTestId('till-settings-business')).not.toHaveAttribute('data-attention');
		expect(screen.queryByTestId('till-settings-dot')).toBeNull();
	});

	it('🔴 D-W61-2I · U-215.3 · U-217: from 950 the list on the left — no fold, no «‹» — and «Στοιχεία επιχείρησης» beside it on the list’s own address, its row the current one', async () => {
		open({ wide: true, server: { issuer: ROOT } });
		expect(screen.getByTestId('till-settings')).toHaveAttribute('data-section', 'business');
		const row = screen.getByTestId('till-settings-business');
		expect(row).toHaveAttribute('aria-current', 'page');
		expect(row).toHaveClass('split:bg-chip', 'split:font-semibold');
		const split = screen.getByTestId('till-settings-split');
		expect(split.querySelector('[data-slot="split-view-fold"]')).toBeNull();
		const pane = split.querySelector('[data-slot="split-view-pane"]') as HTMLElement;
		await waitFor(() => expect(within(pane).getByTestId('till-business')).toBeInTheDocument());
		// StepScreen's own way (`besideList`): the «‹»'s box hides from 950.
		expect(within(pane).getByTestId('till-business-back').parentElement).toHaveClass(
			'split:hidden'
		);
		expect(within(pane).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Στοιχεία επιχείρησης'
		);
	});

	it('🔴 D-W61-2K · U-245.7 (`98-settings/shots/m-list-expired.png`, `w-1440-expired.png`): an ended licence — the note «Η άδεια ταμείου έληξε στις …» under the lead of the list below 950, over the section from 950, with «Λογαριασμός γιατρού»', async () => {
		open({ till: 'EXPIRED', server: { issuer: ROOT } });
		const note = screen.getByTestId('till-settings-note');
		expect(note).toHaveTextContent('Η άδεια ταμείου έληξε στις 31 Οκτωβρίου 2026');
		expect(note).toHaveTextContent(
			'Οι ρυθμίσεις φαίνονται, αλλά δεν αλλάζουν μέχρι να ανανεωθεί η άδεια.'
		);
		expect(note).toHaveClass('split:hidden');
		expect(screen.getByTestId('till-settings-note-account')).toHaveAttribute(
			'href',
			'/doctor/practice-settings/account'
		);
		expect(screen.getByTestId('till-settings')).toHaveAttribute('data-readonly', 'true');
	});

	it('🔴 D-W61-2K: from 950 the note stands over the section (hidden below 950), the section’s own under its lead below 950', async () => {
		open({ wide: true, till: 'EXPIRED', server: { issuer: ROOT } });
		const pane = screen.getByTestId('till-pane-note');
		expect(pane).toHaveClass('hidden', 'split:block');
		await form();
		const own = screen.getByTestId('till-section-note');
		expect(own.parentElement).toHaveClass('split:hidden');
		expect(own).toHaveTextContent('Η άδεια ταμείου έληξε στις 31 Οκτωβρίου 2026');
	});

	it('(negative) an active licence — no note anywhere', async () => {
		open({ wide: true, server: { issuer: ROOT } });
		await form();
		expect(screen.queryByTestId('till-settings-note')).toBeNull();
		expect(screen.queryByTestId('till-pane-note')).toBeNull();
		expect(screen.queryByTestId('till-section-note')).toBeNull();
	});
});

describe('«Τρόποι πληρωμής» in the list (wave 6.2 · screen 120, D-W62-18)', () => {
	const A = '0199a0d0-0000-7000-8000-0000000000b1';
	const B = '0199a0d0-0000-7000-8000-0000000000b2';
	const C = '0199a0d0-0000-7000-8000-0000000000b3';

	it('🔴 D-W62-18 (`till.js` `tsWarn` «setup && pay», `120-pay-methods/shots/m-tsetup.png`): the dot on the wallet while an office of a till has no way that works', async () => {
		open({
			server: {
				issuer: ROOT,
				offices: [
					{
						officeId: A,
						branchExists: true,
						activeSeriesCount: 6,
						workingPaymentMethodExists: true
					},
					{
						officeId: B,
						branchExists: true,
						activeSeriesCount: 0,
						workingPaymentMethodExists: false
					}
				]
			}
		});
		const row = screen.getByTestId('till-settings-pay');
		await waitFor(() => expect(row).toHaveAttribute('data-attention', 'true'));
		const dot = row.querySelector('[data-slot="till-settings-dot"]') as HTMLElement;
		expect(dot.parentElement?.querySelector('[data-icon="wallet-outline"]')).not.toBeNull();
	});

	it('(negative) D-W62-18: no dot while every office of a till works — an office WITHOUT a till does not count, nor the doctor’s `ERP_PAYMENT_METHOD_MISSING` alone', async () => {
		const { calls } = open({
			server: {
				issuer: ROOT,
				blockers: ['ERP_PAYMENT_METHOD_MISSING'],
				offices: [
					{
						officeId: A,
						branchExists: true,
						activeSeriesCount: 6,
						workingPaymentMethodExists: true
					},
					{
						officeId: C,
						branchExists: false,
						activeSeriesCount: 0,
						workingPaymentMethodExists: false
					}
				]
			}
		});
		await waitFor(() =>
			expect(calls.some((call) => call.path === '/doctor/activation/readiness')).toBe(true)
		);
		await new Promise((done) => setTimeout(done, 0));
		expect(screen.getByTestId('till-settings-pay')).not.toHaveAttribute('data-attention');
		// One read of the readiness for the whole list (its blockers and each office's facts).
		expect(calls.filter((call) => call.path === '/doctor/activation/readiness')).toHaveLength(1);
	});
});

describe('«Στοιχεία επιχείρησης» (wave 6.1 · screen 99, D-W61-2J, D-W61-22, U-250, U-253)', () => {
	it('🔴 D-W61-2J (`99-business/shots/m-svc.png` as it opens): below 950 a page of its own — «‹» to the list, the title, «Όπως είναι δηλωμένα στην ΑΑΔΕ…», the saved fields, the two VAT questions as rows with their line, «Άκυρο · Αποθήκευση» both muted while nothing changed', async () => {
		open({ section: 'business', server: { issuer: ROOT } });
		const page = await form();
		expect(screen.getByTestId('till-business-back')).toHaveAttribute(
			'href',
			'/doctor/till-settings'
		);
		expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Στοιχεία επιχείρησης'
		);
		expect(page).toHaveTextContent(
			'Όπως είναι δηλωμένα στην ΑΑΔΕ. Αυτά γράφει κάθε απόδειξη ως εκδότη.'
		);
		expect(field('till-business-tax-number').value).toBe(SAVED_AFM);
		expect(field('till-business-tax-number')).toHaveAttribute('inputmode', 'numeric');
		expect(field('till-business-tax-number')).toHaveAttribute('maxlength', '9');
		expect(field('till-business-name').value).toBe('Ελένη Παππά');
		expect(field('till-business-name')).toHaveAttribute('maxlength', '255');
		expect(field('till-business-activity').value).toBe('Καρδιολόγος');
		expect(field('till-business-phone').value).toBe('210 692 4410');
		expect(field('till-business-phone')).toHaveAttribute('maxlength', '32');
		expect(screen.getByLabelText('Τηλέφωνο στην απόδειξη (προαιρετικό)')).toBe(
			field('till-business-phone')
		);
		const services = screen.getByRole('radiogroup', { name: 'ΦΠΑ στις υπηρεσίες σας' });
		expect(
			within(services)
				.getAllByRole('radio')
				.map((radio) => [
					radio.textContent?.replace(/\s+/gu, ' ').trim(),
					radio.getAttribute('aria-checked')
				])
		).toEqual([
			[
				'Χωρίς ΦΠΑ (άρθρο 22) Για γιατρούς, ψυχολόγους, φυσικοθεραπευτές και όσους απαλλάσσει ο νόμος. Κάθε υπηρεσία ξεκινά χωρίς ΦΠΑ.',
				'true'
			],
			[
				'Κανονικός ΦΠΑ σε όλα Για διαιτολόγους, συμβούλους ψυχικής υγείας, ψυχοθεραπευτές. Κάθε υπηρεσία ξεκινά με 24 %.',
				'false'
			]
		]);
		expect(screen.getByTestId('till-business-services-help')).toHaveTextContent(
			'Ισχύει για κάθε νέο είδος. Το αλλάζετε και ανά είδος, στα «Είδη και τιμές».'
		);
		const regime = screen.getByRole('radiogroup', { name: 'Ειδικό καθεστώς ΦΠΑ' });
		expect(
			within(regime)
				.getAllByRole('radio')
				.map((radio) => radio.querySelector('span span')?.textContent)
		).toEqual(['Κανένα', 'Μειωμένοι συντελεστές (νησιά του Αιγαίου)', 'Απαλλαγή από ΦΠΑ σε όλα']);
		expect(within(regime).getAllByRole('radio')[0]).toHaveAttribute('aria-checked', 'true');
		expect(screen.getByTestId('till-business-save')).toBeDisabled();
		expect(screen.getByTestId('till-business-cancel')).toBeDisabled();
		// 🔴 D-W61-20 (→ D-W61-4K, card w61-w4): with no answer of the registry codes' read (this server has none) no registry
		// button and no «Προσθήκη κωδικών» — the page works by hand; no «Άλλα στοιχεία» ever.
		expect(page).not.toHaveTextContent(/μητρώο|Προσθήκη κωδικών|Άλλα στοιχεία/u);
		expect(screen.queryByTestId('till-business-from-profile')).toBeNull();
	});

	it('🔴 U-250.2 · D-W61-2J (`m-new.png`): the first time with a profile — name, activity and phone from the profile, no tax number, «…τα πήραμε από το προφίλ σας…», the VAT «Το διαλέξαμε από την ειδικότητά σας (Καρδιολόγος)…»; nothing written before «Αποθήκευση»', async () => {
		const { calls } = open({ section: 'business', server: { issuer: null } });
		await form();
		expect(field('till-business-tax-number').value).toBe('');
		expect(field('till-business-name').value).toBe('Ελένη Παππά');
		expect(field('till-business-activity').value).toBe('Καρδιολόγος');
		expect(field('till-business-phone').value).toBe('2106924410');
		expect(screen.getByTestId('till-business-from-profile')).toHaveTextContent(
			'Επωνυμία, δραστηριότητα και τηλέφωνο τα πήραμε από το προφίλ σας. Αλλάξτε ό,τι διαφέρει από τα στοιχεία της ΑΑΔΕ.'
		);
		expect(screen.getByTestId('till-business-services-help')).toHaveTextContent(
			'Το διαλέξαμε από την ειδικότητά σας (Καρδιολόγος). Το αλλάζετε και ανά είδος, στα «Είδη και τιμές».'
		);
		expect(screen.getByTestId('till-business-save')).toBeDisabled();
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 U-250.3 (`m-new-only.png`): the till’s licence alone, the first time — every field empty, «Διαλέξτε ό,τι ισχύει για το επάγγελμά σας…», no «…από το προφίλ σας…»', async () => {
		open({
			section: 'business',
			kind: 'payments',
			prefill: null,
			specialty: null,
			server: { issuer: null }
		});
		await form();
		for (const id of ['tax-number', 'name', 'activity', 'phone']) {
			expect(field(`till-business-${id}`).value, id).toBe('');
		}
		expect(screen.queryByTestId('till-business-from-profile')).toBeNull();
		expect(screen.getByTestId('till-business-services-help')).toHaveTextContent(
			'Διαλέξτε ό,τι ισχύει για το επάγγελμά σας. Το αλλάζετε και ανά είδος, στα «Είδη και τιμές».'
		);
	});

	it('🔴 U-253.2 (`m-taxed.png`): a profession the law does not exempt — «Κανονικός ΦΠΑ σε όλα» chosen as the server says', async () => {
		open({ section: 'business', server: { issuer: ROOT, vat: TAXED } });
		await form();
		const services = screen.getByRole('radiogroup', { name: 'ΦΠΑ στις υπηρεσίες σας' });
		expect(
			within(services)
				.getAllByRole('radio')
				.map((radio) => radio.getAttribute('aria-checked'))
		).toEqual(['false', 'true']);
	});

	it('🔴 D-W61-22: the first «Αποθήκευση» — a valid tax number typed, then ONE `POST` with the profile’s values (the words trimmed), no `PUT`; «Αποθηκεύτηκε.»; the readiness read again and `onWrite`', async () => {
		const user = userEvent.setup();
		const { calls, toasts, onWrite } = open({ section: 'business', server: { issuer: null } });
		await form();
		await user.type(field('till-business-tax-number'), OTHER_AFM);
		expect(screen.getByTestId('till-business-save')).toBeEnabled();
		expect(screen.getByTestId('till-business-cancel')).toBeEnabled();
		await user.click(screen.getByTestId('till-business-save'));
		await waitFor(() => expect(toasts.current?.message).toBe('Αποθηκεύτηκε.'));
		expect(writes(calls)).toEqual([
			{
				method: 'POST',
				path: '/erp-issuer/issuer',
				body: {
					businessName: 'Ελένη Παππά',
					taxNumber: OTHER_AFM,
					jobTitle: 'Καρδιολόγος',
					vatCategory: 'standard',
					telephoneNumber: '2106924410'
				}
			}
		]);
		expect(onWrite).toHaveBeenCalledTimes(1);
		await waitFor(() =>
			expect(calls.filter((call) => call.path === '/doctor/activation/readiness').length).toBe(2)
		);
	});

	it('🔴 U-121.3 · D-W61-2J (`m-bad.png`): a wrong check digit says so at the ninth digit, a letter never reaches the field, and «Αποθήκευση» writes nothing; fewer than nine and an empty name say so only after it', async () => {
		const user = userEvent.setup();
		const { calls } = open({ section: 'business', server: { issuer: null } });
		await form();
		await user.type(field('till-business-tax-number'), 'ab8000');
		expect(field('till-business-tax-number').value).toBe('8000');
		expect(screen.queryByText('Γράψτε τα 9 ψηφία του ΑΦΜ.')).toBeNull();
		await user.clear(field('till-business-name'));
		await user.click(screen.getByTestId('till-business-save'));
		expect(screen.getByText('Γράψτε τα 9 ψηφία του ΑΦΜ.')).toBeInTheDocument();
		expect(screen.getByText('Γράψτε την επωνυμία.')).toBeInTheDocument();
		await user.clear(field('till-business-tax-number'));
		await user.type(field('till-business-tax-number'), WRONG_AFM);
		expect(screen.getByText('Το ΑΦΜ δεν είναι σωστό. Ελέγξτε τα 9 ψηφία.')).toBeInTheDocument();
		await user.click(screen.getByTestId('till-business-save'));
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W61-2J (`m-afm.png`): another valid tax number over the saved one — the note in the page (never a window) with the saved number; «Αποθήκευση» sends ONLY the number (`PATCH`)', async () => {
		const user = userEvent.setup();
		const { calls } = open({ section: 'business', server: { issuer: ROOT } });
		await form();
		await user.clear(field('till-business-tax-number'));
		await user.type(field('till-business-tax-number'), OTHER_AFM);
		const note = screen.getByTestId('till-business-tax-number-change');
		expect(note).toHaveTextContent('Αλλάζετε το ΑΦΜ της επιχείρησης');
		expect(note).toHaveTextContent(
			`Οι αποδείξεις που έχετε ήδη κόψει μένουν με το ΑΦΜ ${SAVED_AFM}. Ο πάροχος δέχεται αποδείξεις μόνο για το ΑΦΜ της συνδρομής σας· αν διαφέρει, καμία νέα απόδειξη δεν θα περνά.`
		);
		expect(document.querySelector('[role="dialog"]')).toBeNull();
		await user.click(screen.getByTestId('till-business-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0]).toEqual({
			method: 'PATCH',
			path: '/erp-issuer/issuer',
			body: { taxNumber: OTHER_AFM }
		});
	});

	it('🔴 D-W61-2J (`m-locked.png`, `w61-b2` §8): `USER_LOCKED` stands under the tax number, no other words; typing it again takes it away', async () => {
		const user = userEvent.setup();
		open({
			section: 'business',
			server: {
				issuer: ROOT,
				patch: { status: 403, body: { errorCode: 'USER_LOCKED', errorMessage: 'Locked' } }
			}
		});
		await form();
		await user.clear(field('till-business-tax-number'));
		await user.type(field('till-business-tax-number'), OTHER_AFM);
		await user.click(screen.getByTestId('till-business-save'));
		const words =
			'Αυτό το ΑΦΜ δεν μπορεί να χρησιμοποιηθεί στο eDoctor. Επικοινωνήστε με την υποστήριξη.';
		expect(await screen.findByText(words)).toBeInTheDocument();
		expect(screen.queryByTestId('till-business-failure')).toBeNull();
		expect(screen.queryByTestId('till-business-tax-number-change')).toBeNull();
		await user.type(field('till-business-tax-number'), '{Backspace}6');
		expect(screen.queryByText(words)).toBeNull();
	});

	it('🔴 U-253.3 (`m-svc.png`): the services’ choice changed with services on it — the box «Αλλαγή και στις 5 υπηρεσίες που έχω ήδη», unticked; ticked, ONE `PUT` with it, no `PATCH`; «Αποθηκεύτηκε · άλλαξαν 5 είδη»', async () => {
		const user = userEvent.setup();
		const { calls, toasts } = open({
			section: 'business',
			server: { issuer: ROOT, put: ok({ ...TAXED, chosenByDoctor: true, changedItems: 5 }) }
		});
		await form();
		expect(screen.queryByTestId('till-business-apply')).toBeNull();
		await user.click(screen.getByRole('radio', { name: /Κανονικός ΦΠΑ σε όλα/u }));
		const box = screen.getByRole('checkbox', { name: /Αλλαγή και στις 5 υπηρεσίες που έχω ήδη/u });
		expect(box).toHaveAttribute('aria-checked', 'false');
		expect(screen.getByTestId('till-business-apply')).toHaveTextContent(
			'Αλλιώς ισχύει μόνο για όσα είδη φτιάξετε από εδώ και πέρα. Τα αγαθά (π.χ. αναλώσιμα) δεν αλλάζουν.'
		);
		await user.click(box);
		expect(box).toHaveAttribute('aria-checked', 'true');
		await user.click(screen.getByTestId('till-business-save'));
		await waitFor(() => expect(toasts.current?.message).toBe('Αποθηκεύτηκε · άλλαξαν 5 είδη'));
		expect(writes(calls)).toEqual([
			{
				method: 'PUT',
				path: '/erp-item/items/defaults',
				body: { exempt: false, applyToExistingServices: true }
			}
		]);
		// The answer is the saved value now: nothing changed, the box gone.
		expect(screen.getByTestId('till-business-save')).toBeDisabled();
		expect(screen.queryByTestId('till-business-apply')).toBeNull();
	});

	it('🔴 U-253.3 (negative): unticked, the `PUT` names no box; back to the saved choice, the box goes and nothing is sent', async () => {
		const user = userEvent.setup();
		const { calls } = open({ section: 'business', server: { issuer: ROOT } });
		await form();
		await user.click(screen.getByRole('radio', { name: /Κανονικός ΦΠΑ σε όλα/u }));
		await user.click(screen.getByRole('radio', { name: /Χωρίς ΦΠΑ \(άρθρο 22\)/u }));
		expect(screen.queryByTestId('till-business-apply')).toBeNull();
		expect(screen.getByTestId('till-business-save')).toBeDisabled();
		await user.click(screen.getByRole('radio', { name: /Κανονικός ΦΠΑ σε όλα/u }));
		await user.click(screen.getByTestId('till-business-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0]).toEqual({
			method: 'PUT',
			path: '/erp-item/items/defaults',
			body: { exempt: false }
		});
	});

	it('🔴 D-W61-8D (`w61-b8` Γύρος 2, negative): under «Απαλλαγή από ΦΠΑ σε όλα» «Κανονικός ΦΠΑ σε όλα» offers NO box and never sends `applyToExistingServices` — the line of every new item instead', async () => {
		const user = userEvent.setup();
		const { calls } = open({
			section: 'business',
			server: { issuer: { ...ROOT, vatCategory: 'zero' } }
		});
		await form();
		await user.click(screen.getByRole('radio', { name: /Κανονικός ΦΠΑ σε όλα/u }));
		expect(screen.queryByTestId('till-business-apply')).toBeNull();
		expect(screen.queryByRole('checkbox')).toBeNull();
		expect(screen.getByTestId('till-business')).toHaveTextContent(
			'Ισχύει για κάθε νέο είδος. Το αλλάζετε και ανά είδος, στα «Είδη και τιμές».'
		);
		await user.click(screen.getByTestId('till-business-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0]).toEqual({
			method: 'PUT',
			path: '/erp-item/items/defaults',
			body: { exempt: false }
		});
	});

	it('🔴 D-W61-8D: the box ticked, then «Απαλλαγή από ΦΠΑ σε όλα» chosen in the same save — the box goes; the issuer FIRST (the scheme), then the VAT without the box', async () => {
		const user = userEvent.setup();
		const { calls } = open({ section: 'business', server: { issuer: ROOT } });
		await form();
		await user.click(screen.getByRole('radio', { name: /Κανονικός ΦΠΑ σε όλα/u }));
		await user.click(screen.getByRole('checkbox', { name: /Αλλαγή και στις 5 υπηρεσίες/u }));
		await user.click(screen.getByRole('radio', { name: /Απαλλαγή από ΦΠΑ σε όλα/u }));
		expect(screen.queryByTestId('till-business-apply')).toBeNull();
		// Back to «Κανένα»: the box comes back unticked (it went with its line).
		await user.click(screen.getByRole('radio', { name: /^Κανένα/u }));
		expect(screen.getByRole('checkbox', { name: /Αλλαγή και στις 5 υπηρεσίες/u })).toHaveAttribute(
			'aria-checked',
			'false'
		);
		await user.click(screen.getByRole('radio', { name: /Απαλλαγή από ΦΠΑ σε όλα/u }));
		await user.click(screen.getByTestId('till-business-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(2));
		expect(writes(calls).map((call) => [call.method, call.path, call.body])).toEqual([
			['PATCH', '/erp-issuer/issuer', { vatCategory: 'zero' }],
			['PUT', '/erp-item/items/defaults', { exempt: false }]
		]);
	});

	it('🔴 D-W61-8D: «Χωρίς ΦΠΑ (άρθρο 22)» under «Απαλλαγή από ΦΠΑ σε όλα» keeps its box — the services move with it', async () => {
		const user = userEvent.setup();
		const { calls } = open({
			section: 'business',
			server: {
				issuer: { ...ROOT, vatCategory: 'zero' },
				vat: TAXED,
				put: ok({ ...EXEMPT, chosenByDoctor: true, changedItems: 6 })
			}
		});
		await form();
		await user.click(screen.getByRole('radio', { name: /Χωρίς ΦΠΑ \(άρθρο 22\)/u }));
		await user.click(screen.getByRole('checkbox', { name: /Αλλαγή και στις 6 υπηρεσίες/u }));
		await user.click(screen.getByTestId('till-business-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0].body).toEqual({ exempt: true, applyToExistingServices: true });
	});

	it('🔴 D-W61-22: both changed — the issuer FIRST (`PATCH` of the changed field), then the VAT (`PUT`)', async () => {
		const user = userEvent.setup();
		const { calls } = open({ section: 'business', server: { issuer: ROOT } });
		await form();
		await user.clear(field('till-business-phone'));
		await user.click(screen.getByRole('radio', { name: /Κανονικός ΦΠΑ σε όλα/u }));
		await user.click(screen.getByTestId('till-business-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(2));
		expect(writes(calls).map((call) => [call.method, call.body])).toEqual([
			['PATCH', { telephoneNumber: null }],
			['PUT', { exempt: false }]
		]);
	});

	it('🔴 D-W61-22: the second write refused — the issuer’s part is the saved one, the VAT stays changed with «Η αλλαγή δεν αποθηκεύτηκε…»; «Αποθήκευση» again sends only the VAT', async () => {
		const user = userEvent.setup();
		const { calls, onWrite } = open({
			section: 'business',
			server: {
				issuer: ROOT,
				patch: ok({ ...ROOT, businessName: 'Νέα επωνυμία' }),
				put: { status: 503, body: {} }
			}
		});
		await form();
		await user.clear(field('till-business-name'));
		await user.type(field('till-business-name'), 'Νέα επωνυμία');
		await user.click(screen.getByRole('radio', { name: /Κανονικός ΦΠΑ σε όλα/u }));
		await user.click(screen.getByTestId('till-business-save'));
		expect(await screen.findByTestId('till-business-failure')).toHaveTextContent(
			'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
		);
		expect(field('till-business-name').value).toBe('Νέα επωνυμία');
		expect(screen.getByRole('radio', { name: /Κανονικός ΦΠΑ σε όλα/u })).toHaveAttribute(
			'aria-checked',
			'true'
		);
		await waitFor(() => expect(screen.getByTestId('till-business-save')).toBeEnabled());
		expect(onWrite).toHaveBeenCalledTimes(1);
		await user.click(screen.getByTestId('till-business-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(3));
		expect(writes(calls).map((call) => call.method)).toEqual(['PATCH', 'PUT', 'PUT']);
	});

	it('🔴 D-W61-26 (429): too many writes — the bound’s words, nothing kept as saved', async () => {
		const user = userEvent.setup();
		open({
			section: 'business',
			server: { issuer: ROOT, patch: { status: 429, body: { errorCode: 'EC429' } } }
		});
		await form();
		await user.type(field('till-business-activity'), ' και Παθολόγος');
		await user.click(screen.getByTestId('till-business-save'));
		expect(await screen.findByTestId('till-business-failure')).toHaveTextContent(
			'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'
		);
		expect(field('till-business-activity').value).toBe('Καρδιολόγος και Παθολόγος');
	});

	it('«Άκυρο» puts the saved values back — the fields, the choices, the box, a refusal', async () => {
		const user = userEvent.setup();
		open({ section: 'business', server: { issuer: ROOT } });
		await form();
		await user.type(field('till-business-name'), ' ΙΚΕ');
		await user.click(screen.getByRole('radio', { name: /Απαλλαγή από ΦΠΑ σε όλα/u }));
		await user.click(screen.getByRole('radio', { name: /Κανονικός ΦΠΑ σε όλα/u }));
		await user.click(screen.getByTestId('till-business-cancel'));
		expect(field('till-business-name').value).toBe('Ελένη Παππά');
		expect(screen.getByRole('radio', { name: /^Κανένα/u })).toHaveAttribute('aria-checked', 'true');
		expect(screen.queryByTestId('till-business-apply')).toBeNull();
		expect(screen.getByTestId('till-business-save')).toBeDisabled();
	});

	it('🔴 D-W61-28 (`m-zero.png`): «Απαλλαγή από ΦΠΑ σε όλα» — the note «Κάθε είδος χρειάζεται αιτία απαλλαγής» in the page; none for another regime', async () => {
		const user = userEvent.setup();
		open({ section: 'business', server: { issuer: ROOT } });
		await form();
		expect(screen.queryByTestId('till-business-zero')).toBeNull();
		await user.click(screen.getByRole('radio', { name: /Απαλλαγή από ΦΠΑ σε όλα/u }));
		const note = screen.getByTestId('till-business-zero');
		expect(note).toHaveTextContent('Κάθε είδος χρειάζεται αιτία απαλλαγής');
		expect(note).toHaveTextContent(
			'Χωρίς αυτήν η απόδειξη δεν περνά στην ΑΑΔΕ. Την ορίζετε στα «Είδη και τιμές».'
		);
		expect(note).toHaveAttribute('data-tone', 'neutral');
	});

	it('🔴 D-W61-2K · U-245.7 (`m-expired.png`): an ended licence — every value shown, every field reads only, the choices take no press, no «Άκυρο · Αποθήκευση», no help, no box; nothing written', async () => {
		const user = userEvent.setup();
		const { calls } = open({ section: 'business', till: 'EXPIRED', server: { issuer: ROOT } });
		await form();
		for (const id of ['tax-number', 'name', 'activity', 'phone']) {
			expect(field(`till-business-${id}`), id).toHaveAttribute('readonly');
		}
		expect(field('till-business-name').value).toBe('Ελένη Παππά');
		for (const radio of screen.getAllByRole('radio')) expect(radio).toBeDisabled();
		expect(screen.queryByTestId('till-business-save')).toBeNull();
		expect(screen.queryByTestId('till-business-cancel')).toBeNull();
		expect(screen.queryByTestId('till-business-services-help')).toBeNull();
		await user.type(field('till-business-name'), 'x');
		expect(field('till-business-name').value).toBe('Ελένη Παππά');
		expect(writes(calls)).toEqual([]);
		expect(screen.getByTestId('till-section-note')).toHaveTextContent(
			'Η άδεια ταμείου έληξε στις 31 Οκτωβρίου 2026'
		);
	});

	it('🔴 U-65.6 (negative): markup in a saved name is text — the field shows the characters, nothing is drawn as HTML', async () => {
		const name = '<img src=x onerror=alert(1)>Ιατρείο';
		open({ section: 'business', server: { issuer: { ...ROOT, businessName: name } } });
		const page = await form();
		expect(field('till-business-name').value).toBe(name);
		expect(page.querySelector('img')).toBeNull();
	});

	it('a read without an answer says so, with «Δοκιμάστε ξανά» — and asks again', async () => {
		const user = userEvent.setup();
		const { calls } = open({
			section: 'business',
			server: { issuerRead: { status: 503, body: {} } }
		});
		const failed = await screen.findByTestId('till-business-error');
		expect(failed).toHaveTextContent(
			'Δεν μπορέσαμε να φορτώσουμε τη σελίδα. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
		);
		const before = calls.filter((call) => call.path === '/erp-issuer/issuer').length;
		await user.click(screen.getByTestId('till-business-retry'));
		await waitFor(() =>
			expect(calls.filter((call) => call.path === '/erp-issuer/issuer').length).toBe(before + 1)
		);
	});
});

describe('«Σύνδεση με τον πάροχο» in the list (wave 6.1 · screen 101, D-W61-4D)', () => {
	const ESP = {
		id: '0199c000-0000-7000-8000-000000000101',
		username: 'e***a@example.gr',
		apiUserName: null,
		hasPassword: true,
		hasSubscriptionKey: true,
		hasApiLoginCode: false,
		espVerified: true,
		lastVerifiedAt: '2026-11-28T07:12:00.000Z',
		lastVerificationError: null,
		lastVerificationFailedAt: null,
		createdAt: '2026-11-20T09:00:00.000Z',
		updatedAt: '2026-11-28T07:12:00.000Z'
	};

	it.each([['ESP_MISSING'], ['ESP_UNVERIFIED']])(
		'🔴 D-W61-4D: the dot on the plug while the readiness says `%s` — no provider, or a connection that dropped',
		async (code) => {
			open({ server: { issuer: ROOT, blockers: [code] } });
			const row = screen.getByTestId('till-settings-provider');
			await waitFor(() => expect(row).toHaveAttribute('data-attention', 'true'));
			expect(
				row
					.querySelector('[data-slot="till-settings-dot"]')
					?.parentElement?.querySelector('[data-icon="power-plug-outline"]')
			).not.toBeNull();
			expect(screen.getByTestId('till-settings-business')).not.toHaveAttribute('data-attention');
		}
	);

	it('(negative) no dot while the provider is connected — another step missing is not its row’s', async () => {
		const { calls } = open({ server: { issuer: ROOT, blockers: ['ERP_SERIES_MISSING'] } });
		await waitFor(() =>
			expect(calls.some((call) => call.path === '/doctor/activation/readiness')).toBe(true)
		);
		await new Promise((done) => setTimeout(done, 0));
		expect(screen.getByTestId('till-settings-provider')).not.toHaveAttribute('data-attention');
	});

	it('🔴 D-W61-4D: with an ended licence the dot is the provider’s own read — none ⇒ the dot; connected ⇒ none, whatever the readiness says', async () => {
		const ended = open({ till: 'EXPIRED', server: { issuer: ROOT, esp: null } });
		await waitFor(() =>
			expect(screen.getByTestId('till-settings-provider')).toHaveAttribute('data-attention', 'true')
		);
		expect(
			ended.calls.some((call) => call.path === '/erp-financial-settings/doctor/esp-settings')
		).toBe(true);
		cleanup();
		const connected = open({
			till: 'EXPIRED',
			server: { issuer: ROOT, esp: ESP, blockers: ['ESP_MISSING'] }
		});
		await waitFor(() =>
			expect(
				connected.calls.some((call) => call.path === '/erp-financial-settings/doctor/esp-settings')
			).toBe(true)
		);
		await new Promise((done) => setTimeout(done, 0));
		expect(screen.getByTestId('till-settings-provider')).not.toHaveAttribute('data-attention');
	});

	it('(negative) an active licence never reads the provider for the list’s dot (the readiness says it)', async () => {
		const { calls } = open({ server: { issuer: ROOT } });
		await waitFor(() =>
			expect(calls.some((call) => call.path === '/doctor/activation/readiness')).toBe(true)
		);
		expect(calls.some((call) => call.path === '/erp-financial-settings/doctor/esp-settings')).toBe(
			false
		);
	});
});

describe('«Συμπλήρωση από το μητρώο της ΑΑΔΕ» in «Στοιχεία επιχείρησης» (wave 6.1 · screen 101 · 99, D-W61-4K)', () => {
	const GSIS = {
		id: '0199c000-0000-7000-8000-000000000201',
		username: 'r***r',
		hasPassword: true,
		createdAt: '2026-11-20T09:00:00.000Z',
		updatedAt: '2026-11-20T09:00:00.000Z'
	};
	const FOUND = ok({
		success: true,
		provider: 'GSIS',
		checkedAt: '2026-11-28T08:00:00.000Z',
		trader: {
			country: 'GR',
			taxNumber: OTHER_AFM,
			isValidated: true,
			name: 'ΠΑΠΠΑ ΕΛΕΝΗ ΤΟΥ ΓΕΩΡΓΙΟΥ',
			jobTitle: 'ΥΠΗΡΕΣΙΕΣ ΙΑΤΡΩΝ ΕΙΔΙΚΟΤΗΤΑΣ ΚΑΡΔΙΟΛΟΓΙΑΣ',
			taxOffice: 'Α΄ ΠΕΙΡΑΙΑ'
		}
	});
	const failed = (errorCode: string) =>
		ok({
			success: false,
			provider: 'GSIS',
			errorCode,
			errorMessage: 'the server’s words, never shown',
			trader: { isValidated: false }
		});
	const lookups = (calls: Call[]) =>
		calls.filter((call) => call.path === '/erp-issuer/issuer/actions/registry-lookup');

	it('🔴 D-W61-4K · U-214 (`m-look.png`): with registry codes — the button under the tax number, lit only by a valid one; pressed, the name and the activity go INTO the form, «Συμπληρώθηκαν…»; nothing written', async () => {
		const user = userEvent.setup();
		const { calls } = open({
			section: 'business',
			server: { issuer: ROOT, gsis: GSIS, lookup: FOUND }
		});
		await form();
		const button = await screen.findByTestId('till-business-lookup');
		expect(button).toHaveTextContent('Συμπλήρωση από το μητρώο της ΑΑΔΕ');
		expect(button).toBeEnabled();
		const afm = field('till-business-tax-number');
		await user.clear(afm);
		await user.type(afm, WRONG_AFM);
		expect(button).toBeDisabled();
		await user.clear(afm);
		await user.type(afm, OTHER_AFM);
		expect(button).toBeEnabled();
		await user.click(button);
		const done = await screen.findByTestId('till-business-lookup-done');
		expect(done).toHaveTextContent('Συμπληρώθηκαν από το μητρώο της ΑΑΔΕ');
		expect(done).toHaveTextContent(
			'Επωνυμία και δραστηριότητα, όπως είναι δηλωμένες. Η Δ.Ο.Υ. μπήκε στο «Έδρα και ιατρεία». Ελέγξτε τα και πατήστε «Αποθήκευση».'
		);
		expect(field('till-business-name').value).toBe('ΠΑΠΠΑ ΕΛΕΝΗ ΤΟΥ ΓΕΩΡΓΙΟΥ');
		expect(field('till-business-activity').value).toBe('ΥΠΗΡΕΣΙΕΣ ΙΑΤΡΩΝ ΕΙΔΙΚΟΤΗΤΑΣ ΚΑΡΔΙΟΛΟΓΙΑΣ');
		expect(lookups(calls)).toEqual([
			{
				method: 'POST',
				path: '/erp-issuer/issuer/actions/registry-lookup',
				body: { taxNumber: OTHER_AFM }
			}
		]);
		expect(writes(calls).filter((call) => call.path === '/erp-issuer/issuer')).toEqual([]);
	});

	it('🔴 D-W61-4K · D-W61-47: «Αποθήκευση» after the fill sends the tax office as `registryTaxOffice` with the issuer; «Έδρα και ιατρεία» reads its tills again', async () => {
		const user = userEvent.setup();
		const { calls, toasts } = open({
			section: 'business',
			server: { issuer: ROOT, gsis: GSIS, lookup: FOUND }
		});
		await form();
		await user.click(await screen.findByTestId('till-business-lookup'));
		await screen.findByTestId('till-business-lookup-done');
		await user.click(screen.getByTestId('till-business-save'));
		await waitFor(() => expect(toasts.current?.message).toBe('Αποθηκεύτηκε.'));
		expect(writes(calls).filter((call) => call.path === '/erp-issuer/issuer')).toEqual([
			{
				method: 'PATCH',
				path: '/erp-issuer/issuer',
				body: {
					businessName: 'ΠΑΠΠΑ ΕΛΕΝΗ ΤΟΥ ΓΕΩΡΓΙΟΥ',
					jobTitle: 'ΥΠΗΡΕΣΙΕΣ ΙΑΤΡΩΝ ΕΙΔΙΚΟΤΗΤΑΣ ΚΑΡΔΙΟΛΟΓΙΑΣ',
					registryTaxOffice: 'Α΄ ΠΕΙΡΑΙΑ'
				}
			}
		]);
		expect(screen.queryByTestId('till-business-lookup-done')).toBeNull();
	});

	it('🔴 D-W61-4K: the first time — the lookup fills the form, the first `POST` carries the tax office', async () => {
		const user = userEvent.setup();
		const { calls } = open({
			section: 'business',
			server: { issuer: null, gsis: GSIS, lookup: FOUND }
		});
		await form();
		await user.type(field('till-business-tax-number'), OTHER_AFM);
		await user.click(await screen.findByTestId('till-business-lookup'));
		await screen.findByTestId('till-business-lookup-done');
		await user.click(screen.getByTestId('till-business-save'));
		await waitFor(() =>
			expect(
				writes(calls).some((call) => call.method === 'POST' && call.path === '/erp-issuer/issuer')
			).toBe(true)
		);
		expect(writes(calls).find((call) => call.path === '/erp-issuer/issuer')?.body).toMatchObject({
			taxNumber: OTHER_AFM,
			registryTaxOffice: 'Α΄ ΠΕΙΡΑΙΑ'
		});
	});

	it('🔴 D-W61-4K: another tax number after the fill takes the note and the held tax office away — a save sends neither', async () => {
		const user = userEvent.setup();
		const { calls } = open({
			section: 'business',
			server: { issuer: ROOT, gsis: GSIS, lookup: FOUND }
		});
		await form();
		await user.click(await screen.findByTestId('till-business-lookup'));
		await screen.findByTestId('till-business-lookup-done');
		const afm = field('till-business-tax-number');
		await user.clear(afm);
		await user.type(afm, OTHER_AFM);
		expect(screen.queryByTestId('till-business-lookup-done')).toBeNull();
		await user.click(screen.getByTestId('till-business-save'));
		await waitFor(() =>
			expect(writes(calls).some((call) => call.path === '/erp-issuer/issuer')).toBe(true)
		);
		expect(
			writes(calls).find((call) => call.path === '/erp-issuer/issuer')?.body
		).not.toHaveProperty('registryTaxOffice');
	});

	it('🔴 D-W61-4K (`m-nocodes.png`): no registry codes — the line «Με τους κωδικούς μητρώου…» with «Προσθήκη κωδικών» to the form of screen 101; no button', async () => {
		open({ section: 'business', server: { issuer: ROOT, gsis: null } });
		await form();
		const line = await screen.findByTestId('till-business-lookup-line');
		expect(line).toHaveTextContent(
			'Με τους κωδικούς μητρώου της ΑΑΔΕ τα στοιχεία συμπληρώνονται μόνα τους από το ΑΦΜ.'
		);
		expect(screen.getByTestId('till-business-lookup-add')).toHaveTextContent('Προσθήκη κωδικών');
		expect(screen.getByTestId('till-business-lookup-add')).toHaveAttribute(
			'href',
			'/doctor/till-settings/provider/registry'
		);
		expect(screen.queryByTestId('till-business-lookup')).toBeNull();
	});

	it.each([
		['CREDENTIALS_MISSING', failed('CREDENTIALS_MISSING'), null],
		[
			'TAX_NUMBER_NOT_FOUND (`m-nf.png`)',
			failed('TAX_NUMBER_NOT_FOUND'),
			'Το μητρώο δεν βρήκε ενεργή επιχείρηση με αυτό το ΑΦΜ.'
		],
		[
			'INACTIVE_TAX_NUMBER',
			failed('INACTIVE_TAX_NUMBER'),
			'Το μητρώο δεν βρήκε ενεργή επιχείρηση με αυτό το ΑΦΜ.'
		],
		[
			'CREDENTIALS_REFUSED',
			failed('CREDENTIALS_REFUSED'),
			'Το μητρώο της ΑΑΔΕ δεν δέχεται πια τους αποθηκευμένους κωδικούς. Αλλάξτε τους στο «Σύνδεση με τον πάροχο».'
		],
		[
			'SERVICE_UNAVAILABLE',
			failed('SERVICE_UNAVAILABLE'),
			'Το μητρώο της ΑΑΔΕ δεν απαντά αυτή τη στιγμή. Δοκιμάστε σε λίγο.'
		],
		[
			'a 429 of the server',
			{ status: 429, body: { errorCode: 'EC429', errorMessage: 'Too many' } },
			'Το μητρώο της ΑΑΔΕ δεν απαντά αυτή τη στιγμή. Δοκιμάστε σε λίγο.'
		]
	] as const)(
		'🔴 D-W61-4K: %s — its words under the tax number (the server’s never), nothing filled, nothing written',
		async (_label, reply, words) => {
			const user = userEvent.setup();
			const { calls } = open({
				section: 'business',
				server: { issuer: ROOT, gsis: GSIS, lookup: reply }
			});
			await form();
			await user.click(await screen.findByTestId('till-business-lookup'));
			await waitFor(() => expect(lookups(calls)).toHaveLength(1));
			if (words) {
				expect(await screen.findByTestId('till-business-lookup-failure')).toHaveTextContent(words);
			} else {
				expect(await screen.findByTestId('till-business-lookup-line')).toBeInTheDocument();
				expect(screen.queryByTestId('till-business-lookup')).toBeNull();
			}
			expect(screen.getByTestId('till-business')).not.toHaveTextContent('the server’s words');
			expect(field('till-business-name').value).toBe('Ελένη Παππά');
			expect(writes(calls).filter((call) => call.path === '/erp-issuer/issuer')).toEqual([]);
		}
	);

	it('🔴 D-W61-4K (negative): an ended licence — neither the button nor the line; the codes are not even read', async () => {
		const { calls } = open({
			section: 'business',
			till: 'EXPIRED',
			server: { issuer: ROOT, gsis: GSIS }
		});
		await form();
		expect(screen.queryByTestId('till-business-lookup')).toBeNull();
		expect(screen.queryByTestId('till-business-lookup-line')).toBeNull();
		expect(calls.some((call) => call.path === '/erp-financial-settings/doctor/gsis-settings')).toBe(
			false
		);
	});

	it('U-65.6 (negative): markup in what the registry answered is text in the field — nothing drawn as HTML', async () => {
		const user = userEvent.setup();
		const evil = ok({
			success: true,
			provider: 'GSIS',
			checkedAt: 'x',
			trader: { country: 'GR', taxNumber: SAVED_AFM, isValidated: true, name: '<img src=x>ΑΕ' }
		});
		open({ section: 'business', server: { issuer: ROOT, gsis: GSIS, lookup: evil } });
		const page = await form();
		await user.click(await screen.findByTestId('till-business-lookup'));
		await screen.findByTestId('till-business-lookup-done');
		expect(field('till-business-name').value).toBe('<img src=x>ΑΕ');
		expect(page.querySelector('img')).toBeNull();
	});
});

describe('🔴 D-W62-46 · the door «Πελατολόγιο» (wave 6.2 · screen 118, U-287.1)', () => {
	it.each([
		['doctor', 'ACTIVE'],
		['doctor', 'EXPIRED'],
		['payments', 'ACTIVE'],
		['payments', 'EXPIRED']
	] as const)(
		'🔴 D-W62-46: %s with a %s licence — from 950 «Πελατολόγιο» leads OUT to «Επιχειρήσεις»: never the current row, never a dot, the first section still beside the list',
		async (kind, till) => {
			open({ wide: true, kind, till, server: { issuer: ROOT } });
			const door = screen.getByTestId('till-settings-customers');
			expect(door).toHaveTextContent('Πελατολόγιο');
			expect(door).toHaveAttribute('href', '/doctor/patients/businesses');
			expect(door).not.toHaveAttribute('aria-current');
			expect(door).not.toHaveAttribute('data-selected');
			expect(door).not.toHaveAttribute('data-attention');
			expect(door.className).not.toMatch(/hover:/u);
			expect(screen.getByTestId('till-settings')).toHaveAttribute('data-section', 'business');
		}
	);
});

describe('«Συσκευές και εκτυπωτές» in the list (wave 6.3 · screen 124, D-W63-04, D-W63-11, card w63-w1)', () => {
	const A = '0199a0d0-0000-7000-8000-0000000000b1';
	const B = '0199a0d0-0000-7000-8000-0000000000b2';
	const office = (officeId: string, printerAttention: boolean) => ({
		officeId,
		branchExists: true,
		activeSeriesCount: 6,
		workingPaymentMethodExists: true,
		printerAttention
	});

	it('🔴 D-W63-04 (`till.js` `tsWarn` «id === devices», `124-devices/shots/w-prerr-1440.png`): the dot on the printer while a device of an office has a printer whose last print failed', async () => {
		open({ server: { issuer: ROOT, offices: [office(A, false), office(B, true)] } });
		const row = screen.getByTestId('till-settings-devices');
		await waitFor(() => expect(row).toHaveAttribute('data-attention', 'true'));
		const dot = row.querySelector('[data-slot="till-settings-dot"]') as HTMLElement;
		expect(dot.parentElement?.querySelector('[data-icon="print-outline"]')).not.toBeNull();
		expect(row).toHaveAttribute('href', '/doctor/till-settings/devices');
		// D-W63-04: never a blocker — the other rows keep no dot of it.
		expect(screen.getByTestId('till-settings-pay')).not.toHaveAttribute('data-attention');
	});

	it('(negative) D-W63-04: no dot while no printer failed — `false`, absent, or anything but the server’s own `true`', async () => {
		const { calls } = open({
			server: {
				issuer: ROOT,
				offices: [
					office(A, false),
					{ ...office(B, false), printerAttention: 'true' },
					{ officeId: '0199a0d0-0000-7000-8000-0000000000b3', branchExists: true }
				]
			}
		});
		await waitFor(() =>
			expect(calls.some((call) => call.path === '/doctor/activation/readiness')).toBe(true)
		);
		await new Promise((done) => setTimeout(done, 0));
		expect(screen.getByTestId('till-settings-devices')).not.toHaveAttribute('data-attention');
		// D-W63-10: the list writes nothing — no station is read or made from it.
		expect(calls.some((call) => call.path.startsWith('/erp-print-station'))).toBe(false);
		expect(writes(calls)).toEqual([]);
	});
});
