import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import { doctorDashboardQueryKeys } from '$modules/doctor-dashboard/api/keys';
import {
	SAMPLE_OFFICE_A,
	SAMPLE_OFFICE_C,
	sampleOfficeDetail,
	sampleOfficeItem,
	sampleOffices
} from '$modules/doctor-dashboard/api/offices/offices.sample';
import type { DoctorNewOfficeStep } from '$modules/doctor-dashboard/lib/paths';
import Harness from './new-office.harness.svelte';

/*
 * Wave 5.3 · screen 86 «Νέο ιατρείο» (U-231, D-W53-03, D-W53-22): the three steps with the server stubbed at `fetch` and
 * the map library stood in for — the search, the confirmation (the same address refused from the list), the pin and
 * «Προσθήκη ιατρείου» (ONE write, its refusals). Made-up addresses, the prototype's streets.
 */

type Handler = (event?: unknown) => void;

const { FakeMap } = vi.hoisted(() => {
	class FakeMap {
		static instances: FakeMap[] = [];
		handlers = new Map<string, Handler[]>();
		setLayoutProperty = vi.fn();
		fitBounds = vi.fn();
		setStyle = vi.fn();
		remove = vi.fn();
		zoomIn = vi.fn();
		zoomOut = vi.fn();
		canvas = document.createElement('canvas');
		center = { lng: 0, lat: 0 };
		constructor(public options: Record<string, unknown>) {
			const [lng, lat] = options.center as [number, number];
			this.center = { lng, lat };
			FakeMap.instances.push(this);
		}
		getCanvas() {
			return this.canvas;
		}
		isStyleLoaded() {
			return true;
		}
		getZoom() {
			return 17;
		}
		getMinZoom() {
			return 0;
		}
		getMaxZoom() {
			return 22;
		}
		getCenter() {
			return this.center;
		}
		on(event: string, handler: Handler) {
			this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler]);
			return this;
		}
		emit(event: string, payload?: unknown) {
			for (const handler of this.handlers.get(event) ?? []) handler(payload);
		}
		getStyle() {
			return { layers: [] };
		}
		project([lng, lat]: [number, number]) {
			return { x: lng, y: lat };
		}
	}
	return { FakeMap };
});
vi.mock('maplibre-gl', () => ({ Map: FakeMap, setWorkerUrl: vi.fn() }));
vi.mock('maplibre-gl/dist/maplibre-gl-worker.mjs?url', () => ({ default: '/worker.mjs' }));

type Call = { path: string; method: string; body?: unknown; credentials?: string };
let calls: Call[];
let answers: Record<string, (body: unknown) => Response>;

const TOKEN = '3b241101-e2bb-4255-8caf-4136c566a962';
const PROOF = `v1.${'a'.repeat(30)}.${'0'.repeat(64)}`;
const json = (data: unknown, status = 200) =>
	new Response(JSON.stringify({ status: 'success', message: '', data }), { status });
const refusal = (status: number, errorMessage: string) =>
	new Response(JSON.stringify({ errorCode: 'EC000', errorMessage }), { status });
const place = (placeId: string, mainText: string, secondaryText: string) => ({
	placeId,
	mainText,
	secondaryText
});
const details = (input: {
	placeId: string;
	streetLine: string;
	postalCode: string;
	city: string;
}) => json({ ...input, latitude: 38.0274, longitude: 23.7997, pointProof: PROOF });
const searches = () => calls.filter((call) => call.path === '/location/address-search/suggestions');
const writes = () =>
	calls.filter((call) => call.path === '/doctor/profile/offices' && call.method === 'POST');
const user = () => userEvent.setup({ delay: null });
const drag = () => ({ originalEvent: new MouseEvent('mousedown') });

beforeEach(() => {
	calls = [];
	answers = {};
	FakeMap.instances = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init: RequestInit = {}) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const method = init.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v\d+/u, '');
			const body = init.body ? JSON.parse(String(init.body)) : undefined;
			calls.push({ path, method, body, credentials: init.credentials });
			const answer = answers[`${method} ${path}`];
			if (answer) return answer(body);
			if (path === '/doctor/profile/offices') return json(sampleOffices());
			return json({});
		})
	);
	// The map is made once its box is laid out (U-24.4).
	vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(360);
	vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400);
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

