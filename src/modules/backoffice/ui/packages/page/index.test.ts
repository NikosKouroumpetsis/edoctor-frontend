import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { resetServerClock } from '$shared/lib/server-clock';
import type { StaffRole } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import { forgetStaffSession } from '$modules/backoffice/api/client';
import {
	SAMPLE_NOW,
	sampleDoctorId,
	sampleDoctorPartLinks,
	sampleLicensesServer,
	sampleStaffSession
} from '$modules/backoffice/api/licenses/licenses.sample';
import {
	samplePackageId,
	samplePackages,
	samplePackagesAnswers
} from '$modules/backoffice/api/packages/packages.sample';
import Harness from './packages.harness.svelte';

const PART = 'backoffice-packages';

function open(
	server: ReturnType<typeof sampleLicensesServer>,
	role: StaffRole = 'ADMIN',
	locale: 'el' | 'en' = 'el'
) {
	vi.stubGlobal('fetch', vi.fn(server.fetch));
	const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
	const toasts = new ToastState();
	render(Harness, {
		props: {
			client,
			toasts,
			session: sampleStaffSession(role),
			doctorId: sampleDoctorId,
			links: sampleDoctorPartLinks,
			locale
		}
	});
	return { toasts, user: userEvent.setup({ delay: null }) };
}
const serve = (packages = samplePackages()) =>
	sampleLicensesServer({ extra: samplePackagesAnswers(packages) });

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

describe('the SMS packages of a doctor (wave 7.2 · screen 148)', () => {
	it('the balance, every package newest first, and where the units went, the older ones when asked', async () => {
		const server = serve();
		const { user } = open(server);
		expect(await screen.findByTestId(`${PART}-balance`)).toHaveTextContent('Υπόλοιπο: 1.340 SMS');
		expect(screen.getByTestId(`${PART}-new`)).toHaveAttribute(
			'href',
			sampleDoctorPartLinks.newPackage
		);
		expect(screen.getAllByTestId('backoffice-package').map((row) => row.dataset.id)).toEqual(
			[2, 1, 4, 3, 5].map(samplePackageId)
		);
		expect(await screen.findAllByTestId('backoffice-packages-sms')).toHaveLength(2);
		expect(screen.getByTestId(`${PART}-ledger`)).toHaveTextContent('Δεν υπήρχε υπόλοιπο.');
		await user.click(screen.getByTestId(`${PART}-ledger-more`));
		await waitFor(() => expect(screen.getAllByTestId('backoffice-packages-sms')).toHaveLength(3));
		expect(screen.getByTestId(`${PART}-ledger`).textContent).not.toContain('yuboto');
		expect(screen.queryByTestId(`${PART}-ledger-more`)).toBeNull();
		expect(server.callsOf('GET', '/ledger').at(-1)?.search).toContain('cursor=1');
	});

	it('🔴 «Ανάκληση» only for whoever may, only on a package with units left; one `DELETE` with the reason', async () => {
		open(serve(), 'SUPPORT');
		await screen.findByTestId(`${PART}-list`);
		expect(screen.queryByTestId('backoffice-package-revoke-open')).toBeNull();
		cleanup();
		const server = serve();
		const { user, toasts } = open(server, 'SEMI_ADMIN');
		await screen.findByTestId(`${PART}-list`);
		const buttons = screen.getAllByTestId('backoffice-package-revoke-open');
		expect(buttons).toHaveLength(2);
		await user.click(buttons[1]);
		expect(await screen.findByTestId(`${PART}-revoke`)).toHaveTextContent(
			'Χάνονται αμέσως όσες μονάδες έμειναν: 340 μονάδες.'
		);
		await user.type(screen.getByTestId(`${PART}-revoke-reason`), 'Λάθος γιατρός');
		await user.dblClick(screen.getByTestId(`${PART}-revoke-confirm`));
		await waitFor(() => expect(toasts.current?.message).toBe('Το πακέτο ανακλήθηκε'));
		expect(server.calls.filter((call) => call.method === 'DELETE')).toEqual([
			{
				method: 'DELETE',
				path: `/notification/backoffice/sms-packages/${samplePackageId(1)}`,
				search: '',
				body: { reason: 'Λάθος γιατρός' }
			}
		]);
		await waitFor(() =>
			expect(screen.getByTestId(`${PART}-balance`)).toHaveTextContent('Υπόλοιπο: 1.000 SMS')
		);
	});

	it('🔴 a revocation whose answer was lost is read again at once: done is said as done', async () => {
		const server = serve();
		const { user, toasts } = open(server);
		await screen.findByTestId(`${PART}-list`);
		await user.click(screen.getAllByTestId('backoffice-package-revoke-open')[1]);
		await user.type(await screen.findByTestId(`${PART}-revoke-reason`), 'Λάθος γιατρός');
		server.plant('DELETE', samplePackageId(1), 'saved-lost');
		await user.click(screen.getByTestId(`${PART}-revoke-confirm`));
		await waitFor(() => expect(toasts.current?.message).toBe('Το πακέτο ανακλήθηκε'));
		await waitFor(() => expect(screen.queryByTestId(`${PART}-revoke`)).toBeNull());
	});

	it('no package and no SMS yet are said; the lines that did not come leave the packages in their place', async () => {
		const empty = sampleLicensesServer({ extra: samplePackagesAnswers([], [[]]) });
		open(empty);
		const balance = await screen.findByTestId(`${PART}-balance`);
		expect(balance).toHaveTextContent('Χωρίς υπόλοιπο SMS');
		expect(balance).toHaveTextContent('Δεν έχει δοθεί ακόμη πακέτο.');
		expect(await screen.findByTestId(`${PART}-ledger-empty`)).toBeVisible();
		cleanup();
		const server = serve();
		server.plant('GET', '/ledger', { status: 500 });
		server.plant('GET', '/ledger', { status: 500 });
		const { user } = open(server);
		await user.click(await screen.findByTestId(`${PART}-ledger-retry`));
		expect(await screen.findAllByTestId('backoffice-packages-sms')).toHaveLength(2);
		expect(screen.getByTestId(`${PART}-list`)).toBeVisible();
	});

	it('🔴 a package the page cannot read is a failed page, never a smaller balance', async () => {
		const server = sampleLicensesServer({
			extra: samplePackagesAnswers([...samplePackages(), { id: 'x' }])
		});
		open(server);
		expect(await screen.findByTestId(`${PART}-failed`)).toHaveTextContent('Δεν φορτώθηκε');
		expect(screen.queryByTestId(`${PART}-balance`)).toBeNull();
	});

	it('in English every word of the page is English', async () => {
		open(serve([samplePackages()[0]]), 'ADMIN', 'en');
		await screen.findAllByTestId('backoffice-packages-sms');
		const words = screen.getByTestId(PART).textContent?.replace('Ελένη Παππά', '');
		expect(words).not.toMatch(/[α-ωά-ώ]/iu);
	});
});
