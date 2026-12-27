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
import { samplePackagesAnswers } from '$modules/backoffice/api/packages/packages.sample';
import Harness from './packages-summary.harness.svelte';

const PART = 'backoffice-packages-summary';

function open(plant?: number) {
	const server = sampleLicensesServer({ extra: samplePackagesAnswers() });
	if (plant) {
		server.plant('GET', '/sms-packages', { status: plant });
		server.plant('GET', '/sms-packages', { status: plant });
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

describe('the packages on a doctor’s card (wave 7.2 · screen 146)', () => {
	it('the units left, the way to a new package, and to the packages one step on', async () => {
		const user = open();
		expect(await screen.findByTestId(`${PART}-title`)).toHaveTextContent('Υπόλοιπο: 1.340 SMS');
		expect(screen.getByRole('link', { name: 'Νέο πακέτο' })).toHaveAttribute(
			'href',
			sampleDoctorPartLinks.newPackage
		);
		await user.click(screen.getByTestId(`${PART}-all`));
		expect(goto).toHaveBeenCalledWith(sampleDoctorPartLinks.packages, {
			state: { backofficeDoctorPart: { depth: 1 } },
			persistState: true
		});
	});

	it('a read that failed is asked again in its place; no right says so', async () => {
		const user = open(500);
		await user.click(await screen.findByTestId(`${PART}-retry`));
		await screen.findByTestId(`${PART}-title`);
		cleanup();
		open(403);
		expect(await screen.findByText('Δεν έχετε πρόσβαση εδώ')).toBeVisible();
	});
});
