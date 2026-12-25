import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { page } from '$app/state';
import { DoctorStanding, type DoctorStandingKind } from '$shared/state/doctor-standing';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import {
	SAMPLE_OFFICE_A,
	SAMPLE_OFFICE_B,
	sampleOfficeDetail,
	sampleOffices
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import type { DoctorTillSettingsAddress } from '$modules/doctor-dashboard/lib/paths';
import Harness from './screen.harness.svelte';

/*
 * Wave 6.1 · the screen of «Ρυθμίσεις ταμείου» (D-W61-2G … 2K): what only the screen may compose from the doctor's module
 * and the till's (a module never imports another, D-W61-03) — the addresses, the profile's values of the first time
 * (U-250.2: the standing card's name and specialty, the MAIN office's phone as the sign-in shows a number) and the
 * doctor's readiness made old by a write. The server stubbed at `fetch`; made-up values; a synthetic tax number.
 */

type Call = { method: string; path: string };
let calls: Call[];
let issuer: unknown;
let branches: unknown[];
/** Screen 102 (card w61-w5): each office's active series. */
let seriesOf: Record<string, unknown[]>;

/** A till of an office (made up): the seat holds 0. */
const branchRow = (officeId: string, branch: number) => ({
	id: `0199c000-0000-7000-8000-00000000040${branch}`,
	officeId,
	branch,
	taxOffice: 'ΚΕ.ΦΟ.Δ.Ε. Αττικής',
	isHq: branch === 0,
	telephoneNumber: null,
	others: null,
	createdAt: '2026-11-27T18:00:00.000Z',
	updatedAt: '2026-11-27T18:00:00.000Z',
	officeOpen: true
});

const ok = (data: unknown) =>
	new Response(JSON.stringify({ status: 'success', message: '', data }), { status: 200 });

beforeEach(() => {
	calls = [];
	issuer = null;
	branches = [];
	seriesOf = {};
	(page as { url: typeof page.url }).url = new URL(
		'http://localhost/doctor/till-settings/business'
	);
	vi.stubGlobal(
		'matchMedia',
		vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
	);
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const method = init?.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			calls.push({ method, path });
			if (path === '/erp-issuer/issuer' && method === 'GET') return ok(issuer);
			if (path === '/erp-issuer/issuer' && method === 'POST') {
				return new Response(
					JSON.stringify({
						status: 'success',
						message: '',
						data: {
							id: '0199c000-0000-7000-8000-000000000099',
							businessName: 'Ελένη Παππά',
							taxNumber: '800000026',
							jobTitle: 'Καρδιολόγος',
							vatCategory: 'standard',
							telephoneNumber: '2106924410',
							others: null,
							createdAt: '2026-11-27T18:00:00.000Z',
							updatedAt: '2026-11-27T18:00:00.000Z'
						}
					}),
					{ status: 201 }
				);
			}
			if (path === '/erp-item/items/defaults') {
				return ok({ vatExemption: 7, vatRate: 0, chosenByDoctor: false, servicesOnDefault: 0 });
			}
			if (path === '/doctor/activation/readiness') return ok({ blockers: [] });
			// Screen 101 (card w61-w4): no provider, no registry codes.
			if (path === '/erp-financial-settings/doctor/esp-settings') return ok(null);
			if (path === '/erp-financial-settings/doctor/gsis-settings') return ok(null);
			if (path === '/erp-issuer/branches') return ok(branches);
			if (path === '/erp-document-series/document-series') {
				const office = url.searchParams.get('financialBranchId') ?? '';
				return ok(url.searchParams.get('archived') === 'true' ? [] : (seriesOf[office] ?? []));
			}
			// Screen 103 (card w61-w6): the next free names of an office, one series by its id.
			if (path === '/erp-document-series/document-series/new-names') {
				return ok({
					'11.2': 'ΑΠΥ-Γ',
					'11.1': 'ΑΛΠ-Γ',
					'2.1': 'ΤΠΥ-Γ',
					'1.1': 'ΤΙΠ-Γ',
					'11.4': 'ΠΣΛ-Γ',
					'5.2': 'ΠΤΜΣ-Γ'
				});
			}
			if (path.startsWith('/erp-document-series/document-series/')) {
				const id = path.split('/')[3];
				const found = Object.values(seriesOf)
					.flat()
					.find((entry) => (entry as { id: string }).id === id);
				if (found) {
					return ok({
						...(found as object),
						issuedCount: 6,
						isOnlyOfKind: true,
						afterRemoval: { defaultSeries: null, startSeries: null }
					});
				}
			}
			// Screen 104 (card w61-w7): one item of the doctor's, nothing archived, no service without an item.
			if (path === '/erp-item/items') {
				const rows =
					url.searchParams.get('archived') === 'true'
						? []
						: [
								{
									id: '0199a0d0-0000-7000-8000-00000000a001',
									description: 'Ιατρική επίσκεψη',
									type: 'service',
									vatRate: 0,
									vatExemption: 7,
									totalAmountInCents: 6000,
									archivedAt: null,
									doctorService: null
								}
							];
				return ok({ rows, total: rows.length, limit: 100, offset: 0 });
			}
			if (path === '/erp-item/items/services-without-item') return ok([]);
			// Screen 105 (card w61-w8): the item's page — the catalogues, the services of the profile, one item by its id.
			if (path === '/erp-item/items/reference-data') {
				return ok({
					itemTypes: [],
					measurementUnits: [],
					vatRates: { standard: [24, 13, 6, 0], reducedMap: {}, myDataCategoryMap: {} },
					vatExemptions: [{ code: 7, label: 'Χωρίς ΦΠΑ - άρθρο 22 του Κώδικα ΦΠΑ' }]
				});
			}
			if (path === '/erp-item/items/profile-services') return ok([]);
			if (path === '/erp-item/items/0199a0d0-0000-7000-8000-00000000a001') {
				return ok({
					id: '0199a0d0-0000-7000-8000-00000000a001',
					description: 'Ιατρική επίσκεψη',
					measurementUnit: 'piece',
					type: 'service',
					vatRate: 0,
					vatExemption: 7,
					totalAmountInCents: 6000,
					maxSellingPriceInCents: null,
					maxSellingQuantity: null,
					archivedAt: null
				});
			}
			// Screen 121 (card w62-w2): an office's devices — one with Viva — and no WebECR terminal.
			if (path === '/erp-financial-settings/office/card-terminals') {
				return ok({
					officeId: url.searchParams.get('officeId'),
					stations: [
						{
							id: '0199c000-0000-7000-8000-0000000000a2',
							name: 'Sunmi V3H',
							platform: 'android',
							providers: ['viva', 'worldline', 'nexi', 'nbg', 'epay'],
							card: { provider: 'viva', tid: '16004521' },
							cardWorks: true,
							stopsIris: false
						}
					],
					iris: { provider: 'viva', configured: true, options: ['viva'] },
					worldline: { required: false, missing: false, account: null }
				});
			}
			if (path === '/erp-financial-settings/doctor/webecr-terminals') return ok([]);
			// Screen 124 (card w63-w1): an office's devices — none yet.
			if (path === '/erp-print-station/office/stations' && method === 'GET') return ok([]);
			// Screen 127 (card w63-w4): no print settings yet, no colour template, the roll's picture.
			if (path === '/erp-financial-settings/office/print-settings' && method === 'GET') {
				return ok(null);
			}
			if (path === '/erp-print-station/templates') return ok([]);
			// Widened by D-W63-50 (card w63-w5, screen 128): the page's one read says who sends the SMS and the units left.
			if (path === '/erp-print-station/doctor/delivery-preferences' && method === 'GET') {
				return ok({
					id: null,
					enabledDeliveryMethods: ['PRINT', 'SMS'],
					defaultColorPrintTemplateId: '55555555-5555-4555-8555-555555555555',
					createdAt: null,
					updatedAt: null,
					receiptSms: { sender: 'PLATFORM', unitsLeft: 240 }
				});
			}
			if (path === '/erp-print-station/office/receipt-preview') {
				return new Response(new Uint8Array([137, 80, 78, 71]), {
					status: 200,
					headers: { 'Content-Type': 'image/png' }
				});
			}
			// Screen 120 (card w62-w1): an office's menu with `configured`, from its bundle — cash alone.
			if (path === '/erp-financial-settings/bundle') {
				return ok({
					doctor: { esp: null, gsis: null, worldlineDoctor: null },
					office: {
						paymentMethods: [
							{ method: 'cash', provider: null, priority: 1, enabled: true, configured: true },
							{ method: 'deposit', provider: null, priority: -1, enabled: true, configured: true }
						],
						webEcrTerminals: []
					},
					health: null,
					account: { blocked: false }
				});
			}
			if (path === '/erp-issuer/headquarters') {
				const seat = branches.find((entry) => (entry as { isHq: boolean }).isHq) ?? null;
				return ok({ headquarters: seat, waiting: false, candidates: [] });
			}
			if (path === `/doctor/profile/offices/${SAMPLE_OFFICE_B}`) {
				return ok(sampleOfficeDetail({ id: SAMPLE_OFFICE_B, phone: '+302108231177' }));
			}
			if (path === '/doctor/profile/offices') return ok(sampleOffices());
			if (path === `/doctor/profile/offices/${SAMPLE_OFFICE_A}`) {
				return ok(sampleOfficeDetail({ phone: '+302106924410' }));
			}
			return new Response('{}', { status: 404 });
		})
	);
});

