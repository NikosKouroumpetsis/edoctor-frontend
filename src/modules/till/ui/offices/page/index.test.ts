import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding, type DoctorStandingKind } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import Harness from '$modules/till/ui/settings/page/till-settings.harness.svelte';

/*
 * Wave 6.1 · screen 100 «Έδρα και ιατρεία» (U-248.3, U-250, U-255; D-W61-38 … 3F): the second section of «Ρυθμίσεις ταμείου»
 * inside its page. The server stubbed at `fetch` (the contract's envelopes); the offices are the prototype's, made up.
 */

const KIFISIAS: TillOfficePlace = {
	id: '0199c000-0000-7000-8000-000000000101',
	title: 'Λεωφ. Κηφισίας 120',
	town: '115 26 Αθήνα',
	address: 'Λεωφ. Κηφισίας 120, 115 26 Αθήνα'
};
const PATISION: TillOfficePlace = {
	id: '0199c000-0000-7000-8000-000000000102',
	title: 'Πατησίων 45',
	town: '106 81 Αθήνα',
	address: 'Πατησίων 45, 106 81 Αθήνα'
};
const IROON: TillOfficePlace = {
	id: '0199c000-0000-7000-8000-000000000103',
	title: 'Ηρώων Πολυτεχνείου 8',
	town: '185 36 Πειραιάς',
	address: 'Ηρώων Πολυτεχνείου 8, 185 36 Πειραιάς'
};
const GONE = '0199c000-0000-7000-8000-000000000199';
const DOY = 'ΚΕ.ΦΟ.Δ.Ε. Αττικής';

const ROOT = {
	id: '0199c000-0000-7000-8000-000000000099',
	businessName: 'Ελένη Παππά',
	taxNumber: '800000014',
	jobTitle: 'Καρδιολόγος',
	vatCategory: 'standard',
	telephoneNumber: null,
	others: null,
	createdAt: '2026-11-27T18:00:00.000Z',
	updatedAt: '2026-11-27T18:00:00.000Z'
};
const row = (officeId: string, branch: number, extra: Record<string, unknown> = {}) => ({
	id: `0199c000-0000-7000-8000-00000000030${branch}`,
	officeId,
	branch,
	taxOffice: DOY,
	isHq: branch === 0,
	telephoneNumber: null,
	others: null,
	createdAt: '2026-11-27T18:00:00.000Z',
	updatedAt: '2026-11-27T18:00:00.000Z',
	officeOpen: true,
	...extra
});
const TWO_TILLS = [row(KIFISIAS.id, 0), row(PATISION.id, 1, { telephoneNumber: '210 823 1177' })];
const OPEN_SEAT = { headquarters: row(KIFISIAS.id, 0), waiting: false, candidates: [] };

type Reply = { status: number; body: unknown };
type Server = {
	issuer?: unknown;
	branches?: unknown[];
	seat?: unknown;
	post?: Reply;
	patch?: Reply;
	del?: Reply;
	relocate?: Reply;
	branchesRead?: Reply;
};
type Call = { method: string; path: string; body: unknown };

const ok = (data: unknown): Reply => ({
	status: 200,
	body: { status: 'success', message: '', data }
});
const refusal = (status: number, errorMessage: string, errorCode = 'EC415'): Reply => ({
	status,
	body: { errorCode, errorMessage }
});

