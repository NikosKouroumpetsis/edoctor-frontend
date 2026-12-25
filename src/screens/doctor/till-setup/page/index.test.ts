import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { afterNavigate, goto } from '$app/navigation';
import { page } from '$app/state';
import { DoctorStanding, type DoctorStandingKind } from '$shared/state/doctor-standing';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import {
	SAMPLE_OFFICE_A,
	sampleOfficeDetail,
	sampleOffices
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import Harness from './screen.harness.svelte';

/*
 * Wave 6.1 · the screen of «Οδηγός πρώτης ρύθμισης» (screen 97, D-W61-A6; card w61-w10): what only the screen may compose
 * from the doctor's module and the till's (D-W61-03) — the mark, the offices, the profile's first values (U-250.2), the
 * way back, an ended licence's «Ρυθμίσεις ταμείου» and the doctor's readiness made old by a write. The server stubbed at
 * `fetch`; made-up values.
 */

type Call = { method: string; path: string };
let calls: Call[];

const ok = (data: unknown) =>
	new Response(JSON.stringify({ status: 'success', message: '', data }), { status: 200 });

beforeEach(() => {
	calls = [];
	window.scrollTo = vi.fn();
	(page as { url: typeof page.url }).url = new URL('http://localhost/doctor/till-setup');
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const method = init?.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			calls.push({ method, path });
			if (path === '/erp-issuer/issuer' && method === 'POST') {
				return new Response(
					JSON.stringify({
						status: 'success',
						message: '',
						data: {
							id: '0199c000-0000-7000-8000-000000000099',
							businessName: 'Ελένη Παππά',
							taxNumber: '800000014',
							jobTitle: 'Καρδιολόγος',
							vatCategory: 'standard',
							telephoneNumber: null,
							others: null,
							createdAt: '2026-11-27T18:00:00.000Z',
							updatedAt: '2026-11-27T18:00:00.000Z'
						}
					}),
					{ status: 201 }
				);
			}
			if (path === '/erp-issuer/issuer') return ok(null);
			if (path === '/erp-item/items/defaults') {
				return ok({ vatExemption: 7, vatRate: 0, chosenByDoctor: false, servicesOnDefault: 0 });
			}
			if (path === '/erp-financial-settings/doctor/gsis-settings') return ok(null);
			if (path === '/doctor/profile/offices') return ok(sampleOffices());
			if (path === `/doctor/profile/offices/${SAMPLE_OFFICE_A}`) return ok(sampleOfficeDetail());
			if (path === '/erp-issuer/branches') return ok([]);
			if (path === '/erp-financial-settings/doctor/esp-settings') return ok(null);
			if (path === '/erp-item/items') return ok({ rows: [], total: 0, limit: 100, offset: 0 });
			return new Response(JSON.stringify({}), { status: 404 });
		})
	);
});
afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
	(page as { url: typeof page.url }).url = new URL('http://localhost/');
});

function draw(kind: DoctorStandingKind = 'doctor', tillStatus: 'ACTIVE' | 'EXPIRED' = 'ACTIVE') {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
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
	render(Harness, { props: { client, standing } });
	return { client };
}

describe('🔴 D-W61-A6 · the screen of «Οδηγός πρώτης ρύθμισης» (card w61-w10)', () => {
	it('🔴 D-W61-A6 · U-250.2: the first step with the profile’s values, the mark to the doctor’s home, «Βοήθεια» the help centre', async () => {
		draw();
		await waitFor(() =>
			expect(screen.getByTestId('till-business-name')).toHaveValue('Ελένη Παππά')
		);
		expect(screen.getByTestId('till-business-activity')).toHaveValue('Καρδιολόγος');
		expect(screen.getByTestId('till-setup-help')).toHaveAttribute('href', '/help');
		expect(screen.getByRole('link', { name: 'eDoctor' })).toHaveAttribute('href', '/doctor');
	});

	// Rewrites «his home the «Μενού»» (the mark's address only) by D-W61-02 · D-W61-B5 (card w61-w11, screen 96): his home is
	// the tab «Ταμείο» now; U-250.3 itself is unchanged.
	it('🔴 U-250.3: the till’s licence alone — nothing of a profile (no name, no specialty, no office’s phone read); his home the «Ταμείο»', async () => {
		draw('payments');
		await waitFor(() => expect(screen.getByTestId('till-business-name')).toHaveValue(''));
		expect(screen.getByRole('link', { name: 'eDoctor' })).toHaveAttribute('href', '/doctor/till');
		expect(calls.some((call) => call.path === `/doctor/profile/offices/${SAMPLE_OFFICE_A}`)).toBe(
			false
		);
	});

	it('🔴 D-W61-A6 · U-245.7: an ended licence — «Ρυθμίσεις ταμείου» in the wizard’s place, nothing drawn, nothing of the till read', async () => {
		draw('doctor', 'EXPIRED');
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings', { replace: true })
		);
		expect(screen.queryByTestId('till-setup')).toBeNull();
		expect(calls.filter((call) => call.path.startsWith('/erp-'))).toEqual([]);
	});

	it('🔴 D-W61-A6: «Έξοδος» — opened from outside, «Στο ταμείο» in place of the wizard; from a page of the site, back to it', async () => {
		const user = userEvent.setup();
		draw();
		const exit = await screen.findByTestId('till-setup-back');
		await user.click(exit);
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replace: true });
		cleanup();
		const back = vi.spyOn(history, 'back').mockImplementation(() => {});
		vi.mocked(afterNavigate).mockImplementationOnce((callback) =>
			callback({ from: { url: new URL('http://localhost/doctor/menu') } } as never)
		);
		draw();
		await user.click(await screen.findByTestId('till-setup-back'));
		expect(back).toHaveBeenCalledTimes(1);
		back.mockRestore();
	});

	it('a write of the till makes the doctor’s readiness old', async () => {
		const user = userEvent.setup();
		const { client } = draw();
		const invalidate = vi.spyOn(client, 'invalidateQueries');
		await user.type(await screen.findByTestId('till-business-tax-number'), '800000014');
		await user.click(screen.getByTestId('till-setup-next'));
		await waitFor(() =>
			expect(invalidate).toHaveBeenCalledWith({ queryKey: doctorDashboardQueryKeys.readiness() })
		);
	});
});