afterEach(() => {
	vi.unstubAllGlobals();
	(page as { url: typeof page.url }).url = new URL('http://localhost/');
});

function draw(
	kind: DoctorStandingKind = 'doctor',
	section: 'business' | null = 'business',
	tillStatus: 'ACTIVE' | 'EXPIRED' = 'ACTIVE'
) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	const standing = new DoctorStanding({
		facts: () => ({
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: { firstName: 'Ελένη', lastName: 'Παππά', specialtyName: 'Καρδιολόγος' },
			till: {
				status: tillStatus,
				endsAt: tillStatus === 'ACTIVE' ? '2027-01-01T00:00:00.000Z' : '2026-11-17T00:00:00.000Z'
			}
		}),
		switchTo: vi.fn(async () => true)
	});
	render(Harness, { props: { client, standing, data: { address: { section } } } });
	return { client };
}

/** «Έδρα και ιατρεία» at the address the route read (D-W61-39 / 3E). */
function drawAt(
	address: DoctorTillSettingsAddress,
	kind: DoctorStandingKind = 'doctor',
	tillStatus: 'ACTIVE' | 'EXPIRED' = 'ACTIVE'
) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	const standing = new DoctorStanding({
		facts: () => ({
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: { firstName: 'Ελένη', lastName: 'Παππά', specialtyName: 'Καρδιολόγος' },
			till: { status: tillStatus, endsAt: '2027-01-01T00:00:00.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	render(Harness, { props: { client, standing, data: { address } } });
	return { client };
}

const field = (id: string) => screen.getByTestId(`till-business-${id}`) as HTMLInputElement;
const officeReads = () => calls.filter((call) => call.path.startsWith('/doctor/profile/offices'));

describe('the screen of «Ρυθμίσεις ταμείου» (wave 6.1 · screens 98 / 99)', () => {
	it('🔴 U-250.2 · D-W61-2J: the first time of both licences — the card’s name and specialty, the MAIN office’s phone as the sign-in shows it; the section’s «‹» to the list', async () => {
		draw();
		await screen.findByTestId('till-business');
		expect(field('name').value).toBe('Ελένη Παππά');
		expect(field('activity').value).toBe('Καρδιολόγος');
		await waitFor(() => expect(field('phone').value).toBe('210 692 4410'));
		expect(screen.getByTestId('till-business-back')).toHaveAttribute(
			'href',
			'/doctor/till-settings'
		);
		expect(officeReads().map((call) => call.path)).toEqual([
			'/doctor/profile/offices',
			`/doctor/profile/offices/${SAMPLE_OFFICE_A}`
		]);
	});

	it('🔴 U-250.2 (negative): an issuer already there — its own values, and the doctor’s offices are not read', async () => {
		issuer = {
			id: '0199c000-0000-7000-8000-000000000099',
			businessName: 'Ιατρείο Παππά ΙΚΕ',
			taxNumber: '800000014',
			jobTitle: 'Καρδιολόγος',
			vatCategory: 'reduced',
			telephoneNumber: null,
			others: null,
			createdAt: '2026-11-27T18:00:00.000Z',
			updatedAt: '2026-11-27T18:00:00.000Z'
		};
		draw();
		await screen.findByTestId('till-business');
		expect(field('name').value).toBe('Ιατρείο Παππά ΙΚΕ');
		expect(field('phone').value).toBe('');
		expect(officeReads()).toEqual([]);
	});

	it('🔴 U-250.3: the till’s licence alone — nothing from the profile, his offices never read', async () => {
		draw('payments');
		await screen.findByTestId('till-business');
		for (const id of ['name', 'activity', 'phone']) expect(field(id).value, id).toBe('');
		expect(screen.queryByTestId('till-business-from-profile')).toBeNull();
		expect(officeReads()).toEqual([]);
	});

	it('D-W61-2O (negative): an ended licence with nothing stored — the profile is not shown as if it were saved', async () => {
		draw('doctor', 'business', 'EXPIRED');
		await screen.findByTestId('till-business');
		for (const id of ['tax-number', 'name', 'activity', 'phone']) {
			expect(field(id).value, id).toBe('');
		}
		expect(screen.queryByTestId('till-business-from-profile')).toBeNull();
		expect(screen.queryByTestId('till-business-save')).toBeNull();
	});

	it('🔴 D-W61-2H: the list’s addresses are the doctor’s — «‹» to «Μενού», the row to its section', async () => {
		(page as { url: typeof page.url }).url = new URL('http://localhost/doctor/till-settings');
		draw('doctor', null);
		expect(screen.getByTestId('till-settings-back')).toHaveAttribute('href', '/doctor/menu');
		expect(screen.getByTestId('till-settings-business')).toHaveAttribute(
			'href',
			'/doctor/till-settings/business'
		);
	});

	it('🔴 D-W61-2J: a write of the till makes the doctor’s readiness old («Σήμερα», «Ρυθμίσεις κρατήσεων»)', async () => {
		const user = userEvent.setup();
		const { client } = draw();
		const invalidate = vi.spyOn(client, 'invalidateQueries');
		await screen.findByTestId('till-business');
		await user.type(field('tax-number'), '800000026');
		await user.click(screen.getByTestId('till-business-save'));
		await waitFor(() =>
			expect(invalidate).toHaveBeenCalledWith({ queryKey: doctorDashboardQueryKeys.readiness() })
		);
		expect(invalidate).toHaveBeenCalledWith({ queryKey: ['till', 'readiness'] });
	});
});

describe('the screen of «Έδρα και ιατρεία» (wave 6.1 · screen 100, D-W61-38 … 3F)', () => {
	const OFFICES = { section: 'offices', officeId: null, step: null } as const;

	beforeEach(() => {
		issuer = {
			id: '0199c000-0000-7000-8000-000000000099',
			businessName: 'Ελένη Παππά',
			taxNumber: '800000014',
			jobTitle: 'Καρδιολόγος',
			vatCategory: 'standard',
			telephoneNumber: null,
			others: null,
			createdAt: '2026-11-27T18:00:00.000Z',
			updatedAt: '2026-11-27T18:00:00.000Z'
		};
	});

	it('🔴 D-W61-38 / 39: screen 86’s OWN card — its photo, its line, «Έδρα» in «Κύριο»’s place, the till’s line in the week’s (pink without a till), each to its page under the till’s address', async () => {
		branches = [branchRow(SAMPLE_OFFICE_A, 0)];
		(page as { url: typeof page.url }).url = new URL(
			'http://localhost/doctor/till-settings/offices'
		);
		drawAt(OFFICES);
		const seat = await screen.findByTestId(`till-offices-office-${SAMPLE_OFFICE_A}`);
		const other = screen.getByTestId(`till-offices-office-${SAMPLE_OFFICE_B}`);
		expect(seat.querySelector('[data-slot="doctor-office-card"]')).toHaveAttribute(
			'href',
			`/doctor/till-settings/offices/${SAMPLE_OFFICE_A}`
		);
		expect(seat.querySelector('img')).toHaveAttribute(
			'src',
			'https://media.example.test/offices/a1-sm.jpg'
		);
		expect(seat.querySelector('[data-slot="doctor-office-title"]')).toHaveTextContent(
			'Λεωφ. Κηφισίας 120'
		);
		expect(seat.querySelector('[data-slot="doctor-office-primary"]')).toHaveTextContent('Έδρα');
		expect(seat).not.toHaveTextContent('Κύριο');
		expect(seat.querySelector('[data-slot="doctor-office-detail"]')).toHaveTextContent(
			'Δ.Ο.Υ. ΚΕ.ΦΟ.Δ.Ε. Αττικής · Εγκατάσταση 0'
		);
		expect(seat.querySelector('[data-slot="doctor-office-hours"]')).toBeNull();
		expect(other.querySelector('[data-slot="doctor-office-primary"]')).toBeNull();
		const line = other.querySelector('[data-slot="doctor-office-detail"]');
		expect(line).toHaveTextContent('Χωρίς ταμείο: δεν κόβετε αποδείξεις εδώ');
		expect(line).toHaveClass('text-accent');
		expect(screen.getByTestId('till-offices-back')).toHaveAttribute(
			'href',
			'/doctor/till-settings'
		);
	});

	it('🔴 D-W61-3B: an office without a till — its own phone, as the sign-in shows a number, into «Προσθήκη ταμείου»; the other office’s never read', async () => {
		branches = [branchRow(SAMPLE_OFFICE_A, 0)];
		drawAt({ section: 'offices', officeId: SAMPLE_OFFICE_B, step: null });
		await screen.findByTestId('till-office');
		await waitFor(() =>
			expect((screen.getByTestId('till-office-phone') as HTMLInputElement).value).toBe(
				'210 823 1177'
			)
		);
		expect((screen.getByTestId('till-office-number') as HTMLInputElement).value).toBe('1');
		expect(calls.some((call) => call.path === `/doctor/profile/offices/${SAMPLE_OFFICE_A}`)).toBe(
			false
		);
	});

	it('🔴 D-W61-3B (negative): an office with a till keeps its own — its phone is not read; nor with an ended licence (D-W61-2O)', async () => {
		branches = [branchRow(SAMPLE_OFFICE_A, 0), branchRow(SAMPLE_OFFICE_B, 1)];
		drawAt({ section: 'offices', officeId: SAMPLE_OFFICE_B, step: null });
		await screen.findByTestId('till-office');
		await new Promise((done) => setTimeout(done, 0));
		expect(calls.some((call) => call.path === `/doctor/profile/offices/${SAMPLE_OFFICE_B}`)).toBe(
			false
		);
	});

	it('🔴 D-W61-4E (screen 101): «Σύνδεση με τον πάροχο» at its address — its rows and its button lead to the forms’ own addresses, «‹» to the list', async () => {
		drawAt({ section: 'provider', form: null });
		await screen.findByTestId('till-provider');
		await waitFor(() =>
			expect(screen.getByTestId('till-provider-connect')).toHaveAttribute(
				'href',
				'/doctor/till-settings/provider/connection'
			)
		);
		expect(
			within(screen.getByTestId('till-provider-registry-row')).getByRole('link')
		).toHaveAttribute('href', '/doctor/till-settings/provider/registry');
		expect(screen.getByTestId('till-provider-back')).toHaveAttribute(
			'href',
			'/doctor/till-settings'
		);
	});

	it('🔴 D-W61-4E: a form at its own address — «‹» to the page of the provider’s state', async () => {
		drawAt({ section: 'provider', form: 'registry' });
		await screen.findByTestId('till-registry');
		expect(screen.getByTestId('till-registry-back')).toHaveAttribute(
			'href',
			'/doctor/till-settings/provider'
		);
	});

	it('🔴 D-W61-4K: in «Στοιχεία επιχείρησης», «Προσθήκη κωδικών» leads to the registry’s form under the till’s address', async () => {
		draw('payments');
		await screen.findByTestId('till-business');
		expect(await screen.findByTestId('till-business-lookup-add')).toHaveAttribute(
			'href',
			'/doctor/till-settings/provider/registry'
		);
	});

	it('🔴 D-W61-3E · U-248.3: the till’s licence alone — «Νέο ιατρείο» opens screen 86’s first step under the till’s address, «Άκυρο» back to «Έδρα και ιατρεία»', async () => {
		(page as { url: typeof page.url }).url = new URL(
			'http://localhost/doctor/till-settings/offices/new'
		);
		drawAt({ section: 'offices', officeId: null, step: 'find' }, 'payments');
		const find = await screen.findByTestId('doctor-new-office-find');
		expect(within(find).getByRole('link', { name: 'Πίσω' })).toHaveAttribute(
			'href',
			'/doctor/till-settings/offices'
		);
		expect(screen.queryByTestId('till-offices')).toBeNull();
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 D-W61-3E (negative): a doctor with «Ρυθμίσεις ιατρείου», or an ended licence, on such an address — «Έδρα και ιατρεία» in its place', async () => {
		drawAt({ section: 'offices', officeId: null, step: 'find' }, 'doctor');
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings/offices', {
				replace: true
			})
		);
		expect(screen.queryByTestId('doctor-new-office-find')).toBeNull();
	});

	it('🔴 D-W61-3E (negative): an ended licence of the till alone — no step of an address either', async () => {
		drawAt(
			{ section: 'offices', officeId: SAMPLE_OFFICE_A, step: 'confirm' },
			'payments',
			'EXPIRED'
		);
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings/offices', {
				replace: true
			})
		);
		expect(screen.queryByTestId('doctor-new-office-confirm')).toBeNull();
	});
});

