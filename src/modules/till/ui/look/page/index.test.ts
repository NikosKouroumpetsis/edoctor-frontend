import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import Harness from '$modules/till/ui/settings/page/till-settings.harness.svelte';

/*
 * Wave 6.3 · screen 127 «Εμφάνιση απόδειξης» (card w63-w4; U-303; D-W63-40 … 47; `review/wave6/print.js` `lookBody`,
 * `lkSheet`, `actLook`): the second section of the fourth group of «Ρυθμίσεις ταμείου», inside its page. The server stubbed
 * at `fetch` and at `XMLHttpRequest` (the contract's envelopes, `w63-b4` §6), the device's picture reader stubbed
 * (`createImageBitmap`, `URL.createObjectURL`); made-up offices and a synthetic logo (the seed's of `w63-b4` §7, none of a
 * person).
 */

const SEAT = '0199c000-0000-7000-8000-000000000101';
const SECOND = '0199c000-0000-7000-8000-000000000102';
const CLASSIC = '55555555-5555-4555-8555-555555555555';
const MODERN = '66666666-6666-4666-8666-666666666666';
const SETTINGS = '/erp-financial-settings/office/print-settings';
const PREVIEW = '/erp-print-station/office/receipt-preview';
const PREFERENCES = '/erp-print-station/doctor/delivery-preferences';
const LOGO =
	'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const MESSAGE = 'Ευχαριστούμε για την προτίμηση!';

const PLACES: TillOfficePlace[] = [
	{
		id: SEAT,
		title: 'Λεωφ. Κηφισίας 120',
		town: '115 26 Αθήνα',
		address: 'Λεωφ. Κηφισίας 120, 115 26 Αθήνα'
	},
	{ id: SECOND, title: 'Πατησίων 45', town: '106 81 Αθήνα', address: 'Πατησίων 45, 106 81 Αθήνα' }
];

const branchRow = (officeId: string, branch: number, telephoneNumber: string | null = null) => ({
	id: `0199c000-0000-7000-8000-00000000040${branch}`,
	officeId,
	branch,
	taxOffice: 'Α΄ Πειραιά',
	isHq: branch === 0,
	telephoneNumber,
	others: null,
	createdAt: '2026-11-27T18:00:00.000Z',
	updatedAt: '2026-11-27T18:00:00.000Z',
	officeOpen: true
});

/** One office's print settings as the contract writes them (`ErpPrintSettingsView`). */
const settings = (officeId: string, message: string | null, logo: string | null) => ({
	id: `set-${officeId}`,
	officeId,
	receiptFooter: message,
	width: '58',
	hasReceiptLogo: logo !== null,
	logo: logo ? { dataUri: logo, width: 600, height: 151 } : null,
	createdAt: '2026-12-11T10:00:00.000Z',
	updatedAt: '2026-12-11T10:00:00.000Z'
});

const template = (id: string, layout: string) => ({
	id,
	channel: 'COLOR_BROWSER_PRINT',
	templateKey: `color-receipt-${layout}`,
	version: 1,
	label: layout,
	isSystem: true,
	isLocked: true,
	contentType: 'LAYOUT_JSON',
	subjectTemplate: null,
	textTemplate: null,
	htmlTemplate: null,
	layoutSchemaJson: {
		layout,
		palette:
			layout === 'modern'
				? { accent: '#1d3557', background: '#f8fafc', text: '#101828' }
				: { accent: '#0f4c81', background: '#ffffff', text: '#111111' },
		sections:
			layout === 'modern'
				? ['hero', 'issuer', 'meta', 'items', 'totals', 'qr']
				: ['header', 'issuer', 'items', 'totals', 'footer']
	},
	createdAt: '2026-12-01T00:00:00.000Z',
	updatedAt: '2026-12-01T00:00:00.000Z'
});

