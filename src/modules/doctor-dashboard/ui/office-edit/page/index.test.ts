import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { NO_OFFICE_AMENITIES } from '$shared/lib/office-form';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import {
	SAMPLE_OFFICE_A,
	sampleOfficeDetail
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import { phoneNumberOf, phoneNumberShown } from '$modules/auth/lib/identifier';
import type { DoctorOfficeEditPage } from '../types';
import Harness from './office-edit.harness.svelte';

/*
 * Wave 5.3 · screen 87, «Πώς θα σας βρουν» · «Παροχές» · «Πληρωμές» (U-233.1, D-W53-39 / 40): each page with the server
 * stubbed at `fetch` — the registration's pieces, «Άκυρο · Αποθήκευση», ONE `PATCH` of the page's group, the refusals.
 * Made-up offices only; the phone's rule is the sign-in's (the screen composes it).
 */

type Call = { path: string; method: string; body?: unknown };
let calls: Call[];
let detail: () => Response;
let change: (body: unknown) => Response;

const json = (data: unknown, status = 200) =>
	new Response(JSON.stringify({ status: 'success', message: '', data }), { status });
const refusal = (status: number, errorMessage: string) =>
	new Response(JSON.stringify({ errorCode: 'EC415', errorMessage }), { status });
const user = () => userEvent.setup({ delay: null });
const OFFICE_PATH = `/doctor/profile/offices/${SAMPLE_OFFICE_A}`;
const patches = () => calls.filter((call) => call.method === 'PATCH');

beforeEach(() => {
	calls = [];
	detail = () => json(sampleOfficeDetail());
	change = () => json(sampleOfficeDetail());
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init: RequestInit = {}) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const method = init.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v\d+/u, '');
			const body = init.body ? JSON.parse(String(init.body)) : undefined;
			calls.push({ path, method, body });
			if (path === OFFICE_PATH && method === 'PATCH') return change(body);
			if (path === OFFICE_PATH) return detail();
			return json({});
		})
	);
});

afterEach(() => vi.unstubAllGlobals());

function open(page: DoctorOfficeEditPage) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	const toasts = new ToastState();
	const expire = vi.fn();
	const session = new Session({
		status: () => 'member',
		member: () => ({ firstName: 'Ελένη' }),
		signOut: async () => undefined,
		expire
	});
	const onClose = vi.fn();
	const onGone = vi.fn();
	const onWrite = vi.fn();
	const view = render(Harness, {
		props: {
			client,
			session,
			toasts,
			officeId: SAMPLE_OFFICE_A,
			page,
			phone: { compose: phoneNumberOf, show: phoneNumberShown },
			onClose,
			onGone,
			onWrite
		}
	});
	return { ...view, client, toasts, expire, onClose, onGone, onWrite };
}

