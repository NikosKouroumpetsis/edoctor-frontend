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
 * Wave 6.4 · the screen of «Θέλουν προσοχή» (screen 135, D-W64-6A; card w64-w6): what only the screen may compose from the
 * doctor's module and the till's (D-W61-03) — the doctor's offices and the addresses in the page's language. The server
 * stubbed at `fetch`; made-up values, ids tied to no doctor.
 */

type Call = { method: string; path: string; search: Record<string, string> };
let calls: Call[];

const ok = (data: unknown) =>
	new Response(JSON.stringify({ status: 'success', message: '', data }), { status: 200 });
const DOCUMENT = '0193d000-0000-7000-8000-000000000125';

beforeEach(() => {
	calls = [];
	vi.useFakeTimers({ now: Date.parse('2026-11-14T10:40:00.000Z'), toFake: ['Date'] });
	(page as { url: typeof page.url }).url = new URL('http://localhost/doctor/till-attention');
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
			if (path === '/erp-financial-document/documents/pending') {
				return ok({
					counters: { total: 1 },
					provider: null,
					items: [
						{
							id: DOCUMENT,
							officeId: SAMPLE_OFFICE_A,
							office: { id: SAMPLE_OFFICE_A, name: 'Λεωφ. Κηφισίας 120' },
							category: 'rejected',
							nextAction: 'CORRECT',
							totalAmountInCents: 4000,
							issueDate: '2026-11-14T08:40:00.000Z',
							documentSeries: { abbreviation: 'ΑΠΥ-Α', number: 125 }
						}
					]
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
			kind: 'doctor',
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status: 'ACTIVE', endsAt: '2027-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	return render(Harness, { props: { client: new QueryClient(), standing } });
}

describe('🔴 D-W64-6A · D-W64-62: the screen of «Θέλουν προσοχή» (wave 6.4, screen 135)', () => {
	it('the doctor’s offices (screen 86’s read) with a till in two — «από όλα τα ιατρεία» and the office on each card; reads only', async () => {
		draw();
		await waitFor(() =>
			expect(screen.getByTestId('till-attention-lead')).toHaveTextContent(
				'1 πράγμα σας περιμένει, από όλα τα ιατρεία, το πιο επείγον πρώτο.'
			)
		);
		expect(screen.getByTestId('till-attention-rejected')).toHaveTextContent('Λεωφ. Κηφισίας 120');
		expect(calls.map((call) => call.path)).toContain('/doctor/profile/offices');
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
	});

	it('the addresses in the page’s language — «‹» to 96 and «Διόρθωση» to 134 under `/en`', async () => {
		(page as { url: typeof page.url }).url = new URL('http://localhost/en/doctor/till-attention');
		draw();
		const fix = await screen.findByTestId('till-attention-rejected-fix');
		expect(fix).toHaveAttribute('href', `/en/doctor/till-documents/${DOCUMENT}/fix`);
		expect(screen.getByTestId('till-attention-back')).toHaveAttribute('href', '/en/doctor/till');
	});
});
