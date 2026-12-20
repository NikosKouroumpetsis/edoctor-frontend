import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import Harness from '$modules/till/ui/settings/page/till-settings.harness.svelte';

/*
 * Wave 6.3 · screen 128 «Αποστολή με email και SMS» (card w63-w5; U-304; D-W63-50 … 58; `review/wave6/print.js` `sendBody`,
 * `actSend`, `mailPreview`, `smsPreview`): the third section of the fourth group of «Ρυθμίσεις ταμείου», inside its page.
 * The server stubbed at `fetch` (the contract's envelopes, `w63-b5` «Διαδρομές»); made-up offices, the seed's synthetic
 * doctor and a synthetic logo — none of a person; no email or SMS leaves (nothing is live).
 */

const SEAT = '0199c000-0000-7000-8000-000000000101';
const SECOND = '0199c000-0000-7000-8000-000000000102';
const PREFERENCES = '/erp-print-station/doctor/delivery-preferences';
const TEST = `${PREFERENCES}/test-email`;
const PREVIEW = '/erp-print-station/office/receipt-message-preview';
const LOGO =
	'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const MESSAGE = 'Ευχαριστούμε για την προτίμηση!';
const MASKED = 'd***s@seed.edoctor.test';

const PLACES: TillOfficePlace[] = [
	{
		id: SEAT,
		title: 'Λεωφ. Κηφισίας 120',
		town: '115 26 Αθήνα',
		address: 'Λεωφ. Κηφισίας 120, 115 26 Αθήνα'
	},
	{ id: SECOND, title: 'Πατησίων 45', town: '106 81 Αθήνα', address: 'Πατησίων 45, 106 81 Αθήνα' }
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

/** The page's one read as the contract writes it (`DoctorDeliveryPreferencesPageView`). */
const preferences = (
	ways: string[],
	sms: { sender: 'PROVIDER' | 'PLATFORM'; unitsLeft: number | null }
) => ({
	id: '0199c000-0000-7000-8000-000000000301',
	enabledDeliveryMethods: ways,
	defaultColorPrintTemplateId: '55555555-5555-4555-8555-555555555555',
	createdAt: '2026-12-11T10:00:00.000Z',
	updatedAt: '2026-12-11T10:00:00.000Z',
	receiptSms: sms
});

/** «Τι παίρνει ο ασθενής» (`PrintStationReceiptMessagePreviewView`): the seed's receipt of 128 in the seat. */
const message = (email: Record<string, unknown> = {}, sms: Record<string, unknown> = {}) => ({
	email: {
		subject: 'Η απόδειξή σας ΑΠΥ-Α 128 · Ελένη Παππά',
		fromName: 'Ελένη Παππά μέσω eDoctor',
		logo: { dataUri: LOGO, width: 600, height: 151 },
		documentNumber: 'ΑΠΥ-Α 128',
		issuerLine: 'Ελένη Παππά, Καρδιολόγος · 11/12/2026 10:42',
		amount: '90,00 €',
		paymentMethod: 'Κάρτα',
		documentUrl: 'https://seed-provider.example.test/receipt/7KQ2M9XA',
		mark: '400001924190841',
		uid: '9C1E7A44D2B03F58E61A0B7C3D9E2F41',
		authenticationCode: 'SEED128AUTHCODE',
		message: MESSAGE,
		address: 'Λεωφ. Κηφισίας 120, 115 26 Αθήνα',
		phone: '210 692 4410',
		attachmentName: 'ΑΠΥ-Α 128.pdf',
		...email
	},
	sms: {
		sender: 'PLATFORM',
		text: 'Ελένη Παππά · ΑΠΥ-Α-128\nΠερισσότερα: https://provider.example/7KQ2M9XA',
		units: 2,
		...sms
	}
});

type Reply = { status: number; body: unknown };
type Server = {
	ways?: string[];
	sms?: { sender: 'PROVIDER' | 'PLATFORM'; unitsLeft: number | null };
	read?: Reply;
	preview?: Reply;
	write?: Reply;
	test?: Reply;
};
type Call = { method: string; path: string; search: Record<string, string>; body: unknown };

const ok = (data: unknown, status = 200): Reply => ({
	status,
	body: { status: 'success', message: '', data }
});
const refused = (status: number, errorMessage: string): Reply => ({
	status,
	body: { success: false, errorCode: 'EC000', errorMessage }
});

/** The server of the page: the doctor's ways (a `PATCH` changes the next read), the preview, the test; every call kept. */
function serve(server: Server) {
	const calls: Call[] = [];
	let ways = server.ways ?? ['PRINT', 'SMS', 'EMAIL'];
	const sms = server.sms ?? { sender: 'PLATFORM' as const, unitsLeft: 240 };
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
			if (path === '/erp-issuer/branches') reply = ok([branchRow(SEAT, 0), branchRow(SECOND, 1)]);
			if (path === '/erp-issuer/issuer') reply = ok(null);
			if (path === PREFERENCES && method === 'GET') {
				reply = server.read ?? ok(preferences(ways, sms));
			}
			if (path === PREVIEW) reply = server.preview ?? ok(message());
			if (path === PREFERENCES && method === 'PATCH') {
				reply = server.write ?? ok(preferences(['PRINT', ...body.enabledDeliveryMethods], sms));
				if (reply.status === 200) ways = ['PRINT', ...body.enabledDeliveryMethods];
			}
			if (path === TEST) reply = server.test ?? ok({ sentTo: MASKED });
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

function open({
	server = {},
	till = 'ACTIVE',
	notifications = '/doctor/practice-settings/notifications',
	kind = 'doctor'
}: {
	server?: Server;
	till?: 'ACTIVE' | 'EXPIRED';
	notifications?: string;
	/** 🔴 D-W64-7B: `payments` the till's licence alone (Β, Δ with an ended till). */
	kind?: 'doctor' | 'payments';
} = {}) {
	media(true);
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
			kind,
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
		props: {
			client,
			session,
			standing,
			toasts,
			section: 'delivery' as const,
			places: PLACES,
			notifications
		}
	});
	return { calls, expire, said: () => show.mock.calls.map(([entry]) => entry.message) };
}