function open(step: DoctorNewOfficeStep = 'find', options: { session?: Session } = {}) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	const toasts = new ToastState();
	const onAdded = vi.fn();
	const session =
		options.session ??
		new Session({
			status: () => 'member',
			member: () => ({ firstName: 'Ελένη' }),
			signOut: async () => undefined,
			expire: vi.fn()
		});
	const view = render(Harness, { props: { client, session, toasts, step, onAdded } });
	const go = (next: DoctorNewOfficeStep) => view.rerender({ step: next });
	return { ...view, client, toasts, onAdded, go };
}

const opened = (path: string) =>
	expect(vi.mocked(goto).mock.calls.map(([target]) => String(target))).toContain(path);
const NEW = '/doctor/practice-settings/offices/new';

/** Step 1 to 2 with a place Google suggests: the search, the pick, then the confirmation the address names. */
async function pickPlace(
	view: ReturnType<typeof open>,
	chosen = {
		placeId: 'ChIJplaceKifisias220',
		streetLine: 'Κηφισίας 220',
		postalCode: '15231',
		city: 'Χαλάνδρι'
	}
) {
	answers['POST /location/address-search/suggestions'] = () =>
		json({
			sessionToken: TOKEN,
			suggestions: [place(chosen.placeId, chosen.streetLine, `${chosen.city}, Ελλάδα`)]
		});
	answers['POST /location/address-search/details'] = () => details(chosen);
	// The place's own words: the same words are never asked twice (D-W3-35), a new search is new words.
	await user().type(
		await screen.findByTestId('doctor-new-office-address-field'),
		chosen.streetLine.slice(0, 8)
	);
	await user().click(await screen.findByTestId(`doctor-new-office-address-${chosen.placeId}`));
	await waitFor(() => opened(`${NEW}/confirm`));
	await view.go('confirm');
	await screen.findByTestId('doctor-new-office-confirm');
}

