import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillWebEcrPage } from '$modules/till/lib/webecr';
import Harness from '$modules/till/ui/settings/page/till-settings.harness.svelte';

/*
 * Wave 6.2 · screen 122 «Τερματικό WebECR» (card w62-w3; U-292; D-W62-30 … 3A; `review/wave6/sale.js` `tmEcrPage`,
 * `tmSheet`, `tmAct`, `q22=…`): its pages under «Τερματικά καρτών», inside «Ρυθμίσεις ταμείου». The server stubbed at
 * `fetch` (the contract's envelopes and codes, `w62-b3` §4 / §5), its state kept here so a write changes what is read next;
 * made-up offices, TIDs, names and codes (the seed's of `w62-b3` §7, none of a person). No bank is ever called (D-W62-37):
 * the activation's answers are made up here.
 */

const SEAT = '0199c000-0000-7000-8000-000000000101';
const SECOND = '0199c000-0000-7000-8000-000000000102';
const GLYFADA = '0199c000-0000-7000-8000-000000000103';
const OFFICE_ID = '0199c000-0000-7000-8000-0000000000e3';
const WAITING_ID = '0199c000-0000-7000-8000-0000000000e2';
const RECEPTION_ID = '0199c000-0000-7000-8000-0000000000e1';
const NEW_ID = '0199c000-0000-7000-8000-0000000000e9';
const BASE = '/erp-financial-settings/doctor/webecr-terminals';
const CODE = 'K7Q2-9XPM';

const PLACES: TillOfficePlace[] = [
	{
		id: SEAT,
		title: 'Λεωφ. Κηφισίας 120',
		town: '115 26 Αθήνα',
		address: 'Λεωφ. Κηφισίας 120, 115 26 Αθήνα'
	},
	{ id: SECOND, title: 'Πατησίων 45', town: '106 81 Αθήνα', address: 'Πατησίων 45, 106 81 Αθήνα' },
	{ id: GLYFADA, title: 'Γλυφάδα 3', town: '166 75 Γλυφάδα', address: 'Γλυφάδα 3, 166 75 Γλυφάδα' }
];

const branchRow = (officeId: string, branch: number) => ({
	id: `0199c000-0000-7000-8000-00000000040${branch}`,
	officeId,
	branch,
	taxOffice: 'Α΄ Πειραιά',
	isHq: branch === 0,
	telephoneNumber: null,
	others: null,
	createdAt: '2026-11-27T18:00:00.000Z',
	updatedAt: '2026-11-27T18:00:00.000Z',
	officeOpen: true
});

type Detail = Record<string, unknown> & {
	id: string;
	label: string | null;
	links: { officeId: string; stationId: string | null }[];
};
const detail = (id: string, label: string | null, extra: Record<string, unknown> = {}): Detail => ({
	id,
	doctorId: '0199c000-0000-7000-8000-0000000000d1',
	nspType: 'mellon',
	acquirerType: 'nbg',
	bankTerminalId: 'SEEDBANK0003',
	internalTerminalId: 'SEEDINT0101',
	apiKeyMasked: '****9a1f',
	label,
	// D-W62-3C (round 2): the bank's name of the terminal — never shown as its name.
	friendlyName: 'POS ΤΡΑΠΕΖΑΣ',
	merchant: 'SEED-MERCHANT',
	terminalType: 2,
	isEnabled: true,
	locked: false,
	currentBatchNumber: 1,
	isTaCAccepted: true,
	taCAcceptanceDatetime: '2026-12-01T10:00:00.000Z',
	provisioned: true,
	provisionedAt: '2026-12-01T10:00:00.000Z',
	lastProvisionErrorCode: null,
	links: [{ officeId: SEAT, stationId: null }],
	createdAt: '2026-12-04T10:00:00.000Z',
	updatedAt: '2026-12-04T10:00:00.000Z',
	hasUndecidedPayment: false,
	stopsIrisOfficeIds: [],
	...extra
});
/** «Γραφείο» of the seed: open, in the seat and Γλυφάδα (no till), IRIS of Γλυφάδα only through it. */
const OFFICE = () =>
	detail(OFFICE_ID, 'Γραφείο', {
		links: [
			{ officeId: SEAT, stationId: null },
			{ officeId: GLYFADA, stationId: null }
		],
		stopsIrisOfficeIds: [GLYFADA]
	});
/** «Ιατρείο 2» of the seed: it waits for its code. */
const WAITING = () =>
	detail(WAITING_ID, 'Ιατρείο 2', {
		acquirerType: 'nexi',
		bankTerminalId: '55018822',
		apiKeyMasked: null,
		internalTerminalId: null,
		merchant: null,
		provisioned: false,
		provisionedAt: null
	});
/** «Ρεσεψιόν» of the seed: open, in the seat. */
const RECEPTION = () =>
	detail(RECEPTION_ID, 'Ρεσεψιόν', { acquirerType: 'worldline', bankTerminalId: '87654321' });
const ROUTES = [
	{ nspType: 'mellon', acquirerType: 'nexi' },
	{ nspType: 'mellon', acquirerType: 'worldline' },
	{ nspType: 'mellon', acquirerType: 'nbg' }
];

type Reply = { status: number; body: unknown };
type Server = {
	terminals?: Detail[];
	branches?: unknown[];
	terminalRead?: Reply;
	create?: Reply;
	patch?: Reply;
	/** The bank's answers of the activation, one per press (then «activated»). */
	provision?: Reply[];
	link?: Reply;
	remove?: Reply;
};
type Call = { method: string; path: string; search: Record<string, string>; body: unknown };

const ok = (data: unknown, status = 200): Reply => ({
	status,
	body: { status: 'success', message: '', data }
});
const refused = (status: number, errorMessage: string, errorCode: string): Reply => ({
	status,
	body: { errorCode, errorMessage }
});

