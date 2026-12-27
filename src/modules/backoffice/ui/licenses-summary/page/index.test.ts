import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { resetServerClock } from '$shared/lib/server-clock';
import { ToastState } from '$shared/ui/molecules/toast';
import { forgetStaffSession } from '$modules/backoffice/api/client';
import {
	SAMPLE_NOW,
	sampleDoctorId,
	sampleDoctorPartLinks,
	sampleLicensesServer,
	sampleStaffSession
} from '$modules/backoffice/api/licenses/licenses.sample';
import Harness from './licenses-summary.harness.svelte';

const PART = 'backoffice-licenses-summary';

function open(plant?: number) {
	const server = sampleLicensesServer();
	if (plant) {
		server.plant('GET', '/licenses', { status: plant });
		server.plant('GET', '/licenses', { status: plant });
	}
	vi.stubGlobal('fetch', vi.fn(server.fetch));
	render(Harness, {
		props: {
			client: new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } }),
			toasts: new ToastState(),
			session: sampleStaffSession('SUPPORT'),
			doctorId: sampleDoctorId,
			links: sampleDoctorPartLinks
		}
	});
	return userEvent.setup({ delay: null });
}

beforeEach(() => {
	forgetStaffSession();
	resetServerClock();
	vi.useFakeTimers({ toFake: ['Date'], now: SAMPLE_NOW });
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('the licenses on a doctor’s card (wave 7.2 · screen 146)', () => {
	it('the two licences with their state, each its own way to a new one, and the way to all of them one step on', async () => {
		const user = open();
		const search = await screen.findByTestId(`${PART}-marketplace`);
		expect(search).toHaveTextContent('Έως 10/1/2027');
		expect(search).toHaveTextContent('Λήγει σε 7 ημέρες');
		expect(screen.getByRole('link', { name: 'Ανανέωση άδειας Marketplace' })).toHaveAttribute(
			'href',
			sampleDoctorPartLinks.newLicense('marketplace')
		);
		expect(screen.getByRole('link', { name: 'Νέα άδεια Πληρωμών' })).toHaveAttribute(
			'href',
			sampleDoctorPartLinks.newLicense('payments')
		);
		await user.click(screen.getByTestId(`${PART}-all`));
		expect(goto).toHaveBeenCalledWith(sampleDoctorPartLinks.licenses, {
			state: { backofficeDoctorPart: { depth: 1 } },
			persistState: true
		});
	});

	it('a read that failed is asked again in its place; no right says so', async () => {
		const user = open(500);
		await user.click(await screen.findByTestId(`${PART}-retry`));
		await screen.findByTestId(`${PART}-marketplace`);
		cleanup();
		open(403);
		expect(await screen.findByText('Δεν έχετε πρόσβαση εδώ')).toBeVisible();
	});
});