describe('«Νέο ιατρείο» of the doctor (wave 5.3 · screen 86)', () => {
	it('🔴 D-W53-22 · step 1: «Νέο ιατρείο · 1 από 3», «Πού είναι το νέο ιατρείο;», the registration’s search — below two letters «Χρήση τρέχουσας τοποθεσίας» and nothing asked; «Άκυρο» alone in the bar leads back to «Ιατρεία»', async () => {
		open();
		const page = await screen.findByTestId('doctor-new-office-find');
		expect(within(page).getByText('Νέο ιατρείο · 1 από 3')).toBeInTheDocument();
		expect(within(page).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Πού είναι το νέο ιατρείο;'
		);
		expect(page).toHaveTextContent('Γράψτε τη διεύθυνση και διαλέξτε την από τις προτάσεις.');
		expect(screen.getByTestId('doctor-new-office-address-field')).toHaveAttribute(
			'placeholder',
			'Οδός και αριθμός, πόλη'
		);
		expect(screen.getByTestId('doctor-new-office-address-here')).toHaveTextContent(
			'Χρήση τρέχουσας τοποθεσίας'
		);
		expect(searches()).toHaveLength(0);
		// U-217: «‹» only below 950, to «Ιατρεία»; the bar holds «Άκυρο» alone.
		expect(screen.getByTestId('doctor-new-office-back')).toHaveAttribute(
			'href',
			'/doctor/practice-settings/offices'
		);
		expect(screen.getByTestId('doctor-new-office-back').parentElement).toHaveClass('split:hidden');
		expect(page.querySelector('[data-slot="action-bar-primary"]')).toBeNull();
		await user().click(screen.getByTestId('doctor-new-office-cancel'));
		opened('/doctor/practice-settings/offices');
	});

	it('🔴 D-W53-03 · D-W53-22: from two letters Google’s places through our server, as text; a place chosen fills the confirmation — «Νέο ιατρείο · 2 από 3», «Τη συμπληρώσαμε για εσάς», the joined fields — and «Συνέχεια» opens the pin, asking nothing more', async () => {
		const view = open();
		answers['POST /location/address-search/suggestions'] = () =>
			json({
				sessionToken: TOKEN,
				suggestions: [place('ChIJplaceMarkup01', '<img src=x onerror=alert(1)>', 'Αθήνα, Ελλάδα')]
			});
		await user().type(await screen.findByTestId('doctor-new-office-address-field'), 'κηφισ');
		const list = await screen.findByTestId('doctor-new-office-address-suggestions');
		expect(within(list).getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
		expect(list.querySelector('img')).toBeNull();
		expect(screen.getByTestId('doctor-new-office-address-attribution')).toHaveTextContent(
			'Google Maps'
		);
		expect(searches()[0].body).toEqual({ input: 'κηφισ' });
		vi.mocked(goto).mockClear();
		await user().clear(screen.getByTestId('doctor-new-office-address-field'));
		await pickPlace(view);
		const page = screen.getByTestId('doctor-new-office-confirm');
		expect(within(page).getByText('Νέο ιατρείο · 2 από 3')).toBeInTheDocument();
		expect(page).toHaveTextContent('Επιβεβαιώστε τη διεύθυνση');
		expect(page).toHaveTextContent('Τη συμπληρώσαμε για εσάς. Διορθώστε ό,τι χρειάζεται.');
		expect(screen.getByLabelText('Χώρα')).toHaveValue('Ελλάδα');
		expect(screen.getByLabelText('Οδός και αριθμός')).toHaveValue('Κηφισίας 220');
		expect(screen.getByLabelText('Ταχυδρομικός κώδικας')).toHaveValue('152 31');
		expect(screen.getByLabelText('Πόλη ή περιοχή')).toHaveValue('Χαλάνδρι');
		expect(screen.queryByTestId('doctor-new-office-taken')).toBeNull();
		const next = screen.getByTestId('doctor-new-office-next');
		expect(next).toHaveTextContent('Συνέχεια');
		expect(next).toBeEnabled();
		expect(screen.getByTestId('doctor-new-office-cancel')).toHaveTextContent('Πίσω');
		await user().click(next);
		await waitFor(() => opened(`${NEW}/pin`));
		expect(calls.some((call) => call.path.includes('/locations/suggestions'))).toBe(false);
	});

	it('🔴 D-W53-13 · D-W53-22: an address of an office the doctor already has — the same street, number and town, or the same Google place — says «Έχετε ήδη ιατρείο σε αυτή τη διεύθυνση.» and «Συνέχεια» waits', async () => {
		const view = open();
		await pickPlace(view, {
			placeId: 'ChIJanotherPlace01',
			streetLine: 'ΛΕΩΦ. ΚΗΦΙΣΙΑΣ 120',
			postalCode: '11526',
			city: 'αθηνα'
		});
		expect(await screen.findByTestId('doctor-new-office-taken')).toHaveTextContent(
			'Έχετε ήδη ιατρείο σε αυτή τη διεύθυνση.'
		);
		expect(screen.getByTestId('doctor-new-office-next')).toBeDisabled();
		// A change of the number makes it another address.
		const street = screen.getByLabelText('Οδός και αριθμός');
		await user().clear(street);
		await user().type(street, 'Λεωφ. Κηφισίας 124');
		await waitFor(() => expect(screen.queryByTestId('doctor-new-office-taken')).toBeNull());
		expect(screen.getByTestId('doctor-new-office-next')).toBeEnabled();
		view.unmount();

		const again = open();
		await pickPlace(again, {
			placeId: 'ChIJsampleKifisias120',
			streetLine: 'Άλλη οδός 1',
			postalCode: '11526',
			city: 'Αθήνα'
		});
		expect(await screen.findByTestId('doctor-new-office-taken')).toBeInTheDocument();
	});

	it('D-W53-22 · B-8 · U-65.6: «Μη αυτόματη εισαγωγή» opens the confirmation empty («Συμπληρώστε τη διεύθυνση του ιατρείου.»); the postal code keeps digits alone and wants five; «Συνέχεια» asks OUR catalogue for the town’s centre (no Google, no cookies)', async () => {
		const view = open();
		answers['POST /location/address-search/suggestions'] = () =>
			json({ sessionToken: TOKEN, suggestions: [] });
		answers['GET /doctor/public/locations/suggestions'] = () =>
			json({ items: [{ latitude: 37.94, longitude: 23.64 }] });
		await user().type(await screen.findByTestId('doctor-new-office-address-field'), 'λεωφ μεσογ');
		expect(await screen.findByTestId('doctor-new-office-address-empty')).toHaveTextContent(
			'Δεν βρέθηκε η διεύθυνση. Δοκιμάστε με την πόλη, ή συμπληρώστε τη μόνοι σας.'
		);
		await user().click(screen.getByTestId('doctor-new-office-address-manual'));
		await waitFor(() => opened(`${NEW}/confirm`));
		await view.go('confirm');
		expect(await screen.findByText('Συμπληρώστε τη διεύθυνση του ιατρείου.')).toBeInTheDocument();
		expect(screen.getByTestId('doctor-new-office-next')).toBeDisabled();
		await user().type(screen.getByLabelText('Οδός και αριθμός'), 'Μεσογείων 2');
		await user().type(screen.getByLabelText('Ταχυδρομικός κώδικας'), '11x5');
		expect(screen.getByLabelText('Ταχυδρομικός κώδικας')).toHaveValue('115');
		expect(screen.getByTestId('doctor-new-office-postal-code-error')).toHaveTextContent(
			'Ο ταχυδρομικός κώδικας έχει 5 ψηφία.'
		);
		await user().type(screen.getByLabelText('Ταχυδρομικός κώδικας'), '27');
		await user().type(screen.getByLabelText('Πόλη ή περιοχή'), 'Αθήνα');
		await user().click(screen.getByTestId('doctor-new-office-next'));
		await waitFor(() => opened(`${NEW}/pin`));
		const town = calls.find((call) => call.path === '/doctor/public/locations/suggestions');
		expect(town?.credentials).toBe('omit');
	});

	it('🔴 D-W53-11 · D-W3-33 · step 3: the map with the doctor’s own address, «Σύρετε τον χάρτη…» until the first move; the move keeps the centre and marks the pin moved; «Προσθήκη ιατρείου» sends ONE `POST` with Google’s place and its proof — then both reads of the offices and the readiness again, «Το ιατρείο προστέθηκε…», the list', async () => {
		answers['POST /doctor/profile/offices'] = () =>
			json(
				sampleOfficeItem({
					id: SAMPLE_OFFICE_C,
					street: 'Κηφισίας',
					streetNumber: '220',
					city: 'Χαλάνδρι',
					postalCode: '15231'
				}),
				201
			);
		const view = open();
		await pickPlace(view);
		await user().click(screen.getByTestId('doctor-new-office-next'));
		await waitFor(() => opened(`${NEW}/pin`));
		await view.go('pin');
		const page = await screen.findByTestId('doctor-new-office-pin');
		expect(within(page).getByText('Νέο ιατρείο · 3 από 3')).toBeInTheDocument();
		expect(page.querySelector('[data-slot="pin-map-marker"]')).toHaveAttribute('data-icon', 'home');
		expect(page).toHaveTextContent('Είναι η πινέζα στο σωστό σημείο;');
		expect(screen.getByTestId('doctor-new-office-pin-address')).toHaveTextContent(
			'Κηφισίας 220, 152 31 Χαλάνδρι'
		);
		expect(screen.getByTestId('doctor-new-office-map-tip')).toHaveTextContent(
			'Σύρετε τον χάρτη για να μετακινήσετε την πινέζα'
		);
		await waitFor(() => expect(FakeMap.instances).toHaveLength(1));
		const map = FakeMap.instances[0];
		map.emit('movestart', drag());
		await waitFor(() => expect(screen.queryByTestId('doctor-new-office-map-tip')).toBeNull());
		map.center = { lng: 23.8001, lat: 38.0279 };
		map.emit('moveend', drag());
		const invalidate = vi.spyOn(view.client, 'invalidateQueries');
		const add = screen.getByTestId('doctor-new-office-add');
		expect(add).toHaveTextContent('Προσθήκη ιατρείου');
		await user().click(add);
		await waitFor(() => expect(view.onAdded).toHaveBeenCalledWith(SAMPLE_OFFICE_C));
		expect(writes()).toHaveLength(1);
		expect(writes()[0]).toMatchObject({
			credentials: 'include',
			body: {
				address: {
					streetLine: 'Κηφισίας 220',
					postalCode: '152 31',
					city: 'Χαλάνδρι',
					latitude: 38.0279,
					longitude: 23.8001,
					externalPlace: {
						provider: 'GOOGLE_MAPS',
						placeId: 'ChIJplaceKifisias220',
						pinMoved: true,
						pointProof: PROOF
					}
				}
			}
		});
		expect(Object.keys(writes()[0].body as object)).toEqual(['address']);
		expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
			doctorDashboardQueryKeys.offices(),
			doctorDashboardQueryKeys.officeCards(),
			doctorDashboardQueryKeys.readiness()
		]);
		expect(view.toasts.current?.message).toBe(
			'Το ιατρείο προστέθηκε. Βάλτε τηλέφωνο και ώρες, για να σας κλείνουν ραντεβού εκεί.'
		);
	});

	it('🔴 D-W53-12 · D-W53-13 · U-84: a refusal is said on the pin’s step and nothing is lost — the limit, the same address in the prototype’s words; a `401` ends the session', async () => {
		const expire = vi.fn();
		const session = new Session({
			status: () => 'member',
			member: () => ({ firstName: 'Ελένη' }),
			signOut: async () => undefined,
			expire
		});
		const view = open('find', { session });
		await pickPlace(view);
		await user().click(screen.getByTestId('doctor-new-office-next'));
		await view.go('pin');
		await screen.findByTestId('doctor-new-office-pin');
		const cases: [Response, string | null][] = [
			[
				refusal(409, 'Already exist: DOCTOR_OFFICE_LIMIT_REACHED'),
				'Έχετε 10 ιατρεία, όσα επιτρέπονται.'
			],
			[
				refusal(409, 'Already exist: DOCTOR_OFFICE_ADDRESS_TAKEN'),
				'Έχετε ήδη ιατρείο σε αυτή τη διεύθυνση.'
			],
			[refusal(429, 'Too many'), 'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'],
			[
				refusal(422, 'Validation: OFFICE_POINT_OUTSIDE_GREECE'),
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			]
		];
		for (const [answer, words] of cases) {
			answers['POST /doctor/profile/offices'] = () => answer;
			await user().click(screen.getByTestId('doctor-new-office-add'));
			expect(await screen.findByTestId('doctor-new-office-failure')).toHaveTextContent(words ?? '');
			expect(screen.getByTestId('doctor-new-office-pin-address')).toHaveTextContent('Κηφισίας 220');
		}
		expect(view.onAdded).not.toHaveBeenCalled();
		answers['POST /doctor/profile/offices'] = () => refusal(401, 'expired');
		await user().click(screen.getByTestId('doctor-new-office-add'));
		await waitFor(() => expect(expire).toHaveBeenCalledTimes(1));
		expect(view.onAdded).not.toHaveBeenCalled();
	});

	it('U-65.6 · D-W53-22 (negative): a step without the address it needs — a reload, a copied link — gives its place to the first step; nothing is written', async () => {
		open('pin');
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(
				NEW,
				expect.objectContaining({ replaceState: true })
			)
		);
		expect(screen.queryByTestId('doctor-new-office-pin')).toBeNull();
		vi.mocked(goto).mockClear();
		const view = open('confirm');
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(
				NEW,
				expect.objectContaining({ replaceState: true })
			)
		);
		expect(view.container.querySelector('[data-testid="doctor-new-office-confirm"]')).toBeNull();
		expect(writes()).toHaveLength(0);
	});
});

