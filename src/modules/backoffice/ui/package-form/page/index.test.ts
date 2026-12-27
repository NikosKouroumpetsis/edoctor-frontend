import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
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
import {
	samplePackages,
	samplePackagesAnswers
} from '$modules/backoffice/api/packages/packages.sample';
import Harness from './package-form.harness.svelte';

const PART = 'backoffice-package-form';
const LIST = '/notification/backoffice/sms-packages';

function open() {
	const packages = samplePackages();
	const server = sampleLicensesServer({ extra: samplePackagesAnswers(packages) });
	vi.stubGlobal('fetch', vi.fn(server.fetch));
	const toasts = new ToastState();
	render(Harness, {
		props: {
			client: new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } }),
			toasts,
			session: sampleStaffSession('SUPPORT'),
			doctorId: sampleDoctorId,
			links: sampleDoctorPartLinks
		}
	});
	return { server, packages, toasts, user: userEvent.setup({ delay: null }) };
}
const units = () => screen.getByTestId(`${PART}-units`) as HTMLInputElement;
const save = () => screen.getByTestId(`${PART}-save`);
const until = () => screen.getByTestId(`${PART}-until`).querySelector('input') as HTMLInputElement;
const pick = (value: string) =>
	screen.getByTestId(`${PART}-end`).querySelector(`[data-value="${value}"]`) as HTMLElement;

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