/** The A4 preview as JSON (`format=json`): the sample's print model with the office's branding. */
const a4Model = (message: string | null, logo: string | null) => ({
	documentId: '00000000-0000-4000-8000-000000000127',
	version: 1,
	kind: '11.2',
	series: { abbreviation: 'ΑΠΥ-Α', series: 'Α', number: 128 },
	issueDate: '2026-12-11T08:42:00.000Z',
	issuer: {
		taxNumber: '800000014',
		businessName: 'Ιατρείο Δοκιμών',
		vatCategory: 'zero',
		branch: {
			branchCode: 0,
			address: 'Λεωφ. Κηφισίας 120',
			jobTitle: null,
			postalCode: '115 26',
			city: 'Αθήνα',
			taxOffice: 'ΔΟΥ Κηφισιάς'
		}
	},
	counterpart: null,
	lines: [
		{
			lineNumber: 1,
			description: 'Επίσκεψη',
			quantity: 1,
			netAmountInCents: 6000,
			totalAmountInCents: 6000,
			vatRate: 0
		}
	],
	vatTable: [{ vatRate: 0, netAmountInCents: 6000, vatAmountInCents: 0, totalAmountInCents: 6000 }],
	taxes: [],
	totals: { netAmountInCents: 6000, vatAmountInCents: 0, totalAmountInCents: 6000 },
	payment: { method: 'pos', amountInCents: 6000 },
	signing: { uid: 'UID-1', mark: '400001924190841', authenticationCode: null },
	cardSigning: null,
	qr: { value: 'eDoctor · δείγμα απόδειξης' },
	transmissionState: 'confirmed',
	notes: null,
	branding: { message, logo: logo ? { dataUri: logo, width: 600, height: 151 } : null }
});

type Reply = { status: number; body: unknown };
type Server = {
	looks?: Record<string, unknown>;
	chosen?: string;
	branches?: unknown[];
	settingsRead?: Reply;
	write?: Reply;
	upload?: Reply;
};
type Call = { method: string; path: string; search: Record<string, string>; body: unknown };

const ok = (data: unknown, status = 200): Reply => ({
	status,
	body: { status: 'success', message: '', data }
});

/** A stand-in for the browser's `XMLHttpRequest` (the logo's write): what it was asked, answered at once. */
class FakeUpload {
	static reply: Reply = ok(null);
	static calls: Call[] = [];
	method = '';
	url = '';
	withCredentials = false;
	responseType = '';
	status = 0;
	responseText = '';
	upload: { onprogress: ((event: ProgressEvent) => void) | null } = { onprogress: null };
	onload: (() => void) | null = null;
	onerror: (() => void) | null = null;
	onabort: (() => void) | null = null;
	ontimeout: (() => void) | null = null;
	open(method: string, url: string) {
		this.method = method;
		this.url = url;
	}
	setRequestHeader() {}
	abort() {}
	send(body: string) {
		const url = new URL(this.url);
		FakeUpload.calls.push({
			method: this.method,
			path: url.pathname.replace(/^\/api\/v1/u, ''),
			search: {},
			body: JSON.parse(body)
		});
		this.upload.onprogress?.({ loaded: 50, total: 100, lengthComputable: true } as ProgressEvent);
		setTimeout(() => {
			this.status = FakeUpload.reply.status;
			this.responseText = JSON.stringify(FakeUpload.reply.body);
			this.onload?.();
		});
	}
}

