import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { NO_OFFICE_AMENITIES } from '$shared/lib/office-form';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import {
	SAMPLE_OFFICE_A,
	sampleOfficeDetail,
	sampleOffices
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import Harness from './office.harness.svelte';

/*
 * Wave 5.3 · screen 87 «Το ιατρείο» (U-232, U-233, D-W53-40): the office’s page with the server stubbed at `fetch` — the
 * title, the status, the six rows (what each holds and lacks), and the deletion in its three cases. Made-up offices only.
 */

type Call = { path: string; method: string; body?: unknown };
let calls: Call[];
let detail: () => Response;
let list: () => Response;
let removal: () => Response;

const json = (data: unknown, status = 200) =>
	new Response(JSON.stringify({ status: 'success', message: '', data }), { status });
const refusal = (status: number, errorMessage: string, details?: unknown) =>
	new Response(JSON.stringify({ errorCode: 'EC415', errorMessage, details }), { status });
const user = () => userEvent.setup({ delay: null });
const OFFICE_PATH = `/doctor/profile/offices/${SAMPLE_OFFICE_A}`;

beforeEach(() => {
	calls = [];
	detail = () => json(sampleOfficeDetail());
	list = () => json(sampleOffices());
	removal = () => json(null);
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init: RequestInit = {}) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const method = init.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v\d+/u, '');
			calls.push({ path, method, body: init.body ? JSON.parse(String(init.body)) : undefined });
			if (path === '/doctor/profile/offices') return list();
			if (path === OFFICE_PATH && method === 'DELETE') return removal();
			if (path === OFFICE_PATH) return detail();
			return json({});
		})
	);
});

afterEach(() => vi.unstubAllGlobals());

function open() {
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
	const onDeleted = vi.fn();
	const onGone = vi.fn();
	const onWrite = vi.fn();
	const view = render(Harness, {
		props: { client, session, toasts, officeId: SAMPLE_OFFICE_A, onDeleted, onGone, onWrite }
	});
	return { ...view, client, toasts, expire, onDeleted, onGone, onWrite };
}

const settled = (view: string) =>
	waitFor(() => expect(screen.getByTestId('doctor-office')).toHaveAttribute('data-view', view));
const row = (id: string) => screen.getByTestId(`doctor-office-row-${id}`);