/** The server of the pages: the doctor's terminals kept here (a write changes them), every call kept. */
function serve(server: Server) {
	const calls: Call[] = [];
	const terminals = new Map<string, Detail>(
		(server.terminals ?? [RECEPTION(), WAITING(), OFFICE()]).map((entry) => [entry.id, entry])
	);
	const provisions = [...(server.provision ?? [])];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const method = init?.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const search = Object.fromEntries(url.searchParams);
			const body = init?.body ? JSON.parse(String(init.body)) : undefined;
			calls.push({ method, path, search, body });
			let reply: Reply = { status: 404, body: {} };
			if (path === '/doctor/activation/readiness') reply = ok({ blockers: [] });
			if (path === '/erp-issuer/branches') {
				reply = ok(server.branches ?? [branchRow(SEAT, 0), branchRow(SECOND, 1)]);
			}
			if (path === `${BASE}/routes`) reply = ok(ROUTES);
			if (path === BASE && method === 'GET') {
				reply = ok(
					[...terminals.values()].filter(
						(entry) =>
							!search.officeId || entry.links.some((link) => link.officeId === search.officeId)
					)
				);
			}
			// 121's own read, when an ended licence draws it in Step 1's place.
			if (path === '/erp-financial-settings/office/card-terminals') {
				reply = ok({
					officeId: search.officeId,
					stations: [],
					iris: { provider: null, configured: false, options: [] },
					worldline: { required: false, missing: false, account: null }
				});
			}
			if (path === BASE && method === 'POST') {
				reply =
					server.create ??
					ok(
						detail(NEW_ID, body.label, {
							nspType: body.nspType,
							acquirerType: body.acquirerType,
							bankTerminalId: body.bankTerminalId,
							provisioned: false,
							provisionedAt: null,
							links: [{ officeId: body.officeId, stationId: null }]
						}),
						201
					);
				if (reply.status < 300) {
					terminals.set(NEW_ID, (reply.body as { data: Detail }).data);
				}
			}
			const one = /^\/erp-financial-settings\/doctor\/webecr-terminals\/([^/]+)(\/[a-z]+)?$/u.exec(
				path
			);
			const id = one?.[1] ?? '';
			const step = one?.[2];
			const found = terminals.get(id);
			if (one && id !== 'routes' && !step && method === 'GET') {
				reply = server.terminalRead ?? (found ? ok(found) : refused(404, 'Not found', 'EC404'));
			}
			if (one && !step && method === 'PATCH' && found) {
				reply = server.patch ?? ok(found);
				if (reply.status < 300) {
					if ('label' in body) found.label = body.label;
					if ('isEnabled' in body) found.isEnabled = body.isEnabled;
					if ('nspType' in body) Object.assign(found, { nspType: body.nspType });
					if ('acquirerType' in body) Object.assign(found, { acquirerType: body.acquirerType });
					if ('bankTerminalId' in body) found.bankTerminalId = body.bankTerminalId;
				} else if (
					(reply.body as { errorMessage?: string }).errorMessage?.includes('PROVISIONED')
				) {
					Object.assign(found, { provisioned: true, provisionedAt: '2026-12-04T11:00:00.000Z' });
				}
			}
			if (one && step === '/provision' && method === 'POST' && found) {
				reply = provisions.shift() ?? ok(found);
				if (reply.status < 300) {
					Object.assign(found, {
						provisioned: true,
						provisionedAt: '2026-12-04T11:00:00.000Z',
						merchant: 'SEED-MERCHANT'
					});
					reply = ok(found);
				}
			}
			if (one && step === '/links' && found) {
				reply = server.link ?? ok(found);
				if (reply.status < 300) {
					found.links =
						method === 'POST'
							? [...found.links, { officeId: body.officeId, stationId: null }]
							: found.links.filter((link) => link.officeId !== body.officeId);
				}
			}
			if (one && !step && method === 'DELETE' && found) {
				reply = server.remove ?? ok({ ...found, irisStoppedOfficeIds: found.stopsIrisOfficeIds });
				if (reply.status < 300) terminals.delete(id);
				else if ((reply.body as { errorMessage?: string }).errorMessage?.includes('UNDECIDED')) {
					found.hasUndecidedPayment = true;
				}
			}
			return new Response(JSON.stringify(reply.body), { status: reply.status });
		})
	);
	return { calls, terminals };
}