/** The server of the section: the three reads of the till, the readiness and the five writes; every call kept. */
function serve(server: Server) {
	const calls: Call[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const method = init?.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const body = init?.body ? JSON.parse(String(init.body)) : undefined;
			calls.push({ method, path, body });
			let reply: Reply = { status: 404, body: {} };
			if (path === '/erp-issuer/issuer')
				reply = ok(server.issuer === undefined ? ROOT : server.issuer);
			if (path === '/erp-issuer/branches' && method === 'GET') {
				reply = server.branchesRead ?? ok(server.branches ?? TWO_TILLS);
			}
			if (path === '/erp-issuer/branches' && method === 'POST') {
				reply = server.post ?? {
					status: 201,
					body: ok({ ...row(body.officeId, body.branch), createdSeries: 6 }).body
				};
			}
			if (path.startsWith('/erp-issuer/branches/') && method === 'PATCH') {
				reply = server.patch ?? ok(row(path.split('/').pop() ?? '', 1));
			}
			if (path.startsWith('/erp-issuer/branches/') && method === 'DELETE') {
				reply = server.del ?? ok(row(path.split('/').pop() ?? '', 1));
			}
			if (path === '/erp-issuer/headquarters') reply = ok(server.seat ?? OPEN_SEAT);
			if (path === '/erp-issuer/headquarters/actions/relocate') {
				reply = server.relocate ?? ok(row(body.officeId, 0));
			}
			if (path === '/doctor/activation/readiness') reply = ok({ blockers: [] });
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
	return calls;
}

const media = (matches: boolean) =>
	vi.stubGlobal(
		'matchMedia',
		vi.fn(() => ({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
	);

function standingOf(kind: DoctorStandingKind, till: 'ACTIVE' | 'EXPIRED') {
	return new DoctorStanding({
		facts: () => ({
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: { firstName: 'Ελένη', lastName: 'Παππά', specialtyName: 'Καρδιολόγος' },
			till: { status: till, endsAt: '2026-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
}

function open({
	server = {},
	places = [KIFISIAS, PATISION, IROON],
	officeId = null,
	phone = null,
	kind = 'doctor',
	till = 'ACTIVE',
	wide = false,
	withFlow = false,
	placesFailed = false
}: {
	server?: Server;
	places?: TillOfficePlace[] | null;
	officeId?: string | null;
	phone?: string | null;
	kind?: DoctorStandingKind;
	till?: 'ACTIVE' | 'EXPIRED';
	wide?: boolean;
	withFlow?: boolean;
	placesFailed?: boolean;
} = {}) {
	media(wide);
	const calls = serve(server);
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
	const toasts = new ToastState();
	const session = new Session({
		status: () => 'member',
		member: () => ({ firstName: 'Ελένη' }),
		signOut: async () => undefined,
		expire: vi.fn()
	});
	const onWrite = vi.fn();
	const onRetryPlaces = vi.fn();
	render(Harness, {
		props: {
			client,
			session,
			standing: standingOf(kind, till),
			toasts,
			section: 'offices',
			officeId,
			places,
			placesFailed,
			onRetryPlaces,
			phone,
			withFlow,
			onWrite
		}
	});
	return { calls, toasts, onWrite, onRetryPlaces };
}

const writes = (calls: Call[]) => calls.filter((call) => call.method !== 'GET');
const field = (testId: string) => screen.getByTestId(testId) as HTMLInputElement;
/** The field's box: its label, the input and the line under it (its help or its error). */
const box = (testId: string) =>
	screen.getByTestId(testId).closest('[data-slot="text-field"]') as HTMLElement;
const page = () => screen.findByTestId('till-office');
const officePath = (id: string) => `/doctor/till-settings/offices/${id}`;

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('«Έδρα και ιατρεία» with ONE office — its form at once (wave 6.1 · screen 100, D-W61-39)', () => {
	it('🔴 D-W61-39 (`m-one.png`): the section gives its address to the office’s own; «Έδρα και ιατρεία», «Το ιατρείο σας είναι και η έδρα σας στην ΑΑΔΕ.», the address reading only with its line, the saved till, no seat to move and no till to remove, «Αν προσθέσετε δεύτερο ιατρείο…», «Άκυρο · Αποθήκευση» muted', async () => {
		open({ places: [KIFISIAS], server: { branches: [row(KIFISIAS.id, 0)] } });
		const form = await page();
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(officePath(KIFISIAS.id), { replaceState: true })
		);
		expect(within(form).getByRole('heading', { level: 2 })).toHaveTextContent('Έδρα και ιατρεία');
		expect(form).toHaveTextContent('Το ιατρείο σας είναι και η έδρα σας στην ΑΑΔΕ.');
		expect(form.querySelector('[data-slot="step-screen-eyebrow"]')).toBeNull();
		const address = field('till-office-address');
		expect(address.value).toBe('Λεωφ. Κηφισίας 120, 115 26 Αθήνα');
		expect(address).toHaveAttribute('readonly');
		expect(address).toHaveAttribute('tabindex', '-1');
		expect(address).toHaveClass('read-only:text-muted-foreground');
		expect(box('till-office-address')).toHaveTextContent(
			'Είναι η διεύθυνση του ιατρείου. Αλλάζει από τις «Ρυθμίσεις ιατρείου» και ενημερώνεται εδώ μόνη της.'
		);
		expect(field('till-office-tax-office').value).toBe(DOY);
		expect(field('till-office-number').value).toBe('0');
		expect(field('till-office-number')).toHaveAttribute('inputmode', 'numeric');
		expect(field('till-office-number')).toHaveAttribute('maxlength', '3');
		expect(box('till-office-number')).toHaveTextContent(
			'Όπως είναι στο myAADE, στις «Εγκαταστάσεις εσωτερικού». Η έδρα έχει 0.'
		);
		expect(field('till-office-phone').value).toBe('');
		expect(box('till-office-phone')).toHaveTextContent(
			'Αν μείνει κενό, μπαίνει το τηλέφωνο της επιχείρησης.'
		);
		for (const id of [
			'till-office-make-seat',
			'till-office-remove',
			'till-office-is-seat',
			'till-office-seat-stays'
		]) {
			expect(screen.queryByTestId(id), id).toBeNull();
		}
		expect(screen.getByTestId('till-office-single-foot')).toHaveTextContent(
			'Αν προσθέσετε δεύτερο ιατρείο στις «Ρυθμίσεις ιατρείου», θα εμφανιστεί εδώ για να του προσθέσετε ταμείο.'
		);
		expect(screen.getByTestId('till-office-save')).toBeDisabled();
		expect(screen.getByTestId('till-office-cancel')).toBeDisabled();
		expect(screen.getByTestId('till-office-back')).toHaveAttribute('href', '/doctor/till-settings');
		expect(screen.queryByTestId('till-offices-list')).toBeNull();
	});

	it('🔴 D-W61-4L · D-W61-47 (screen 101): no seat yet — the first till starts from the tax office the AADE registry gave «Στοιχεία επιχείρησης»; a seat’s own wins over it; nothing is sent before the button', async () => {
		const { calls } = open({
			places: [KIFISIAS],
			officeId: KIFISIAS.id,
			server: {
				issuer: { ...ROOT, registryTaxOffice: 'Α΄ ΠΕΙΡΑΙΑ' },
				branches: [],
				seat: { headquarters: null, waiting: false, candidates: [] }
			}
		});
		await page();
		expect(field('till-office-tax-office').value).toBe('Α΄ ΠΕΙΡΑΙΑ');
		expect(field('till-office-number').value).toBe('0');
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W61-4L (negative): with a seat, a new till starts from the seat’s tax office, never the registry’s', async () => {
		open({
			officeId: IROON.id,
			server: { issuer: { ...ROOT, registryTaxOffice: 'Α΄ ΠΕΙΡΑΙΑ' } }
		});
		await page();
		expect(field('till-office-tax-office').value).toBe(DOY);
	});

	it('🔴 D-W61-3B · D-W61-32 (`m-one-first.png`): the first till — the number 0, the office’s phone, no tax office yet; «Γράψτε τη Δ.Ο.Υ.» only after the button and nothing sent; then ONE `POST` with the till whole, «Το ταμείο προστέθηκε · φτιάχτηκαν 6 σειρές παραστατικών», the page stays', async () => {
		const user = userEvent.setup();
		const { calls, toasts, onWrite } = open({
			places: [KIFISIAS],
			officeId: KIFISIAS.id,
			phone: '2106924410',
			server: { branches: [], seat: { headquarters: null, waiting: false, candidates: [] } }
		});
		await page();
		expect(field('till-office-tax-office').value).toBe('');
		expect(field('till-office-number').value).toBe('0');
		expect(field('till-office-phone').value).toBe('210 692 4410');
		expect(screen.getByTestId('till-office-add-note')).toHaveTextContent(
			'Με το ταμείο φτιάχνονται και οι σειρές παραστατικών του ιατρείου'
		);
		expect(screen.getByTestId('till-office-add-note')).toHaveTextContent(
			'ΑΠΥ, ΤΠΥ και οι υπόλοιπες, από το 1. Τις αλλάζετε στις «Σειρές παραστατικών».'
		);
		const save = screen.getByTestId('till-office-save');
		expect(save).toHaveTextContent('Προσθήκη ταμείου');
		expect(save).toBeEnabled();
		expect(writes(calls)).toEqual([]);
		await user.click(save);
		expect(box('till-office-tax-office')).toHaveTextContent('Γράψτε τη Δ.Ο.Υ.');
		expect(writes(calls)).toEqual([]);
		await user.type(field('till-office-tax-office'), '  Α΄ Αθηνών ');
		await user.click(save);
		await waitFor(() =>
			expect(toasts.current?.message).toBe(
				'Το ταμείο προστέθηκε · φτιάχτηκαν 6 σειρές παραστατικών'
			)
		);
		expect(writes(calls)).toEqual([
			{
				method: 'POST',
				path: '/erp-issuer/branches',
				body: {
					officeId: KIFISIAS.id,
					branch: 0,
					taxOffice: 'Α΄ Αθηνών',
					telephoneNumber: '210 692 4410'
				}
			}
		]);
		expect(onWrite).toHaveBeenCalledTimes(1);
		expect(vi.mocked(goto)).not.toHaveBeenCalledWith(
			'/doctor/till-settings/offices',
			expect.anything()
		);
		await waitFor(() =>
			expect(calls.filter((call) => call.path === '/doctor/activation/readiness').length).toBe(2)
		);
	});

	it('🔴 D-W61-3E · U-248.3 (`m-one-only.png`): the till’s licence alone — «Αν μετακομίσατε: Αλλαγή διεύθυνσης» and «Νέο ιατρείο», each to screen 86’s steps under the till’s address; no line about «Ρυθμίσεις ιατρείου»', async () => {
		open({
			kind: 'payments',
			places: [KIFISIAS],
			officeId: KIFISIAS.id,
			server: { branches: [row(KIFISIAS.id, 0)] }
		});
		await page();
		const move = screen.getByTestId('till-office-move');
		expect(move).toHaveTextContent('Αλλαγή διεύθυνσης');
		expect(move).toHaveAttribute('href', `${officePath(KIFISIAS.id)}/address`);
		expect(move.closest('p')).toHaveTextContent('Αν μετακομίσατε: Αλλαγή διεύθυνσης');
		expect(screen.getByTestId('till-office-new')).toHaveAttribute(
			'href',
			'/doctor/till-settings/offices/new'
		);
		expect(screen.getByTestId('till-office-new')).toHaveTextContent('Νέο ιατρείο');
		expect(screen.queryByTestId('till-office-single-foot')).toBeNull();
		expect(screen.getByTestId('till-office')).not.toHaveTextContent('Ρυθμίσεις ιατρείου');
	});

	it('(negative) a doctor with «Ρυθμίσεις ιατρείου» changes nothing of an address here — no «Αλλαγή διεύθυνσης», no «Νέο ιατρείο»', async () => {
		open({
			places: [KIFISIAS],
			officeId: KIFISIAS.id,
			server: { branches: [row(KIFISIAS.id, 0)] }
		});
		await page();
		expect(screen.queryByTestId('till-office-move')).toBeNull();
		expect(screen.queryByTestId('till-office-new')).toBeNull();
	});
});

describe('«Έδρα και ιατρεία» with two offices or more — the list (D-W61-39)', () => {
	it('🔴 D-W61-39 (`m-list-new.png`): the title, its line, screen 86’s cards — «Έδρα» on the seat, the till’s line, the pink «Χωρίς ταμείο…» — each to its page; at the end where offices and addresses change; no «Νέο ιατρείο»', async () => {
		open();
		const list = await screen.findByTestId('till-offices-list');
		const section = screen.getByTestId('till-offices');
		expect(within(section).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Έδρα και ιατρεία'
		);
		expect(screen.getByTestId('till-offices-lead')).toHaveTextContent(
			'Τα ιατρεία όπου κόβετε αποδείξεις, και ποιο από αυτά είναι η έδρα σας στην ΑΑΔΕ.'
		);
		expect(screen.getByTestId('till-offices-back')).toHaveAttribute(
			'href',
			'/doctor/till-settings'
		);
		expect(
			within(list)
				.getAllByRole('link')
				.map((link) => [
					link.getAttribute('href'),
					link.textContent,
					link.dataset.attention ?? null
				])
		).toEqual([
			[officePath(KIFISIAS.id), `Έδρα|Δ.Ο.Υ. ${DOY} · Εγκατάσταση 0`, null],
			[officePath(PATISION.id), `|Δ.Ο.Υ. ${DOY} · Εγκατάσταση 1`, null],
			[officePath(IROON.id), '|Χωρίς ταμείο: δεν κόβετε αποδείξεις εδώ', 'true']
		]);
		expect(screen.getByTestId(`till-offices-office-${IROON.id}`)).toBeInTheDocument();
		expect(screen.getByTestId('till-offices-foot')).toHaveTextContent(
			'Νέο ιατρείο και αλλαγή διεύθυνσης γίνονται στις «Ρυθμίσεις ιατρείου». Κάθε νέο ιατρείο εμφανίζεται εδώ, για να του προσθέσετε ταμείο.'
		);
		expect(screen.queryByTestId('till-offices-new')).toBeNull();
		expect(screen.queryByTestId('till-offices-waiting')).toBeNull();
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 D-W61-3E (`m-list-only.png`): the till’s licence alone — «+ Νέο ιατρείο» over the list, to screen 86’s first step under the till’s address; its own line at the end', async () => {
		open({ kind: 'payments' });
		await screen.findByTestId('till-offices-list');
		expect(screen.getByTestId('till-offices-new')).toHaveAttribute(
			'href',
			'/doctor/till-settings/offices/new'
		);
		expect(screen.getByTestId('till-offices-foot')).toHaveTextContent(
			'Κάθε ιατρείο έχει τον δικό του αριθμό εγκατάστασης στην ΑΑΔΕ και τις δικές του σειρές παραστατικών.'
		);
	});

	it('a read without an answer says so, with «Δοκιμάστε ξανά» — the till’s and the offices’ again', async () => {
		const user = userEvent.setup();
		const { calls, onRetryPlaces } = open({
			placesFailed: true,
			places: null,
			server: { branchesRead: { status: 503, body: {} } }
		});
		const failed = await screen.findByTestId('till-offices-error');
		expect(failed).toHaveTextContent('Δεν μπορέσαμε να φορτώσουμε τη σελίδα.');
		const before = calls.filter((call) => call.path === '/erp-issuer/branches').length;
		await user.click(screen.getByTestId('till-offices-retry'));
		expect(onRetryPlaces).toHaveBeenCalledTimes(1);
		await waitFor(() =>
			expect(calls.filter((call) => call.path === '/erp-issuer/branches').length).toBeGreaterThan(
				before
			)
		);
	});
});

describe('the page of one office (D-W61-39, 3B, 3C; U-255)', () => {
	it('🔴 D-W61-39 (`m-office.png`): an office with a till that is not the seat — its street, «106 81 Αθήνα», the saved till, «Ορισμός ως έδρα», «Αφαίρεση ταμείου» underlined in the colour of 87’s «Διαγραφή»; «Αποθήκευση» muted until a change, «Άκυρο» back to the list', async () => {
		open({ officeId: PATISION.id });
		const form = await page();
		expect(within(form).getByRole('heading', { level: 2 })).toHaveTextContent('Πατησίων 45');
		expect(form).toHaveTextContent('106 81 Αθήνα');
		const eyebrow = form.querySelector('[data-slot="step-screen-eyebrow"]') as HTMLElement;
		expect(eyebrow).toHaveTextContent('Έδρα και ιατρεία');
		expect(eyebrow).toHaveClass('hidden', 'split:block');
		expect(screen.getByTestId('till-office-back')).toHaveAttribute(
			'href',
			'/doctor/till-settings/offices'
		);
		expect(field('till-office-phone').value).toBe('210 823 1177');
		expect(screen.getByTestId('till-office-make-seat')).toHaveTextContent('Ορισμός ως έδρα');
		const remove = screen.getByTestId('till-office-remove');
		expect(remove).toHaveTextContent('Αφαίρεση ταμείου');
		expect(remove.querySelector('span')).toHaveClass('text-accent', 'underline');
		expect(remove.className).not.toMatch(/hover:(?:text|bg)-/u);
		expect(screen.getByTestId('till-office-save')).toBeDisabled();
		expect(screen.getByTestId('till-office-cancel')).toBeEnabled();
		expect(screen.queryByTestId('till-office-add-note')).toBeNull();
	});

	it('🔴 D-W61-39: «Αποθήκευση» sends ONLY what changed (`PATCH`), «Αποθηκεύτηκε.», back to the list (the page leaves the history)', async () => {
		const user = userEvent.setup();
		const { calls, toasts } = open({ officeId: PATISION.id });
		await page();
		await user.clear(field('till-office-phone'));
		await user.type(field('till-office-phone'), '210 999 0000x');
		expect(field('till-office-phone').value).toBe('210 999 0000');
		await user.click(screen.getByTestId('till-office-save'));
		await waitFor(() => expect(toasts.current?.message).toBe('Αποθηκεύτηκε.'));
		expect(writes(calls)).toEqual([
			{
				method: 'PATCH',
				path: `/erp-issuer/branches/${PATISION.id}`,
				body: { telephoneNumber: '210 999 0000' }
			}
		]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings/offices', {
			replaceState: true
		});
	});

	it('«Άκυρο» with a list — the list, nothing written', async () => {
		const user = userEvent.setup();
		const { calls } = open({ officeId: PATISION.id });
		await page();
		await user.type(field('till-office-tax-office'), 'x');
		await user.click(screen.getByTestId('till-office-cancel'));
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings/offices', {
			replaceState: true
		});
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W61-3C · U-255.2 (`m-sheet-hq.png`): «Ορισμός ως έδρα» asks first — «Νέα έδρα το «Πατησίων 45»;», the seat leaves «Λεωφ. Κηφισίας 120», every number stays; «Άκυρο» sends nothing; «Ορισμός ως έδρα» sends `PATCH { isHq: true }` alone, then the list', async () => {
		const user = userEvent.setup();
		const { calls, toasts } = open({ officeId: PATISION.id });
		await page();
		await user.click(screen.getByTestId('till-office-make-seat'));
		const dialog = await screen.findByTestId('till-office-dialog');
		expect(dialog).toHaveTextContent('Νέα έδρα το «Πατησίων 45»;');
		expect(screen.getByTestId('till-office-dialog-body')).toHaveTextContent(
			'Η έδρα φεύγει από το «Λεωφ. Κηφισίας 120». Κάθε ιατρείο κρατά τον αριθμό εγκατάστασής του· αν άλλαξαν στην ΑΑΔΕ, διορθώστε τους και στα δύο.'
		);
		expect(writes(calls)).toEqual([]);
		await user.click(screen.getByTestId('till-office-dialog-cancel'));
		await waitFor(() => expect(screen.queryByTestId('till-office-dialog')).toBeNull());
		expect(writes(calls)).toEqual([]);
		await user.click(screen.getByTestId('till-office-make-seat'));
		await user.click(await screen.findByTestId('till-office-dialog-confirm'));
		await waitFor(() => expect(toasts.current?.message).toBe('Αποθηκεύτηκε.'));
		expect(writes(calls)).toEqual([
			{ method: 'PATCH', path: `/erp-issuer/branches/${PATISION.id}`, body: { isHq: true } }
		]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings/offices', {
			replaceState: true
		});
	});

	it('🔴 D-W61-3C · D-W61-34 · U-255 (`m-sheet-del.png`): «Αφαίρεση ταμείου» asks first — what stops and what stays; «Αφαίρεση ταμείου» sends `DELETE` with an empty body, «Το ταμείο αφαιρέθηκε», the list', async () => {
		const user = userEvent.setup();
		const { calls, toasts } = open({ officeId: PATISION.id });
		await page();
		await user.click(screen.getByTestId('till-office-remove'));
		const dialog = await screen.findByTestId('till-office-dialog');
		expect(dialog).toHaveTextContent('Αφαίρεση ταμείου;');
		expect(screen.getByTestId('till-office-dialog-body')).toHaveTextContent(
			'Στο «Πατησίων 45» δεν θα κόβονται πια αποδείξεις. Όσες έχετε κόψει μένουν στα «Παραστατικά», και οι σειρές του κρατούν την αρίθμησή τους.'
		);
		expect(writes(calls)).toEqual([]);
		await user.click(screen.getByTestId('till-office-dialog-confirm'));
		await waitFor(() => expect(toasts.current?.message).toBe('Το ταμείο αφαιρέθηκε'));
		expect(writes(calls)).toEqual([
			{ method: 'DELETE', path: `/erp-issuer/branches/${PATISION.id}`, body: {} }
		]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings/offices', {
			replaceState: true
		});
	});

	it('🔴 D-W61-34: a payment in progress refuses the removal — the window closes and the page says so; nothing else changes', async () => {
		const user = userEvent.setup();
		const { toasts } = open({
			officeId: PATISION.id,
			server: {
				del: refusal(
					409,
					'Already exist: ISSUER_BRANCH_CHECKOUT_IN_PROGRESS: a payment is in progress at this office; remove its till once it is over.'
				)
			}
		});
		await page();
		await user.click(screen.getByTestId('till-office-remove'));
		await user.click(await screen.findByTestId('till-office-dialog-confirm'));
		const failure = await screen.findByTestId('till-office-failure');
		expect(failure).toHaveTextContent(
			'Υπάρχει πληρωμή σε εξέλιξη σε αυτό το ιατρείο. Ολοκληρώστε την και δοκιμάστε ξανά.'
		);
		expect(failure).toHaveAttribute('role', 'alert');
		await waitFor(() => expect(screen.queryByTestId('till-office-dialog')).toBeNull());
		expect(toasts.current).toBeFalsy();
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 D-W61-3C (`m-office-hq.png`): the seat’s page — its words in the place of both buttons; nothing removes it while another office has a till', async () => {
		open({ officeId: KIFISIAS.id });
		const form = await page();
		expect(form).toHaveTextContent('115 26 Αθήνα · Έδρα');
		expect(screen.getByTestId('till-office-is-seat')).toHaveTextContent(
			'Αυτό το ιατρείο είναι η έδρα σας. Για να αλλάξει, ανοίξτε το άλλο ιατρείο και πατήστε «Ορισμός ως έδρα».'
		);
		expect(screen.getByTestId('till-office-seat-stays')).toHaveTextContent(
			'Για να αφαιρέσετε το ταμείο από την έδρα, ορίστε πρώτα άλλο ιατρείο ως έδρα.'
		);
		expect(screen.queryByTestId('till-office-make-seat')).toBeNull();
		expect(screen.queryByTestId('till-office-remove')).toBeNull();
	});

	it('🔴 D-W61-3C: one till alone — nothing to remove (the seat keeps the only till)', async () => {
		open({ officeId: KIFISIAS.id, server: { branches: [row(KIFISIAS.id, 0)] } });
		await page();
		expect(screen.queryByTestId('till-office-remove')).toBeNull();
		expect(screen.queryByTestId('till-office-seat-stays')).toBeNull();
	});
});

describe('«Προσθήκη ταμείου» on an office without a till (D-W61-3B, D-W61-32, D-W61-33)', () => {
	it('🔴 D-W61-3B (`m-add.png`): «· Χωρίς ταμείο», the seat’s tax office, the next number (2), the office’s phone, the note of the series, «Άκυρο · Προσθήκη ταμείου»; nothing written before the button', async () => {
		const { calls } = open({ officeId: IROON.id, phone: '210 417 5520' });
		const form = await page();
		expect(form).toHaveTextContent('185 36 Πειραιάς · Χωρίς ταμείο');
		expect(field('till-office-tax-office').value).toBe(DOY);
		expect(field('till-office-number').value).toBe('2');
		expect(field('till-office-phone').value).toBe('210 417 5520');
		expect(screen.getByTestId('till-office-add-note')).toBeInTheDocument();
		expect(screen.getByTestId('till-office-save')).toHaveTextContent('Προσθήκη ταμείου');
		expect(screen.queryByTestId('till-office-make-seat')).toBeNull();
		expect(screen.queryByTestId('till-office-remove')).toBeNull();
		await new Promise((done) => setTimeout(done, 0));
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W61-3B: a number another office holds says so AS it is typed (and the button sends nothing); a free one goes — `POST`, the toast, the list', async () => {
		const user = userEvent.setup();
		const { calls, toasts } = open({ officeId: IROON.id });
		await page();
		await user.clear(field('till-office-number'));
		await user.type(field('till-office-number'), '1');
		expect(box('till-office-number')).toHaveTextContent(
			'Αυτόν τον αριθμό τον έχει άλλο ιατρείο σας.'
		);
		await user.click(screen.getByTestId('till-office-save'));
		expect(writes(calls)).toEqual([]);
		await user.type(field('till-office-number'), '2x');
		expect(field('till-office-number').value).toBe('12');
		await user.click(screen.getByTestId('till-office-save'));
		await waitFor(() =>
			expect(toasts.current?.message).toBe(
				'Το ταμείο προστέθηκε · φτιάχτηκαν 6 σειρές παραστατικών'
			)
		);
		expect(writes(calls)).toEqual([
			{
				method: 'POST',
				path: '/erp-issuer/branches',
				body: { officeId: IROON.id, branch: 12, taxOffice: DOY, telephoneNumber: null }
			}
		]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings/offices', {
			replaceState: true
		});
	});

	it('🔴 D-W61-33: the server’s `ISSUER_BRANCH_CODE_TAKEN` stands under the number (no other words); typing it again takes it away', async () => {
		const user = userEvent.setup();
		open({
			officeId: IROON.id,
			server: {
				post: refusal(
					409,
					'Already exist: ISSUER_BRANCH_CODE_TAKEN: another office of the doctor holds this branch number.'
				)
			}
		});
		await page();
		await user.click(screen.getByTestId('till-office-save'));
		await waitFor(() =>
			expect(box('till-office-number')).toHaveTextContent(
				'Αυτόν τον αριθμό τον έχει άλλο ιατρείο σας.'
			)
		);
		expect(screen.queryByTestId('till-office-failure')).toBeNull();
		await user.type(field('till-office-number'), '5');
		expect(box('till-office-number')).not.toHaveTextContent('Αυτόν τον αριθμό');
	});

	it('🔴 D-W61-26 (429): too many writes — the bound’s words, the page stays', async () => {
		const user = userEvent.setup();
		open({ officeId: IROON.id, server: { post: refusal(429, 'Too many requests', 'EC429') } });
		await page();
		await user.click(screen.getByTestId('till-office-save'));
		expect(await screen.findByTestId('till-office-failure')).toBeInTheDocument();
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 U-65.6 (negative): markup in a tax office is text — in the field, on the card; nothing drawn as HTML, and what is typed is sent as typed (the server checks it)', async () => {
		const markup = '<img src=x onerror=alert(1)>Α΄ Αθηνών';
		const user = userEvent.setup();
		const seat = row(KIFISIAS.id, 0, { taxOffice: markup });
		const { calls } = open({
			officeId: IROON.id,
			server: { branches: [seat], seat: { headquarters: seat, waiting: false, candidates: [] } }
		});
		const form = await page();
		expect(field('till-office-tax-office').value).toBe(markup);
		expect(form.querySelector('img')).toBeNull();
		await user.click(screen.getByTestId('till-office-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0].body).toEqual(expect.objectContaining({ taxOffice: markup }));
	});
});

describe('the seat that waits, «Στοιχεία επιχείρησης» first, an ended licence (D-W61-3A, 3D, 3F)', () => {
	const WAITING = {
		headquarters: row(GONE, 0),
		waiting: true,
		candidates: [{ officeId: PATISION.id }, { officeId: IROON.id }]
	};

	it('🔴 D-W61-3D (`m-list-wait.png`): the note on top — «Η έδρα σας δεν έχει ιατρείο», what it means, the offices one under the other (the first chosen), «Ορισμός έδρας» ⇒ `relocate` of the chosen one', async () => {
		const user = userEvent.setup();
		const { calls, toasts } = open({
			places: [PATISION, IROON],
			server: {
				branches: [row(GONE, 0, { officeOpen: false }), row(PATISION.id, 1)],
				seat: WAITING
			}
		});
		const note = await screen.findByTestId('till-offices-waiting');
		expect(note).toHaveTextContent('Η έδρα σας δεν έχει ιατρείο');
		expect(note).toHaveTextContent(
			'Το ιατρείο της έδρας διαγράφηκε. Διαλέξτε ποιο ιατρείο είναι τώρα η έδρα· κρατά τη Δ.Ο.Υ. και τον αριθμό εγκατάστασης 0. Μέχρι τότε δεν κόβονται αποδείξεις.'
		);
		const pick = screen.getByTestId('till-offices-wait-pick');
		expect(
			within(pick)
				.getAllByRole('radio')
				.map((radio) => [radio.dataset.value, radio.getAttribute('aria-checked')])
		).toEqual([
			[PATISION.id, 'true'],
			[IROON.id, 'false']
		]);
		expect(pick).toHaveTextContent('185 36 Πειραιάς');
		await user.click(within(pick).getAllByRole('radio')[1]);
		await user.click(screen.getByTestId('till-offices-wait-place'));
		await waitFor(() => expect(toasts.current?.message).toBe('Αποθηκεύτηκε.'));
		expect(writes(calls)).toEqual([
			{
				method: 'POST',
				path: '/erp-issuer/headquarters/actions/relocate',
				body: { officeId: IROON.id }
			}
		]);
		// The till whose office is gone is no office's: both cards say what they are.
		expect(screen.getByTestId('till-offices-list').querySelectorAll('li')).toHaveLength(2);
	});

	it('🔴 D-W61-3D: one office and a seat that waits — the note in the form’s place, no «Άκυρο · Αποθήκευση»', async () => {
		open({
			places: [PATISION],
			officeId: PATISION.id,
			server: {
				branches: [row(GONE, 0, { officeOpen: false })],
				seat: { ...WAITING, candidates: [{ officeId: PATISION.id }] }
			}
		});
		await page();
		expect(screen.getByTestId('till-offices-waiting')).toBeInTheDocument();
		expect(screen.queryByTestId('till-office-fields')).toBeNull();
		expect(screen.queryByTestId('till-office-save')).toBeNull();
	});

	it('D-W61-3H: one office and a seat that waits — no form to save, so the section keeps its own address and the tabs stay', async () => {
		open({
			places: [PATISION],
			server: {
				branches: [row(GONE, 0, { officeOpen: false })],
				seat: { ...WAITING, candidates: [{ officeId: PATISION.id }] }
			}
		});
		await page();
		expect(screen.getByTestId('till-offices-waiting')).toBeInTheDocument();
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('D-W61-3H: one office and no «Στοιχεία επιχείρησης» — the section keeps its own address too', async () => {
		open({
			places: [PATISION],
			server: {
				issuer: null,
				branches: [],
				seat: { headquarters: null, waiting: false, candidates: [] }
			}
		});
		await page();
		expect(screen.getByTestId('till-office-no-issuer')).toBeInTheDocument();
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 D-W61-3A: no «Στοιχεία επιχείρησης» yet — the offices shown, and in the form’s place «Συμπληρώστε πρώτα τα «Στοιχεία επιχείρησης»» with its way there; no bar', async () => {
		open({
			officeId: IROON.id,
			server: {
				issuer: null,
				branches: [],
				seat: { headquarters: null, waiting: false, candidates: [] }
			}
		});
		await page();
		const note = screen.getByTestId('till-office-no-issuer');
		expect(note).toHaveTextContent('Συμπληρώστε πρώτα τα «Στοιχεία επιχείρησης»');
		expect(note).toHaveTextContent('Χωρίς ΑΦΜ και επωνυμία δεν προστίθεται ταμείο σε ιατρείο.');
		expect(screen.getByTestId('till-office-no-issuer-business')).toHaveAttribute(
			'href',
			'/doctor/till-settings/business'
		);
		expect(screen.queryByTestId('till-office-fields')).toBeNull();
		expect(screen.queryByTestId('till-office-save')).toBeNull();
	});

	it('🔴 D-W61-3F · U-245.7 (`m-one-expired.png`): an ended licence — the note, every field reads only, no bar, nothing that changes (no «Νέο ιατρείο», no «Αλλαγή διεύθυνσης»); typing changes nothing, nothing is sent', async () => {
		const user = userEvent.setup();
		const { calls } = open({
			kind: 'payments',
			till: 'EXPIRED',
			places: [KIFISIAS],
			officeId: KIFISIAS.id,
			server: { branches: [row(KIFISIAS.id, 0)] }
		});
		await page();
		expect(screen.getByTestId('till-section-note')).toHaveTextContent(
			'Η άδεια ταμείου έληξε στις 31 Οκτωβρίου 2026'
		);
		for (const id of ['tax-office', 'number', 'phone']) {
			expect(field(`till-office-${id}`), id).toHaveAttribute('readonly');
		}
		expect(box('till-office-address')).toHaveTextContent('Η διεύθυνση του ιατρείου σας.');
		for (const id of [
			'till-office-save',
			'till-office-cancel',
			'till-office-new',
			'till-office-move'
		]) {
			expect(screen.queryByTestId(id), id).toBeNull();
		}
		await user.type(field('till-office-tax-office'), 'x');
		expect(field('till-office-tax-office').value).toBe(DOY);
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W61-2O · D-W61-3F: an ended licence and an office without a till — nothing is prefilled as if it were saved; the list has no «Νέο ιατρείο»', async () => {
		open({ kind: 'payments', till: 'EXPIRED', officeId: IROON.id, phone: '210 417 5520' });
		await page();
		expect(field('till-office-tax-office').value).toBe('');
		expect(field('till-office-number').value).toBe('');
		expect(field('till-office-phone').value).toBe('');
		expect(screen.queryByTestId('till-office-save')).toBeNull();
	});
});

describe('addresses and the frame of the section (D-W61-39, D-W61-3E)', () => {
	it('🔴 D-W61-39 (negative): an office that is not the doctor’s (deleted meanwhile, a copied link) — the section, in its place', async () => {
		open({ officeId: GONE });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-settings/offices', {
				replaceState: true
			})
		);
		expect(screen.queryByTestId('till-office')).toBeNull();
	});

	it('🔴 D-W61-3E: the steps of an address (the screen’s) stand in the section’s place', async () => {
		open({ kind: 'payments', withFlow: true });
		expect(await screen.findByTestId('flow')).toBeInTheDocument();
		expect(screen.queryByTestId('till-offices')).toBeNull();
	});

	it('🔴 U-217 · D-W61-39 (`w-1440-office.png`): from 950 the office’s page beside the list — «Έδρα και ιατρεία» over the title, no «‹»; its row the current one', async () => {
		open({ wide: true, officeId: PATISION.id });
		const form = await page();
		expect(screen.getByTestId('till-settings-offices')).toHaveAttribute('aria-current', 'page');
		expect(screen.getByTestId('till-office-back').parentElement).toHaveClass('split:hidden');
		expect(form.querySelector('[data-slot="step-screen-eyebrow"]')).toHaveClass('split:block');
	});
});
