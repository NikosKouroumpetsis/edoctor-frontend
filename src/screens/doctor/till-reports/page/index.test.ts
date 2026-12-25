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
import { TILL_REPORT_PERIODS } from '$modules/till/lib/reports';
import Harness from './screen.harness.svelte';

/*
 * Wave 6.4 · the screen of «Αναφορές» (screen 137, D-W64-86; card w64-w8): what only the screen may compose from the doctor's
 * module and the till's (D-W61-03) — the period of its search, the doctor's offices and the addresses in the page's
 * language. The server stubbed at `fetch`; made-up values, ids tied to no doctor.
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

const summaries = () =>
	calls.filter((call) => call.path === '/erp-financial-document/reports/summary');

describe('🔴 D-W64-86 · D-W64-8A: the screen of «Αναφορές» (wave 6.4, screen 137)', () => {
	it('🔴 D-W64-8A: the weekly summary’s address opens its week and its office (one of the doctor’s, screen 86’s read); reads only', async () => {
		(page as { url: typeof page.url }).url = new URL(
			`http://localhost/doctor/till-reports?period=week&from=2026-11-02&to=2026-11-08&officeId=${SAMPLE_OFFICE_B}`
		);
		draw();
		await waitFor(() => expect(summaries()).toHaveLength(1));
		expect(summaries()[0].search).toMatchObject({
			from: '2026-11-02',
			to: '2026-11-08',
			groupBy: 'day',
			officeId: SAMPLE_OFFICE_B
		});
		expect(screen.getByTestId('till-reports-label')).toHaveTextContent('2–8 Νοεμβρίου');
		expect(calls.map((call) => call.path)).toContain('/doctor/profile/offices');
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
	});

	it('🔴 D-W64-86 · U-65.6 (negative): a search of another shape asks the page’s own «Μήνας», every office', async () => {
		(page as { url: typeof page.url }).url = new URL(
			'http://localhost/doctor/till-reports?period=WEEK&from=<x>&officeId=1%20OR%201'
		);
		draw();
		await waitFor(() => expect(summaries()).toHaveLength(1));
		expect(summaries()[0].search).toEqual({
			from: '2026-11-01',
			to: '2026-11-30',
			groupBy: 'day',
			compareFrom: '2026-10-01',
			compareTo: '2026-10-14'
		});
		expect(screen.getByTestId('till-reports-label')).toHaveTextContent(
			'Αυτός ο μήνας · Νοέμβριος 2026'
		);
	});

	it('the addresses in the page’s language — «‹» to 96 under `/en`; the words of the address are the till’s periods', async () => {
		(page as { url: typeof page.url }).url = new URL('http://localhost/en/doctor/till-reports');
		draw();
		expect(await screen.findByTestId('till-reports-back')).toHaveAttribute(
			'href',
			'/en/doctor/till'
		);
		expect(TILL_REPORT_PERIODS.every((period) => /^[a-z]{1,12}$/u.test(period))).toBe(true);
	});
});