describe('«Πώς θα σας βρουν» of an office (wave 5.3 · screen 87)', () => {
	it('🔴 D-W53-39 · D-W53-40 (`87-office/shots/m-reach.png`): the street over the title, the line, the registration’s three fields filled — the phone as the sign-in shows it, the floor, the directions with their count — and «Άκυρο · Αποθήκευση»; «‹» only below 950', async () => {
		open('reach');
		const page = await screen.findByTestId('doctor-office-reach');
		expect(within(page).getByText('Λεωφ. Κηφισίας 120')).toBeInTheDocument();
		expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent('Πώς θα σας βρουν');
		expect(page).toHaveTextContent('Τα βλέπουν οι ασθενείς στη σελίδα σας, κάτω από τη διεύθυνση.');
		expect(page).toHaveTextContent('Χρειάζεται για να ανοίξουν οι ώρες του ιατρείου.');
		expect(screen.getByTestId('doctor-office-phone')).toHaveValue('2106924410');
		expect(screen.getByLabelText('Όροφος')).toHaveValue('2ος');
		expect(screen.getByTestId('doctor-office-getting-there')).toHaveValue(
			'Είσοδος από την Κηφισίας, δίπλα στο φαρμακείο.'
		);
		expect(screen.getByTestId('doctor-office-getting-there-counter')).toHaveTextContent('46/1000');
		expect(screen.getByTestId('doctor-office-edit-cancel')).toHaveTextContent('Άκυρο');
		expect(screen.getByTestId('doctor-office-edit-save')).toHaveTextContent('Αποθήκευση');
		expect(screen.getByTestId('doctor-office-edit-back')).toHaveAttribute(
			'href',
			`/doctor/practice-settings/offices/${SAMPLE_OFFICE_A}`
		);
		expect(screen.getByTestId('doctor-office-edit-back').parentElement).toHaveClass('split:hidden');
	});

	it('🔴 D-W53-30 · W8-Σ1: «Αποθήκευση» is ONE `PATCH` of the details group — the phone in the server’s form, the floor, the directions — then every read of the office again, «Αποθηκεύτηκε. Φαίνεται αμέσως στη σελίδα σας.», the office', async () => {
		const view = open('reach');
		await screen.findByTestId('doctor-office-reach');
		const invalidate = vi.spyOn(view.client, 'invalidateQueries');
		const show = vi.spyOn(view.toasts, 'show');
		await user().clear(screen.getByTestId('doctor-office-phone'));
		await user().type(screen.getByTestId('doctor-office-phone'), '210 412 3456');
		await user().click(screen.getByRole('button', { name: 'Ψηλότερος όροφος' }));
		await user().click(screen.getByTestId('doctor-office-edit-save'));
		await waitFor(() => expect(view.onClose).toHaveBeenCalledTimes(1));
		expect(patches()).toEqual([
			{
				path: OFFICE_PATH,
				method: 'PATCH',
				body: {
					details: {
						phone: '+302104123456',
						floor: 3,
						gettingThere: 'Είσοδος από την Κηφισίας, δίπλα στο φαρμακείο.'
					}
				}
			}
		]);
		const keys = invalidate.mock.calls.map(([filters]) => JSON.stringify(filters?.queryKey));
		for (const key of [
			doctorDashboardQueryKeys.office(SAMPLE_OFFICE_A),
			doctorDashboardQueryKeys.offices(),
			doctorDashboardQueryKeys.officeCards(),
			doctorDashboardQueryKeys.readiness(),
			doctorDashboardQueryKeys.profile()
		]) {
			expect(keys).toContain(JSON.stringify(key));
		}
		expect(view.onWrite).toHaveBeenCalled();
		expect(show).toHaveBeenCalledWith({ message: 'Αποθηκεύτηκε. Φαίνεται αμέσως στη σελίδα σας.' });
	});

	it('🔴 D-W53-40 · D-W53-30 (`m-reacherr.png`): the phone of an office with hours and appointments does not go — «Το ιατρείο έχει ώρες και ραντεβού: το τηλέφωνο δεν αφαιρείται.»; without them «Συμπληρώστε το τηλέφωνο του ιατρείου.»; nothing is sent', async () => {
		const first = open('reach');
		await screen.findByTestId('doctor-office-reach');
		await user().clear(screen.getByTestId('doctor-office-phone'));
		await user().click(screen.getByTestId('doctor-office-edit-save'));
		expect(
			await screen.findByText('Το ιατρείο έχει ώρες και ραντεβού: το τηλέφωνο δεν αφαιρείται.')
		).toBeInTheDocument();
		expect(screen.getByTestId('doctor-office-phone')).toHaveAttribute('aria-invalid', 'true');
		first.unmount();
		detail = () =>
			json(sampleOfficeDetail({ phone: null, weeklyHours: [], activeAppointments: 0 }));
		open('reach');
		await screen.findByTestId('doctor-office-reach');
		await user().click(screen.getByTestId('doctor-office-edit-save'));
		expect(await screen.findByText('Συμπληρώστε το τηλέφωνο του ιατρείου.')).toBeInTheDocument();
		expect(patches()).toEqual([]);
	});

	it('U-65.6 · W8-Σ1 (negative): a phone that cannot be a number says «Συμπληρώστε έγκυρο τηλέφωνο.» once left, nothing is sent; the server’s own refusals of the phone are said under it; the directions are cut at 1000', async () => {
		open('reach');
		await screen.findByTestId('doctor-office-reach');
		await user().clear(screen.getByTestId('doctor-office-phone'));
		await user().type(screen.getByTestId('doctor-office-phone'), '210abc');
		await user().tab();
		expect(await screen.findByText('Συμπληρώστε έγκυρο τηλέφωνο.')).toBeInTheDocument();
		await user().click(screen.getByTestId('doctor-office-edit-save'));
		expect(patches()).toEqual([]);
		await fireEvent.input(screen.getByTestId('doctor-office-getting-there'), {
			target: { value: `<img src=x onerror=alert(1)>${'α'.repeat(1001)}` }
		});
		expect(screen.getByTestId('doctor-office-getting-there-counter')).toHaveTextContent(
			'1000/1000'
		);
		expect(document.querySelector('img')).toBeNull();
		change = () => refusal(409, 'Already exist: DOCTOR_OFFICE_PHONE_REQUIRED');
		await user().clear(screen.getByTestId('doctor-office-phone'));
		await user().type(screen.getByTestId('doctor-office-phone'), '+357 22 123456');
		await user().click(screen.getByTestId('doctor-office-edit-save'));
		expect(
			await screen.findByText('Το ιατρείο έχει ώρες και ραντεβού: το τηλέφωνο δεν αφαιρείται.')
		).toBeInTheDocument();
		change = () => refusal(422, 'Validation failed fields: phone must be +30 and 10 digits.');
		await user().type(screen.getByTestId('doctor-office-phone'), '7');
		await user().click(screen.getByTestId('doctor-office-edit-save'));
		expect(await screen.findByText('Συμπληρώστε έγκυρο τηλέφωνο.')).toBeInTheDocument();
	});

	it('🔴 D-W53-30: brought down to the ground floor, an office the server keeps with an elevator loses it in the SAME write', async () => {
		detail = () => json(sampleOfficeDetail({ floor: 1 }));
		const view = open('reach');
		await screen.findByTestId('doctor-office-reach');
		await user().click(screen.getByRole('button', { name: 'Χαμηλότερος όροφος' }));
		await user().click(screen.getByTestId('doctor-office-edit-save'));
		await waitFor(() => expect(view.onClose).toHaveBeenCalled());
		expect(patches()[0].body).toMatchObject({
			details: { floor: 0 },
			amenities: { elevator: false, parking: true }
		});
	});

	it('«Άκυρο» leaves the office as it was: nothing is sent', async () => {
		const view = open('reach');
		await screen.findByTestId('doctor-office-reach');
		await user().type(screen.getByTestId('doctor-office-phone'), '9');
		await user().click(screen.getByTestId('doctor-office-edit-cancel'));
		expect(view.onClose).toHaveBeenCalledTimes(1);
		expect(patches()).toEqual([]);
	});
});