describe('the screen of «Σειρές παραστατικών» (wave 6.1 · screen 102, D-W61-59, D-W61-5A)', () => {
	/** One series of an office (made up), the receipt of services that opens «Νέα απόδειξη». */
	const apy = (id: string, code: string) => ({
		id,
		financialBranchId: SAMPLE_OFFICE_A,
		series: code,
		abbreviation: code,
		description: 'Απόδειξη παροχής υπηρεσιών',
		startNumber: 1,
		myDataType: '11.2',
		type: 'retail-sale',
		isCredit: false,
		isSale: true,
		isRetail: true,
		isInvoice: false,
		isCorrelated: false,
		isTaxFee: false,
		createdAt: '2026-11-01T10:00:00.000Z',
		updatedAt: '2026-11-01T10:00:00.000Z',
		isDefault: true,
		isStart: true,
		nextNumber: 7,
		busy: false,
		archivedAt: null,
		lastDocument: null
	});

	beforeEach(() => {
		// Not the first time (the profile's values are not read for «Στοιχεία επιχείρησης»).
		issuer = {
			id: '0199c000-0000-7000-8000-000000000099',
			businessName: 'Ελένη Παππά',
			taxNumber: '800000026',
			jobTitle: 'Καρδιολόγος',
			vatCategory: 'standard',
			telephoneNumber: null,
			others: null,
			registryTaxOffice: null,
			createdAt: '2026-11-27T18:00:00.000Z',
			updatedAt: '2026-11-27T18:00:00.000Z'
		};
		branches = [branchRow(SAMPLE_OFFICE_A, 0), branchRow(SAMPLE_OFFICE_B, 1)];
		seriesOf = {
			[SAMPLE_OFFICE_A]: [apy('0199c000-0000-7000-8000-000000000501', 'ΑΠΥ-Α')],
			[SAMPLE_OFFICE_B]: [apy('0199c000-0000-7000-8000-000000000502', 'ΑΠΥ-Β')]
		};
	});

	it('🔴 D-W61-59: the office its search names is the one shown — the doctor’s offices (screen 86’s read, once) in the box; another is the section’s address with it, in place of this one', async () => {
		(page as { url: typeof page.url }).url = new URL(
			`http://localhost/doctor/till-settings/series?office=${SAMPLE_OFFICE_B}`
		);
		drawAt({ section: 'series', page: null });
		const section = await screen.findByTestId('till-series');
		await waitFor(() => expect(section).toHaveAttribute('data-office', SAMPLE_OFFICE_B));
		await waitFor(() =>
			expect(screen.getByTestId('till-series-office')).toHaveTextContent('Πατησίων 45')
		);
		await waitFor(() => expect(screen.getByTestId('till-series-start')).toHaveTextContent('ΑΠΥ-Β'));
		expect(screen.getByTestId('till-series-back')).toHaveAttribute('href', '/doctor/till-settings');
		expect(officeReads().map((call) => call.path)).toEqual(['/doctor/profile/offices']);
		await userEvent.setup({ delay: null }).click(screen.getByTestId('till-series-office'));
		const dialog = await screen.findByTestId('till-series-offices');
		await userEvent.setup({ delay: null }).click(within(dialog).getAllByRole('radio')[0]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(
			`/doctor/till-settings/series?office=${SAMPLE_OFFICE_A}`,
			{ replace: true, reset: false }
		);
	});

	it('🔴 D-W61-69 · D-W61-6A: the rows open their page, «Νέα σειρά» for the office shown — each address the doctor’s paths make, the office in the search', async () => {
		(page as { url: typeof page.url }).url = new URL(
			`http://localhost/doctor/till-settings/series?office=${SAMPLE_OFFICE_B}`
		);
		drawAt({ section: 'series', page: null });
		await waitFor(() => expect(screen.getByTestId('till-series-new')).toBeInTheDocument());
		expect(screen.getByTestId('till-series-new')).toHaveAttribute(
			'href',
			`/doctor/till-settings/series/new?office=${SAMPLE_OFFICE_B}`
		);
		expect(
			within(screen.getByTestId('till-series-row-0199c000-0000-7000-8000-000000000502')).getByRole(
				'link'
			)
		).toHaveAttribute('href', '/doctor/till-settings/series/0199c000-0000-7000-8000-000000000502');
	});

	it('🔴 D-W61-69: «Νέα σειρά» for the office its search names; one series with its office’s street and its «‹» to that office’s list', async () => {
		(page as { url: typeof page.url }).url = new URL(
			`http://localhost/doctor/till-settings/series/new?office=${SAMPLE_OFFICE_B}`
		);
		drawAt({ section: 'series', page: { kind: 'new' } });
		await waitFor(() =>
			expect(screen.getByTestId('till-series-create')).toHaveTextContent(
				'Για το ιατρείο Πατησίων 45.'
			)
		);
		await waitFor(() =>
			expect((screen.getByTestId('till-series-name') as HTMLInputElement).value).toBe('ΑΠΥ-Γ')
		);
		cleanup();
		(page as { url: typeof page.url }).url = new URL(
			'http://localhost/doctor/till-settings/series/0199c000-0000-7000-8000-000000000501'
		);
		drawAt({
			section: 'series',
			page: { kind: 'series', seriesId: '0199c000-0000-7000-8000-000000000501', tax: null }
		});
		await waitFor(() =>
			expect(screen.getByTestId('till-series-detail')).toHaveTextContent(
				'Απόδειξη παροχής υπηρεσιών · Λεωφ. Κηφισίας 120'
			)
		);
		expect(screen.getByTestId('till-series-detail-back')).toHaveAttribute(
			'href',
			`/doctor/till-settings/series?office=${SAMPLE_OFFICE_A}`
		);
	});

	it('🔴 D-W61-6H · D-W61-6A (negative): with an ended licence «Νέα σειρά»’s address goes back to the section, with the office it named', async () => {
		(page as { url: typeof page.url }).url = new URL(
			`http://localhost/doctor/till-settings/series/new?office=${SAMPLE_OFFICE_B}`
		);
		drawAt({ section: 'series', page: { kind: 'new' } }, 'doctor', 'EXPIRED');
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(
				`/doctor/till-settings/series?office=${SAMPLE_OFFICE_B}`,
				{ replace: true }
			)
		);
		expect(screen.queryByTestId('till-series-create')).toBeNull();
	});

	it('(negative) U-65.6 · D-W61-59: a search that names no office of the doctor’s — none, another’s, a word, two — the seat', async () => {
		for (const search of [
			'',
			'?office=0199c000-0000-7000-8000-000000000999',
			'?office=%3Cscript%3E',
			`?office=${SAMPLE_OFFICE_B}&office=${SAMPLE_OFFICE_B}`
		]) {
			(page as { url: typeof page.url }).url = new URL(
				`http://localhost/doctor/till-settings/series${search}`
			);
			drawAt({ section: 'series', page: null });
			const section = await screen.findByTestId('till-series');
			await waitFor(() => expect(section).toHaveAttribute('data-office', SAMPLE_OFFICE_A), {
				timeout: 2000
			});
			cleanup();
		}
	});
});

