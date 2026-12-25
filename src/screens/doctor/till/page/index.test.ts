import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { page } from '$app/state';
import { tillOfficeStorageKey } from '$shared/config/env';
import { DoctorStanding } from '$shared/state/doctor-standing';
import {
	SAMPLE_OFFICE_A,
	SAMPLE_OFFICE_B,
	sampleOffices
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import Harness from './screen.harness.svelte';

/*
 * Wave 6.1 · the screen of «Ταμείο» (screen 96, D-W61-B5; card w61-w11): what only the screen may compose from the doctor's
 * module and the till's (D-W61-03) — the doctor's offices, the office this device remembers (U-251.3) and the addresses in
 * the page's language. The server stubbed at `fetch`; made-up values, ids tied to no doctor.
 */

type Call = { method: string; path: string; search: Record<string, string> };
let calls: Call[];

const ok = (data: unknown) =>
	new Response(JSON.stringify({ status: 'success', message: '', data }), { status: 200 });

beforeEach(() => {
	calls = [];
	vi.useFakeTimers({ now: Date.parse('2026-11-14T10:40:00.000Z'), toFake: ['Date'] });
	(page as { url: typeof page.url }).url = new URL('http://localhost/doctor/till');
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			calls.push({
				method: init?.method ?? 'GET',
				path,
				search: Object.fromEntries(url.searchParams)
			});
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
			if (path === '/erp-item/items') return ok({ rows: [], total: 4 });
			if (path === '/erp-financial-document/reports/daily-payments') {
				return ok({
					sales: { rows: [], documents: 0, totals: { totalAmountInCents: 0 } },
					credits: { rows: [], documents: 0, totals: { totalAmountInCents: 0 } }
				});
			}
			if (path === '/erp-financial-document/documents/pending')
				return ok({ counters: {}, items: [] });
			if (path === '/erp-cart/carts/active') return ok(null);
			if (path === '/erp-financial-document/documents') return ok({ items: [], total: 0 });
			if (path === '/appointment/appointments')
				return ok({ items: [], nextCursor: null, total: 0 });
			if (path === '/erp-financial-settings/bundle') return ok({ account: { blocked: false } });
			return new Response(JSON.stringify({}), { status: 404 });
		})
	);
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.unstubAllGlobals();
	window.localStorage.clear();
	(page as { url: typeof page.url }).url = new URL('http://localhost/');
});

function draw(status: 'ACTIVE' | 'EXPIRED' = 'ACTIVE') {
	const standing = new DoctorStanding({
		facts: () => ({
			kind: 'doctor',
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status, endsAt: '2026-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	return render(Harness, { props: { client: new QueryClient(), standing } });
}

const dayOffices = () =>
	calls
		.filter((call) => call.path === '/erp-financial-document/reports/daily-payments')
		.map((call) => call.search.officeId);

describe('🔴 U-251.3 (3) · D-W61-B5: the screen of «Ταμείο» (wave 6.1, screen 96)', () => {
	it('the doctor’s offices as the till takes them (screen 86’s read); no memory yet — the first with a till, its street in the chip', async () => {
		draw();
		const chip = await screen.findByTestId('till-home-office');
		expect(chip).toHaveTextContent('Λεωφ. Κηφισίας 120');
		await waitFor(() => expect(dayOffices()).toEqual([SAMPLE_OFFICE_A]));
		expect(window.localStorage.getItem(tillOfficeStorageKey)).toBeNull();
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
	});

	it('🔴 U-251.3 (3): the office this device remembers opens the till there', async () => {
		window.localStorage.setItem(
			tillOfficeStorageKey,
			JSON.stringify({ v: 1, officeId: SAMPLE_OFFICE_B })
		);
		draw();
		await waitFor(() =>
			expect(screen.getByTestId('till-home-office')).toHaveTextContent('Πατησίων 45')
		);
		await waitFor(() => expect(dayOffices()).toContain(SAMPLE_OFFICE_B));
	});

	it('🔴 D-W61-B5: a choice is kept in this device’s memory alone — its id only, nothing sent to the server — and the day of that office is read', async () => {
		draw();
		const user = userEvent.setup();
		await user.click(await screen.findByTestId('till-home-office'));
		const dialog = await screen.findByTestId('till-home-office-dialog');
		await user.click(within(dialog).getAllByRole('radio')[1] as HTMLElement);
		await waitFor(() =>
			expect(JSON.parse(window.localStorage.getItem(tillOfficeStorageKey) ?? 'null')).toEqual({
				v: 1,
				officeId: SAMPLE_OFFICE_B
			})
		);
		await waitFor(() => expect(dayOffices()).toContain(SAMPLE_OFFICE_B));
		expect(screen.getByTestId('till-home-office')).toHaveTextContent('Πατησίων 45');
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
	});

	it('the addresses in the page’s language — an ended licence’s «Λογαριασμός γιατρού» under `/en`', async () => {
		(page as { url: typeof page.url }).url = new URL('http://localhost/en/doctor/till');
		draw('EXPIRED');
		expect(await screen.findByTestId('till-home-expired-account')).toHaveAttribute(
			'href',
			'/en/doctor/practice-settings/account'
		);
	});
});