describe('«Παροχές» of an office (wave 5.3 · screen 87)', () => {
	it('🔴 D-W53-39 (`87-office/shots/m-amen.png`): the registration’s cards with the office’s own chosen, the details under their card; «Αποθήκευση» sends the amenities group, every detail with its parent (Ε6)', async () => {
		const view = open('amenities');
		const page = await screen.findByTestId('doctor-office-amenities');
		expect(within(page).getByRole('heading', { level: 2, name: 'Παροχές' })).toBeInTheDocument();
		expect(page).toHaveTextContent('Διαλέξτε όσα ισχύουν. Τα βλέπουν στη σελίδα σας.');
		expect(screen.getByTestId('doctor-office-amenity-parking')).toHaveAttribute(
			'aria-checked',
			'true'
		);
		expect(screen.getByTestId('doctor-office-amenity-elevator')).toHaveTextContent(
			'Το ιατρείο είναι στον 2ο όροφο.'
		);
		expect(screen.getByTestId('doctor-office-parking-kind-PUBLIC_NEARBY')).toHaveAttribute(
			'aria-checked',
			'true'
		);
		await user().click(screen.getByTestId('doctor-office-amenity-disabilityAccess'));
		await user().click(screen.getByTestId('doctor-office-edit-save'));
		await waitFor(() => expect(view.onClose).toHaveBeenCalled());
		expect(patches()[0].body).toEqual({
			amenities: {
				...NO_OFFICE_AMENITIES,
				parking: true,
				parkingKinds: ['PUBLIC_NEARBY'],
				elevator: true,
				nearPublicTransport: true
			}
		});
	});

	it('record §6.8: on the ground floor there is no elevator to choose', async () => {
		detail = () => json(sampleOfficeDetail({ floor: 0 }));
		open('amenities');
		await screen.findByTestId('doctor-office-amenities');
		expect(screen.queryByTestId('doctor-office-amenity-elevator')).toBeNull();
	});
});