describe('«Το ιατρείο» of the doctor (wave 5.3 · screen 87)', () => {
	it('🔴 U-233.1 · D-W53-40 (`87-office/shots/m-hub.png`): the street as the title, «115 26 Αθήνα · Κύριο ιατρείο», «Δέχεται ραντεβού», the six rows in their order; «‹» to «Ιατρεία» below 950 only', async () => {
		open();
		await settled('ready');
		expect(screen.getByTestId('doctor-office-title')).toHaveTextContent('Λεωφ. Κηφισίας 120');
		expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Λεωφ. Κηφισίας 120');
		expect(screen.getByTestId('doctor-office-place')).toHaveTextContent(
			'115 26 Αθήνα · Κύριο ιατρείο'
		);
		const status = screen.getByTestId('doctor-office-status');
		expect(status).toHaveTextContent('Δέχεται ραντεβού');
		expect(status).toHaveTextContent('Οι ασθενείς κλείνουν εδώ στις ώρες του.');
		const rows = within(screen.getByTestId('doctor-office-rows')).getAllByRole('listitem');
		expect(rows.map((item) => item.getAttribute('data-testid'))).toEqual([
			'doctor-office-row-photos',
			'doctor-office-row-address',
			'doctor-office-row-reach',
			'doctor-office-row-amenities',
			'doctor-office-row-payments',
			'doctor-office-row-hours'
		]);
		expect(row('photos')).toHaveTextContent('2 φωτογραφίες');
		expect(row('reach')).toHaveTextContent('2ος όροφος · Οδηγίες');
		expect(row('payments')).toHaveTextContent('Μετρητά, Κάρτα, IRIS');
		expect(row('hours')).toHaveTextContent('Δευτέρα–Παρασκευή · 09:00–17:00');
		expect(screen.getByTestId('doctor-office-back')).toHaveAttribute(
			'href',
			'/doctor/practice-settings/offices'
		);
		expect(screen.getByTestId('doctor-office-back')).toHaveClass('split:hidden');
		expect(calls.filter((call) => call.path === OFFICE_PATH)).toHaveLength(1);
	});

	// Rewrites «… «Ώρες» is words alone on the web until screen 89» by D-W53-69 (card w53-w4 §2: «η γραμμή «Ώρες» της 87
	// αποκτά σύνδεσμο»); the five other rows are as they were.
	it('🔴 D-W53-39 · D-W53-69: each row is a link to its own page with «›»; «Ώρες» opens screen 89, this office’s hours', async () => {
		open();
		await settled('ready');
		for (const id of ['photos', 'address', 'reach', 'amenities', 'payments']) {
			const link = within(row(id)).getByRole('link');
			expect(link).toHaveAttribute(
				'href',
				`/doctor/practice-settings/offices/${SAMPLE_OFFICE_A}/${id}`
			);
			expect(link.querySelector('[data-icon="chevron-forward"]')).not.toBeNull();
		}
		const hours = within(row('hours')).getByRole('link');
		expect(hours).toHaveAttribute('href', `/doctor/practice-settings/hours/${SAMPLE_OFFICE_A}`);
		expect(hours.querySelector('[data-icon="chevron-forward"]')).not.toBeNull();
	});

	it('🔴 D-W53-40 (`87-office/shots/m-hub-new.png`): a new office says what is missing in pink, with the dot — the phone, the ways, the hours — and «Δεν σας κλείνουν ραντεβού εδώ · Βάλτε τηλέφωνο και ώρες.»', async () => {
		detail = () =>
			json(
				sampleOfficeDetail({
					isPrimary: false,
					phone: null,
					bookable: false,
					weeklyHours: [],
					images: [],
					paymentOptions: [],
					amenities: { ...NO_OFFICE_AMENITIES },
					upcomingAppointments: 0,
					activeAppointments: 0
				})
			);
		open();
		await settled('ready');
		expect(screen.getByTestId('doctor-office-place')).toHaveTextContent('115 26 Αθήνα');
		expect(screen.getByTestId('doctor-office-place')).not.toHaveTextContent('Κύριο');
		const status = screen.getByTestId('doctor-office-status');
		expect(status).toHaveTextContent('Δεν σας κλείνουν ραντεβού εδώ');
		expect(status).toHaveTextContent('Βάλτε τηλέφωνο και ώρες.');
		for (const id of ['reach', 'payments', 'hours']) {
			expect(row(id), id).toHaveAttribute('data-missing');
			expect(row(id).querySelector('[data-slot="doctor-office-row-dot"]'), id).not.toBeNull();
			expect(row(id).querySelector('[data-slot="doctor-office-row-missing"]'), id).toHaveClass(
				'text-accent'
			);
		}
		expect(row('photos')).toHaveTextContent('Καμία φωτογραφία');
		expect(row('photos')).not.toHaveAttribute('data-missing');
		expect(row('amenities')).toHaveTextContent('Καμία');
	});

	it('🔴 U-233.2 · D-W53-32: the only office has no «Διαγραφή ιατρείου» — the page says why', async () => {
		list = () => json(sampleOffices().slice(0, 1));
		open();
		await settled('ready');
		await waitFor(() =>
			expect(screen.getByTestId('doctor-office-last')).toHaveTextContent(
				"Είναι το μόνο σας ιατρείο, γι' αυτό δεν διαγράφεται: χωρίς ιατρείο δεν σας βρίσκουν οι ασθενείς."
			)
		);
		expect(screen.queryByTestId('doctor-office-delete')).toBeNull();
	});

	it('🔴 D-W53-40 · D-W53-32: with appointments not over «Δεν διαγράφεται ακόμη», how many, «Τα ραντεβού του ιατρείου» (67 narrowed to it) · «Εντάξει» — nothing is deleted', async () => {
		detail = () => json(sampleOfficeDetail({ activeAppointments: 2 }));
		open();
		await settled('ready');
		await user().click(await screen.findByTestId('doctor-office-delete'));
		const dialog = await screen.findByTestId('doctor-office-delete-dialog');
		expect(dialog).toHaveTextContent('Δεν διαγράφεται ακόμη');
		expect(screen.getByTestId('doctor-office-delete-body')).toHaveTextContent(
			'Το «Λεωφ. Κηφισίας 120» έχει 2 ραντεβού που δεν έχουν ολοκληρωθεί. Όταν ολοκληρωθούν ή ακυρωθούν, μπορείτε να το διαγράψετε.'
		);
		expect(screen.getByTestId('doctor-office-active-appointments')).toHaveAttribute(
			'href',
			`/doctor/appointments?office=${SAMPLE_OFFICE_A}`
		);
		await user().click(screen.getByTestId('doctor-office-active-ok'));
		await waitFor(() => expect(screen.queryByTestId('doctor-office-delete-dialog')).toBeNull());
		expect(calls.some((call) => call.method === 'DELETE')).toBe(false);
	});

	it('🔴 D-W53-40 · U-231.2: without appointments «Διαγραφή ιατρείου;» — on the main one «Κύριο γίνεται το «Πατησίων 45».»; «Διαγραφή» is ONE write, then every read the office was in again, «Το «…» διαγράφηκε.», the list', async () => {
		detail = () => json(sampleOfficeDetail({ activeAppointments: 0 }));
		const view = open();
		await settled('ready');
		const invalidate = vi.spyOn(view.client, 'invalidateQueries');
		const show = vi.spyOn(view.toasts, 'show');
		await user().click(await screen.findByTestId('doctor-office-delete'));
		expect(await screen.findByTestId('doctor-office-delete-dialog')).toHaveTextContent(
			'Διαγραφή ιατρείου;'
		);
		expect(screen.getByTestId('doctor-office-delete-body')).toHaveTextContent(
			'Το «Λεωφ. Κηφισίας 120» φεύγει από τη σελίδα σας, μαζί με τις ώρες και τις φωτογραφίες του. Κύριο γίνεται το «Πατησίων 45».'
		);
		await user().click(screen.getByTestId('doctor-office-delete-confirm'));
		await waitFor(() => expect(view.onDeleted).toHaveBeenCalledTimes(1));
		const deletes = calls.filter((call) => call.method === 'DELETE');
		expect(deletes).toEqual([{ path: OFFICE_PATH, method: 'DELETE', body: {} }]);
		const keys = invalidate.mock.calls.map(([filters]) => JSON.stringify(filters?.queryKey));
		for (const key of [
			doctorDashboardQueryKeys.offices(),
			doctorDashboardQueryKeys.officeCards(),
			doctorDashboardQueryKeys.readiness(),
			doctorDashboardQueryKeys.profile()
		]) {
			expect(keys).toContain(JSON.stringify(key));
		}
		expect(view.onWrite).toHaveBeenCalled();
		expect(show).toHaveBeenCalledWith({ message: 'Το «Λεωφ. Κηφισίας 120» διαγράφηκε.' });
	});

	it('🔴 U-233.2 · D-W53-32 (negative): the server’s own refusals open the same states — `DOCTOR_OFFICE_LAST` the only office’s words, `…HAS_ACTIVE_APPOINTMENTS` «Δεν διαγράφεται ακόμη» with its count', async () => {
		detail = () => json(sampleOfficeDetail({ activeAppointments: 0, isPrimary: false }));
		removal = () =>
			refusal(409, 'Already exist: DOCTOR_OFFICE_HAS_ACTIVE_APPOINTMENTS', { count: 1 });
		const view = open();
		await settled('ready');
		await user().click(await screen.findByTestId('doctor-office-delete'));
		await user().click(await screen.findByTestId('doctor-office-delete-confirm'));
		await waitFor(() =>
			expect(screen.getByTestId('doctor-office-delete-body')).toHaveTextContent(
				'Το «Λεωφ. Κηφισίας 120» έχει 1 ραντεβού που δεν έχει ολοκληρωθεί.'
			)
		);
		expect(screen.getByTestId('doctor-office-delete-dialog')).toHaveTextContent(
			'Δεν διαγράφεται ακόμη'
		);
		await user().click(screen.getByTestId('doctor-office-active-ok'));
		removal = () => refusal(409, 'Already exist: DOCTOR_OFFICE_LAST');
		detail = () => json(sampleOfficeDetail({ activeAppointments: 0, isPrimary: false }));
		await waitFor(() => expect(screen.queryByTestId('doctor-office-delete-dialog')).toBeNull());
		await user().click(await screen.findByTestId('doctor-office-delete'));
		await user().click(await screen.findByTestId('doctor-office-delete-confirm'));
		await waitFor(() => expect(screen.getByTestId('doctor-office-last')).toBeInTheDocument());
		expect(screen.queryByTestId('doctor-office-delete')).toBeNull();
		expect(view.onDeleted).not.toHaveBeenCalled();
	});

	it('the read’s states: the wait, a failure with «Δοκιμάστε ξανά»; 🔴 D-W53-15 (negative): an office the server says is not the doctor’s (403) leaves for the list; a `401` ends the session', async () => {
		detail = () => refusal(503, 'down');
		const first = open();
		expect(screen.getByTestId('doctor-office-loading')).toHaveAttribute('aria-busy', 'true');
		await settled('failed');
		expect(screen.getByTestId('doctor-office-error')).toHaveTextContent(
			'Δεν μπορέσαμε να φορτώσουμε τη σελίδα.'
		);
		first.unmount();
		detail = () => refusal(403, 'Forbidden: office is not accessible to this account.');
		const foreign = open();
		await waitFor(() => expect(foreign.onGone).toHaveBeenCalledTimes(1));
		foreign.unmount();
		detail = () => refusal(401, 'Unauthorized');
		const expired = open();
		await waitFor(() => expect(expired.expire).toHaveBeenCalledTimes(1));
	});

	it('U-65.6 (negative): a street of the server with markup stays a text node, in the title and in the window', async () => {
		detail = () =>
			json(sampleOfficeDetail({ street: '<img src=x onerror=alert(1)>', activeAppointments: 0 }));
		open();
		await settled('ready');
		expect(screen.getByTestId('doctor-office-title')).toHaveTextContent(
			'<img src=x onerror=alert(1)> 120'
		);
		await user().click(await screen.findByTestId('doctor-office-delete'));
		await screen.findByTestId('doctor-office-delete-dialog');
		expect(document.querySelector('img')).toBeNull();
	});
});