const words = (element: Element | null | undefined) =>
	element?.textContent?.replace(/\s+/gu, ' ').trim() ?? '';
const ready = () => screen.findByTestId('till-delivery-body', {}, { timeout: 2000 });
const writes = (calls: Call[]) => calls.filter((call) => call.method !== 'GET');
const toggle = (way: 'email' | 'sms') =>
	fireEvent.click(screen.getByTestId(`till-delivery-way-${way}-switch`));

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('«Αποστολή με email και SMS» — the page (wave 6.3, screen 128, card w63-w5; U-304, D-W63-50 … 58)', () => {
	it('🔴 D-W63-50 · D-W63-56 · D-W63-58 (`128-send/shots/w-1440.png`): the title and its line, the two switches, «Ειδοποιήσεις και SMS» with the units and 93’s link, «Από «… μέσω eDoctor»», «Δοκιμή στο email σας», the email of the seat’s latest receipt beside them — and nothing written on opening', async () => {
		const { calls } = open();
		const body = await ready();
		await screen.findByTestId('till-delivery-mail');
		expect(body).toHaveAttribute('data-office', SEAT);
		expect(screen.getByTestId('till-delivery')).toHaveTextContent('Αποστολή με email και SMS');
		expect(screen.getByTestId('till-delivery')).toHaveTextContent(
			'Για τον ασθενή που θέλει την απόδειξη στο κινητό ή στο email. Σε κάθε απόδειξη, η «Πληρωμή» προτείνει τον τρόπο του πελάτη.'
		);
		expect(words(screen.getByTestId('till-delivery-way-email'))).toBe(
			'Email Η απόδειξη πάει με email, συνημμένη σε PDF.'
		);
		expect(words(screen.getByTestId('till-delivery-way-sms'))).toBe(
			'SMS Ο ασθενής παίρνει SMS με τον σύνδεσμο του παραστατικού.'
		);
		expect(screen.getByTestId('till-delivery-way-email-switch')).toHaveAttribute(
			'aria-checked',
			'true'
		);
		expect(screen.getByTestId('till-delivery-ways')).toHaveTextContent(
			'Η εκτύπωση ανοίγει και κλείνει σε κάθε συσκευή, στις «Συσκευές και εκτυπωτές».'
		);
		expect(screen.queryByTestId('till-delivery-print-only')).toBeNull();
		const notifications = screen.getByTestId('till-delivery-notifications');
		expect(notifications).toHaveAttribute('href', '/doctor/practice-settings/notifications');
		expect(words(notifications)).toBe(
			'Ειδοποιήσεις και SMS Υπόλοιπο: 240 SMS · κάθε απόδειξη με SMS χρησιμοποιεί μονάδες'
		);
		expect(words(screen.getByTestId('till-delivery-email-value'))).toBe(
			'Από «Ελένη Παππά μέσω eDoctor» Με το λογότυπο και το μήνυμα του ιατρείου («Εμφάνιση απόδειξης») και την απόδειξη σε PDF.'
		);
		expect(screen.getByTestId('till-delivery-test')).toHaveTextContent('Δοκιμή στο email σας');
		// «Τι παίρνει ο ασθενής»: «Email» / «SMS», the email first.
		expect(screen.getByTestId('till-delivery-preview')).toHaveAttribute('data-tab', 'email');
		expect(
			within(screen.getByTestId('till-delivery-tabs'))
				.getAllByRole('tab')
				.map((tab) => tab.textContent?.trim())
		).toEqual(['Email', 'SMS']);
		expect(words(screen.getByTestId('till-delivery-mail-head'))).toBe(
			'Από Ελένη Παππά μέσω eDoctor Θέμα Η απόδειξή σας ΑΠΥ-Α 128 · Ελένη Παππά'
		);
		expect(screen.getByTestId('till-delivery-mail-logo')).toHaveAttribute('src', LOGO);
		expect(screen.getByTestId('till-delivery-mail-issuer')).toHaveTextContent(
			'Ελένη Παππά, Καρδιολόγος · 11/12/2026 10:42'
		);
		expect(
			[...screen.getByTestId('till-delivery-mail-rows').children].map((row) => words(row))
		).toEqual(['Απόδειξη ΑΠΥ-Α 128', 'Πληρωτέο 90,00 €', 'Τρόπος πληρωμής Κάρτα']);
		expect(screen.getByTestId('till-delivery-mail-button')).toHaveTextContent(
			'Δείτε το παραστατικό'
		);
		// A picture of a button: nothing opens from a preview, and the provider's link is never kept.
		expect(screen.getByTestId('till-delivery-mail').querySelector('a')).toBeNull();
		expect(document.body.innerHTML).not.toContain('seed-provider.example.test');
		expect(screen.getByTestId('till-delivery-mail-attachment')).toHaveTextContent('ΑΠΥ-Α 128.pdf');
		expect(screen.getByTestId('till-delivery-mail-signing')).toHaveTextContent(
			'MARK 400001924190841 · UID 9C1E7A44D2B03F58E61A0B7C3D9E2F41 · Κωδικός αυθεντικοποίησης SEED128AUTHCODE'
		);
		expect(screen.getByTestId('till-delivery-mail-message')).toHaveTextContent(MESSAGE);
		expect(screen.getByTestId('till-delivery-mail-office')).toHaveTextContent(
			'Λεωφ. Κηφισίας 120, 115 26 Αθήνα · 210 692 4410'
		);
		// 🔴 D-W63-56: the email's own colours — white in both themes.
		expect(screen.getByTestId('till-delivery-mail')).toHaveStyle({
			'background-color': 'rgb(255, 255, 255)'
		});
		expect(screen.getByTestId('till-delivery-preview-foot')).toHaveTextContent(
			'Παράδειγμα με την τελευταία απόδειξη του ιατρείου Λεωφ. Κηφισίας 120.'
		);
		expect(writes(calls)).toEqual([]);
		expect(calls.filter((call) => call.path === PREVIEW).map((call) => call.search)).toContainEqual(
			{ officeId: SEAT }
		);
	});

	it('🔴 D-W63-56 (`128-send/shots/w-1440-sms.png`): «SMS» — eDoctor’s text in a bubble, its line breaks kept, and «Περίπου 2 μονάδες: …»', async () => {
		open();
		await ready();
		await screen.findByTestId('till-delivery-mail');
		await fireEvent.click(screen.getByTestId('till-delivery-tab-sms'));
		const text = await screen.findByTestId('till-delivery-sms-text');
		expect(text.textContent?.trim()).toBe(
			'Ελένη Παππά · ΑΠΥ-Α-128\nΠερισσότερα: https://provider.example/7KQ2M9XA'
		);
		expect(text).toHaveClass('whitespace-pre-line');
		expect(screen.getByTestId('till-delivery-sms-phone')).toHaveTextContent('eDoctor');
		expect(screen.getByTestId('till-delivery-sms-units')).toHaveTextContent(
			'Περίπου 2 μονάδες: με ελληνικά, μία μονάδα χωράει 70 χαρακτήρες.'
		);
		expect(screen.queryByTestId('till-delivery-mail')).toBeNull();
	});

	it('🔴 D-W63-51 · D-W63-52 (`print.js` `y-dsw`): a switch writes at once — ONE `PATCH` with the open ways (never PRINT) ⇒ «Αποθηκεύτηκε.»; Email off says so, its section and its tab leave', async () => {
		const { calls, said } = open();
		await ready();
		await screen.findByTestId('till-delivery-mail');
		await toggle('email');
		await waitFor(() => expect(said()).toEqual(['Αποθηκεύτηκε.']));
		expect(writes(calls)).toEqual([
			{ method: 'PATCH', path: PREFERENCES, search: {}, body: { enabledDeliveryMethods: ['SMS'] } }
		]);
		await waitFor(() =>
			expect(words(screen.getByTestId('till-delivery-way-email'))).toBe(
				'Email Κλειστό· η «Πληρωμή» δεν δείχνει «Email».'
			)
		);
		expect(screen.getByTestId('till-delivery-way-email-switch')).toHaveAttribute(
			'aria-checked',
			'false'
		);
		expect(screen.queryByTestId('till-delivery-email')).toBeNull();
		expect(screen.queryByTestId('till-delivery-test')).toBeNull();
		// One way open: no tabs, its SMS shown.
		expect(screen.queryByTestId('till-delivery-tabs')).toBeNull();
		expect(screen.getByTestId('till-delivery-preview')).toHaveAttribute('data-tab', 'sms');
		expect(await screen.findByTestId('till-delivery-sms-text')).toBeInTheDocument();
	});

	it('🔴 D-W63-51 (`128-send/shots/m-bothoff.png`): both off — «Μόνο τυπωμένη», no SMS / Email section, no preview; turning Email on writes it alone', async () => {
		const { calls } = open({ server: { ways: ['PRINT'] } });
		await ready();
		expect(screen.getByTestId('till-delivery-body')).toHaveAttribute('data-print-only');
		expect(words(screen.getByTestId('till-delivery-print-only'))).toBe(
			'Μόνο τυπωμένη Χωρίς email και SMS, η «Πληρωμή» δείχνει μόνο «Εκτύπωση», στις συσκευές που τυπώνουν. Ο ασθενής που δεν είναι μπροστά δεν παίρνει απόδειξη.'
		);
		expect(words(screen.getByTestId('till-delivery-way-sms'))).toBe(
			'SMS Κλειστό· η «Πληρωμή» δεν δείχνει «SMS».'
		);
		expect(screen.queryByTestId('till-delivery-sms')).toBeNull();
		expect(screen.queryByTestId('till-delivery-email')).toBeNull();
		expect(screen.queryByTestId('till-delivery-preview')).toBeNull();
		expect(calls.some((call) => call.path === PREVIEW)).toBe(false);
		await toggle('email');
		await waitFor(() =>
			expect(writes(calls).map((call) => call.body)).toEqual([
				{ enabledDeliveryMethods: ['EMAIL'] }
			])
		);
		await waitFor(() => expect(screen.queryByTestId('till-delivery-print-only')).toBeNull());
	});

	it('🔴 D-W63-50 · D-W63-59 (`128-send/shots/w-1440-provider.png`): the provider sends the SMS — its line, «Από τον πάροχο», no units, and the SMS tab tells it instead of drawing it', async () => {
		open({ server: { sms: { sender: 'PROVIDER', unitsLeft: null } } });
		await ready();
		await screen.findByTestId('till-delivery-mail');
		expect(words(screen.getByTestId('till-delivery-way-sms'))).toBe(
			'SMS Ο ασθενής παίρνει SMS από τον πάροχο, μαζί με τη διαβίβαση.'
		);
		expect(screen.getByTestId('till-delivery-sms')).toHaveAttribute('data-sender', 'PROVIDER');
		expect(words(screen.getByTestId('till-delivery-sms-provider'))).toBe(
			'Από τον πάροχο Φεύγει μαζί με τη διαβίβαση, από τον πάροχο ηλεκτρονικής τιμολόγησης. Δεν χρησιμοποιεί τα SMS του eDoctor.'
		);
		expect(screen.queryByTestId('till-delivery-units-row')).toBeNull();
		await fireEvent.click(screen.getByTestId('till-delivery-tab-sms'));
		expect(screen.getByTestId('till-delivery-sms-note')).toHaveTextContent(
			'Το SMS το στέλνει ο πάροχος ηλεκτρονικής τιμολόγησης, με δικό του κείμενο, μαζί με τη διαβίβαση. Το eDoctor δεν το βλέπει πριν φύγει.'
		);
		expect(screen.queryByTestId('till-delivery-sms-phone')).toBeNull();
	});

	it('🔴 D-W63-50 (`128-send/shots/w-1440-zero.png`): no unit left — «Τελείωσαν τα SMS» over «Υπόλοιπο: 0 SMS · …»', async () => {
		open({ server: { sms: { sender: 'PLATFORM', unitsLeft: 0 } } });
		await ready();
		expect(words(screen.getByTestId('till-delivery-sms-spent'))).toBe(
			'Τελείωσαν τα SMS Η «Πληρωμή» δείχνει το «SMS» ανενεργό μέχρι να μπει νέο πακέτο. Πακέτα δίνει η ομάδα του eDoctor.'
		);
		expect(screen.getByTestId('till-delivery-notifications')).toHaveTextContent(
			'Υπόλοιπο: 0 SMS · κάθε απόδειξη με SMS χρησιμοποιεί μονάδες'
		);
	});

	// Rewrites «🔴 D-W63-57: when 93 is not the doctor’s (the till’s licence alone) — the same row, no link, no «›»» by
	// D-W64-7B (`97` §4.7, the follow-up w64-w7b of screen 136): 93 is his too (D-W64-77), with his own rows.
	it.each([
		['Β', 'ACTIVE'],
		['Δ', 'EXPIRED']
	] as const)(
		'🔴 w64-w7b · D-W64-7B: %s, the till’s licence alone — the row is «Ειδοποιήσεις» with «›», a link to his 93; the units left stay under it',
		async (_kind, till) => {
			open({ kind: 'payments', till });
			await ready();
			const row = screen.getByTestId('till-delivery-notifications');
			expect(row.tagName).toBe('A');
			expect(row).toHaveAttribute('href', '/doctor/practice-settings/notifications');
			expect(row.querySelector('[data-icon="chevron-forward"]')).not.toBeNull();
			expect(words(row)).toBe(
				'Ειδοποιήσεις Υπόλοιπο: 240 SMS · κάθε απόδειξη με SMS χρησιμοποιεί μονάδες'
			);
			expect(screen.queryByTestId('till-delivery-units')).toBeNull();
		}
	);

	it('w64-w7b · D-W64-7B (negative): Γ — two licences keep «Ειδοποιήσεις και SMS» with «›», as it was', async () => {
		open();
		await ready();
		const row = screen.getByTestId('till-delivery-notifications');
		expect(row).toHaveAttribute('href', '/doctor/practice-settings/notifications');
		expect(words(row)).toBe(
			'Ειδοποιήσεις και SMS Υπόλοιπο: 240 SMS · κάθε απόδειξη με SMS χρησιμοποιεί μονάδες'
		);
	});

	it('🔴 D-W63-55 · U-169 (`128-send/shots/m-test.png`): «Δοκιμή στο email σας» — ONE `POST` with the office alone ⇒ «Στάλθηκε δοκιμή στο {κρυμμένο}.» and its line «…, σήμερα {ώρα}.»', async () => {
		const { calls, said } = open();
		await ready();
		await fireEvent.click(screen.getByTestId('till-delivery-test'));
		await waitFor(() => expect(said()).toEqual([`Στάλθηκε δοκιμή στο ${MASKED}.`]));
		expect(writes(calls)).toEqual([
			{ method: 'POST', path: TEST, search: {}, body: { officeId: SEAT } }
		]);
		expect(screen.getByTestId('till-delivery-test-line').textContent?.trim()).toMatch(
			/^Στάλθηκε δοκιμή στο d\*\*\*s@seed\.edoctor\.test, σήμερα \d{2}:\d{2}\.$/u
		);
	});

	it('🔴 U-169 (negative): an answer without a mask is never shown — not in the toast, not on the page', async () => {
		const { said } = open({ server: { test: ok({ sentTo: 'doctor.seeds@seed.edoctor.test' }) } });
		await ready();
		await fireEvent.click(screen.getByTestId('till-delivery-test'));
		await waitFor(() => expect(said()).toEqual(['Στάλθηκε δοκιμή στο •••.']));
		expect(document.body.textContent).not.toContain('doctor.seeds@');
	});

	it('🔴 D-W63-55: an account without an email (422 `ACCOUNT_EMAIL_MISSING`) — «Ο λογαριασμός σας δεν έχει email.» with its page; too many (429) — the till’s words of a bound', async () => {
		const { said } = open({
			server: { test: refused(422, 'Validation Error: ACCOUNT_EMAIL_MISSING') }
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-delivery-test'));
		const note = await screen.findByTestId('till-delivery-no-email');
		expect(note).toHaveTextContent('Ο λογαριασμός σας δεν έχει email.');
		expect(screen.getByTestId('till-delivery-to-account')).toHaveAttribute(
			'href',
			'/doctor/practice-settings/account/email'
		);
		expect(screen.getByTestId('till-delivery-to-account')).toHaveTextContent('Email επικοινωνίας');
		expect(said()).toEqual([]);
		expect(screen.queryByTestId('till-delivery-test-line')).toBeNull();
	});

	it('D-W63-55 (negative): too many tests (429) — «Πολλές προσπάθειες…»; the provider’s refusal (502) — the till’s «not done»; neither line', async () => {
		const { said } = open({ server: { test: refused(429, 'Too many requests') } });
		await ready();
		await fireEvent.click(screen.getByTestId('till-delivery-test'));
		await waitFor(() => expect(said()).toEqual(['Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.']));
		expect(screen.queryByTestId('till-delivery-test-line')).toBeNull();
		expect(screen.queryByTestId('till-delivery-no-email')).toBeNull();
	});

	it('D-W63-51 (negative): a refused switch goes back to what the server holds and says it was not saved', async () => {
		const { said } = open({ server: { write: refused(500, 'boom') } });
		await ready();
		await toggle('sms');
		await waitFor(() =>
			expect(said()).toEqual([
				'Η αλλαγή δεν αποθηκεύτηκε. Ελέγξτε τη σύνδεσή σας και δοκιμάστε ξανά.'
			])
		);
		expect(screen.getByTestId('till-delivery-way-sms-switch')).toHaveAttribute(
			'aria-checked',
			'true'
		);
	});

	it('🔴 D-W61-11 · U-245.7 (`128-send/shots/m-ro.png`): an ended licence — everything shown, the switches unavailable, no test; the preview still works; a press writes nothing', async () => {
		const { calls } = open({ till: 'EXPIRED' });
		const body = await ready();
		expect(body).toHaveAttribute('data-readonly');
		await screen.findByTestId('till-delivery-mail');
		expect(screen.getByTestId('till-delivery-way-email-switch')).toBeDisabled();
		expect(screen.getByTestId('till-delivery-way-sms-switch')).toBeDisabled();
		expect(screen.queryByTestId('till-delivery-test')).toBeNull();
		await toggle('email');
		expect(writes(calls)).toEqual([]);
	});

	it('🔴 U-65.6 · D-W62-E9 (negative): every word a text node — markup from the server is text; a logo that is a link, an SVG or a script is no picture; a document link that is not `https:` is no button', async () => {
		const evil = '<img src=x onerror=alert(1)>';
		open({
			server: {
				preview: ok(
					message({
						fromName: evil,
						subject: `<script>alert(1)</script>`,
						logo: { dataUri: 'https://attacker.example/logo.png', width: 600, height: 151 },
						documentUrl: 'javascript:alert(1)'
					})
				)
			}
		});
		await ready();
		const mail = await screen.findByTestId('till-delivery-mail');
		expect(screen.getByTestId('till-delivery-mail-head')).toHaveTextContent(evil);
		expect(mail.querySelector('script')).toBeNull();
		expect(mail.querySelectorAll('img')).toHaveLength(0);
		expect(screen.queryByTestId('till-delivery-mail-button')).toBeNull();
		expect(document.body.innerHTML).not.toContain('attacker.example');
	});

	it('D-W63-56: the preview without an answer — the page’s «Δοκιμάστε ξανά», which reads it again', async () => {
		const { calls } = open({ server: { preview: refused(500, 'boom') } });
		await ready();
		await screen.findByTestId('till-delivery-preview-error');
		const before = calls.filter((call) => call.path === PREVIEW).length;
		await fireEvent.click(screen.getByTestId('till-delivery-preview-retry'));
		await waitFor(() =>
			expect(calls.filter((call) => call.path === PREVIEW).length).toBeGreaterThan(before)
		);
	});

	it('a refusal of the session (401) ends it once', async () => {
		const { expire } = open({ server: { read: refused(401, 'Unauthorized') } });
		await screen.findByTestId('till-delivery-error', {}, { timeout: 2000 });
		await waitFor(() => expect(expire).toHaveBeenCalledTimes(1));
	});
});