describe('a new SMS package (wave 7.2 · screen 148)', () => {
	it('🔴 units and no end: one write with the doctor and the units alone, then the packages', async () => {
		const { server, toasts, user } = open();
		await user.type(units(), '5α00');
		expect(units().value).toBe('500');
		await user.dblClick(save());
		await waitFor(() => expect(goto).toHaveBeenCalledTimes(1));
		expect(goto).toHaveBeenCalledWith(sampleDoctorPartLinks.packages, { replace: true });
		expect(server.callsOf('POST', LIST).map((call) => call.body)).toEqual([
			{ doctorId: sampleDoctorId, units: 500 }
		]);
		expect(toasts.current?.message).toBe('Το πακέτο προστέθηκε');
	});

	it('🔴 «Μέχρι ημερομηνία» is written as the end of that day in Greece, with the note', async () => {
		const { server, user } = open();
		await user.type(units(), '100');
		await user.click(pick('until'));
		await fireEvent.input(until(), { target: { value: '2027-06-30' } });
		await user.type(screen.getByTestId(`${PART}-note`), ' Δώρο ');
		await user.click(save());
		await waitFor(() => expect(goto).toHaveBeenCalledTimes(1));
		expect(server.callsOf('POST', LIST)[0].body).toEqual({
			doctorId: sampleDoctorId,
			units: 100,
			expiresAt: '2027-06-30T20:59:59.999Z',
			note: 'Δώρο'
		});
	});

	it('🔴 Enter sends it too, with the second field on the page', async () => {
		const { server, user } = open();
		await user.click(pick('until'));
		await fireEvent.input(until(), { target: { value: '2027-06-30' } });
		await user.type(units(), '100{Enter}');
		await waitFor(() => expect(server.callsOf('POST', LIST)).toHaveLength(1));
	});

	it('(negative) no units, too many, no day or one before today: said in their place, nothing is sent', async () => {
		const { server, user } = open();
		await user.click(pick('until'));
		await user.click(save());
		expect(await screen.findByText('Γράψτε από 1 έως 100.000 μονάδες.')).toBeVisible();
		expect(screen.getByText('Διαλέξτε ημερομηνία.')).toBeVisible();
		await user.type(units(), '100001');
		await fireEvent.input(until(), { target: { value: '2027-01-02' } });
		expect(
			await screen.findByText('Διαλέξτε τη σημερινή ή μεταγενέστερη ημερομηνία.')
		).toBeVisible();
		await user.click(save());
		expect(server.callsOf('POST', LIST)).toEqual([]);
	});

	it('🔴 B1: every press of the same package carries ONE reservation — a second press after a lost answer adds nothing twice', async () => {
		const { server, packages, user } = open();
		const before = packages.length;
		server.plant('POST', LIST, 'saved-lost');
		await user.type(units(), '500');
		await user.click(save());
		expect(await screen.findByTestId(`${PART}-failure`)).toHaveTextContent(
			'Πατήστε ξανά: το ίδιο πακέτο δεν προστίθεται δεύτερη φορά.'
		);
		expect(units().value).toBe('500');
		await user.click(save());
		await waitFor(() => expect(goto).toHaveBeenCalledTimes(1));
		const [first, second] = server.callsOf('POST', LIST).map((call) => call.key);
		expect(first).toMatch(/^[0-9a-f-]{36}$/u);
		expect(second).toBe(first);
		expect(packages).toHaveLength(before + 1);
	});

	it('🔴 B1: another field is another package and another reservation; while the lost one is not known, it says so and leads to the packages', async () => {
		const { server, user } = open();
		server.plant('POST', LIST, 'saved-lost');
		await user.type(units(), '500');
		await user.click(save());
		await screen.findByTestId(`${PART}-failure`);
		await user.type(screen.getByTestId(`${PART}-note`), 'Δώρο');
		expect(await screen.findByTestId(`${PART}-unsure`)).toHaveTextContent(
			'Δεν ξέρουμε αν προστέθηκε το προηγούμενο πακέτο.'
		);
		await user.click(screen.getByTestId(`${PART}-unsure-action`));
		expect(goto).toHaveBeenCalledWith(sampleDoctorPartLinks.packages, { replace: true });
		await user.click(save());
		await waitFor(() => expect(server.callsOf('POST', LIST)).toHaveLength(2));
		const [first, second] = server.callsOf('POST', LIST).map((call) => call.key);
		expect(second).not.toBe(first);
	});

	it('🔴 B1: still being written ⇒ the same reservation again; one that was another’s ⇒ a new one', async () => {
		const { server, user } = open();
		server.plant('POST', LIST, { status: 409, message: 'Already exist: IDEMPOTENCY_IN_PROGRESS' });
		server.plant('POST', LIST, { status: 409, message: 'Already exist: IDEMPOTENCY_KEY_REUSED' });
		await user.type(units(), '500');
		await user.click(save());
		expect(await screen.findByTestId(`${PART}-failure`)).toHaveTextContent(
			'Το πακέτο προστίθεται ακόμη.'
		);
		await user.click(save());
		await waitFor(() =>
			expect(screen.getByTestId(`${PART}-failure`)).toHaveTextContent('Δεν αποθηκεύτηκε.')
		);
		await user.click(save());
		await waitFor(() => expect(goto).toHaveBeenCalledTimes(1));
		const [first, second, third] = server.callsOf('POST', LIST).map((call) => call.key);
		expect(second).toBe(first);
		expect(third).not.toBe(first);
	});

	it('🔴 m3: a press with something missing takes the focus to the first of it, in the page’s order', async () => {
		const { user } = open();
		await user.click(pick('until'));
		await user.click(save());
		await waitFor(() => expect(document.activeElement).toBe(units()));
		await user.type(units(), '5');
		await user.click(save());
		await waitFor(() => expect(document.activeElement).toBe(until()));
	});

	it('a refusal says why and keeps the form', async () => {
		const { server, user } = open();
		server.plant('POST', LIST, { status: 403 });
		await user.type(units(), '500');
		await user.click(save());
		expect(await screen.findByTestId(`${PART}-failure`)).toHaveTextContent(
			'Η ενέργεια δεν έγινε. Ανανεώστε τη σελίδα και δοκιμάστε ξανά.'
		);
		expect(screen.queryByTestId(`${PART}-unsure`)).toBeNull();
		expect(units().value).toBe('500');
	});
});
