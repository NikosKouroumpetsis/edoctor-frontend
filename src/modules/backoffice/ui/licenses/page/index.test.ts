import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { resetServerClock } from '$shared/lib/server-clock';
import type { StaffRole } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import { forgetStaffSession } from '$modules/backoffice/api/client';
import {
	SAMPLE_NOW,
	sampleDoctorId,
	sampleDoctorPartLinks,
	sampleLicense,
	sampleLicenseId,
	sampleLicensesServer,
	sampleLicensesView,
	sampleLicensesWithGap,
	sampleStaffSession
} from '$modules/backoffice/api/licenses/licenses.sample';
import Harness from './licenses.harness.svelte';

const PART = 'backoffice-licenses';

function open(server: ReturnType<typeof sampleLicensesServer>, role: StaffRole = 'ADMIN') {
	vi.stubGlobal('fetch', vi.fn(server.fetch));
	const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
	const toasts = new ToastState();
	const props = {
		client,
		toasts,
		session: sampleStaffSession(role),
		doctorId: sampleDoctorId,
		links: sampleDoctorPartLinks
	};
	render(Harness, { props });
	return { client, toasts, user: userEvent.setup({ delay: null }) };
}
const category = (key: 'marketplace' | 'payments') => screen.findByTestId(`${PART}-${key}`);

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

