import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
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
	sampleLicenseId,
	sampleLicensesServer,
	sampleLicensesWithGap,
	sampleStaffSession
} from '$modules/backoffice/api/licenses/licenses.sample';
import Harness from './license-form.harness.svelte';

/*
 * Wave 7.2 · screen 147 «Νέα άδεια ή ανανέωση» (owner 26/12 Ε1, Ε1β): the form over the team's API in memory, on noon of
 * 3/1/2027 — the search's licence ends on 10/1/2027, the till's ended on 30/11/2026.
 */
const BASE = `/license/doctors/${sampleDoctorId}/licenses`;

type Server = ReturnType<typeof sampleLicensesServer>;

function open(
	server: Server,
	preset: 'marketplace' | 'payments' | 'both' | null = null,
	locale: 'el' | 'en' = 'el',
	cover = false
) {
	vi.stubGlobal('fetch', vi.fn(server.fetch));
	const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
	const toasts = new ToastState();
	render(Harness, {
		props: {
			client,
			toasts,
			session: sampleStaffSession('SUPPORT'),
			doctorId: sampleDoctorId,
			preset,
			cover,
			links: sampleDoctorPartLinks,
			locale
		}
	});
	return { client, toasts, user: userEvent.setup({ delay: null }) };
}

const PART = 'backoffice-license-form';
const which = () => screen.findByTestId(`${PART}-which`);
const save = () => screen.getByTestId(`${PART}-save`);
const term = (license: 'marketplace' | 'payments') => screen.getByTestId(`${PART}-term-${license}`);
const pick = (group: HTMLElement, value: string) =>
	group.querySelector(`[data-value="${value}"]`) as HTMLElement;
const amount = (license: 'marketplace' | 'payments') =>
	within(screen.getByTestId(`${PART}-amount-${license}`)).getByRole('textbox') as HTMLInputElement;
const days = async () =>
	[...(await screen.findByTestId(`${PART}-days`)).querySelectorAll('[data-row]')].map((row) =>
		row.textContent?.replace(/\s+/gu, ' ').trim()
	);
const quotes = (server: Server) => server.callsOf('POST', '/quote');
const grants = (server: Server) =>
	server.calls.filter((call) => call.method === 'POST' && call.path === BASE);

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