/** The server of the page: the offices' settings, the designs, the previews; every call kept. */
function serve(server: Server) {
	const calls: Call[] = [];
	const looks: Record<string, unknown> = server.looks ?? {
		[SEAT]: settings(SEAT, MESSAGE, LOGO),
		[SECOND]: null
	};
	// The doctor's design as the server keeps it: a `PATCH` of the preferences changes what the next read answers.
	let chosen = server.chosen ?? CLASSIC;
	FakeUpload.calls = calls;
	FakeUpload.reply = server.upload ?? ok(settings(SEAT, MESSAGE, LOGO));
	vi.stubGlobal('XMLHttpRequest', FakeUpload);
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const method = init?.method ?? 'GET';
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const search = Object.fromEntries(url.searchParams);
			const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
			calls.push({ method, path, search, body });
			let reply: Reply = { status: 404, body: {} };
			if (path === '/doctor/activation/readiness') reply = ok({ blockers: [] });
			if (path === '/erp-issuer/branches') {
				reply = ok(server.branches ?? [branchRow(SEAT, 0), branchRow(SECOND, 1)]);
			}
			if (path === '/erp-issuer/issuer') reply = ok(null);
			if (path === SETTINGS && method === 'GET') {
				reply = server.settingsRead ?? ok(looks[search.officeId] ?? null);
			}
			if (path === '/erp-print-station/templates') {
				reply = ok([template(CLASSIC, 'classic'), template(MODERN, 'modern')]);
			}
			if (path === `/erp-print-station/templates/${MODERN}`) reply = ok(template(MODERN, 'modern'));
			if (path === `/erp-print-station/templates/${CLASSIC}`) {
				reply = ok(template(CLASSIC, 'classic'));
			}
			if (path === PREFERENCES && method === 'GET') {
				reply = ok({
					id: null,
					enabledDeliveryMethods: ['PRINT'],
					defaultColorPrintTemplateId: chosen,
					createdAt: null,
					updatedAt: null
				});
			}
			if (path === PREVIEW && search.format === 'png') {
				return new Response(new Uint8Array([137, 80, 78, 71]), {
					status: 200,
					headers: { 'Content-Type': 'image/png' }
				});
			}
			if (path === PREVIEW && search.format === 'json') reply = ok(a4Model(MESSAGE, LOGO));
			if (path === PREFERENCES && method === 'PATCH' && body?.defaultColorPrintTemplateId) {
				chosen = body.defaultColorPrintTemplateId;
			}
			if (method !== 'GET') reply = server.write ?? ok(settings(SEAT, MESSAGE, LOGO));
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

let addresses = 0;
const created = vi.fn(() => `blob:http://localhost/preview-${++addresses}`);
const revoked = vi.fn();

/** The device's picture reader: each file's size as the browser would draw it. */
function pictures(width = 600, height = 151) {
	vi.stubGlobal(
		'createImageBitmap',
		vi.fn(async () => ({ width, height, close: vi.fn() }))
	);
}

function open({
	server = {},
	wide = true,
	till = 'ACTIVE',
	places = PLACES,
	lookOffice = null
}: {
	server?: Server;
	wide?: boolean;
	till?: 'ACTIVE' | 'EXPIRED';
	places?: TillOfficePlace[] | null;
	lookOffice?: string | null;
} = {}) {
	media(wide);
	pictures();
	Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: created });
	Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revoked });
	const calls = serve(server);
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: Infinity } }
	});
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
	const toasts = new ToastState();
	const show = vi.spyOn(toasts, 'show');
	render(Harness, {
		props: { client, session, standing, toasts, section: 'look' as const, places, lookOffice }
	});
	return { calls, expire, said: () => show.mock.calls.map(([entry]) => entry.message) };
}

const user = () => userEvent.setup({ delay: null });
const words = (element: Element | null | undefined) =>
	element?.textContent?.replace(/\s+/gu, ' ').trim() ?? '';
const ready = async (office = SEAT) => {
	const body = await screen.findByTestId('till-look-body', {}, { timeout: 2000 });
	await waitFor(() => expect(body).toHaveAttribute('data-office', office));
	return body;
};
const writes = (calls: Call[]) => calls.filter((call) => call.method !== 'GET');
const png = (name = 'logo.png', bytes = 64, type = 'image/png') =>
	new File([new Uint8Array(bytes)], name, { type });
const drop = (files: File[]) =>
	fireEvent.drop(screen.getByTestId('till-look-logo-drop'), {
		dataTransfer: { files, types: ['Files'] }
	});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.mocked(goto).mockClear();
	created.mockClear();
	revoked.mockClear();
	addresses = 0;
});

