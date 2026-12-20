import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import type { Component } from 'svelte';
import { page } from '$app/state';
import QueryHarness from '$shared/query/query.harness.svelte';
import { DoctorStanding, type DoctorTillLicence } from '$shared/state/doctor-standing';
import { readDoctorPatientsAddress } from '$modules/doctor-dashboard/lib/paths';
import Harness from './screen.harness.svelte';

/*
 * 🔴 D-W64-K1 · U-324 · D-W62-45 / 5D (wave 6.4, the check «τύποι»): the `/doctor/patients/**` screen composes the doctor's
 * patients for «Ο πελάτης» (screen 119) — the patient a business is, «Σύνδεση με ασθενή» — and it is HERE that the till's
 * licence alone is kept from reading any patient (the server answers him 403 since D-W64-K1). The server is stubbed at
 * `fetch`; a made-up business, synthetic ids.
 */

const id = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const TRADER = id(3);
const PATIENT = id(90);

/** A business's card as the contract writes it (`ErpTraderCardView`), linked to a patient from before. */
const CARD = {
	id: TRADER,
	patientId: PATIENT,
	name: 'Αθανάσιος Δήμου',
	taxNumberMasked: '•••••2290',
	country: 'GR',
	type: 'customer',
	vatCategory: 'standard',
	address: 'Λεωφ. Κηφισίας 12',
	jobTitle: 'Φυσικοθεραπευτής',
	postalCode: '11526',
	city: 'Αθήνα',
	taxOffice: 'ΔΟΥ ΦΑΕ Αθηνών',
	phoneNumber: '',
	emailMasked: null,
	isValidated: true,
	validationSource: 'GSIS',
	validatedAt: '2026-11-14T10:00:00.000Z',
	archivedAt: null,
	lastUsedAt: null,
	createdAt: '2026-03-02T10:00:00.000Z',
	updatedAt: '2026-03-02T10:00:00.000Z',
	invoices: {
		invoiceCount: 0,
		totalAmountInCents: 0,
		firstInvoiceAt: null,
		lastInvoiceAt: null,
		documentCount: 0,
		recent: []
	}
};

/** 🔴 D-W64-A6: 73's card of an account as the contract writes it — made up, no appointment. */
const PATIENT_CARD = {
	key: { kind: 'account', id: PATIENT },
	person: { kind: 'ACCOUNT', patientId: PATIENT, relativeId: null },
	hasAccount: true,
	firstName: 'Ιωάννα',
	lastName: 'Καρρά',
	phone: null,
	email: null,
	amka: null,
	afm: null,
	gender: null,
	relationship: null,
	bookedBy: null,
	visits: { count: 0, firstAt: null, lastAt: null },
	noShows: 0,
	editable: false,
	conversationId: null,
	addedAt: null,
	mergeCandidate: null,
	upcoming: { items: [], nextCursor: null, total: 0 },
	past: { items: [], nextCursor: null, total: 0 }
};
const DOCUMENTS = {
	items: [],
	total: 0,
	nextCursor: null,
	summary: {
		count: 0,
		takingsInCents: 0,
		creditsInCents: 0,
		netInCents: 0,
		salesCount: 0,
		creditCount: 0
	},
	days: []
};

let paths: string[];
let searches: Record<string, string>[];

const ok = (data: unknown) =>
	new Response(JSON.stringify({ status: 'success', message: '', data }), { status: 200 });

beforeEach(() => {
	paths = [];
	searches = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			paths.push(path);
			searches.push(Object.fromEntries(url.searchParams));
			if (path === `/erp-trader/traders/${TRADER}`) return ok(CARD);
			if (path === `/appointment/doctor/patients/account/${PATIENT}`) return ok(PATIENT_CARD);
			if (path === '/erp-financial-document/documents') return ok(DOCUMENTS);
			if (path === '/erp-trader/traders') {
				return ok({ items: [CARD], total: 1, archivedTotal: 0, limit: 50, offset: 0 });
			}
			if (path === '/erp-trader/traders/patient-links') {
				return ok({ items: [{ patientId: PATIENT, traderId: TRADER, name: CARD.name }] });
			}
			return new Response(JSON.stringify({ errorCode: 'EC404', errorMessage: 'Not found' }), {
				status: 404
			});
		})
	);
});