describe('a new licence or a renewal (wave 7.2 · screen 147)', () => {
	it('opens with nothing chosen but what the address names; each licence says how it stands, and no length is chosen by the page', async () => {
		const server = sampleLicensesServer();
		open(server, 'marketplace');
		const rows = within(await which()).getAllByRole('radio');
		expect(rows.map((row) => row.textContent?.replace(/\s+/gu, ' ').trim())).toEqual([
			'Marketplace Έως 10/1/2027',
			'Πληρωμών Έληξε στις 30/11/2026',
			'Και οι δύο Αποθηκεύονται μαζί, με δική τους λήξη και ποσό.'
		]);
		expect(rows[0]).toHaveAttribute('aria-checked', 'true');
		expect(
			within(term('marketplace'))
				.getAllByRole('radio')
				.map((row) => [row.textContent?.trim(), row.getAttribute('aria-checked')])
		).toEqual([
			['6 μήνες', 'false'],
			['12 μήνες', 'false'],
			['24 μήνες', 'false'],
			['Μέχρι ημερομηνία', 'false']
		]);
		expect(save()).toBeDisabled();
		expect(quotes(server)).toEqual([]);
	});

	it('🔴 the days are the SERVER’s: asked for the choice, «Αποθήκευση» sleeps until they come, then ONE write with the same choice', async () => {
		const server = sampleLicensesServer();
		server.hold('POST', '/quote');
		const { user, toasts } = open(server, 'marketplace');
		await which();
		await user.click(pick(term('marketplace'), '12'));
		await waitFor(() => expect(quotes(server)).toHaveLength(1));
		expect(screen.getByTestId(`${PART}-result`)).toHaveTextContent('Βρίσκουμε τις ημερομηνίες…');
		expect(save()).toBeDisabled();
		await user.click(save());
		expect(grants(server)).toEqual([]);
		server.release();
		expect(await days()).toEqual(['Marketplace από 11/1/2027 έως 10/1/2028']);
		await user.type(amount('marketplace'), '120,50');
		await user.type(screen.getByTestId(`${PART}-note`), ' Κατάθεση ');
		await user.dblClick(save());
		await waitFor(() => expect(goto).toHaveBeenCalledTimes(1));
		expect(goto).toHaveBeenCalledWith(sampleDoctorPartLinks.licenses, { replace: true });
		expect(quotes(server)).toHaveLength(1);
		expect(grants(server).map((call) => call.body)).toEqual([
			{
				items: [
					{
						category: 'MARKETPLACE',
						term: { months: 12 },
						cost: 120.5,
						basedOnLicenseId: sampleLicenseId(1)
					}
				],
				comment: 'Κατάθεση'
			}
		]);
		expect(toasts.current?.message).toBe('Η άδεια αποθηκεύτηκε');
	});

	it('🔴 Ε1β: both together start with one length for both, each its own amount, the total under them, one write for the two', async () => {
		const server = sampleLicensesServer();
		const { user, toasts } = open(server, 'both');
		await which();
		expect(screen.getByRole('switch', { name: 'Ίδια διάρκεια και για τις δύο' })).toHaveAttribute(
			'aria-checked',
			'true'
		);
		expect(screen.queryByTestId(`${PART}-term-payments`)).toBeNull();
		await user.click(pick(term('marketplace'), '6'));
		expect(await days()).toEqual([
			'Marketplace από 11/1/2027 έως 10/7/2027',
			'Πληρωμών από 3/1/2027 έως 3/7/2027'
		]);
		expect(screen.getByTestId(`${PART}-total`)).toHaveTextContent('–');
		await user.type(amount('marketplace'), '120,10');
		await user.type(amount('payments'), '60,2');
		expect(screen.getByTestId(`${PART}-total`).textContent).toMatch(/Σύνολο\s*180,30/u);
		await user.click(save());
		await waitFor(() => expect(goto).toHaveBeenCalledTimes(1));
		expect(grants(server)).toHaveLength(1);
		expect(grants(server)[0].body).toMatchObject({
			items: [
				{ category: 'MARKETPLACE', term: { months: 6 }, cost: 120.1 },
				{ category: 'PAYMENTS', term: { months: 6 }, cost: 60.2 }
			]
		});
		expect(toasts.current?.message).toBe('Αποθηκεύτηκαν και οι δύο άδειες');
	});

	it('🔴 Ε1β: apart, each licence keeps its own length and day; together again, one length goes to both', async () => {
		const server = sampleLicensesServer();
		const { user } = open(server, 'both');
		await which();
		await user.click(pick(term('marketplace'), '24'));
		const same = screen.getByRole('switch', { name: 'Ίδια διάρκεια και για τις δύο' });
		await user.click(same);
		expect(pick(term('payments'), '24')).toHaveAttribute('aria-checked', 'true');
		await user.click(pick(term('payments'), 'until'));
		expect(save()).toBeDisabled();
		const day = screen
			.getByTestId(`${PART}-term-payments-until`)
			.querySelector('input') as HTMLInputElement;
		expect(day.min).toBe('2027-01-03');
		await fireEvent.input(day, { target: { value: '2027-06-30' } });
		await waitFor(() =>
			expect(quotes(server).at(-1)?.body).toMatchObject({
				items: [
					{ category: 'MARKETPLACE', term: { months: 24 } },
					{ category: 'PAYMENTS', term: { until: '2027-06-30' } }
				]
			})
		);
		await user.click(same);
		await waitFor(() => expect(screen.queryByTestId(`${PART}-term-payments`)).toBeNull());
		await waitFor(() =>
			expect(quotes(server).at(-1)?.body).toMatchObject({
				items: [{ term: { months: 24 } }, { term: { months: 24 } }]
			})
		);
	});

	it('🔴 422: which licence already runs and until when is said where the days stand; another day brings them', async () => {
		const server = sampleLicensesServer();
		const { user } = open(server, 'both');
		await which();
		await user.click(pick(term('marketplace'), 'until'));
		const day = screen
			.getByTestId(`${PART}-term-marketplace-until`)
			.querySelector('input') as HTMLInputElement;
		await fireEvent.input(day, { target: { value: '2027-01-08' } });
		expect(await screen.findByTestId(`${PART}-result-failure`)).toHaveTextContent(
			'Η άδεια Marketplace ισχύει ήδη έως 10/1/2027. Διαλέξτε μεταγενέστερη ημερομηνία.'
		);
		expect(screen.queryByTestId(`${PART}-result-retry`)).toBeNull();
		expect(save()).toBeDisabled();
		await fireEvent.input(day, { target: { value: '2027-12-31' } });
		expect(await days()).toEqual([
			'Marketplace από 11/1/2027 έως 31/12/2027',
			'Πληρωμών από 3/1/2027 έως 31/12/2027'
		]);
		expect(save()).toBeEnabled();
	});

	it('🔴 409: somebody else was first — it says so, reads again, every choice stays, and the NEW days are shown before a second press', async () => {
		const server = sampleLicensesServer();
		const { user } = open(server, 'marketplace');
		await which();
		await user.click(pick(term('marketplace'), '6'));
		await user.type(amount('marketplace'), '90');
		expect(await days()).toEqual(['Marketplace από 11/1/2027 έως 10/7/2027']);
		server.race('MARKETPLACE');
		await user.click(save());
		const conflict = await screen.findByTestId(`${PART}-conflict`);
		expect(conflict).toHaveTextContent('Κάποιος άλλος άλλαξε την άδεια μόλις τώρα.');
		// Beside the button that was pressed, never at the form's top.
		expect(
			screen.getByTestId(`${PART}-note`).compareDocumentPosition(conflict) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		await waitFor(async () =>
			expect(await days()).toEqual(['Marketplace από 11/7/2027 έως 10/1/2028'])
		);
		expect(pick(term('marketplace'), '6')).toHaveAttribute('aria-checked', 'true');
		expect(amount('marketplace').value).toBe('90');
		expect(goto).not.toHaveBeenCalled();
		await user.click(save());
		await waitFor(() => expect(goto).toHaveBeenCalledTimes(1));
		const [first, second] = grants(server).map(
			(call) => (call.body as { items: { basedOnLicenseId: string }[] }).items[0].basedOnLicenseId
		);
		expect(first).toBe(sampleLicenseId(1));
		expect(second).not.toBe(first);
	});

	it('🔴 M1: an answer that was lost — the doctor is read again, a licence that IS there is said as the success it is, and nothing new is offered', async () => {
		const server = sampleLicensesServer();
		const { user } = open(server, 'marketplace');
		await which();
		await user.click(pick(term('marketplace'), '12'));
		await days();
		await user.type(amount('marketplace'), '120');
		server.plant('POST', '/licenses', 'saved-lost');
		await user.click(save());
		expect(await screen.findByTestId(`${PART}-saved`)).toHaveTextContent(
			'Η άδεια έχει ήδη ανανεωθεί έως 10/1/2028'
		);
		expect(screen.queryByTestId(`${PART}-save`)).toBeNull();
		expect(screen.queryByTestId(`${PART}-which`)).toBeNull();
		expect(grants(server)).toHaveLength(1);
		await user.click(screen.getByTestId(`${PART}-leave`));
		expect(goto).toHaveBeenCalledWith(sampleDoctorPartLinks.licenses, { replace: true });
	});

	it('🔴 M1: with the doctor not read either, the words stand beside the button — and the next press reads before it writes', async () => {
		const server = sampleLicensesServer();
		const { user } = open(server, 'both');
		await which();
		await user.click(pick(term('marketplace'), '6'));
		await days();
		server.plant('POST', '/licenses', 'saved-lost');
		server.plant('GET', '/licenses', { status: 503 });
		server.plant('GET', '/licenses', { status: 503 });
		server.plant('GET', '/licenses', { status: 503 });
		server.plant('GET', '/licenses', { status: 503 });
		await user.click(save());
		const failure = await screen.findByTestId(`${PART}-failure`);
		expect(failure).toHaveTextContent('Δεν πήραμε απάντηση. Ελέγξτε τη σύνδεσή σας');
		expect(
			screen.getByTestId(`${PART}-note`).compareDocumentPosition(failure) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		await user.click(save());
		await waitFor(() =>
			expect(screen.getByTestId(`${PART}-failure`)).toHaveTextContent('Δεν πήραμε απάντηση.')
		);
		expect(grants(server)).toHaveLength(1);
		await user.click(save());
		const saved = await screen.findByTestId(`${PART}-saved`);
		expect(saved).toHaveTextContent('Έχουν ήδη αποθηκευτεί και οι δύο άδειες');
		expect(saved).toHaveTextContent('Marketplace: έως 10/7/2027');
		expect(saved).toHaveTextContent('Πληρωμών: έως 3/7/2027');
		expect(grants(server)).toHaveLength(1);
	});

	it('🔴 M1: a press that never reached the server is said as not kept, and may be pressed again', async () => {
		const server = sampleLicensesServer();
		const { user } = open(server, 'marketplace');
		await which();
		await user.click(pick(term('marketplace'), '6'));
		await days();
		server.plant('POST', '/licenses', 'lost');
		await user.click(save());
		expect(await screen.findByTestId(`${PART}-failure`)).toHaveTextContent(
			'Δεν πήραμε απάντηση και η άδεια δεν έχει αλλάξει. Πατήστε ξανά.'
		);
		await user.click(save());
		await waitFor(() => expect(goto).toHaveBeenCalledTimes(1));
		expect(server.view.categories[0].next?.endsAt).toBe('2027-07-10T20:59:59.999Z');
		expect(server.view.categories[0].history).toHaveLength(1);
	});

	it('🔴 «Κάλυψη κενού» opens on «Μέχρι» the day before the next licence: the new one stands between the two', async () => {
		const server = sampleLicensesServer({ view: sampleLicensesWithGap() });
		const { user } = open(server, 'marketplace', 'el', true);
		expect(within(await which()).getAllByRole('radio')[0]).toHaveTextContent(
			'Έως 6/1/2027. Από 7/1/2027 έως 10/1/2027 δεν έχει άδεια.'
		);
		expect(await days()).toEqual(['Marketplace από 7/1/2027 έως 10/1/2027']);
		expect(pick(term('marketplace'), 'until')).toHaveAttribute('aria-checked', 'true');
		expect(screen.getByTestId(`${PART}-term-marketplace-until`).querySelector('input')).toHaveValue(
			'2027-01-10'
		);
		await user.click(save());
		await waitFor(() => expect(goto).toHaveBeenCalledTimes(1));
		expect(grants(server)[0].body).toMatchObject({
			items: [{ term: { until: '2027-01-10' }, basedOnLicenseId: sampleLicenseId(9) }]
		});
		expect(server.view.categories[0].next?.endsAt).toBe('2027-01-10T21:59:59.999Z');
	});

	it('the days that did not come may be asked again; a refused write says why and keeps what was written', async () => {
		const server = sampleLicensesServer();
		server.plant('POST', '/quote', { status: 503 });
		server.plant('POST', '/quote', { status: 503 });
		const { user } = open(server, 'payments');
		await which();
		await user.click(pick(term('payments'), '12'));
		await user.click(await screen.findByTestId(`${PART}-result-retry`));
		await days();
		server.plant('POST', '/licenses', { status: 403 });
		await user.click(save());
		expect(await screen.findByTestId(`${PART}-failure`)).toHaveTextContent(
			'Η ενέργεια δεν έγινε. Ανανεώστε τη σελίδα και δοκιμάστε ξανά.'
		);
		expect(pick(term('payments'), '12')).toHaveAttribute('aria-checked', 'true');
	});

	it('(negative) no licence of the address, a doctor not found, a failed read: no form, and the one way on', async () => {
		const missing = sampleLicensesServer();
		missing.plant('GET', '/licenses', { status: 404 });
		open(missing);
		expect(await screen.findByTestId(`${PART}-missing`)).toHaveTextContent('Ο γιατρός δεν βρέθηκε');
		cleanup();
		const failing = sampleLicensesServer();
		failing.plant('GET', '/licenses', { status: 500 });
		failing.plant('GET', '/licenses', { status: 500 });
		const { user } = open(failing);
		await user.click(await screen.findByTestId(`${PART}-retry`));
		expect(within(await which()).queryByRole('radio', { checked: true })).toBeNull();
		expect(screen.getByTestId(`${PART}-result`)).toHaveTextContent('Διαλέξτε άδεια και διάρκεια');
	});

	it('in English every word of it is English', async () => {
		const server = sampleLicensesServer();
		const { user } = open(server, 'both', 'en');
		await which();
		await user.click(pick(term('marketplace'), '6'));
		expect((await days())[0]).toBe('Marketplace from Jan 11, 2027 until Jul 10, 2027');
		expect(screen.getByTestId(PART).textContent).not.toMatch(/[α-ωά-ώ]/iu);
	});
});