describe('«Εμφάνιση απόδειξης» — the page (wave 6.3, screen 127, card w63-w4; U-303, D-W63-40 … 46)', () => {
	it('🔴 D-W63-40 … 46 · D-W63-10 (`127-look/shots/w-1440.png`): the title and its line, «Ιατρείο», the logo with «Αλλαγή», its line, «Ίδιο λογότυπο και στο ιατρείο …» and «Αφαίρεση λογοτύπου», the message, «A4 και PDF», the 57 mm preview — and nothing written on opening', async () => {
		const { calls } = open();
		const body = await ready();
		await screen.findByTestId('till-look-roll');
		expect(screen.getByTestId('till-look')).toHaveTextContent('Εμφάνιση απόδειξης');
		expect(screen.getByTestId('till-look')).toHaveTextContent(
			'Το λογότυπο και το μήνυμα στο τέλος. Τα υπόλοιπα (στοιχεία, ποσά, ΦΠΑ, MARK, QR) τα ορίζει ο νόμος.'
		);
		expect(within(body).getByTestId('till-look-office')).toHaveTextContent('Λεωφ. Κηφισίας 120');
		const logo = screen.getByTestId('till-look-logo');
		expect(within(logo).getByRole('img', { name: 'Λογότυπο' })).toHaveAttribute('src', LOGO);
		expect(screen.getByTestId('till-look-logo-tile').className).toContain('bg-media-scrim');
		expect(logo).toHaveTextContent('Στο θερμικό χαρτί τυπώνεται ασπρόμαυρο, έως 2 cm ύψος.');
		expect(screen.getByTestId('till-look-logo-change')).toHaveTextContent('Αλλαγή');
		expect(screen.getByTestId('till-look-logo-copy')).toHaveTextContent(
			'Ίδιο λογότυπο και στο ιατρείο Πατησίων 45'
		);
		expect(screen.getByTestId('till-look-logo-remove')).toHaveTextContent('Αφαίρεση λογοτύπου');
		expect(words(screen.getByTestId('till-look-message-value'))).toBe(
			`${MESSAGE} Τυπώνεται στο τέλος της απόδειξης και μπαίνει και στο PDF.`
		);
		expect(screen.getByTestId('till-look-message-copy')).toHaveTextContent(
			'Ίδιο μήνυμα και στο ιατρείο Πατησίων 45'
		);
		const designs = within(screen.getByTestId('till-look-designs')).getAllByRole('radio');
		expect(designs.map((row) => [words(row), row.getAttribute('aria-checked')])).toEqual([
			['Κλασική Λευκό χαρτί, τίτλος και γραμμές σε σκούρο μπλε.', 'true'],
			['Μοντέρνα Χρωματιστή ταινία στην κορυφή, απαλό φόντο.', 'false']
		]);
		expect(screen.getByTestId('till-look-design')).toHaveTextContent(
			'Για όλα τα ιατρεία. Ισχύει στην εκτύπωση από τον υπολογιστή, στο A4 της εφαρμογής και στο PDF του email. Το θερμικό χαρτί έχει ένα σχέδιο.'
		);
		const preview = screen.getByTestId('till-look-preview');
		expect(preview).toHaveAttribute('data-paper', '58');
		expect(
			within(preview)
				.getAllByRole('tab')
				.map((tab) => [words(tab), tab.getAttribute('aria-selected')])
		).toEqual([
			['57 mm', 'true'],
			['80 mm', 'false'],
			['A4', 'false']
		]);
		const roll = screen.getByRole('img', { name: 'Η απόδειξη σε θερμικό χαρτί 57 mm' });
		expect(roll).toHaveAttribute('src', 'blob:http://localhost/preview-1');
		expect(roll.className).toContain('w-receipt-roll');
		expect(preview).toHaveTextContent(
			'Παράδειγμα με την τελευταία απόδειξη του ιατρείου. Το πλάτος του θερμικού το ορίζει ο κάθε εκτυπωτής, στις «Συσκευές και εκτυπωτές».'
		);
		// 🔴 D-W63-41: the preview beside the settings from 1128 (`laptop`, the scale's width nearest the prototype's 1200).
		expect(preview.parentElement?.className).toMatch(/laptop:w-receipt-preview/u);
		expect(preview.parentElement?.parentElement?.className).toMatch(/laptop:flex/u);
		// D-W63-10: reads only — the settings of the two tills side by side, the designs, the roll of the office.
		expect(writes(calls)).toEqual([]);
		const roll58 = calls.find((call) => call.path === PREVIEW);
		expect(roll58?.search).toEqual({ officeId: SEAT, paper: '58', format: 'png' });
		expect(
			calls.filter((call) => call.path === SETTINGS).map((call) => call.search.officeId)
		).toEqual([SEAT, SECOND]);
	});

	it('D-W63-43 (`127-look/shots/w-1440-empty.png`): an office without them — «Σύρετε εδώ μια εικόνα» with its rules, «Χωρίς μήνυμα», nothing to copy or remove', async () => {
		open({ lookOffice: SECOND });
		await ready(SECOND);
		const drop = screen.getByTestId('till-look-logo-drop');
		expect(words(drop)).toBe('Σύρετε εδώ μια εικόνα ή διαλέξτε αρχείο');
		expect(screen.getByTestId('till-look-logo')).toHaveTextContent(
			'PNG, JPEG ή WebP, έως 2 MB, πλάτος τουλάχιστον 200 pixel.'
		);
		expect(screen.getByTestId('till-look-message-value')).toHaveTextContent('Χωρίς μήνυμα');
		expect(screen.queryByTestId('till-look-logo-copy')).toBeNull();
		expect(screen.queryByTestId('till-look-message-copy')).toBeNull();
		expect(screen.queryByTestId('till-look-logo-remove')).toBeNull();
	});

	it('🔴 D-W63-43: a logo dropped — read on the device, ONE `PUT` of its `data:` text alone (no name), «Ανεβαίνει το λογότυπο…» meanwhile, then «Το λογότυπο αποθηκεύτηκε.» and the look read again', async () => {
		const { calls, said } = open({ lookOffice: SECOND });
		await ready(SECOND);
		const reads = calls.filter((call) => call.path === SETTINGS).length;
		await drop([png('Λογότυπο γιατρού.png')]);
		await screen.findByTestId('till-look-logo-busy');
		expect(screen.getByTestId('till-look-logo-busy')).toHaveTextContent('Ανεβαίνει το λογότυπο…');
		await waitFor(() => expect(said()).toContain('Το λογότυπο αποθηκεύτηκε.'));
		const [put] = writes(calls);
		expect(put).toMatchObject({ method: 'PUT', path: `${SETTINGS}/logo` });
		expect(put.body).toEqual({
			officeId: SECOND,
			receiptLogo: { file: expect.stringMatching(/^data:image\/png;base64,/u) }
		});
		expect(JSON.stringify(put.body)).not.toContain('Λογότυπο γιατρού');
		await waitFor(() =>
			expect(calls.filter((call) => call.path === SETTINGS).length).toBeGreaterThan(reads)
		);
	});

	it('🔴 D-W63-43 (negative, `127-look/shots/m-small.png`): too few pixels, too heavy, no picture — said on the page, nothing sent', async () => {
		const { calls } = open({ lookOffice: SECOND });
		await ready(SECOND);
		pictures(120, 40);
		await drop([png()]);
		const small = await screen.findByTestId('till-look-logo-problem');
		expect(words(small)).toBe(
			'Το λογότυπο είναι πολύ μικρό Χρειάζεται πλάτος τουλάχιστον 200 pixel για να διαβάζεται στο χαρτί. Αυτό έχει 120. Διαλέξτε μεγαλύτερη εικόνα.'
		);
		pictures();
		await drop([png('big.png', 2_097_153)]);
		await waitFor(() =>
			expect(screen.getByTestId('till-look-logo-problem')).toHaveTextContent(
				'Η εικόνα είναι μεγαλύτερη από 2 MB.'
			)
		);
		await drop([png('logo.gif', 64, 'image/gif')]);
		await waitFor(() =>
			expect(screen.getByTestId('till-look-logo-problem')).toHaveTextContent(
				'Διαλέξτε εικόνα PNG, JPEG ή WebP.'
			)
		);
		await drop([png('logo.svg', 64, 'image/svg+xml')]);
		await waitFor(() =>
			expect(screen.getByTestId('till-look-logo-problem')).toHaveTextContent(
				'Διαλέξτε εικόνα PNG, JPEG ή WebP.'
			)
		);
		expect(writes(calls)).toEqual([]);
	});

	it('D-W63-43 (negative): the server finds it too small (its 422 `IMAGE_TOO_SMALL` with the width) — the page says it in its words', async () => {
		const { calls } = open({
			lookOffice: SECOND,
			server: {
				upload: {
					status: 422,
					body: {
						errorCode: 'EC422',
						errorMessage: 'Validation error: IMAGE_TOO_SMALL',
						details: { minWidth: 200, minHeight: 1, width: 150, height: 40 }
					}
				}
			}
		});
		await ready(SECOND);
		await drop([png()]);
		const problem = await screen.findByTestId('till-look-logo-problem');
		expect(problem).toHaveTextContent('Αυτό έχει 150.');
		expect(problem).not.toHaveTextContent('IMAGE_TOO_SMALL');
		expect(writes(calls)).toHaveLength(1);
	});

	it('🔴 U-255 (`127-look/shots/m-rm.png`): «Αφαίρεση λογοτύπου» — the question first (what stops, what stays), then ONE `DELETE` and «Το λογότυπο αφαιρέθηκε.»', async () => {
		const { calls, said } = open();
		await ready();
		const u = user();
		await u.click(screen.getByTestId('till-look-logo-remove'));
		const dialog = await screen.findByTestId('till-look-remove-dialog');
		expect(dialog).toHaveTextContent('Αφαίρεση λογοτύπου;');
		expect(dialog).toHaveTextContent(
			'Οι επόμενες αποδείξεις του ιατρείου Λεωφ. Κηφισίας 120 βγαίνουν χωρίς λογότυπο. Όσες έχουν βγει μένουν όπως είναι.'
		);
		expect(writes(calls)).toEqual([]);
		await u.click(screen.getByTestId('till-look-remove-confirm'));
		await waitFor(() => expect(said()).toContain('Το λογότυπο αφαιρέθηκε.'));
		expect(writes(calls)).toEqual([
			{ method: 'DELETE', path: `${SETTINGS}/logo`, search: {}, body: { officeId: SEAT } }
		]);
	});

	it('🔴 D-W63-45 · U-214 (`127-look/shots/w-1440-msg.png`, `m-chips.png`): the message in its window — an empty field offers three suggestions (the office’s phone), a press puts one in, «Αποθήκευση» ONE `PATCH`; empty is none', async () => {
		const { calls, said } = open({
			server: { branches: [branchRow(SEAT, 0, '2106924410'), branchRow(SECOND, 1)] }
		});
		await ready();
		const u = user();
		await u.click(screen.getByTestId('till-look-message-change'));
		const dialog = await screen.findByTestId('till-look-message-dialog');
		expect(dialog).toHaveTextContent('Μήνυμα στο τέλος');
		expect(dialog).toHaveTextContent(
			'Τυπώνεται στο τέλος κάθε απόδειξης του ιατρείου Λεωφ. Κηφισίας 120, και μπαίνει και στο PDF του email.'
		);
		const field = screen.getByTestId('till-look-message-field') as HTMLTextAreaElement;
		expect(field.value).toBe(MESSAGE);
		expect(screen.getByTestId('till-look-message-field-counter')).toHaveTextContent(
			'31 / 255 χαρακτήρες. Κενό = χωρίς μήνυμα.'
		);
		expect(screen.queryByTestId('till-look-message-suggestions')).toBeNull();
		await u.clear(field);
		const offered = await screen.findByTestId('till-look-message-suggestions');
		expect(offered).toHaveTextContent('Προτάσεις');
		expect(
			within(offered)
				.getAllByRole('button')
				.map((chip) => words(chip))
		).toEqual(['Ευχαριστούμε για την προτίμηση!', 'Καλή ανάρρωση!', 'Για ραντεβού: 210 692 4410']);
		expect(writes(calls)).toEqual([]);
		await u.click(within(offered).getByRole('button', { name: 'Καλή ανάρρωση!' }));
		expect(field.value).toBe('Καλή ανάρρωση!');
		await u.click(screen.getByTestId('till-look-message-save'));
		await waitFor(() => expect(said()).toContain('Αποθηκεύτηκε.'));
		expect(writes(calls)).toEqual([
			{
				method: 'PATCH',
				path: SETTINGS,
				search: {},
				body: { officeId: SEAT, receiptFooter: 'Καλή ανάρρωση!' }
			}
		]);
		await u.click(screen.getByTestId('till-look-message-change'));
		await u.clear(screen.getByTestId('till-look-message-field'));
		await u.click(screen.getByTestId('till-look-message-save'));
		await waitFor(() => expect(said()).toContain('Το μήνυμα αφαιρέθηκε.'));
		expect(writes(calls).at(-1)?.body).toEqual({ officeId: SEAT, receiptFooter: null });
	});

	it('🔴 D-W63-44: «Ίδιο λογότυπο και στο ιατρείο …» — ONE copy, «Αντιγράφηκε στο ιατρείο Πατησίων 45.»', async () => {
		const { calls, said } = open();
		await ready();
		await user().click(screen.getByTestId('till-look-logo-copy'));
		await waitFor(() => expect(said()).toContain('Αντιγράφηκε στο ιατρείο Πατησίων 45.'));
		expect(writes(calls)).toEqual([
			{
				method: 'POST',
				path: `${SETTINGS}/copy`,
				search: {},
				body: { fromOfficeId: SEAT, toOfficeId: SECOND, what: 'logo' }
			}
		]);
	});

	it('🔴 D-W63-46 · D-W63-41 · D-W63-4B (`127-look/shots/w-1440-modern.png`): «Μοντέρνα» — ONE `PATCH` of the doctor’s design, then the A4 preview: the web’s own A4 receipt with the logo under the band on the left and the message last', async () => {
		const { calls, said } = open();
		await ready();
		await user().click(screen.getByRole('radio', { name: /Μοντέρνα/u }));
		await waitFor(() => expect(said()).toContain('Αποθηκεύτηκε.'));
		expect(writes(calls)).toEqual([
			{
				method: 'PATCH',
				path: PREFERENCES,
				search: {},
				body: { defaultColorPrintTemplateId: MODERN }
			}
		]);
		const a4 = await screen.findByTestId('till-look-a4');
		expect(a4).toHaveAttribute('role', 'img');
		expect(a4).toHaveAttribute('aria-label', 'Η απόδειξη σε A4');
		expect(screen.getByTestId('till-look-preview')).toHaveAttribute('data-paper', 'A4');
		expect(within(a4).getByTestId('till-sale-receipt-logo')).toHaveAttribute('src', LOGO);
		// 🔴 D-W63-4B: in «Μοντέρνα» under the band, on the left (the approved page's `w-1440-modern.png`).
		expect(within(a4).getByTestId('till-sale-receipt-logo')).toHaveAttribute('data-place', 'left');
		expect(within(a4).getByTestId('till-sale-receipt-message')).toHaveTextContent(MESSAGE);
		// 🔴 D-W63-4A: the tax office stored with its own «ΔΟΥ» is said once.
		expect(within(a4).getByTestId('till-sale-receipt-issuer')).toHaveTextContent('ΔΟΥ Κηφισιάς');
		expect(within(a4).getByTestId('till-sale-receipt-issuer')).not.toHaveTextContent('ΔΟΥ ΔΟΥ');
		// 🔴 D-W63-4D: «Μοντέρνα»'s band in the template's colour across the paper, the sheet the receipt's alone.
		expect(within(a4).getByTestId('till-sale-receipt-title')).toHaveAttribute('data-band');
		const sheet = a4.querySelector('[data-slot="till-look-a4-sheet"]') as HTMLElement;
		expect(sheet.className).toContain('w-receipt-a4');
		expect(sheet.className).not.toMatch(/\bp-/u);
		expect(sheet.style.zoom).toBe(String(288 / 792));
		expect(
			calls.find((call) => call.path === PREVIEW && call.search.format === 'json')?.search
		).toEqual({ officeId: SEAT, paper: 'A4', format: 'json' });
	});

	it('D-W63-41 (`127-look/shots/m-p80.png`): «80 mm» — the server’s picture of the wider roll; the old address given back', async () => {
		const { calls } = open();
		await ready();
		await screen.findByTestId('till-look-roll');
		await user().click(screen.getByRole('tab', { name: '80 mm' }));
		const roll = await screen.findByRole('img', { name: 'Η απόδειξη σε θερμικό χαρτί 80 mm' });
		expect(roll.className).toContain('w-receipt-roll-lg');
		expect(revoked).toHaveBeenCalledWith('blob:http://localhost/preview-1');
		expect(calls.filter((call) => call.path === PREVIEW).map((call) => call.search.paper)).toEqual([
			'58',
			'80'
		]);
	});

	it('🔴 D-W61-11 (`127-look/shots/m-ro.png`): an ended licence — everything shown, nothing to change; the preview still works', async () => {
		const { calls } = open({ till: 'EXPIRED' });
		await ready();
		await screen.findByTestId('till-look-roll');
		expect(screen.getByTestId('till-look-body')).toHaveAttribute('data-readonly', 'true');
		expect(screen.queryByTestId('till-look-logo-change')).toBeNull();
		expect(screen.queryByTestId('till-look-logo-remove')).toBeNull();
		expect(screen.queryByTestId('till-look-logo-copy')).toBeNull();
		expect(screen.queryByTestId('till-look-message-change')).toBeNull();
		expect(screen.queryByTestId('till-look-message-copy')).toBeNull();
		expect(screen.getByTestId('till-look-designs')).toHaveAttribute('data-disabled', 'true');
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 D-W61-11: an ended licence and an office without a logo — «Χωρίς λογότυπο.», no drop zone', async () => {
		open({ till: 'EXPIRED', lookOffice: SECOND });
		await ready(SECOND);
		expect(screen.getByTestId('till-look-logo-none')).toHaveTextContent('Χωρίς λογότυπο.');
		expect(screen.queryByTestId('till-look-logo-drop')).toBeNull();
	});

	it('D-W62-1G: another office — its address (`?office=`), in place of this one', async () => {
		open();
		await ready();
		const u = user();
		await u.click(screen.getByTestId('till-look-office'));
		await u.click(await screen.findByRole('radio', { name: /Πατησίων 45/u }));
		await waitFor(() =>
			expect(goto).toHaveBeenCalledWith('/doctor/till-settings/look?office=' + SECOND, {
				replaceState: true,
				keepFocus: true
			})
		);
	});

	it('D-W62-1G: an office without a till — 102’s note, nothing of the look read', async () => {
		const { calls } = open({ server: { branches: [branchRow(SEAT, 0)] }, lookOffice: SECOND });
		const note = await screen.findByTestId('till-look-no-till');
		expect(note).toHaveTextContent('Αυτό το ιατρείο δεν έχει ταμείο');
		expect(calls.filter((call) => call.path === SETTINGS || call.path === PREVIEW)).toEqual([]);
	});

	it('(negative) a read without an answer says so with «Δοκιμάστε ξανά»; a refused session ends once', async () => {
		const { expire } = open({
			server: { settingsRead: { status: 401, body: { errorCode: 'EC401' } } }
		});
		await screen.findByTestId('till-look-error');
		await waitFor(() => expect(expire).toHaveBeenCalledTimes(1));
	});

	it('🔴 U-65.6 (negative): the server’s words are text, never HTML — a message with markup, a logo that is a link', async () => {
		open({
			server: {
				looks: {
					[SEAT]: {
						...settings(SEAT, '<img src=x onerror=alert(1)>', null),
						logo: { dataUri: 'https://example.test/logo.png', width: 10, height: 10 }
					},
					[SECOND]: null
				}
			}
		});
		await ready();
		const value = screen.getByTestId('till-look-message-value');
		expect(value.querySelector('img')).toBeNull();
		expect(value).toHaveTextContent('<img src=x onerror=alert(1)>');
		expect(screen.queryByTestId('till-look-logo-tile')).toBeNull();
		expect(screen.getByTestId('till-look-logo-drop')).toBeInTheDocument();
	});
});