afterEach(() => {
	vi.unstubAllGlobals();
	page.url = new URL('http://localhost/') as typeof page.url;
});

const standingOf = (kind: 'doctor' | 'payments', till: DoctorTillLicence['status']) =>
	new DoctorStanding({
		facts: () => ({
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status: till, endsAt: '2027-01-01T00:00:00.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});

function draw(standing: DoctorStanding, rest = `businesses/${TRADER}`) {
	page.url = new URL(`/doctor/patients/${rest}`, 'https://edoctor.test') as typeof page.url;
	const address = readDoctorPatientsAddress(rest);
	if (!address) throw new Error('not an address of the screen');
	return render(QueryHarness, {
		props: {
			component: Harness as unknown as Component<never>,
			props: { standing, data: { address } }
		}
	});
}

const patientReads = () => paths.filter((path) => path.startsWith('/appointment/'));

describe('🔴 D-W64-K1 · U-324 · D-W62-45: «Πελατολόγιο» reads the doctor’s patients only with the marketplace', () => {
	// Β the till's licence alone · Δ an ended till alone (and a revoked marketplace beside a till: `payments` too) · Γ both
	// licences · Ε the marketplace with an ended till. Α has no till, and the frame never lets him reach a business (D-W62-45).
	const KINDS = [
		{ case: 'Β', standing: () => standingOf('payments', 'ACTIVE'), reads: false },
		{ case: 'Δ', standing: () => standingOf('payments', 'EXPIRED'), reads: false },
		{ case: 'Γ', standing: () => standingOf('doctor', 'ACTIVE'), reads: true },
		{ case: 'Ε', standing: () => standingOf('doctor', 'EXPIRED'), reads: true }
	];

	it.each(KINDS)(
		'$case: a business’s card linked to a patient — the patient’s card is read: $reads',
		async ({ standing, reads }) => {
			draw(standing());
			await screen.findAllByText(CARD.name);
			await vi.waitFor(() => expect(paths).toContain(`/erp-trader/traders/${TRADER}`));
			if (reads) {
				await vi.waitFor(() =>
					expect(patientReads()).toContain(`/appointment/doctor/patients/account/${PATIENT}`)
				);
			} else {
				await new Promise((settle) => setTimeout(settle, 50));
				expect(patientReads()).toEqual([]);
			}
		}
	);
});

describe('🔴 D-W64-A6 · D-W64-A9 (card w64-w10, screen 139): 73’s «Αποδείξεις» only with both licences', () => {
	const marketplaceAlone = () =>
		new DoctorStanding({
			facts: () => ({ kind: 'doctor', notice: null, lastMode: 'DOCTOR', card: null }),
			switchTo: vi.fn(async () => true)
		});
	const documentReads = () =>
		paths.flatMap((path, index) =>
			path === '/erp-financial-document/documents' ? [searches[index]] : []
		);

	it.each([
		{ case: 'Γ', standing: () => standingOf('doctor', 'ACTIVE') },
		{ case: 'Γ, the till ended', standing: () => standingOf('doctor', 'EXPIRED') }
	])(
		'$case: the card draws «Αποδείξεις» — ONE read of three by the card’s key, «Καμία ακόμη.» with none',
		async ({ standing }) => {
			draw(standing(), `account/${PATIENT}`);
			await screen.findByTestId('till-person-receipts');
			await screen.findByTestId('till-person-receipts-none');
			expect(documentReads()).toEqual([
				{ pageByCursor: 'true', limit: '3', patientId: PATIENT, patientKind: 'ACCOUNT' }
			]);
		}
	);

	it('Α (U-324, negative): the marketplace alone — the card as it was, no «Αποδείξεις», no read of the till at all', async () => {
		draw(marketplaceAlone(), `account/${PATIENT}`);
		await screen.findByTestId('doctor-patient-past');
		await new Promise((settle) => setTimeout(settle, 50));
		expect(screen.queryByTestId('till-person-receipts')).toBeNull();
		expect(paths.filter((path) => path.startsWith('/erp-'))).toEqual([]);
	});
});