describe('«Πληρωμές» of an office (wave 5.3 · screen 87)', () => {
	it('🔴 U-111.2 · D-W53-40 (`m-pay-end.png`, `m-payerr.png`): the five with the office’s own chosen; none chosen ⇒ «Διαλέξτε τουλάχιστον έναν τρόπο.» and nothing is sent; one chosen ⇒ the ways go', async () => {
		const view = open('payments');
		const page = await screen.findByTestId('doctor-office-payments');
		expect(page).toHaveTextContent('Διαλέξτε τουλάχιστον έναν τρόπο. Τους βλέπουν στη σελίδα σας.');
		for (const way of ['CASH', 'CARD', 'IRIS']) {
			expect(screen.getByTestId(`doctor-office-payment-${way}`)).toHaveAttribute(
				'aria-checked',
				'true'
			);
		}
		for (const way of ['CASH', 'CARD', 'IRIS']) {
			await user().click(screen.getByTestId(`doctor-office-payment-${way}`));
		}
		await user().click(screen.getByTestId('doctor-office-edit-save'));
		expect(await screen.findByTestId('doctor-office-payments-error')).toHaveTextContent(
			'Διαλέξτε τουλάχιστον έναν τρόπο.'
		);
		expect(patches()).toEqual([]);
		await user().click(screen.getByTestId('doctor-office-payment-STUDENT_CARD'));
		expect(screen.queryByTestId('doctor-office-payments-error')).toBeNull();
		await user().click(screen.getByTestId('doctor-office-edit-save'));
		await waitFor(() => expect(view.onClose).toHaveBeenCalled());
		expect(patches()[0].body).toEqual({ paymentOptions: ['STUDENT_CARD'] });
	});

	it('the read’s states and refusals: a 429 says «Πολλές προσπάθειες…» and keeps the choice; 🔴 D-W53-15 an office that is not the doctor’s leaves for the list; a `401` ends the session', async () => {
		change = () => refusal(429, 'Too many requests');
		const busy = open('payments');
		await screen.findByTestId('doctor-office-payments');
		await user().click(screen.getByTestId('doctor-office-edit-save'));
		expect(await screen.findByTestId('doctor-office-edit-failure')).toHaveTextContent(/Πολλές/u);
		expect(screen.getByTestId('doctor-office-payment-CASH')).toHaveAttribute(
			'aria-checked',
			'true'
		);
		busy.unmount();
		detail = () => refusal(403, 'Forbidden: office is not accessible to this account.');
		const foreign = open('payments');
		await waitFor(() => expect(foreign.onGone).toHaveBeenCalledTimes(1));
		foreign.unmount();
		change = () => refusal(401, 'Unauthorized');
		detail = () => json(sampleOfficeDetail());
		const expired = open('payments');
		await screen.findByTestId('doctor-office-payments');
		await user().click(screen.getByTestId('doctor-office-edit-save'));
		await waitFor(() => expect(expired.expire).toHaveBeenCalled());
	});
});