describe('the screen of «Είδη και τιμές» (wave 6.1 · screen 104, D-W61-78)', () => {
	beforeEach(() => {
		// Not the first time (the profile's values are not read for «Στοιχεία επιχείρησης»).
		issuer = {
			id: '0199c000-0000-7000-8000-000000000099',
			businessName: 'Ελένη Παππά',
			taxNumber: '800000026',
			jobTitle: 'Καρδιολόγος',
			vatCategory: 'standard',
			telephoneNumber: null,
			others: null,
			registryTaxOffice: null,
			createdAt: '2026-11-27T18:00:00.000Z',
			updatedAt: '2026-11-27T18:00:00.000Z'
		};
	});

	// Widened by D-W61-87 (card w61-w8): the section's address names no page under it (`page: null`).
	it('🔴 D-W61-78: «Είδη και τιμές» at its address — «‹» to the list, the doctor’s items read; the items are not an office’s, so nothing of his offices is read', async () => {
		(page as { url: typeof page.url }).url = new URL('http://localhost/doctor/till-settings/items');
		drawAt({ section: 'items', page: null });
		const section = await screen.findByTestId('till-items');
		await waitFor(() => expect(section).toHaveAttribute('data-view', 'list'));
		expect(screen.getByTestId('till-items-back')).toHaveAttribute('href', '/doctor/till-settings');
		expect(section).toHaveTextContent('Ιατρική επίσκεψη');
		expect(officeReads()).toEqual([]);
		expect(calls.some((call) => call.path === '/erp-issuer/branches')).toBe(false);
	});

	it('🔴 D-W61-7E: the till’s licence alone — the same address, nothing of the profile asked', async () => {
		(page as { url: typeof page.url }).url = new URL('http://localhost/doctor/till-settings/items');
		drawAt({ section: 'items', page: null }, 'payments');
		const section = await screen.findByTestId('till-items');
		await waitFor(() => expect(section).toHaveAttribute('data-view', 'list'));
		expect(section).toHaveAttribute('data-till-only', 'true');
		expect(calls.some((call) => call.path === '/erp-item/items/services-without-item')).toBe(false);
		expect(officeReads()).toEqual([]);
	});
});