describe('the licences of a doctor (wave 7.2 · screen 147)', () => {
	it('each category with its licence in force, its history and its own way to a new one; both together on top', async () => {
		open(sampleLicensesServer());
		const search = await category('marketplace');
		expect(within(search).getAllByTestId('backoffice-license')).toHaveLength(2);
		expect(search).toHaveTextContent('11/1/2026 – 10/1/2027');
		expect(search).toHaveTextContent('Λήγει σε 7 ημέρες');
		expect(search).toHaveTextContent('Ανακλήθηκε στις 2/6/2025: Το ζήτησε ο γιατρός');
		expect(within(search).getByRole('link', { name: 'Ανανέωση' })).toHaveAttribute(
			'href',
			sampleDoctorPartLinks.newLicense('marketplace')
		);
		const till = await category('payments');
		expect(till).toHaveTextContent('Δεν έχει άδεια');
		expect(within(till).getByRole('link', { name: 'Νέα άδεια' })).toHaveAttribute(
			'href',
			sampleDoctorPartLinks.newLicense('payments')
		);
		expect(screen.getByTestId(`${PART}-both`)).toHaveAttribute(
			'href',
			sampleDoctorPartLinks.newLicense('both')
		);
	});

	it('🔴 back office: neither «Αλλαγή λήξης» nor «Ανάκληση» is there; for semi admin both, on the licence in force alone', async () => {
		open(sampleLicensesServer(), 'SUPPORT');
		await category('marketplace');
		expect(screen.queryByTestId('backoffice-license-revoke-open')).toBeNull();
		expect(screen.queryByTestId('backoffice-license-change-open')).toBeNull();
		cleanup();
		open(sampleLicensesServer(), 'SEMI_ADMIN');
		await category('marketplace');
		expect(screen.getAllByTestId('backoffice-license-revoke-open')).toHaveLength(1);
		expect(screen.getByTestId('backoffice-license-change-open')).toHaveAttribute(
			'href',
			sampleDoctorPartLinks.changeLicense(sampleLicenseId(1))
		);
	});

	it('🔴 «Ανάκληση» says what follows and asks why; one write with the reason, then the licences as they now stand', async () => {
		const server = sampleLicensesServer();
		const { user, toasts, client } = open(server);
		await category('marketplace');
		const spy = vi.spyOn(client, 'invalidateQueries');
		await user.click(screen.getByTestId('backoffice-license-revoke-open'));
		const dialog = await screen.findByTestId(`${PART}-revoke`);
		expect(dialog).toHaveTextContent('Ανάκληση άδειας Marketplace;');
		expect(dialog).toHaveTextContent('Ο γιατρός φεύγει αμέσως από την αναζήτηση');
		await user.click(screen.getByTestId(`${PART}-revoke-confirm`));
		expect(server.callsOf('POST', '/revoke')).toEqual([]);
		await user.type(screen.getByTestId(`${PART}-revoke-reason`), 'Το ζήτησε ο γιατρός');
		await user.dblClick(screen.getByTestId(`${PART}-revoke-confirm`));
		await waitFor(() => expect(toasts.current?.message).toBe('Η άδεια ανακλήθηκε'));
		expect(server.callsOf('POST', '/revoke')).toEqual([
			{
				method: 'POST',
				path: `/license/licenses/${sampleLicenseId(1)}/revoke`,
				search: '',
				body: { reason: 'Το ζήτησε ο γιατρός' }
			}
		]);
		await waitFor(async () =>
			expect(await category('marketplace')).toHaveTextContent('Δεν έχει άδεια')
		);
		const keys = spy.mock.calls.map(([filters]) => (filters?.queryKey as string[])[1]);
		expect(keys).toEqual(expect.arrayContaining(['doctor', 'doctors', 'summary', 'history']));
	});

	it('the licence that waits to start is taken back by itself: the one in force stays', async () => {
		const view = sampleLicensesView();
		view.categories[0].next = sampleLicense(9, 'MARKETPLACE', {
			state: 'scheduled',
			startsAt: '2027-01-10T22:00:00.000Z',
			endsAt: '2028-01-10T21:59:59.999Z'
		});
		const server = sampleLicensesServer({ view });
		const { user } = open(server);
		await category('marketplace');
		await user.click(screen.getAllByTestId('backoffice-license-revoke-open')[1]);
		expect(await screen.findByTestId(`${PART}-revoke`)).toHaveTextContent(
			'Η επόμενη άδεια δεν θα ξεκινήσει στις 11/1/2027. Η τωρινή ισχύει κανονικά έως 10/1/2027.'
		);
	});

	it('🔴 a revocation that was refused keeps the window and the reason; one already done elsewhere closes it and says so', async () => {
		const server = sampleLicensesServer();
		const { user, toasts } = open(server);
		await category('marketplace');
		await user.click(screen.getByTestId('backoffice-license-revoke-open'));
		await user.type(await screen.findByTestId(`${PART}-revoke-reason`), 'Λάθος άδεια');
		server.plant('POST', '/revoke', 'lost');
		await user.click(screen.getByTestId(`${PART}-revoke-confirm`));
		expect(await screen.findByTestId(`${PART}-revoke-failure`)).toHaveTextContent(
			'Δεν πήραμε απάντηση.'
		);
		expect(screen.getByTestId(`${PART}-revoke-reason`)).toHaveValue('Λάθος άδεια');
		server.view.categories[0].current = null;
		await user.click(screen.getByTestId(`${PART}-revoke-confirm`));
		await waitFor(() => expect(toasts.current?.message).toBe('Αυτή η άδεια δεν υπάρχει πια.'));
		await waitFor(() => expect(screen.queryByTestId(`${PART}-revoke`)).toBeNull());
	});

	it('🔴 m6: a revocation whose answer was lost is read again at once: done is said as done, with no second press', async () => {
		const server = sampleLicensesServer();
		const { user, toasts } = open(server);
		await category('marketplace');
		await user.click(screen.getByTestId('backoffice-license-revoke-open'));
		await user.type(await screen.findByTestId(`${PART}-revoke-reason`), 'Το ζήτησε ο γιατρός');
		server.plant('POST', '/revoke', 'saved-lost');
		await user.click(screen.getByTestId(`${PART}-revoke-confirm`));
		await waitFor(() => expect(toasts.current?.message).toBe('Η άδεια ανακλήθηκε'));
		await waitFor(() => expect(screen.queryByTestId(`${PART}-revoke`)).toBeNull());
		expect(server.callsOf('POST', '/revoke')).toHaveLength(1);
	});

	it('🔴 m4: «Ανανέωση και των δύο» only while both run, the word of each one’s own link', async () => {
		open(sampleLicensesServer());
		await category('marketplace');
		expect(screen.getByTestId(`${PART}-both`)).toHaveTextContent('Και οι δύο μαζί');
		cleanup();
		const view = sampleLicensesView();
		view.categories[1].current = sampleLicense(5, 'PAYMENTS');
		open(sampleLicensesServer({ view }));
		await category('marketplace');
		expect(screen.getByTestId(`${PART}-both`)).toHaveTextContent('Ανανέωση και των δύο');
	});

	it('🔴 the days nothing covers before the next licence are said, with «Κάλυψη κενού» to the form that covers them; none, no words', async () => {
		const { user } = open(sampleLicensesServer({ view: sampleLicensesWithGap() }), 'SUPPORT');
		await category('marketplace');
		expect(screen.getByTestId(`${PART}-marketplace-gap`)).toHaveTextContent(
			'Από 7/1/2027 έως 10/1/2027 δεν έχει άδεια.'
		);
		const cover = screen.getByTestId(`${PART}-marketplace-cover`);
		expect(cover).toHaveAttribute('href', sampleDoctorPartLinks.newLicense('marketplace', true));
		await user.click(cover);
		expect(goto).toHaveBeenCalledWith(
			sampleDoctorPartLinks.newLicense('marketplace', true),
			expect.objectContaining({ state: { backofficeDoctorPart: { depth: 1 } } })
		);
		expect(screen.queryByTestId(`${PART}-payments-gap`)).toBeNull();
	});

	it('«‹» goes to the card in place; a failed read may be asked again; no right says so', async () => {
		const server = sampleLicensesServer();
		server.plant('GET', '/licenses', { status: 500 });
		server.plant('GET', '/licenses', { status: 500 });
		const { user } = open(server);
		await user.click(await screen.findByTestId(`${PART}-retry`));
		await category('marketplace');
		await user.click(screen.getByTestId(`${PART}-back`));
		expect(goto).toHaveBeenCalledWith(sampleDoctorPartLinks.doctor, { replace: true });
		cleanup();
		const denied = sampleLicensesServer();
		denied.plant('GET', '/licenses', { status: 403 });
		open(denied);
		expect(await screen.findByTestId(`${PART}-denied`)).toHaveTextContent('Δεν έχετε πρόσβαση εδώ');
	});
});