const media = (matches: boolean) =>
	vi.stubGlobal(
		'matchMedia',
		vi.fn(() => ({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
	);

function open({
	page,
	server = {},
	wide = false,
	till = 'ACTIVE',
	office = SEAT
}: {
	page: TillWebEcrPage;
	server?: Server;
	wide?: boolean;
	till?: 'ACTIVE' | 'EXPIRED';
	office?: string | null;
}) {
	media(wide);
	const { calls, terminals } = serve(server);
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
	const standing = new DoctorStanding({
		facts: () => ({
			kind: 'doctor',
			notice: null,
			lastMode: 'DOCTOR',
			card: { firstName: 'Ελένη', lastName: 'Παππά', specialtyName: 'Καρδιολόγος' },
			till: { status: till, endsAt: '2026-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	const onWrite = vi.fn();
	const view = render(Harness, {
		props: {
			client,
			session,
			standing,
			toasts,
			section: 'terminals' as const,
			places: PLACES,
			terminalsOffice: office,
			terminalsPage: page,
			onWrite
		}
	});
	return { calls, terminals, toasts, onWrite, expire, client, view };
}

const user = () => userEvent.setup({ delay: null });
const words = (element: Element | null | undefined) =>
	element?.textContent?.replace(/\s+/gu, ' ').trim() ?? '';
const writes = (calls: Call[]) => calls.filter((call) => call.method !== 'GET');
const reads = (calls: Call[], path: string) =>
	calls.filter((call) => call.method === 'GET' && call.path === path);
const eyebrowOf = (screenTestId: string) =>
	words(screen.getByTestId(screenTestId).querySelector('[data-slot="step-screen-eyebrow"]'));
const titleOf = (screenTestId: string) =>
	words(within(screen.getByTestId(screenTestId)).getByRole('heading', { level: 2 }));
const terminalHref = (id: string, step = '', office: string | null = SEAT) =>
	`/doctor/till-settings/terminals/webecr/${id}${step ? `/${step}` : ''}` +
	(office ? '?office=' + office : '');
const GENERIC = 'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.';
const RATE = 'Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.';

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('Step 1 «Νέο τερματικό WebECR» (wave 6.2 · screen 122, D-W62-30, 32, 38, 3A)', () => {
	const fields = async () =>
		screen.findByTestId('till-webecr-details-fields', {}, { timeout: 2000 });

	it('🔴 D-W62-38 (`q22=new`, `m-new.png`, `w-new-1440.png`): below 950 a page — «‹» to 121 of the office, «Βήμα 1 από 2», the title and its line, «Τράπεζα του τερματικού» «Διαλέξτε τράπεζα», «TID τράπεζας» and «Όνομα · προαιρετικά» with their help, «Ιατρείο: {ιατρείο}. …», «Άκυρο · Συνέχεια»', async () => {
		const { calls } = open({ page: { kind: 'new' } });
		await fields();
		expect(screen.getByTestId('till-webecr-details-back')).toHaveAttribute(
			'href',
			`/doctor/till-settings/terminals?office=${SEAT}`
		);
		expect(eyebrowOf('till-webecr-details')).toBe('Βήμα 1 από 2');
		expect(titleOf('till-webecr-details')).toBe('Νέο τερματικό WebECR');
		expect(screen.getByTestId('till-webecr-details')).toHaveTextContent(
			'Το τερματικό καρτών της τράπεζας, στον πάγκο. Το eDoctor στέλνει σε αυτό το ποσό, και ο ασθενής πληρώνει εκεί με κάρτα ή IRIS.'
		);
		expect(words(screen.getByTestId('till-webecr-bank'))).toBe(
			'Τράπεζα του τερματικού Διαλέξτε τράπεζα'
		);
		const tid = screen.getByLabelText('TID τράπεζας');
		expect(tid).toHaveAttribute('maxlength', '64');
		expect(tid).toHaveAttribute('autocomplete', 'off');
		expect(screen.getByTestId('till-webecr-details-fields')).toHaveTextContent(
			'Γράφεται στο τερματικό ή στη σύμβαση με την τράπεζα. Γράμματα και ψηφία, χωρίς κενά.'
		);
		expect(screen.getByLabelText('Όνομα · προαιρετικά')).toHaveAttribute('maxlength', '120');
		expect(screen.getByTestId('till-webecr-details-fields')).toHaveTextContent(
			'Έτσι φαίνεται στην «Πληρωμή», π.χ. «Ρεσεψιόν».'
		);
		expect(screen.getByTestId('till-webecr-details-office')).toHaveTextContent(
			'Ιατρείο: Λεωφ. Κηφισίας 120. Σε άλλα ιατρεία το προσθέτετε μετά, από τη σελίδα του τερματικού.'
		);
		expect(screen.getByTestId('till-webecr-details-cancel')).toHaveTextContent('Άκυρο');
		expect(screen.getByTestId('till-webecr-details-save')).toHaveTextContent('Συνέχεια');
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 U-243.1 · D-W62-38: from 950 in the place of 121 beside the list — its row the current one, no «‹»', async () => {
		open({ page: { kind: 'new' }, wide: true });
		await fields();
		expect(screen.getByTestId('till-settings-terminals')).toHaveAttribute('aria-current', 'page');
		expect(screen.getByTestId('till-webecr-details-back').parentElement).toHaveClass(
			'split:hidden'
		);
	});

	it('🔴 D-W62-3A (`q22=bank`, `m-bank.png`): the box opens the banks the environment routes — «Τράπεζα του τερματικού», its line, each by the prototype’s name; the network never shows; the pick is in the box', async () => {
		open({ page: { kind: 'new' } });
		await fields();
		await user().click(screen.getByTestId('till-webecr-bank'));
		const dialog = await screen.findByTestId('till-webecr-banks');
		expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Τράπεζα του τερματικού'
		);
		expect(screen.getByTestId('till-webecr-banks-lead')).toHaveTextContent(
			'Η τράπεζα που σας έδωσε το τερματικό.'
		);
		const banks = within(dialog).getAllByRole('radio');
		expect(banks.map((bank) => words(bank))).toEqual(['Nexi', 'Worldline', 'Εθνική Τράπεζα']);
		expect(dialog).not.toHaveTextContent(/mellon|euronet/iu);
		await user().click(banks[2]);
		await waitFor(() =>
			expect(words(screen.getByTestId('till-webecr-bank'))).toBe(
				'Τράπεζα του τερματικού Εθνική Τράπεζα'
			)
		);
	});

	it('🔴 D-W62-30 (`q22=newerr`, `m-newerr.png`): «Συνέχεια» with nothing — the bank’s and the TID’s words under them; each TID problem in the server’s order, 3 too short, 4 passes; nothing sent', async () => {
		const { calls } = open({ page: { kind: 'new' } });
		await fields();
		await user().click(screen.getByTestId('till-webecr-details-save'));
		expect(screen.getByTestId('till-webecr-bank-error')).toHaveTextContent(
			'Διαλέξτε την τράπεζα του τερματικού.'
		);
		expect(screen.getByTestId('till-webecr-bank')).toHaveAttribute('data-invalid');
		const tid = screen.getByLabelText('TID τράπεζας');
		const field = screen.getByTestId('till-webecr-details-fields');
		expect(field).toHaveTextContent('Γράψτε το TID του τερματικού.');
		for (const [typed, text] of [
			['5501 8822', 'Το TID γράφεται χωρίς κενά.'],
			['5501-8822', 'Μόνο γράμματα και ψηφία.'],
			['ΑΒ12', 'Μόνο γράμματα και ψηφία.'],
			['AB1', 'Το TID έχει τουλάχιστον 4 χαρακτήρες.']
		]) {
			await user().clear(tid);
			await user().type(tid, typed);
			expect(field, typed).toHaveTextContent(text);
		}
		await user().clear(tid);
		await user().type(tid, 'AB12');
		expect(field).not.toHaveTextContent(/Το TID|Μόνο γράμματα/u);
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W62-30 (`q22=newdup`, `m-newdup.png`): the same bank and TID as another terminal of the doctor’s — «Αυτό το τερματικό υπάρχει ήδη: «Ρεσεψιόν».», nothing sent', async () => {
		const { calls } = open({ page: { kind: 'new' } });
		await fields();
		await user().click(screen.getByTestId('till-webecr-bank'));
		await user().click(
			within(await screen.findByTestId('till-webecr-banks')).getAllByRole('radio')[1]
		);
		await user().type(screen.getByLabelText('TID τράπεζας'), '87654321');
		await user().type(screen.getByLabelText('Όνομα · προαιρετικά'), 'Ρεσεψιόν 2');
		await user().click(screen.getByTestId('till-webecr-details-save'));
		expect(screen.getByTestId('till-webecr-details-fields')).toHaveTextContent(
			'Αυτό το τερματικό υπάρχει ήδη: «Ρεσεψιόν».'
		);
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W62-30 / 32 / 38: «Συνέχεια» — ONE `POST` (the office, the bank’s pair, the TID trimmed, the name trimmed without its control characters), the page reads again, Step 2 of the new terminal in place of Step 1 — with «Βήμα 2 από 2 · …»', async () => {
		const { calls, onWrite, view } = open({ page: { kind: 'new' } });
		await fields();
		await user().click(screen.getByTestId('till-webecr-bank'));
		await user().click(
			within(await screen.findByTestId('till-webecr-banks')).getAllByRole('radio')[0]
		);
		await user().type(screen.getByLabelText('TID τράπεζας'), ' 55018899 ');
		const name = screen.getByLabelText('Όνομα · προαιρετικά');
		await user().click(name);
		await user().paste('  Γραφείο\tγιατρού ');
		await user().click(screen.getByTestId('till-webecr-details-save'));
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(terminalHref(NEW_ID, 'activate'), {
				replaceState: true
			})
		);
		expect(writes(calls)).toEqual([
			{
				method: 'POST',
				path: BASE,
				search: {},
				body: {
					officeId: SEAT,
					nspType: 'mellon',
					acquirerType: 'nexi',
					bankTerminalId: '55018899',
					label: 'Γραφείογιατρού'
				}
			}
		]);
		expect(onWrite).toHaveBeenCalled();
		await view.rerender({ terminalsPage: { kind: 'activate', terminalId: NEW_ID } });
		await screen.findByTestId('till-webecr-code', {}, { timeout: 2000 });
		expect(eyebrowOf('till-webecr-activate')).toBe(
			'Βήμα 2 από 2 · Γραφείογιατρού · Nexi · TID 55018899'
		);
	});

	it('🔴 D-W62-32: an empty name is none (`label: null`) — and «Άκυρο» sends nothing, back to 121 of the office', async () => {
		const { calls } = open({ page: { kind: 'new' } });
		await fields();
		await user().click(screen.getByTestId('till-webecr-details-cancel'));
		expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-settings/terminals?office=${SEAT}`, {
			replaceState: true
		});
		expect(writes(calls)).toEqual([]);
		vi.mocked(goto).mockClear();
		await user().click(screen.getByTestId('till-webecr-bank'));
		await user().click(
			within(await screen.findByTestId('till-webecr-banks')).getAllByRole('radio')[0]
		);
		await user().type(screen.getByLabelText('TID τράπεζας'), 'AB12');
		await user().type(screen.getByLabelText('Όνομα · προαιρετικά'), '   ');
		await user().click(screen.getByTestId('till-webecr-details-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0].body).toMatchObject({ bankTerminalId: 'AB12', label: null });
	});

	it('🔴 D-W62-30: the server’s own refusals under the TID — its four codes, the same terminal (named from the doctor’s list, read again); never its words', async () => {
		for (const [reply, text] of [
			[
				refused(422, 'Validation Error: WEBECR_TID_LENGTH', 'EC422'),
				'Το TID έχει τουλάχιστον 4 χαρακτήρες.'
			],
			[
				refused(422, 'Validation Error: WEBECR_TID_CHARACTERS', 'EC422'),
				'Μόνο γράμματα και ψηφία.'
			],
			[
				refused(409, 'Already exist: WEBECR_TERMINAL_ALREADY_EXISTS', 'EC415'),
				'Αυτό το τερματικό υπάρχει ήδη: «Τερματικό AB12».'
			]
		] as const) {
			const { calls, view } = open({ page: { kind: 'new' }, server: { create: reply } });
			await fields();
			await user().click(screen.getByTestId('till-webecr-bank'));
			await user().click(
				within(await screen.findByTestId('till-webecr-banks')).getAllByRole('radio')[0]
			);
			await user().type(screen.getByLabelText('TID τράπεζας'), 'AB12');
			const before = reads(calls, BASE).length;
			await user().click(screen.getByTestId('till-webecr-details-save'));
			await waitFor(() =>
				expect(screen.getByTestId('till-webecr-details-fields'), text).toHaveTextContent(text)
			);
			expect(reads(calls, BASE).length).toBeGreaterThan(before);
			expect(document.body).not.toHaveTextContent(/WEBECR_|Validation Error|Already exist|EC4/u);
			// Pressed again unchanged: nothing more is sent.
			await user().click(screen.getByTestId('till-webecr-details-save'));
			expect(writes(calls)).toHaveLength(1);
			expect(vi.mocked(goto)).not.toHaveBeenCalled();
			view.unmount();
			vi.unstubAllGlobals();
		}
	});

	it('any other refusal in a toast, never the server’s words — too many, the licence, the network; the form stays as typed', async () => {
		for (const [reply, text] of [
			[refused(429, 'Too many requests', 'EC429'), RATE],
			[refused(403, 'Forbidden: PAYMENTS license expired', 'EC403'), GENERIC],
			[refused(500, 'Internal: boom', 'EC500'), GENERIC]
		] as const) {
			const { toasts, view } = open({ page: { kind: 'new' }, server: { create: reply } });
			await fields();
			await user().click(screen.getByTestId('till-webecr-bank'));
			await user().click(
				within(await screen.findByTestId('till-webecr-banks')).getAllByRole('radio')[0]
			);
			await user().type(screen.getByLabelText('TID τράπεζας'), 'AB12');
			await user().click(screen.getByTestId('till-webecr-details-save'));
			await waitFor(() => expect(toasts.current?.message).toBe(text));
			expect(screen.getByLabelText('TID τράπεζας')).toHaveValue('AB12');
			expect(document.body).not.toHaveTextContent(/Forbidden|boom|license|Too many/u);
			view.unmount();
			vi.unstubAllGlobals();
		}
	});

	it('🔴 D-W62-1G (102’s note): an office without a till — «Αυτό το ιατρείο δεν έχει ταμείο» with «Έδρα και ιατρεία»; no form, no bar', async () => {
		open({ page: { kind: 'new' }, office: GLYFADA });
		const note = await screen.findByTestId('till-webecr-details-no-till', {}, { timeout: 2000 });
		expect(note).toHaveTextContent('Αυτό το ιατρείο δεν έχει ταμείο');
		expect(screen.getByTestId('till-webecr-details-to-offices')).toHaveAttribute(
			'href',
			'/doctor/till-settings/offices'
		);
		expect(screen.queryByTestId('till-webecr-details-save')).toBeNull();
	});
});

describe('Step 2 «Ενεργοποίηση» (wave 6.2 · screen 122, D-W62-37, 39; D-129 Α5)', () => {
	const field = async () => screen.findByTestId('till-webecr-code', {}, { timeout: 2000 });
	const activate = { kind: 'activate' as const, terminalId: WAITING_ID };

	it('🔴 D-W62-38 (`q22=code`, `w-code-1440.png`): «‹» to the terminal’s page; its name, bank and TID over «Ενεργοποίηση» (no step when opened from the page), what to ask the terminal, «Κωδικός ενεργοποίησης» with its help (never remembered by the browser), the line of what it means, «Αργότερα · Ενεργοποίηση»', async () => {
		const { calls } = open({ page: activate });
		const code = await field();
		expect(screen.getByTestId('till-webecr-activate-back')).toHaveAttribute(
			'href',
			terminalHref(WAITING_ID)
		);
		expect(eyebrowOf('till-webecr-activate')).toBe('Ιατρείο 2 · Nexi · TID 55018822');
		expect(titleOf('till-webecr-activate')).toBe('Ενεργοποίηση');
		expect(screen.getByTestId('till-webecr-activate')).toHaveTextContent(
			'Στο τερματικό, ζητήστε κωδικό για σύνδεση WebECR: το τερματικό τον τυπώνει. Αν δεν βρίσκετε την επιλογή, ρωτήστε την τράπεζα.'
		);
		expect(screen.getByLabelText('Κωδικός ενεργοποίησης')).toBe(code);
		expect(code).toHaveAttribute('autocomplete', 'one-time-code');
		expect(code).toHaveAttribute('maxlength', '128');
		expect(screen.getByTestId('till-webecr-activate-field')).toHaveTextContent(
			'Όπως τον τύπωσε το τερματικό.'
		);
		expect(screen.getByTestId('till-webecr-activate-foot')).toHaveTextContent(
			'Μέχρι να ενεργοποιηθεί, το τερματικό δεν φαίνεται στην «Πληρωμή».'
		);
		expect(screen.getByTestId('till-webecr-activate-later')).toHaveTextContent('Αργότερα');
		expect(screen.getByTestId('till-webecr-activate-save')).toHaveTextContent('Ενεργοποίηση');
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W62-39: «Ενεργοποίηση» without a code — «Γράψτε τον κωδικό που τύπωσε το τερματικό.», nothing sent', async () => {
		const { calls } = open({ page: activate });
		await field();
		await user().click(screen.getByTestId('till-webecr-activate-save'));
		expect(screen.getByTestId('till-webecr-activate-field')).toHaveTextContent(
			'Γράψτε τον κωδικό που τύπωσε το τερματικό.'
		);
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W62-39 · D-W62-38: the code in the `provision` body ONLY — then «Το τερματικό ενεργοποιήθηκε.», the terminal’s page in place of Step 2; the code never in the query or mutation cache, an address, a toast', async () => {
		const { calls, client, toasts, onWrite } = open({ page: activate });
		await user().type(await field(), ` ${CODE} `);
		await user().click(screen.getByTestId('till-webecr-activate-save'));
		await waitFor(() => expect(toasts.current?.message).toBe('Το τερματικό ενεργοποιήθηκε.'));
		expect(writes(calls)).toEqual([
			{
				method: 'POST',
				path: `${BASE}/${WAITING_ID}/provision`,
				search: {},
				body: { authCode: CODE }
			}
		]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(terminalHref(WAITING_ID), { replaceState: true });
		expect(onWrite).toHaveBeenCalled();
		expect(
			JSON.stringify(
				client
					.getQueryCache()
					.getAll()
					.map((query) => query.state.data)
			)
		).not.toContain(CODE);
		expect(
			JSON.stringify(
				client
					.getQueryCache()
					.getAll()
					.map((query) => query.queryKey)
			)
		).not.toContain(CODE);
		expect(client.getMutationCache().getAll()).toEqual([]);
		expect(JSON.stringify(vi.mocked(goto).mock.calls)).not.toContain(CODE);
		expect(toasts.current?.message).not.toContain(CODE);
		expect(
			calls.filter((call) => call.method === 'GET').map((call) => JSON.stringify(call))
		).not.toEqual(expect.arrayContaining([expect.stringContaining(CODE)]));
	});

	it('🔴 D-W62-39 (`q22=codebad`, `m-codebad.png`): a code that is not valid — «Ο κωδικός δεν ισχύει. Ζητήστε νέο από το τερματικό.» under the field, the code as typed; typing takes the words away', async () => {
		open({
			page: activate,
			server: { provision: [refused(422, 'Validation Error: WEBECR_INVALID_AUTH_CODE', 'EC422')] }
		});
		const code = await field();
		await user().type(code, CODE);
		await user().click(screen.getByTestId('till-webecr-activate-save'));
		await waitFor(() =>
			expect(screen.getByTestId('till-webecr-activate-field')).toHaveTextContent(
				'Ο κωδικός δεν ισχύει. Ζητήστε νέο από το τερματικό.'
			)
		);
		expect(code).toHaveValue(CODE);
		await user().type(code, '1');
		expect(screen.getByTestId('till-webecr-activate-field')).not.toHaveTextContent('δεν ισχύει');
	});

	it('🔴 D-W62-39 (`q22=codenf`, `m-codenf.png`): no terminal with this TID at the bank — the note with the TID and «Διόρθωση στοιχείων» (the correction’s page)', async () => {
		open({
			page: activate,
			server: { provision: [refused(404, 'Not found: WEBECR_TERMINAL_NOT_IN_NSP', 'EC404')] }
		});
		await user().type(await field(), CODE);
		await user().click(screen.getByTestId('till-webecr-activate-save'));
		const note = await screen.findByTestId('till-webecr-activate-note');
		expect(note).toHaveTextContent('Η τράπεζα δεν βρίσκει τερματικό με TID 55018822');
		expect(note).toHaveTextContent(
			'Ελέγξτε την τράπεζα και το TID. Αν είναι σωστά, ρωτήστε την τράπεζα αν έχει ανοίξει το WebECR για αυτό το τερματικό.'
		);
		expect(screen.getByTestId('till-webecr-activate-correct')).toHaveAttribute(
			'href',
			terminalHref(WAITING_ID, 'correct')
		);
		expect(document.body).not.toHaveTextContent(/WEBECR_|Not found|EC404/u);
	});

	it('🔴 D-W62-39 · D-129 Α5 (`q22=codedown`, `m-codedown.png`): the bank did not answer — the plain note, the code STAYS in the field; the next press sends the same code', async () => {
		const { calls } = open({
			page: activate,
			server: {
				provision: [refused(502, 'Bad Gateway: WEBECR_NSP_ERROR:PAYMENT_TIMEOUT', 'EC502')]
			}
		});
		const code = await field();
		await user().type(code, CODE);
		await user().click(screen.getByTestId('till-webecr-activate-save'));
		const note = await screen.findByTestId('till-webecr-activate-note');
		expect(note).toHaveTextContent('Η τράπεζα δεν απάντησε');
		expect(note).toHaveTextContent('Δοκιμάστε ξανά σε λίγο, με τον ίδιο κωδικό.');
		expect(screen.queryByTestId('till-webecr-activate-correct')).toBeNull();
		expect(code).toHaveValue(CODE);
		await user().click(screen.getByTestId('till-webecr-activate-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(2));
		expect(writes(calls).map((call) => call.body)).toEqual([
			{ authCode: CODE },
			{ authCode: CODE }
		]);
	});

	it('🔴 D-W62-39 (`q22=codedisabled`, `m-codedisabled.png`): the bank has the terminal closed — «Η τράπεζα έχει κλειστό αυτό το τερματικό», «Ρωτήστε την τράπεζα· …»', async () => {
		open({
			page: activate,
			server: {
				provision: [
					refused(
						502,
						'Bad Gateway: WEBECR_TERMINAL_KEY_INVALID:WEBECR_TERMINAL_KEY_INVALID',
						'EC502'
					)
				]
			}
		});
		await user().type(await field(), CODE);
		await user().click(screen.getByTestId('till-webecr-activate-save'));
		const note = await screen.findByTestId('till-webecr-activate-note');
		expect(note).toHaveTextContent('Η τράπεζα έχει κλειστό αυτό το τερματικό');
		expect(note).toHaveTextContent('Ρωτήστε την τράπεζα· μετά δοκιμάστε ξανά με τον ίδιο κωδικό.');
	});

	it('🔴 D-W62-38 (`q-tmecrback`): «Αργότερα» — the terminal’s page and «Το τερματικό περιμένει κωδικό ενεργοποίησης.»; nothing sent, the typed code gone', async () => {
		const { calls, toasts } = open({ page: activate });
		await user().type(await field(), CODE);
		await user().click(screen.getByTestId('till-webecr-activate-later'));
		expect(toasts.current?.message).toBe('Το τερματικό περιμένει κωδικό ενεργοποίησης.');
		expect(vi.mocked(goto)).toHaveBeenCalledWith(terminalHref(WAITING_ID), { replaceState: true });
		expect(writes(calls)).toEqual([]);
	});

	it('an activated terminal has no Step 2 — its page in place of it; a gone one — 121', async () => {
		let opened = open({ page: { kind: 'activate', terminalId: OFFICE_ID } });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(terminalHref(OFFICE_ID), { replaceState: true })
		);
		opened.view.unmount();
		vi.unstubAllGlobals();
		vi.mocked(goto).mockClear();
		opened = open({ page: { kind: 'activate', terminalId: NEW_ID } });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(
				`/doctor/till-settings/terminals?office=${SEAT}`,
				{ replaceState: true }
			)
		);
		expect(writes(opened.calls)).toEqual([]);
	});
});

describe('«Διόρθωση στοιχείων» (wave 6.2 · screen 122, D-W62-31)', () => {
	const correct = { kind: 'correct' as const, terminalId: WAITING_ID };
	const fields = async () =>
		screen.findByTestId('till-webecr-details-fields', {}, { timeout: 2000 });

	it('🔴 D-W62-31 (`q22=edit`, `m-edit.png`): its name over «Διόρθωση στοιχείων», «Μέχρι να ενεργοποιηθεί, …», the bank and the TID it has, no name; «Αποθήκευση» lights up with a change — ONLY the TID sent, «Αποθηκεύτηκε.», its Step 2 again', async () => {
		const { calls, toasts } = open({ page: correct });
		await fields();
		expect(eyebrowOf('till-webecr-details')).toBe('Ιατρείο 2');
		expect(titleOf('till-webecr-details')).toBe('Διόρθωση στοιχείων');
		expect(screen.getByTestId('till-webecr-details')).toHaveTextContent(
			'Μέχρι να ενεργοποιηθεί, η τράπεζα και το TID διορθώνονται.'
		);
		expect(words(screen.getByTestId('till-webecr-bank'))).toBe('Τράπεζα του τερματικού Nexi');
		const tid = screen.getByLabelText('TID τράπεζας');
		expect(tid).toHaveValue('55018822');
		expect(screen.queryByLabelText('Όνομα · προαιρετικά')).toBeNull();
		expect(screen.queryByTestId('till-webecr-details-office')).toBeNull();
		expect(screen.getByTestId('till-webecr-details-back')).toHaveAttribute(
			'href',
			terminalHref(WAITING_ID, 'activate')
		);
		expect(screen.getByTestId('till-webecr-details-save')).toBeDisabled();
		await user().clear(tid);
		await user().type(tid, '55018823');
		await user().click(screen.getByTestId('till-webecr-details-save'));
		await waitFor(() => expect(toasts.current?.message).toBe('Αποθηκεύτηκε.'));
		expect(writes(calls)).toEqual([
			{
				method: 'PATCH',
				path: `${BASE}/${WAITING_ID}`,
				search: {},
				body: { bankTerminalId: '55018823' }
			}
		]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(terminalHref(WAITING_ID, 'activate'), {
			replaceState: true
		});
	});

	it('🔴 D-W62-31 · D-W62-3A: another bank — the pair together, never alone', async () => {
		const { calls } = open({ page: correct });
		await fields();
		await user().click(screen.getByTestId('till-webecr-bank'));
		await user().click(
			within(await screen.findByTestId('till-webecr-banks')).getAllByRole('radio')[2]
		);
		await user().click(screen.getByTestId('till-webecr-details-save'));
		await waitFor(() => expect(writes(calls)).toHaveLength(1));
		expect(writes(calls)[0].body).toEqual({ nspType: 'mellon', acquirerType: 'nbg' });
	});

	it('🔴 D-W62-31: activated meanwhile (409 `WEBECR_ALREADY_PROVISIONED`) — «Η αλλαγή δεν αποθηκεύτηκε…», read again, the terminal’s page; and «Άκυρο» back to its Step 2', async () => {
		const { toasts } = open({
			page: correct,
			server: { patch: refused(409, 'Already exist: WEBECR_ALREADY_PROVISIONED', 'EC415') }
		});
		await fields();
		const tid = screen.getByLabelText('TID τράπεζας');
		await user().clear(tid);
		await user().type(tid, '55018823');
		await user().click(screen.getByTestId('till-webecr-details-save'));
		await waitFor(() => expect(toasts.current?.message).toBe(GENERIC));
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(terminalHref(WAITING_ID), { replaceState: true })
		);
	});

	it('«Άκυρο» sends nothing — its Step 2 again', async () => {
		const { calls } = open({ page: correct });
		await fields();
		await user().click(screen.getByTestId('till-webecr-details-cancel'));
		expect(vi.mocked(goto)).toHaveBeenCalledWith(terminalHref(WAITING_ID, 'activate'), {
			replaceState: true
		});
		expect(writes(calls)).toEqual([]);
	});
});

describe('the terminal’s page (wave 6.2 · screen 122, D-W62-32 … 35, 38, U-255)', () => {
	const body = async () => screen.findByTestId('till-webecr-terminal-body', {}, { timeout: 2000 });
	const page = (terminalId = OFFICE_ID) => ({ kind: 'terminal' as const, terminalId });
	const officeRows = () =>
		within(screen.getByTestId('till-webecr-terminal-office-rows')).getAllByRole('checkbox');

	it('🔴 D-W62-38 (`q22=view`, `w-view-1440.png`, `m-view.png`): «‹» to 121 of the office; «Τερματικό WebECR», its name, «{τράπεζα} · TID {TID}»; «Ανοιχτό για πληρωμές» with «Ενεργοποιήθηκε {ημερομηνία}. …»; «Στην τράπεζα» (merchant, terminal); «Όνομα» with «Αλλαγή»; «Ιατρεία» with its boxes; «Αφαίρεση τερματικού» underlined; no bar, nothing of the key', async () => {
		const { calls } = open({ page: page() });
		const shown = await body();
		expect(shown).toHaveAttribute('data-state', 'active');
		expect(screen.getByTestId('till-webecr-terminal-back')).toHaveAttribute(
			'href',
			`/doctor/till-settings/terminals?office=${SEAT}`
		);
		expect(eyebrowOf('till-webecr-terminal')).toBe('Τερματικό WebECR');
		expect(titleOf('till-webecr-terminal')).toBe('Γραφείο');
		expect(screen.getByTestId('till-webecr-terminal')).toHaveTextContent(
			'Εθνική Τράπεζα · TID SEEDBANK0003'
		);
		const open_ = screen.getByTestId('till-webecr-terminal-open');
		expect(open_).toHaveTextContent('Ανοιχτό για πληρωμές');
		expect(open_).toHaveTextContent('Ενεργοποιήθηκε 1 Δεκεμβρίου 2026. Φαίνεται στην «Πληρωμή».');
		expect(within(open_).getByRole('switch')).toHaveAttribute('aria-checked', 'true');
		const bank = screen.getByTestId('till-webecr-terminal-bank');
		expect(words(bank)).toBe(
			'Στην τράπεζα Έμπορος SEED-MERCHANT Τερματικό Εθνική Τράπεζα · TID SEEDBANK0003'
		);
		const name = screen.getByTestId('till-webecr-terminal-name');
		expect(words(name)).toBe('Όνομα Αλλαγή Στην «Πληρωμή» Γραφείο');
		expect(
			screen.getByTestId('till-webecr-terminal-rename').querySelector('span')?.className
		).toMatch(/\bunderline\b/u);
		expect(officeRows().map((row) => [words(row), row.getAttribute('aria-checked')])).toEqual([
			['Λεωφ. Κηφισίας 120', 'true'],
			['Πατησίων 45', 'false'],
			['Γλυφάδα 3', 'true']
		]);
		expect(screen.getByTestId('till-webecr-terminal-offices')).toHaveTextContent(
			'Φαίνεται σε όλες τις συσκευές των ιατρείων που διαλέξατε.'
		);
		const remove = screen.getByTestId('till-webecr-terminal-remove');
		expect(remove).toHaveTextContent('Αφαίρεση τερματικού');
		expect(remove.querySelector('span')?.className).toMatch(/\bunderline\b/u);
		expect(remove.querySelector('span')?.className).toMatch(/\btext-accent\b/u);
		expect(screen.queryByTestId('till-webecr-terminal-waiting')).toBeNull();
		expect(document.querySelector('[data-slot="step-screen-bar"]')).toBeNull();
		// U-169: nothing of the key, the internal id, the network or the batch.
		expect(document.body).not.toHaveTextContent(/9a1f|SEEDINT|mellon|batch/iu);
		// 🔴 D-W62-3C: never the bank's name of the terminal.
		expect(document.body).not.toHaveTextContent('POS ΤΡΑΠΕΖΑΣ');
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W62-38 (`q22=off`, `m-off.png`): «Κλειστό· δεν φαίνεται στην «Πληρωμή».»; the switch stores at once — «Το τερματικό άνοιξε για πληρωμές.», and closed again «Το τερματικό έκλεισε· …»', async () => {
		const { calls, toasts, onWrite } = open({
			page: page(RECEPTION_ID),
			server: { terminals: [{ ...RECEPTION(), isEnabled: false }, WAITING(), OFFICE()] }
		});
		await body();
		const switchOf = () =>
			within(screen.getByTestId('till-webecr-terminal-open')).getByRole('switch');
		expect(screen.getByTestId('till-webecr-terminal-open')).toHaveTextContent(
			'Κλειστό· δεν φαίνεται στην «Πληρωμή».'
		);
		await user().click(switchOf());
		await waitFor(() => expect(toasts.current?.message).toBe('Το τερματικό άνοιξε για πληρωμές.'));
		await waitFor(() => expect(onWrite).toHaveBeenCalledTimes(1));
		await waitFor(() => expect(switchOf()).toHaveAttribute('aria-checked', 'true'));
		await waitFor(() => expect(switchOf()).not.toBeDisabled());
		await user().click(switchOf());
		await waitFor(() =>
			expect(toasts.current?.message).toBe('Το τερματικό έκλεισε· δεν φαίνεται στην «Πληρωμή».')
		);
		expect(writes(calls).map((call) => call.body)).toEqual([
			{ isEnabled: true },
			{ isEnabled: false }
		]);
	});

	it('🔴 D-W62-38 (`q22=wait`, `w-wait-1440.png`): «Περιμένει κωδικό ενεργοποίησης» with «Ενεργοποίηση» (its Step 2) and «Διόρθωση τράπεζας ή TID»; no switch, nothing of the bank', async () => {
		open({ page: page(WAITING_ID) });
		const shown = await body();
		expect(shown).toHaveAttribute('data-state', 'waiting');
		const note = screen.getByTestId('till-webecr-terminal-waiting');
		expect(note).toHaveTextContent('Περιμένει κωδικό ενεργοποίησης');
		expect(note).toHaveTextContent('Μέχρι να ενεργοποιηθεί, δεν φαίνεται στην «Πληρωμή».');
		expect(screen.getByTestId('till-webecr-terminal-activate')).toHaveAttribute(
			'href',
			terminalHref(WAITING_ID, 'activate')
		);
		expect(screen.getByTestId('till-webecr-terminal-correct')).toHaveAttribute(
			'href',
			terminalHref(WAITING_ID, 'correct')
		);
		expect(screen.getByTestId('till-webecr-terminal-correct')).toHaveTextContent(
			'Διόρθωση τράπεζας ή TID'
		);
		expect(screen.queryByTestId('till-webecr-terminal-open')).toBeNull();
		expect(screen.queryByTestId('till-webecr-terminal-bank')).toBeNull();
	});

	// D-W62-3C (round 2 of card w62-w3): emptied, the page says «Τερματικό {TID}» even though the bank named the terminal.
	it('🔴 D-W62-32 · D-W62-3C (`q22=name`, `m-name.png`): «Αλλαγή» opens the name’s window — «Όνομα τερματικού», where it shows, the name it has, «Αν μείνει κενό: «Τερματικό {TID}».»; emptied ⇒ none (`label: null`), «Αποθηκεύτηκε.», «Τερματικό {TID}» on the page', async () => {
		const { calls, toasts } = open({ page: page() });
		await body();
		await user().click(screen.getByTestId('till-webecr-terminal-rename'));
		const dialog = await screen.findByTestId('till-webecr-name-dialog');
		expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent('Όνομα τερματικού');
		expect(dialog).toHaveTextContent('Έτσι φαίνεται στην «Πληρωμή» και στα «Τερματικά καρτών».');
		const name = within(dialog).getByLabelText('Όνομα · προαιρετικά');
		expect(name).toHaveValue('Γραφείο');
		expect(dialog).toHaveTextContent('Αν μείνει κενό: «Τερματικό SEEDBANK0003».');
		await user().clear(name);
		await user().click(within(dialog).getByTestId('till-webecr-name-save'));
		await waitFor(() => expect(toasts.current?.message).toBe('Αποθηκεύτηκε.'));
		expect(writes(calls)).toEqual([
			{ method: 'PATCH', path: `${BASE}/${OFFICE_ID}`, search: {}, body: { label: null } }
		]);
		await waitFor(() => expect(titleOf('till-webecr-terminal')).toBe('Τερματικό SEEDBANK0003'));
		await waitFor(() => expect(screen.queryByTestId('till-webecr-name-dialog')).toBeNull());
	});

	it('U-65.6 (negative): a name with markup and control characters — sent as its words, drawn as text, never as HTML; a refused save says so under the field', async () => {
		const { calls } = open({
			page: page(),
			server: { patch: refused(429, 'Too many requests', 'EC429') }
		});
		await body();
		await user().click(screen.getByTestId('till-webecr-terminal-rename'));
		const dialog = await screen.findByTestId('till-webecr-name-dialog');
		const name = within(dialog).getByLabelText('Όνομα · προαιρετικά');
		await user().clear(name);
		await user().click(name);
		await user().paste('<img src=x onerror=alert(1)>\u0000');
		await user().click(within(dialog).getByTestId('till-webecr-name-save'));
		await waitFor(() => expect(dialog).toHaveTextContent(RATE));
		expect(writes(calls)[0].body).toEqual({ label: '<img src=x onerror=alert(1)>' });
		expect(document.body.querySelector('img')).toBeNull();
	});

	it('🔴 D-W62-33 (`q22=two`, `m-two.png`): an office’s box shows it there (`POST …/links`) or takes it away (`DELETE …/links`), the page reads again', async () => {
		const { calls, onWrite } = open({ page: page() });
		await body();
		await user().click(officeRows()[1]);
		await waitFor(() => expect(onWrite).toHaveBeenCalledTimes(1));
		expect(officeRows()[1]).toHaveAttribute('aria-checked', 'true');
		await user().click(officeRows()[2]);
		await waitFor(() => expect(onWrite).toHaveBeenCalledTimes(2));
		// An office without a till leaves the rows once the terminal is no longer there (D-W62-3A: the rows are the offices
		// with a till, and those it shows in).
		expect(officeRows().map((row) => [words(row), row.getAttribute('aria-checked')])).toEqual([
			['Λεωφ. Κηφισίας 120', 'true'],
			['Πατησίων 45', 'true']
		]);
		expect(writes(calls)).toEqual([
			{
				method: 'POST',
				path: `${BASE}/${OFFICE_ID}/links`,
				search: {},
				body: { officeId: SECOND }
			},
			{
				method: 'DELETE',
				path: `${BASE}/${OFFICE_ID}/links`,
				search: {},
				body: { officeId: GLYFADA }
			}
		]);
		expect(onWrite).toHaveBeenCalled();
	});

	it('🔴 D-W62-33 (`q22=lastoff`, `m-lastoff.png`): its last office never leaves — «Χρειάζεται τουλάχιστον ένα ιατρείο. …», nothing sent; the server’s 409 says the same', async () => {
		const { calls } = open({ page: page(RECEPTION_ID) });
		await body();
		expect(officeRows().map((row) => row.getAttribute('aria-checked'))).toEqual(['true', 'false']);
		await user().click(officeRows()[0]);
		expect(screen.getByTestId('till-webecr-terminal-last-office')).toHaveTextContent(
			'Χρειάζεται τουλάχιστον ένα ιατρείο. Για να φύγει από παντού, αφαιρέστε το τερματικό.'
		);
		expect(officeRows()[0]).toHaveAttribute('aria-checked', 'true');
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W62-33 (negative): a 409 `WEBECR_TERMINAL_LAST_OFFICE` from the server — the same line, read again, no toast of the server', async () => {
		const { toasts } = open({
			page: page(),
			server: { link: refused(409, 'Conflict: WEBECR_TERMINAL_LAST_OFFICE', 'EC409') }
		});
		await body();
		await user().click(officeRows()[2]);
		await waitFor(() =>
			expect(screen.getByTestId('till-webecr-terminal-last-office')).toBeInTheDocument()
		);
		expect(toasts.current).toBeFalsy();
		expect(document.body).not.toHaveTextContent(/WEBECR_|Conflict/u);
	});

	it('🔴 D-W62-34 / 35 · U-255 (`q22=rm`, `q22=rmiris`, `w-rm-1440.png`, `m-rmiris.png`): «Αφαίρεση τερματικού» asks first — «Αφαίρεση του «Γραφείο»;», what stops and what stays, «Στο ιατρείο Γλυφάδα 3 … σταματά κι αυτό.»; «Άκυρο» nothing; «Αφαίρεση» ⇒ `DELETE`, «Το τερματικό «Γραφείο» αφαιρέθηκε.», 121', async () => {
		const { calls, toasts } = open({ page: page() });
		await body();
		await user().click(screen.getByTestId('till-webecr-terminal-remove'));
		let dialog = await screen.findByTestId('till-webecr-remove-dialog');
		expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Αφαίρεση του «Γραφείο»;'
		);
		expect(
			Array.from(within(dialog).getByTestId('till-webecr-remove-body').querySelectorAll('p')).map(
				(line) => words(line)
			)
		).toEqual([
			'Δεν θα φαίνεται πια στην «Πληρωμή», σε κανένα ιατρείο. Οι αποδείξεις που πληρώθηκαν σε αυτό μένουν όπως είναι. Για να ξαναμπεί, χρειάζεται νέος κωδικός από το τερματικό.',
			'Στο ιατρείο Γλυφάδα 3 το IRIS γίνεται μέσω τερματικού WebECR· σταματά κι αυτό.'
		]);
		await user().click(within(dialog).getByTestId('till-webecr-remove-cancel'));
		await waitFor(() => expect(screen.queryByTestId('till-webecr-remove-dialog')).toBeNull());
		expect(writes(calls)).toEqual([]);
		await user().click(screen.getByTestId('till-webecr-terminal-remove'));
		dialog = await screen.findByTestId('till-webecr-remove-dialog');
		await user().click(within(dialog).getByTestId('till-webecr-remove-confirm'));
		await waitFor(() => expect(toasts.current?.message).toBe('Το τερματικό «Γραφείο» αφαιρέθηκε.'));
		expect(writes(calls)).toEqual([
			{ method: 'DELETE', path: `${BASE}/${OFFICE_ID}`, search: {}, body: {} }
		]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-settings/terminals?office=${SEAT}`, {
			replaceState: true
		});
	});

	it('🔴 D-W62-34 (`q22=rmblock`, `m-rmblock.png`): a payment on it waits for a decision — «Δεν αφαιρείται ακόμη», why, «Κλείσιμο»; no «Αφαίρεση», nothing sent', async () => {
		const { calls } = open({
			page: page(),
			server: { terminals: [{ ...OFFICE(), hasUndecidedPayment: true }] }
		});
		await body();
		await user().click(screen.getByTestId('till-webecr-terminal-remove'));
		const dialog = await screen.findByTestId('till-webecr-remove-dialog');
		expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent(
			'Δεν αφαιρείται ακόμη'
		);
		expect(dialog).toHaveTextContent(
			'Μια πληρωμή σε αυτό το τερματικό περιμένει απόφαση («Δεν ολοκληρώθηκε»). Κλείστε την πρώτα, για να μη χαθεί αν πληρώθηκε.'
		);
		expect(within(dialog).queryByTestId('till-webecr-remove-confirm')).toBeNull();
		expect(dialog).not.toHaveTextContent('Η πληρωμή που περιμένει');
		await user().click(within(dialog).getByTestId('till-webecr-remove-close'));
		await waitFor(() => expect(screen.queryByTestId('till-webecr-remove-dialog')).toBeNull());
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W62-34 (negative): the server’s 409 `WEBECR_TERMINAL_PAYMENT_UNDECIDED` after the question — read again, the window says «Δεν αφαιρείται ακόμη» in its place; no toast, nothing of the server', async () => {
		const { toasts } = open({
			page: page(),
			server: {
				remove: refused(
					409,
					'Conflict: WEBECR_TERMINAL_PAYMENT_UNDECIDED:0199c000-0000-7000-8000-0000000000c1',
					'EC409'
				)
			}
		});
		await body();
		await user().click(screen.getByTestId('till-webecr-terminal-remove'));
		const dialog = await screen.findByTestId('till-webecr-remove-dialog');
		await user().click(within(dialog).getByTestId('till-webecr-remove-confirm'));
		await waitFor(() =>
			expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent(
				'Δεν αφαιρείται ακόμη'
			)
		);
		expect(toasts.current).toBeFalsy();
		expect(document.body).not.toHaveTextContent(/WEBECR_|Conflict|0000000000c1/u);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 D-W62-01 (`tl=expired`, `m-expired.png`): everything shown, nothing changed — the note, the switch off-limits, no «Αλλαγή», the boxes take no press, no «Αφαίρεση»; a waiting one without «Ενεργοποίηση» / «Διόρθωση»', async () => {
		const { calls, view } = open({ page: page(), till: 'EXPIRED' });
		const shown = await body();
		expect(shown).toHaveAttribute('data-readonly', 'true');
		expect(screen.getByTestId('till-section-note')).toHaveTextContent(
			'Η άδεια ταμείου έληξε στις 31 Οκτωβρίου 2026'
		);
		expect(
			within(screen.getByTestId('till-webecr-terminal-open')).getByRole('switch')
		).toBeDisabled();
		expect(screen.queryByTestId('till-webecr-terminal-rename')).toBeNull();
		expect(screen.queryByTestId('till-webecr-terminal-remove')).toBeNull();
		await user().click(officeRows()[1]);
		expect(officeRows()[1]).toHaveAttribute('aria-checked', 'false');
		view.unmount();
		open({ page: page(WAITING_ID), till: 'EXPIRED' });
		await body();
		expect(screen.queryByTestId('till-webecr-terminal-activate')).toBeNull();
		expect(screen.queryByTestId('till-webecr-terminal-correct')).toBeNull();
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W62-01: with an ended licence no step that writes — Step 1 shows 121, a step its terminal’s page (the screen sends the address on)', async () => {
		open({ page: { kind: 'new' }, till: 'EXPIRED' });
		await screen.findByTestId('till-terminals-body', {}, { timeout: 2000 });
		expect(screen.queryByTestId('till-webecr-details')).toBeNull();
		expect(screen.queryByTestId('till-terminals-webecr-new')).toBeNull();
	});

	it('a terminal that is not there — 121 of the office, in its place; a read without an answer says so, with «Δοκιμάστε ξανά»', async () => {
		open({ page: page(NEW_ID) });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(
				`/doctor/till-settings/terminals?office=${SEAT}`,
				{
					replaceState: true
				}
			)
		);
		vi.unstubAllGlobals();
		cleanup();
		const { calls } = open({ page: page(), server: { terminalRead: { status: 500, body: {} } } });
		const error = await screen.findByTestId('till-webecr-terminal-error', {}, { timeout: 2000 });
		expect(error).toHaveTextContent('Δεν μπορέσαμε να φορτώσουμε τη σελίδα.');
		const before = reads(calls, `${BASE}/${OFFICE_ID}`).length;
		await user().click(screen.getByTestId('till-webecr-terminal-retry'));
		await waitFor(() => expect(reads(calls, `${BASE}/${OFFICE_ID}`).length).toBe(before + 1));
	});
});
