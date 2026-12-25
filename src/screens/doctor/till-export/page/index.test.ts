import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { page } from '$app/state';
import { DoctorStanding } from '$shared/state/doctor-standing';
import {
	SAMPLE_OFFICE_A,
	SAMPLE_OFFICE_B,
	sampleOffices
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import Harness from './screen.harness.svelte';

/*
 * Wave 6.4 · the screen of «Εξαγωγή για τον λογιστή» (screen 138, D-W64-96; card w64-w9): what only the screen may compose
 * from the doctor's module and the till's (D-W61-03) — the period of its search (137's month, 136's link), the doctor's
 * offices and the addresses in the page's language. The server stubbed at `fetch`; made-up values, ids tied to no doctor.
 */

type Call = { method: string; path: string; search: Record<string, string> };
let calls: Call[];

const ok = (data: unknown) =>
	new Response(JSON.stringify({ status: 'success', message: '', data }), { status: 200 });

beforeEach(() => {
	calls = [];
	vi.useFakeTimers({ now: Date.parse('2026-11-14T10:40:00.000Z'), toFake: ['Date'] });
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const search = Object.fromEntries(url.searchParams);
			calls.push({ method: init?.method ?? 'GET', path, search });
			if (path === '/doctor/profile/offices') return ok(sampleOffices());
			if (path === '/doctor/activation/readiness') {
				return ok({
					blockers: [],
					facts: {
						payments: {
							setupExists: true,
							offices: [
								{ officeId: SAMPLE_OFFICE_A, branchExists: true, activeSeriesCount: 6 },
								{ officeId: SAMPLE_OFFICE_B, branchExists: true, activeSeriesCount: 6 }
							]
						}
					}
				});
			}
			if (path === '/erp-financial-document/reports/summary') {
				return ok({
					from: search.from,
					to: search.to,
					groupBy: search.groupBy,
					sales: { documents: 0, receipts: 0, invoices: 0, totalAmountInCents: 0 },
					credits: { documents: 0, totalAmountInCents: 0 },
					series: [],
					paymentMethods: [],
					vat: [],
					items: [],
					offices: [],
					appointments: null,
					comparison: null
				});
			}
			if (path === '/erp-financial-document/accountant-export/preview') {
				return ok({
					from: search.from,
					to: search.to,
					officeId: search.officeId ?? null,
					receipts: 0,
					invoices: 0,
					credits: 0,
					takingsInCents: 0,
					pending: { rejected: 0, awaitingTransmission: 0 },
					sentAt: null
				});
			}
			if (path === '/erp-financial-document/accountant-export/settings') {
				return ok({ emailMasked: null, autoMonthly: false });
			}
			if (path === '/erp-financial-document/accountant-export/sends') return ok({ items: [] });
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

function draw() {
	const standing = new DoctorStanding({
		facts: () => ({
			kind: 'payments',
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status: 'ACTIVE', endsAt: '2027-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	return render(Harness, { props: { client: new QueryClient(), standing } });
}

const previews = () =>
	calls.filter((call) => call.path === '/erp-financial-document/accountant-export/preview');

describe('🔴 D-W64-96 · D-W64-93: the screen of «Εξαγωγή για τον λογιστή» (wave 6.4, screen 138)', () => {
	it('🔴 D-W64-93 · D-W64-96: the link of 136’s lines opens its period and its office (one of the doctor’s, screen 86’s read); reads only', async () => {
		(page as { url: typeof page.url }).url = new URL(
			`http://localhost/doctor/till-export?period=quarter&from=2026-07-01&to=2026-09-30&officeId=${SAMPLE_OFFICE_B}`
		);
		draw();
		await waitFor(() => expect(previews()).toHaveLength(1));
		expect(previews()[0].search).toEqual({
			from: '2026-07-01',
			to: '2026-09-30',
			officeId: SAMPLE_OFFICE_B
		});
		expect(screen.getByTestId('till-export')).toHaveAttribute('data-kind', 'quarter');
		expect(calls.map((call) => call.path)).toContain('/doctor/profile/offices');
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
	});

	it('🔴 D-W64-96 · U-65.6 (negative): a search of another shape opens the previous whole month, every office', async () => {
		(page as { url: typeof page.url }).url = new URL(
			'http://localhost/doctor/till-export?period=QUARTER&from=<x>&to=2026-09-30&officeId=1%20OR%201'
		);
		draw();
		await waitFor(() => expect(previews()).toHaveLength(1));
		expect(previews()[0].search).toEqual({ from: '2026-10-01', to: '2026-10-31' });
		expect(screen.getByTestId('till-export')).toHaveAttribute('data-kind', 'month');
	});

	it('the addresses in the page’s language — «‹» to 137 under `/en`', async () => {
		(page as { url: typeof page.url }).url = new URL('http://localhost/en/doctor/till-export');
		draw();
		expect(await screen.findByTestId('till-export-back')).toHaveAttribute(
			'href',
			'/en/doctor/till-reports'
		);
	});
});
