import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { resetServerClock } from '$shared/lib/server-clock';
import type { StaffRole } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import { forgetStaffSession } from '$modules/backoffice/api/client';
import { backofficeQueryKeys } from '$modules/backoffice/api/keys';
import { mapStaffLicenses, type StaffLicensesFacts } from '$modules/backoffice/api/licenses';
import {
	SAMPLE_NOW,
	sampleDoctorId,
	sampleDoctorPartLinks,
	sampleLicense,
	sampleLicenseId,
	sampleLicensesServer,
	sampleLicensesView,
	sampleStaffSession
} from '$modules/backoffice/api/licenses/licenses.sample';
import Harness from './license-change.harness.svelte';

const PART = 'backoffice-license-change';
type WireCurrent = NonNullable<
	ReturnType<typeof sampleLicensesView>['categories'][number]['current']
>;

function open(
	server: ReturnType<typeof sampleLicensesServer>,
	licenseId = sampleLicenseId(1),
	role: StaffRole = 'SEMI_ADMIN',
	memory: StaffLicensesFacts | null = null
) {
	vi.stubGlobal('fetch', vi.fn(server.fetch));
	const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
	if (memory) client.setQueryData(backofficeQueryKeys.licenses(sampleDoctorId), memory);
	const toasts = new ToastState();
	render(Harness, {
		props: {
			client,
			toasts,
			session: sampleStaffSession(role),
			doctorId: sampleDoctorId,
			licenseId,
			links: sampleDoctorPartLinks
		}
	});
	return { toasts, user: userEvent.setup({ delay: null }) };
}
const day = async () =>
	(await screen.findByTestId(`${PART}-until`)).querySelector('input') as HTMLInputElement;
const amount = () =>
	within(screen.getByTestId(`${PART}-amount`)).getByRole('textbox') as HTMLInputElement;
const reason = () => screen.getByTestId(`${PART}-reason`) as HTMLTextAreaElement;
const save = () => screen.getByTestId(`${PART}-save`);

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

