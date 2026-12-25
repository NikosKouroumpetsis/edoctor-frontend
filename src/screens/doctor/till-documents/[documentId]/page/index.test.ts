import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { page } from '$app/state';
import { DoctorStanding } from '$shared/state/doctor-standing';
import {
	SAMPLE_OFFICE_A,
	sampleOffices
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import Harness from './screen.harness.svelte';

/*
 * Wave 6.4 · the screen of «Το παραστατικό» (screen 131, D-W64-2E · 2H; card w64-w2): what only the screen may compose
 * from the doctor's module and the till's (D-W61-03) — the addresses in the page's language (73 and 68 only with the
 * marketplace, D-W64-K1) and the doctor's offices. The server stubbed at `fetch`; made-up values, ids tied to no doctor.
 */

const id = (n: number) => `0199a0d0-0000-7000-8000-${String(n).padStart(12, '0')}`;
const DOCUMENT = id(0xdd);
const PATIENT = id(0xa1);
const RELATIVE = id(0xa5);
const APPOINTMENT = id(0xa2);

const ok = (data: unknown) =>
	new Response(JSON.stringify({ status: 'success', message: '', data }), { status: 200 });

const documentView = {
	id: DOCUMENT,
	officeId: SAMPLE_OFFICE_A,
	amountInCents: 6000,
	series: { name: 'Αποδείξεις', abbreviation: 'ΑΠΥ-Α', number: 128 },
	itemCount: 1,
	customerName: 'Σοφία Ρήγα',
	issuedAt: '2026-11-14T10:20:00.000Z',
	paidWith: { method: 'cash', place: null },
	transmission: {
		state: 'TRANSMITTED',
		mark: '400001953128745',
		qrUrl: null,
		rejectionReason: null
	},
	delivery: null,
	smsUnits: 0,
	serverNow: '2026-11-14T10:40:00.000Z',
	pollIntervalMs: null,
	status: 'COMPLETED',
	documentSeries: { abbreviation: 'ΑΠΥ-Α', myDataType: '11.2' },
	pageActions: ['SEND_AGAIN', 'DOWNLOAD_PDF'],
	issuedFrom: { stationId: id(0xe2), stationName: 'Sunmi V3H' },
	customer: {
		kind: 'PATIENT',
		name: 'Σοφία Ρήγα',
		patient: { patientId: PATIENT, patientKind: 'ACCOUNT', relativeId: RELATIVE },
		traderId: null
	},
	appointment: { id: APPOINTMENT },
	deliveries: [],
	history: []
};

beforeEach(() => {
	vi.useFakeTimers({ now: Date.parse('2026-11-14T10:40:00.000Z'), toFake: ['Date'] });
	(page as { url: typeof page.url }).url = new URL(
		`http://localhost/doctor/till-documents/${DOCUMENT}`
	);
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			if (path === '/doctor/profile/offices') return ok(sampleOffices());
			if (path === `/erp-financial-document/documents/${DOCUMENT}`) return ok(documentView);
			return new Response(JSON.stringify({}), { status: 404 });
		})
	);
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.unstubAllGlobals();
	(page as { url: typeof page.url }).url = new URL('http://localhost/');
});

function draw(kind: 'doctor' | 'payments') {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, gcTime: Infinity } }
	});
	const standing = new DoctorStanding({
		facts: () => ({
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status: 'ACTIVE', endsAt: '2027-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	render(Harness, { props: { client, standing, documentId: DOCUMENT } });
}

const ready = () =>
	waitFor(() => expect(screen.getByTestId('till-document')).toHaveAttribute('data-view', 'ready'));

describe('🔴 the screen of «Το παραστατικό» (wave 6.4, card w64-w2, screen 131; D-W64-2E · D-W64-2H · D-W64-K1)', () => {
	it('🔴 D-W64-2H: the screen’s addresses — the relative’s card (73) and the appointment (68), «‹» to 96; «Εκδόθηκε» names the office', async () => {
		draw('doctor');
		await ready();
		expect(screen.getByTestId('till-document-back')).toHaveAttribute('href', '/doctor/till');
		expect(screen.getByTestId('till-document-row-customer-open')).toHaveAttribute(
			'href',
			`/doctor/patients/relative/${RELATIVE}`
		);
		expect(screen.getByTestId('till-document-row-appointment-open')).toHaveAttribute(
			'href',
			`/doctor/appointments/${APPOINTMENT}`
		);
		// The office's name comes with the doctor's offices (screen 86's read), after the device's.
		await waitFor(() =>
			expect(screen.getByTestId('till-document-row-issued-title').textContent).toMatch(
				/^Sunmi V3H · \S/u
			)
		);
	});

	it('🔴 D-W64-K1 · D-W64-2K (U-324, negative): the till’s licence alone — no way to a patient’s card or an appointment, even from a server that named them', async () => {
		draw('payments');
		await ready();
		expect(screen.queryByTestId('till-document-row-customer-open')).toBeNull();
		expect(screen.queryByTestId('till-document-row-appointment')).toBeNull();
		expect(screen.getByTestId('till-document-row-customer')).toHaveTextContent('Ιδιώτης');
		expect(document.querySelector('a[href*="/doctor/patients/"]')).toBeNull();
		expect(document.querySelector('a[href*="/doctor/appointments/"]')).toBeNull();
	});
});