describe('«Διεύθυνση» of an office — the same three steps (wave 5.3 · screen 87, D-W53-40)', () => {
	const OFFICE = `/doctor/practice-settings/offices/${SAMPLE_OFFICE_A}`;
	const OFFICE_API = `/doctor/profile/offices/${SAMPLE_OFFICE_A}`;
	const patchesOf = () => calls.filter((call) => call.method === 'PATCH');

	function openEdit(step: DoctorNewOfficeStep = 'confirm', input: { upcoming?: number } = {}) {
		answers[`GET ${OFFICE_API}`] = () =>
			json(sampleOfficeDetail({ upcomingAppointments: input.upcoming ?? 4 }));
		answers[`PATCH ${OFFICE_API}`] = () => json(sampleOfficeDetail());
		const client = new QueryClient({
			defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
		});
		const toasts = new ToastState();
		const onSaved = vi.fn();
		const onWrite = vi.fn();
		const session = new Session({
			status: () => 'member',
			member: () => ({ firstName: 'Ελένη' }),
			signOut: async () => undefined,
			expire: vi.fn()
		});
		const view = render(Harness, {
			props: {
				client,
				session,
				toasts,
				step,
				onAdded: vi.fn(),
				edit: { officeId: SAMPLE_OFFICE_A, onSaved, onWrite }
			}
		});
		const go = (next: DoctorNewOfficeStep) => view.rerender({ step: next });
		return { ...view, client, toasts, onSaved, onWrite, go };
	}

	it('🔴 D-W53-40 (`87-office/shots/m-addr.png`): it opens at the confirmation with the office’s own address — «Διεύθυνση ιατρείου», «Τη συμπληρώσαμε…», «Αναζήτηση άλλης διεύθυνσης», «Άκυρο · Συνέχεια» — and its own address is never «already yours»', async () => {
		openEdit();
		const page = await screen.findByTestId('doctor-new-office-confirm');
		expect(within(page).getByText('Διεύθυνση ιατρείου')).toBeInTheDocument();
		expect(page).toHaveTextContent('Τη συμπληρώσαμε για εσάς. Διορθώστε ό,τι χρειάζεται.');
		expect(screen.getByLabelText('Οδός και αριθμός')).toHaveValue('Λεωφ. Κηφισίας 120');
		expect(screen.getByLabelText('Ταχυδρομικός κώδικας')).toHaveValue('115 26');
		expect(screen.getByLabelText('Πόλη ή περιοχή')).toHaveValue('Αθήνα');
		expect(screen.getByTestId('doctor-new-office-search-again')).toHaveTextContent(
			'Αναζήτηση άλλης διεύθυνσης'
		);
		expect(screen.queryByTestId('doctor-new-office-taken')).toBeNull();
		expect(screen.getByTestId('doctor-new-office-next')).toBeEnabled();
		expect(screen.getByTestId('doctor-new-office-cancel')).toHaveTextContent('Άκυρο');
		expect(screen.getByTestId('doctor-new-office-back')).toHaveAttribute('href', OFFICE);
		await user().click(screen.getByTestId('doctor-new-office-cancel'));
		opened(OFFICE);
	});

	it('🔴 D-W53-13 (negative): the address of ANOTHER office of the doctor’s is refused at the confirmation', async () => {
		openEdit();
		await screen.findByTestId('doctor-new-office-confirm');
		await user().clear(screen.getByLabelText('Οδός και αριθμός'));
		await user().type(screen.getByLabelText('Οδός και αριθμός'), 'Πατησίων 45');
		expect(await screen.findByTestId('doctor-new-office-taken')).toHaveTextContent(
			'Έχετε ήδη ιατρείο σε αυτή τη διεύθυνση.'
		);
		expect(screen.getByTestId('doctor-new-office-next')).toBeDisabled();
	});

	it('«Αναζήτηση άλλης διεύθυνσης» opens the search under «Διεύθυνση ιατρείου»; its «Άκυρο» brings the office’s own address back to the confirmation', async () => {
		const view = openEdit();
		await screen.findByTestId('doctor-new-office-confirm');
		await user().clear(screen.getByLabelText('Οδός και αριθμός'));
		await user().type(screen.getByLabelText('Οδός και αριθμός'), 'Κηφισίας 124');
		await user().click(screen.getByTestId('doctor-new-office-search-again'));
		opened(`${OFFICE}/address/search`);
		await view.go('find');
		const page = await screen.findByTestId('doctor-new-office-find');
		expect(within(page).getByText('Διεύθυνση ιατρείου')).toBeInTheDocument();
		expect(screen.getByTestId('doctor-new-office-back')).toHaveAttribute(
			'href',
			`${OFFICE}/address`
		);
		await user().click(screen.getByTestId('doctor-new-office-cancel'));
		opened(`${OFFICE}/address`);
		await view.go('confirm');
		expect(await screen.findByLabelText('Οδός και αριθμός')).toHaveValue('Λεωφ. Κηφισίας 120');
	});

	it('🔴 U-232.3 · D-W53-40 (`87-office/shots/m-move.png`): with appointments booked there, «Αποθήκευση» first asks «Αλλαγή διεύθυνσης;» — they stay at the old street; «Άκυρο» sends nothing, «Αλλαγή διεύθυνσης» is ONE `PATCH` of the address, then «Η διεύθυνση άλλαξε. Ισχύει για τα νέα ραντεβού.»', async () => {
		const view = openEdit();
		await screen.findByTestId('doctor-new-office-confirm');
		await user().clear(screen.getByLabelText('Οδός και αριθμός'));
		await user().type(screen.getByLabelText('Οδός και αριθμός'), 'Λεωφ. Κηφισίας 124');
		await user().click(screen.getByTestId('doctor-new-office-next'));
		opened(`${OFFICE}/address/pin`);
		await view.go('pin');
		const pin = await screen.findByTestId('doctor-new-office-pin');
		expect(within(pin).getByText('Διεύθυνση ιατρείου')).toBeInTheDocument();
		const save = screen.getByTestId('doctor-new-office-add');
		expect(save).toHaveTextContent('Αποθήκευση');
		await user().click(save);
		const sheet = await screen.findByTestId('doctor-office-move-dialog');
		expect(sheet).toHaveTextContent('Αλλαγή διεύθυνσης;');
		expect(screen.getByTestId('doctor-office-move-body')).toHaveTextContent(
			'Τα 4 ραντεβού που έχουν ήδη κλειστεί μένουν στο «Λεωφ. Κηφισίας 120», όπως κλείστηκαν. Η νέα διεύθυνση ισχύει για τα νέα ραντεβού.'
		);
		await user().click(screen.getByTestId('doctor-office-move-cancel'));
		await waitFor(() => expect(screen.queryByTestId('doctor-office-move-dialog')).toBeNull());
		expect(patchesOf()).toEqual([]);
		const show = vi.spyOn(view.toasts, 'show');
		const invalidate = vi.spyOn(view.client, 'invalidateQueries');
		await user().click(screen.getByTestId('doctor-new-office-add'));
		await user().click(await screen.findByTestId('doctor-office-move-confirm'));
		await waitFor(() => expect(view.onSaved).toHaveBeenCalledTimes(1));
		expect(patchesOf()).toEqual([
			{
				path: OFFICE_API,
				method: 'PATCH',
				body: {
					address: {
						streetLine: 'Λεωφ. Κηφισίας 124',
						postalCode: '115 26',
						city: 'Αθήνα',
						latitude: 37.99,
						longitude: 23.76,
						externalPlace: {
							provider: 'GOOGLE_MAPS',
							placeId: 'ChIJsampleKifisias120',
							pinMoved: false
						}
					}
				},
				credentials: 'include'
			}
		]);
		expect(show).toHaveBeenCalledWith({
			message: 'Η διεύθυνση άλλαξε. Ισχύει για τα νέα ραντεβού.'
		});
		const keys = invalidate.mock.calls.map(([filters]) => JSON.stringify(filters?.queryKey));
		expect(keys).toContain(JSON.stringify(doctorDashboardQueryKeys.office(SAMPLE_OFFICE_A)));
		expect(keys).toContain(JSON.stringify(doctorDashboardQueryKeys.officeCards()));
		expect(view.onWrite).toHaveBeenCalled();
	});

	it('🔴 D-W53-40: without appointments booked there the address saves at once — «Η διεύθυνση άλλαξε.»; a refusal of the server is said on the pin and nothing is lost', async () => {
		const view = openEdit('confirm', { upcoming: 0 });
		await screen.findByTestId('doctor-new-office-confirm');
		await user().click(screen.getByTestId('doctor-new-office-next'));
		await view.go('pin');
		await screen.findByTestId('doctor-new-office-pin');
		answers[`PATCH ${OFFICE_API}`] = () =>
			refusal(409, 'Already exist: DOCTOR_OFFICE_ADDRESS_TAKEN');
		await user().click(screen.getByTestId('doctor-new-office-add'));
		expect(await screen.findByTestId('doctor-new-office-failure')).toHaveTextContent(
			'Έχετε ήδη ιατρείο σε αυτή τη διεύθυνση.'
		);
		expect(screen.queryByTestId('doctor-office-move-dialog')).toBeNull();
		const show = vi.spyOn(view.toasts, 'show');
		answers[`PATCH ${OFFICE_API}`] = () => json(sampleOfficeDetail());
		await user().click(screen.getByTestId('doctor-new-office-add'));
		await waitFor(() => expect(view.onSaved).toHaveBeenCalledTimes(1));
		expect(show).toHaveBeenCalledWith({ message: 'Η διεύθυνση άλλαξε.' });
	});

	it('a reload of a step finds the office’s own address once its read is here; an office the server refuses leaves for the office', async () => {
		const reloaded = openEdit('pin');
		expect(await screen.findByTestId('doctor-new-office-pin')).toBeInTheDocument();
		reloaded.unmount();
		answers[`GET ${OFFICE_API}`] = () =>
			refusal(403, 'Forbidden: office is not accessible to this account.');
		vi.mocked(goto).mockClear();
		render(Harness, {
			props: {
				client: new QueryClient({ defaultOptions: { queries: { retry: false } } }),
				step: 'confirm',
				onAdded: vi.fn(),
				edit: { officeId: SAMPLE_OFFICE_A, onSaved: vi.fn() }
			}
		});
		await waitFor(() => opened(OFFICE));
	});
});