describe('the screen of «Το είδος» (wave 6.1 · screen 105, D-W61-87)', () => {
	const ITEM = '0199a0d0-0000-7000-8000-00000000a001';
	beforeEach(() => {
		// Not the first time (the profile's values are not read for «Στοιχεία επιχείρησης»).
		issuer = {
			id: '0199c000-0000-7000-8000-000000000099',
			businessName: 'Ελένη Παππά',
			taxNumber: '800000026',
			jobTitle: 'Καρδιολόγος',
			vatCategory: 'standard',
			telephoneNumber: null,
			others: null,
			registryTaxOffice: null,
			createdAt: '2026-11-27T18:00:00.000Z',
			updatedAt: '2026-11-27T18:00:00.000Z'
		};
	});

	it('🔴 D-W61-87 · D-W61-88: the rows of «Είδη και τιμές» and its «Νέο είδος» lead to the item’s pages, resolved in the page’s language', async () => {
		(page as { url: typeof page.url }).url = new URL('http://localhost/doctor/till-settings/items');
		drawAt({ section: 'items', page: null });
		const section = await screen.findByTestId('till-items');
		await waitFor(() => expect(section).toHaveAttribute('data-view', 'list'));
		expect(screen.getByTestId(`till-items-row-${ITEM}`).querySelector('a')).toHaveAttribute(
			'href',
			`/doctor/till-settings/items/${ITEM}`
		);
		expect(screen.getByTestId('till-items-new')).toHaveAttribute(
			'href',
			'/doctor/till-settings/items/new'
		);
	});

	it('🔴 D-W61-87: `items/<id>` — the item’s page, its «‹» to the section; `items/new` — «Νέο είδος»; nothing of the offices read', async () => {
		(page as { url: typeof page.url }).url = new URL(
			`http://localhost/doctor/till-settings/items/${ITEM}`
		);
		drawAt({ section: 'items', page: { kind: 'item', itemId: ITEM } });
		await waitFor(() => expect(screen.getByTestId('till-item-fields')).toBeInTheDocument());
		expect(screen.getByTestId('till-item-back')).toHaveAttribute(
			'href',
			'/doctor/till-settings/items'
		);
		expect(
			within(screen.getByTestId('till-item')).getByRole('heading', { level: 2 })
		).toHaveTextContent('Ιατρική επίσκεψη');
		expect(calls.some((call) => call.path === `/erp-item/items/${ITEM}`)).toBe(true);
		expect(officeReads()).toEqual([]);
		cleanup();
		(page as { url: typeof page.url }).url = new URL(
			'http://localhost/doctor/till-settings/items/new'
		);
		drawAt({ section: 'items', page: { kind: 'new' } });
		await waitFor(() => expect(screen.getByTestId('till-item-fields')).toBeInTheDocument());
		expect(
			within(screen.getByTestId('till-item')).getByRole('heading', { level: 2 })
		).toHaveTextContent('Νέο είδος');
	});

	it('🔴 D-W61-93: «Από τις υπηρεσίες μου» beside «Νέο είδος» leads to its page, and a profile without services to «Υπηρεσίες και τιμές» (screen 83) — resolved in the page’s language; nothing of the offices read', async () => {
		(page as { url: typeof page.url }).url = new URL('http://localhost/doctor/till-settings/items');
		drawAt({ section: 'items', page: null });
		const section = await screen.findByTestId('till-items');
		await waitFor(() => expect(section).toHaveAttribute('data-view', 'list'));
		expect(screen.getByTestId('till-items-from-services')).toHaveAttribute(
			'href',
			'/doctor/till-settings/items/from-services'
		);
		cleanup();
		(page as { url: typeof page.url }).url = new URL(
			'http://localhost/en/doctor/till-settings/items/from-services'
		);
		drawAt({ section: 'items', page: { kind: 'from-services' } });
		expect(await screen.findByTestId('till-from-services-profile')).toHaveAttribute(
			'href',
			'/en/doctor/profile/services'
		);
		expect(screen.getByTestId('till-from-services-back')).toHaveAttribute(
			'href',
			'/en/doctor/till-settings/items'
		);
		expect(calls.some((call) => call.path === '/erp-item/items/profile-services')).toBe(true);
		expect(officeReads()).toEqual([]);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it.each([
		['the till’s licence alone', 'payments', 'ACTIVE'],
		['an ended licence', 'doctor', 'EXPIRED']
	] as const)(
		'🔴 D-W61-93 (negative): for %s «Από τις υπηρεσίες μου»’s address goes back to the section, its page never drawn nor read',
		async (_who, kind, till) => {
			(page as { url: typeof page.url }).url = new URL(
				'http://localhost/doctor/till-settings/items/from-services'
			);
			drawAt({ section: 'items', page: { kind: 'from-services' } }, kind, till);
			await waitFor(() =>
				expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings/items', {
					replace: true
				})
			);
			expect(screen.queryByTestId('till-from-services')).toBeNull();
			expect(calls.some((call) => call.path === '/erp-item/items/profile-services')).toBe(false);
		}
	);

	it('🔴 D-W61-8B · D-W61-88 (negative): with an ended licence «Νέο είδος»’s address goes back to the section', async () => {
		(page as { url: typeof page.url }).url = new URL(
			'http://localhost/doctor/till-settings/items/new'
		);
		drawAt({ section: 'items', page: { kind: 'new' } }, 'doctor', 'EXPIRED');
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings/items', {
				replace: true
			})
		);
		expect(screen.queryByTestId('till-item')).toBeNull();
	});
});