describe('the end of a licence changed (wave 7.2 · screen 147)', () => {
	it('🔴 opens with the licence as it stands; another day says what it does before the press; one write with the reason', async () => {
		const server = sampleLicensesServer();
		const { user, toasts } = open(server);
		const until = await day();
		await waitFor(() => expect(until.value).toBe('2027-01-10'));
		expect(amount().value).toBe('120');
		expect(screen.getByRole('heading', { name: 'Αλλαγή λήξης, άδεια Marketplace' })).toBeVisible();
		await fireEvent.input(until, { target: { value: '2027-01-06' } });
		expect(await screen.findByTestId(`${PART}-effects`)).toHaveTextContent(
			'Λήγει νωρίτερα. Μετά τις 6/1/2027 ο γιατρός φεύγει από την αναζήτηση.'
		);
		await user.type(reason(), 'Κλείνει το ιατρείο');
		await user.dblClick(save());
		await waitFor(() => expect(goto).toHaveBeenCalledTimes(1));
		expect(goto).toHaveBeenCalledWith(sampleDoctorPartLinks.licenses, { replace: true });
		expect(server.callsOf('POST', '/change')).toEqual([
			{
				method: 'POST',
				path: `/license/licenses/${sampleLicenseId(1)}/change`,
				search: '',
				body: { until: '2027-01-06', reason: 'Κλείνει το ιατρείο' }
			}
		]);
		expect(toasts.current?.message).toBe('Η άδεια άλλαξε');
	});

	it('🔴 shorter while another one follows: the days without a licence are said before the press, and gone when they touch', async () => {
		const view = sampleLicensesView();
		view.categories[0].next = sampleLicense(9, 'MARKETPLACE', {
			state: 'scheduled',
			startsAt: '2027-01-10T22:00:00.000Z',
			endsAt: '2028-01-10T21:59:59.999Z'
		});
		const server = sampleLicensesServer({ view });
		open(server);
		const until = await day();
		await waitFor(() => expect(until.value).toBe('2027-01-10'));
		expect(screen.queryByTestId(`${PART}-gap`)).toBeNull();
		await fireEvent.input(until, { target: { value: '2027-01-06' } });
		expect(await screen.findByTestId(`${PART}-gap`)).toHaveTextContent(
			'Από 7/1/2027 έως 10/1/2027 ο γιατρός δεν θα έχει άδεια Marketplace.'
		);
		expect(server.callsOf('POST', '/change')).toEqual([]);
		await fireEvent.input(until, { target: { value: '2027-01-10' } });
		await waitFor(() => expect(screen.queryByTestId(`${PART}-gap`)).toBeNull());
	});

	it('(negative) nothing changed, no reason, a day before today or an amount emptied: said in their place, nothing is sent', async () => {
		const server = sampleLicensesServer();
		const { user } = open(server);
		const until = await day();
		await user.click(save());
		expect(screen.getByTestId(`${PART}-until`)).toHaveTextContent('Αυτή είναι η τωρινή λήξη.');
		expect(screen.getByText('Γράψτε τον λόγο, με 3 χαρακτήρες ή περισσότερους.')).toBeVisible();
		await fireEvent.input(until, { target: { value: '2027-01-02' } });
		await waitFor(() =>
			expect(screen.getByTestId(`${PART}-until`)).toHaveTextContent(
				'Διαλέξτε τη σημερινή ή μεταγενέστερη ημερομηνία.'
			)
		);
		await user.clear(amount());
		expect(await screen.findByText('Γράψτε ποσό, ή 0 αν δεν χρεώθηκε.')).toBeVisible();
		await user.type(reason(), 'Λόγος');
		await user.click(save());
		expect(server.callsOf('POST', '/change')).toEqual([]);
	});

	it('🔴 M2α · 409: what was written stays, a field nobody touched follows the licence now in force — the amount of somebody else is never written back', async () => {
		const server = sampleLicensesServer();
		const { user } = open(server);
		const until = await day();
		await waitFor(() => expect(until.value).toBe('2027-01-10'));
		await fireEvent.input(until, { target: { value: '2027-06-30' } });
		await user.type(reason(), 'Συμφωνία');
		const current = server.view.categories[0].current as WireCurrent;
		server.view.categories[0].current = {
			...current,
			licenseId: sampleLicenseId(7),
			endsAt: '2027-02-10T21:59:59.999Z',
			cost: 150
		};
		server.plant('POST', '/change', { status: 409 });
		await user.click(save());
		expect(await screen.findByTestId(`${PART}-failure`)).toHaveTextContent(
			'Κάποιος άλλος άλλαξε την άδεια μόλις τώρα.'
		);
		await waitFor(() =>
			expect(screen.getByTestId(`${PART}-effects`)).toHaveTextContent('10/2/2027')
		);
		expect([until.value, reason().value]).toEqual(['2027-06-30', 'Συμφωνία']);
		await waitFor(() => expect(amount().value).toBe('150'));
		await user.click(save());
		await waitFor(() => expect(goto).toHaveBeenCalledTimes(1));
		const last = server.callsOf('POST', '/change').at(-1);
		expect(last?.path).toContain(sampleLicenseId(7));
		expect(last?.body).toEqual({ until: '2027-06-30', reason: 'Συμφωνία' });
		expect(server.view.categories[0].current?.cost).toBe(150);
	});

	it('🔴 M2β: opened from an old memory — the fields follow the fresh licence, it says so, and nothing old is written over the new', async () => {
		const server = sampleLicensesServer();
		const stale = mapStaffLicenses(JSON.parse(JSON.stringify(server.view)));
		const current = server.view.categories[0].current as WireCurrent;
		server.view.categories[0].current = {
			...current,
			licenseId: sampleLicenseId(7),
			endsAt: '2027-03-10T21:59:59.999Z',
			cost: 150
		};
		server.view.categories[0].latestLicenseId = sampleLicenseId(7);
		server.hold('GET', '/licenses');
		const { user } = open(server, sampleLicenseId(1), 'SEMI_ADMIN', stale);
		const until = await day();
		await waitFor(() => expect([until.value, amount().value]).toEqual(['2027-01-10', '120']));
		server.release();
		await waitFor(() => expect([until.value, amount().value]).toEqual(['2027-03-10', '150']));
		expect(screen.getByTestId(`${PART}-moved`)).toHaveTextContent('Η άδεια άλλαξε στο μεταξύ.');
		await user.clear(amount());
		await user.type(amount(), '90,50');
		expect(screen.queryByTestId(`${PART}-moved`)).toBeNull();
		await user.type(reason(), 'Έκπτωση');
		await user.click(save());
		await waitFor(() => expect(goto).toHaveBeenCalledTimes(1));
		expect(server.callsOf('POST', '/change')).toMatchObject([
			{
				path: `/license/licenses/${sampleLicenseId(7)}/change`,
				body: { until: '2027-03-10', cost: 90.5, reason: 'Έκπτωση' }
			}
		]);
	});

	it('🔴 a change whose answer was lost is read again: kept, the page closes as done and nothing is written twice', async () => {
		const server = sampleLicensesServer();
		const { user, toasts } = open(server);
		const until = await day();
		await waitFor(() => expect(until.value).toBe('2027-01-10'));
		await fireEvent.input(until, { target: { value: '2027-06-30' } });
		await user.type(reason(), 'Συμφωνία');
		server.plant('POST', '/change', 'saved-lost');
		await user.click(save());
		await waitFor(() => expect(goto).toHaveBeenCalledTimes(1));
		expect(toasts.current?.message).toBe('Η άδεια άλλαξε');
		expect(server.callsOf('POST', '/change')).toHaveLength(1);
	});

	it('🔴 m3: a press with something missing takes the focus where it is said', async () => {
		const server = sampleLicensesServer();
		const { user } = open(server);
		const until = await day();
		await user.type(reason(), 'Συμφωνία');
		await user.click(save());
		await waitFor(() => expect(document.activeElement).toBe(until));
		await fireEvent.input(until, { target: { value: '2027-06-30' } });
		await user.clear(reason());
		await user.click(save());
		await waitFor(() => expect(document.activeElement).toBe(reason()));
		expect(server.callsOf('POST', '/change')).toEqual([]);
	});

	it('🔴 back office asks nothing of the server: «Δεν έχετε πρόσβαση εδώ»; a licence not in force does not change', async () => {
		const server = sampleLicensesServer();
		open(server, sampleLicenseId(1), 'SUPPORT');
		expect(await screen.findByTestId(`${PART}-denied`)).toHaveTextContent('Δεν έχετε πρόσβαση εδώ');
		expect(server.calls).toEqual([]);
		cleanup();
		const { user } = open(sampleLicensesServer(), sampleLicenseId(3));
		expect(await screen.findByTestId(`${PART}-closed`)).toHaveTextContent(
			'Αυτή η άδεια δεν αλλάζει πια'
		);
		await user.click(screen.getByTestId(`${PART}-leave`));
		expect(goto).toHaveBeenCalledWith(sampleDoctorPartLinks.licenses, { replace: true });
	});
});