describe('the screen of «Τρόποι πληρωμής» (wave 6.2 · screen 120, D-W62-14)', () => {
	const bundleReads = () => calls.filter((call) => call.path === '/erp-financial-settings/bundle');

	beforeEach(() => {
		issuer = {
			id: '0199c000-0000-7000-8000-000000000099',
			businessName: 'Ελένη Παππά',
			taxNumber: '800000026',
			jobTitle: 'Καρδιολόγος',
			vatCategory: 'standard',
			telephoneNumber: null,
			others: null,
			registryTaxOffice: null,
			createdAt: '2026-11-27T18:00:00.000Z',
			updatedAt: '2026-11-27T18:00:00.000Z'
		};
		branches = [branchRow(SAMPLE_OFFICE_A, 0), branchRow(SAMPLE_OFFICE_B, 1)];
	});

	it('🔴 D-W62-14: the office its search names is the one shown — the doctor’s offices (screen 86’s read, once) in the box, its menu from its bundle; another is the section’s address with it, in place of this one; «‹» to the list', async () => {
		(page as { url: typeof page.url }).url = new URL(
			`http://localhost/doctor/till-settings/pay?office=${SAMPLE_OFFICE_B}`
		);
		drawAt({ section: 'pay' });
		const body = await screen.findByTestId('till-pay-methods-body');
		await waitFor(() => expect(body).toHaveAttribute('data-office', SAMPLE_OFFICE_B));
		expect(screen.getByTestId('till-pay-methods-office')).toHaveTextContent('Πατησίων 45');
		expect(screen.getByTestId('till-pay-methods-back')).toHaveAttribute(
			'href',
			'/doctor/till-settings'
		);
		expect(officeReads().map((call) => call.path)).toEqual(['/doctor/profile/offices']);
		expect(bundleReads().length).toBeGreaterThan(0);
		await userEvent.setup({ delay: null }).click(screen.getByTestId('till-pay-methods-office'));
		const dialog = await screen.findByTestId('till-pay-methods-offices');
		await userEvent.setup({ delay: null }).click(within(dialog).getAllByRole('radio')[0]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(
			`/doctor/till-settings/pay?office=${SAMPLE_OFFICE_A}`,
			{ replace: true, reset: false }
		);
	});

	it('(negative) U-65.6 · D-W62-14: a search that names no office of the doctor’s — none, another’s, markup, two — the seat', async () => {
		for (const search of [
			'',
			'?office=0199c000-0000-7000-8000-000000000999',
			'?office=%3Cscript%3E',
			`?office=${SAMPLE_OFFICE_B}&office=${SAMPLE_OFFICE_B}`
		]) {
			(page as { url: typeof page.url }).url = new URL(
				`http://localhost/doctor/till-settings/pay${search}`
			);
			drawAt({ section: 'pay' });
			const body = await screen.findByTestId('till-pay-methods-body', {}, { timeout: 2000 });
			await waitFor(() => expect(body).toHaveAttribute('data-office', SAMPLE_OFFICE_A), {
				timeout: 2000
			});
			cleanup();
		}
	});

	it('🔴 D-W62-14: the till’s licence alone — the same page, his offices read for the box, nothing of the profile', async () => {
		(page as { url: typeof page.url }).url = new URL('http://localhost/doctor/till-settings/pay');
		drawAt({ section: 'pay' }, 'payments');
		const body = await screen.findByTestId('till-pay-methods-body');
		await waitFor(() => expect(body).toHaveAttribute('data-office', SAMPLE_OFFICE_A));
		expect(calls.some((call) => call.path === '/erp-issuer/issuer')).toBe(false);
	});
});

describe('the screen of «Τερματικά καρτών» (wave 6.2 · screen 121, D-W62-2D)', () => {
	const terminalReads = () =>
		calls.filter((call) => call.path === '/erp-financial-settings/office/card-terminals');

	beforeEach(() => {
		// Not the first time: «Στοιχεία επιχείρησης» are there, so nothing of the profile is read for them.
		issuer = {
			id: '0199c000-0000-7000-8000-000000000099',
			businessName: 'Ελένη Παππά',
			taxNumber: '800000026',
			jobTitle: 'Καρδιολόγος',
			vatCategory: 'standard',
			telephoneNumber: null,
			others: null,
			registryTaxOffice: null,
			createdAt: '2026-11-27T18:00:00.000Z',
			updatedAt: '2026-11-27T18:00:00.000Z'
		};
		branches = [branchRow(SAMPLE_OFFICE_A, 0), branchRow(SAMPLE_OFFICE_B, 1)];
	});

	it('🔴 D-W62-2D: the office its search names is the one shown — the doctor’s offices (screen 86’s read, once) in the box, its devices from 121’s read; another is the section’s address with it; «‹» to the list; «Τρόποι πληρωμής» with the same office', async () => {
		(page as { url: typeof page.url }).url = new URL(
			`http://localhost/doctor/till-settings/terminals?office=${SAMPLE_OFFICE_B}`
		);
		// Widened by D-W62-38 (card w62-w3): 121's address names no WebECR page under it (`page: null`).
		drawAt({ section: 'terminals', page: null });
		const body = await screen.findByTestId('till-terminals-body', {}, { timeout: 2000 });
		await waitFor(() => expect(body).toHaveAttribute('data-office', SAMPLE_OFFICE_B));
		expect(screen.getByTestId('till-terminals-office')).toHaveTextContent('Πατησίων 45');
		expect(screen.getByTestId('till-terminals-back')).toHaveAttribute(
			'href',
			'/doctor/till-settings'
		);
		expect(screen.getByTestId('till-terminals-pay')).toHaveAttribute(
			'href',
			`/doctor/till-settings/pay?office=${SAMPLE_OFFICE_B}`
		);
		expect(officeReads().map((call) => call.path)).toEqual(['/doctor/profile/offices']);
		expect(terminalReads()).toHaveLength(1);
		await userEvent.setup({ delay: null }).click(screen.getByTestId('till-terminals-office'));
		const dialog = await screen.findByTestId('till-terminals-offices');
		await userEvent.setup({ delay: null }).click(within(dialog).getAllByRole('radio')[0]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(
			`/doctor/till-settings/terminals?office=${SAMPLE_OFFICE_A}`,
			{ replace: true, reset: false }
		);
	});

	it('(negative) U-65.6 · D-W62-2D: a search that names no office of the doctor’s — none, another’s, markup, two — the seat', async () => {
		for (const search of [
			'',
			'?office=0199c000-0000-7000-8000-000000000999',
			'?office=%3Cscript%3E',
			`?office=${SAMPLE_OFFICE_B}&office=${SAMPLE_OFFICE_B}`
		]) {
			(page as { url: typeof page.url }).url = new URL(
				`http://localhost/doctor/till-settings/terminals${search}`
			);
			drawAt({ section: 'terminals', page: null });
			const body = await screen.findByTestId('till-terminals-body', {}, { timeout: 2000 });
			await waitFor(() => expect(body).toHaveAttribute('data-office', SAMPLE_OFFICE_A), {
				timeout: 2000
			});
			cleanup();
		}
	});
});

describe('the screen of «Τερματικό WebECR» (wave 6.2 · screen 122, D-W62-38, D-W62-01)', () => {
	const TERMINAL = '0199c000-0000-7000-8000-0000000000e3';

	it('🔴 D-W62-38: the WebECR page the address names is the module’s — Step 1 for the office its search names (its «‹» to 121 of that office), a step of a terminal with its «‹» to the terminal’s page', async () => {
		(page as { url: typeof page.url }).url = new URL(
			`http://localhost/doctor/till-settings/terminals/webecr/new?office=${SAMPLE_OFFICE_B}`
		);
		drawAt({ section: 'terminals', page: { kind: 'new' } });
		expect(await screen.findByTestId('till-webecr-details-back')).toHaveAttribute(
			'href',
			`/doctor/till-settings/terminals?office=${SAMPLE_OFFICE_B}`
		);
		cleanup();
		(page as { url: typeof page.url }).url = new URL(
			`http://localhost/doctor/till-settings/terminals/webecr/${TERMINAL}/activate?office=${SAMPLE_OFFICE_B}`
		);
		drawAt({
			section: 'terminals',
			page: { kind: 'terminal', terminalId: TERMINAL, step: 'activate' }
		});
		expect(await screen.findByTestId('till-webecr-activate-back')).toHaveAttribute(
			'href',
			`/doctor/till-settings/terminals/webecr/${TERMINAL}?office=${SAMPLE_OFFICE_B}`
		);
	});

	it('🔴 D-W62-01 · D-W62-38 (negative): with an ended licence Step 1’s address goes back to 121, a step’s to its terminal’s page — each with the office it named', async () => {
		(page as { url: typeof page.url }).url = new URL(
			`http://localhost/doctor/till-settings/terminals/webecr/new?office=${SAMPLE_OFFICE_B}`
		);
		drawAt({ section: 'terminals', page: { kind: 'new' } }, 'doctor', 'EXPIRED');
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(
				`/doctor/till-settings/terminals?office=${SAMPLE_OFFICE_B}`,
				{ replace: true }
			)
		);
		expect(screen.queryByTestId('till-webecr-details')).toBeNull();
		cleanup();
		vi.mocked(goto).mockClear();
		for (const step of ['activate', 'correct'] as const) {
			(page as { url: typeof page.url }).url = new URL(
				`http://localhost/doctor/till-settings/terminals/webecr/${TERMINAL}/${step}?office=${SAMPLE_OFFICE_B}`
			);
			drawAt(
				{ section: 'terminals', page: { kind: 'terminal', terminalId: TERMINAL, step } },
				'doctor',
				'EXPIRED'
			);
			await waitFor(() =>
				expect(vi.mocked(goto), step).toHaveBeenCalledWith(
					`/doctor/till-settings/terminals/webecr/${TERMINAL}?office=${SAMPLE_OFFICE_B}`,
					{ replace: true }
				)
			);
			expect(screen.queryByTestId('till-webecr-activate')).toBeNull();
			expect(screen.queryByTestId('till-webecr-details')).toBeNull();
			cleanup();
			vi.mocked(goto).mockClear();
		}
	});
});

describe('the screen of «Συσκευές και εκτυπωτές» (wave 6.3 · screen 124, D-W63-11, card w63-w1)', () => {
	const deviceReads = () =>
		calls.filter((call) => call.path === '/erp-print-station/office/stations');

	beforeEach(() => {
		// Not the first time: «Στοιχεία επιχείρησης» are there, so nothing of the profile is read for them.
		issuer = {
			id: '0199c000-0000-7000-8000-000000000099',
			businessName: 'Ελένη Παππά',
			taxNumber: '800000026',
			jobTitle: 'Καρδιολόγος',
			vatCategory: 'standard',
			telephoneNumber: null,
			others: null,
			registryTaxOffice: null,
			createdAt: '2026-11-27T18:00:00.000Z',
			updatedAt: '2026-11-27T18:00:00.000Z'
		};
		branches = [branchRow(SAMPLE_OFFICE_A, 0), branchRow(SAMPLE_OFFICE_B, 1)];
	});

	it('🔴 D-W63-11: the office its search names is the one shown — the doctor’s offices (screen 86’s read, once) in the box, its devices from one read; another is the section’s address with it; «‹» to the list; nothing written on opening (D-W63-10)', async () => {
		(page as { url: typeof page.url }).url = new URL(
			`http://localhost/doctor/till-settings/devices?office=${SAMPLE_OFFICE_B}`
		);
		drawAt({ section: 'devices', stationId: null });
		const body = await screen.findByTestId('till-devices-body', {}, { timeout: 2000 });
		await waitFor(() => expect(body).toHaveAttribute('data-office', SAMPLE_OFFICE_B));
		expect(screen.getByTestId('till-devices-office')).toHaveTextContent('Πατησίων 45');
		expect(screen.getByTestId('till-devices-back')).toHaveAttribute(
			'href',
			'/doctor/till-settings'
		);
		expect(officeReads().map((call) => call.path)).toEqual(['/doctor/profile/offices']);
		expect(deviceReads()).toHaveLength(1);
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
		await userEvent.setup({ delay: null }).click(screen.getByTestId('till-devices-office'));
		const dialog = await screen.findByTestId('till-devices-offices');
		await userEvent.setup({ delay: null }).click(within(dialog).getAllByRole('radio')[0]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(
			`/doctor/till-settings/devices?office=${SAMPLE_OFFICE_A}`,
			{ replace: true, reset: false }
		);
	});

	it('🔴 D-W63-40 (card w63-w4, screen 127): «Εμφάνιση απόδειξης» — the office its search names is the one shown, the doctor’s offices (screen 86’s read, once) in the box; another is the section’s address with it; «‹» to the list; nothing written on opening', async () => {
		(page as { url: typeof page.url }).url = new URL(
			`http://localhost/doctor/till-settings/look?office=${SAMPLE_OFFICE_B}`
		);
		drawAt({ section: 'look' });
		const body = await screen.findByTestId('till-look-body', {}, { timeout: 2000 });
		await waitFor(() => expect(body).toHaveAttribute('data-office', SAMPLE_OFFICE_B));
		expect(screen.getByTestId('till-look-office')).toHaveTextContent('Πατησίων 45');
		expect(screen.getByTestId('till-look-back')).toHaveAttribute('href', '/doctor/till-settings');
		expect(officeReads().map((call) => call.path)).toEqual(['/doctor/profile/offices']);
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
		await userEvent.setup({ delay: null }).click(screen.getByTestId('till-look-office'));
		const dialog = await screen.findByTestId('till-look-offices');
		await userEvent.setup({ delay: null }).click(within(dialog).getAllByRole('radio')[0]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(
			`/doctor/till-settings/look?office=${SAMPLE_OFFICE_A}`,
			{ replace: true, reset: false }
		);
	});

	// Rewrites «… for the till’s licence alone the same row without one» by D-W64-7B (follow-up w64-w7b of screen 136): his
	// row is «Ειδοποιήσεις», a link to his 93 (D-W64-77).
	it('🔴 D-W63-58 · D-W63-57 · w64-w7b · D-W64-7B (card w63-w5, screen 128): «Αποστολή με email και SMS» — the doctor’s offices read once (the office of its preview), «‹» to the list, «Ειδοποιήσεις και SMS» a link to 93; for the till’s licence alone «Ειδοποιήσεις», a link to his 93; nothing written on opening', async () => {
		(page as { url: typeof page.url }).url = new URL(
			'http://localhost/doctor/till-settings/delivery'
		);
		drawAt({ section: 'delivery' });
		const body = await screen.findByTestId('till-delivery-body', {}, { timeout: 2000 });
		await waitFor(() => expect(body).toHaveAttribute('data-office', SAMPLE_OFFICE_A));
		expect(screen.getByTestId('till-delivery-back')).toHaveAttribute(
			'href',
			'/doctor/till-settings'
		);
		expect(screen.getByTestId('till-delivery-notifications')).toHaveAttribute(
			'href',
			'/doctor/practice-settings/notifications'
		);
		expect(officeReads().map((call) => call.path)).toEqual(['/doctor/profile/offices']);
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
		cleanup();
		drawAt({ section: 'delivery' }, 'payments');
		await screen.findByTestId('till-delivery-body', {}, { timeout: 2000 });
		const own = screen.getByTestId('till-delivery-notifications');
		expect(own).toHaveAttribute('href', '/doctor/practice-settings/notifications');
		expect(own).toHaveTextContent(/^\s*Ειδοποιήσεις\s*Υπόλοιπο: 240 SMS/u);
		expect(own).not.toHaveTextContent('Ειδοποιήσεις και SMS');
	});

	it('🔴 D-W63-25 (card w63-w2): a device’s address (`devices/<id>`) draws its page (125) with the office of its search; a device the office does not have ⇒ 124 of that office, in its place', async () => {
		const STATION = '0199c000-0000-7000-8000-0000000000a2';
		(page as { url: typeof page.url }).url = new URL(
			`http://localhost/doctor/till-settings/devices/${STATION}?office=${SAMPLE_OFFICE_B}`
		);
		drawAt({ section: 'devices', stationId: STATION });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(
				`/doctor/till-settings/devices?office=${SAMPLE_OFFICE_B}`,
				{ replace: true }
			)
		);
		expect(deviceReads()).toHaveLength(1);
		expect(screen.queryByTestId('till-devices-body')).toBeNull();
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
	});

	it('(negative) U-65.6 · D-W63-11: a search that names no office of the doctor’s — none, another’s, markup, two — the seat', async () => {
		for (const search of [
			'',
			'?office=0199c000-0000-7000-8000-000000000999',
			'?office=%3Cscript%3E',
			`?office=${SAMPLE_OFFICE_B}&office=${SAMPLE_OFFICE_B}`
		]) {
			(page as { url: typeof page.url }).url = new URL(
				`http://localhost/doctor/till-settings/devices${search}`
			);
			drawAt({ section: 'devices', stationId: null });
			const body = await screen.findByTestId('till-devices-body', {}, { timeout: 2000 });
			await waitFor(() => expect(body).toHaveAttribute('data-office', SAMPLE_OFFICE_A), {
				timeout: 2000
			});
			cleanup();
		}
	});
});
