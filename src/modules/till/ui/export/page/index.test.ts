import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { page } from '$app/state';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import { ToastState } from '$shared/ui/molecules/toast';
import type { TillExportAddress } from '$modules/till/lib/export';
import Harness from './export.harness.svelte';

/*
 * 🔴 Wave 6.4 · screen 138 «Εξαγωγή για τον λογιστή» (card w64-w9; D-W64-91 … 97, U-324): the server stubbed at `fetch` (the
 * contract's envelope, `w64-b9` §2 / §8), made-up values only — ids tied to no doctor, addresses of `example.test` alone. The
 * clock is the prototype's day, Saturday 14 November 2026, 12:40 in Athens.
 */

const NOW = Date.parse('2026-11-14T10:40:00.000Z');
const A = '0199a0d0-0000-7000-8000-0000000000b1';
const B = '0199a0d0-0000-7000-8000-0000000000b2';
const OTHER = '0199a0d0-0000-7000-8000-0000000000ff';
const MASKED = 'g***s@logistirio-p.example.test';
const place = (officeId: string, title: string) => ({
	id: officeId,
	title,
	town: '115 26 Αθήνα',
	address: `${title}, 115 26 Αθήνα`
});
const ONE = [place(A, 'Κηφισιάς 120')];
const TWO = [...ONE, place(B, 'Πατησίων 45')];
const words = (text: string | null | undefined) => (text ?? '').replace(/\s+/gu, ' ').trim();
const EXPORT = '/erp-financial-document/accountant-export';

/** The months that took something (documents, cents), as `docs.js` `Y26` draws them. */
const MONTHS: Record<string, [number, number]> = {
	'2026-06': [122, 795000],
	'2026-07': [86, 562000],
	'2026-08': [44, 288000],
	'2026-09': [125, 814000],
	'2026-10': [147, 931000],
	'2026-11': [61, 412000]
};

type Send = Record<string, unknown>;
type Server = {
	status?: number;
	email?: string | null;
	auto?: boolean;
	sends?: Send[];
	empty?: boolean;
	/** The period's invoices and credit notes (3 and 2 by default); its receipts are its documents less its invoices. */
	invoices?: number;
	credits?: number;
	pending?: { rejected: number; awaitingTransmission: number };
	emailRefused?: boolean;
	pdf?: () => Response;
	offices?: { officeId: string; branchExists: boolean; activeSeriesCount: number }[];
};
type Call = { method: string; path: string; search: Record<string, string>; body: unknown };

const ok = (data: unknown, status = 200) =>
	new Response(JSON.stringify({ status: 'success', message: '', data }), { status });

const send = (change: Send = {}): Send => ({
	id: '0199a0d0-0000-7000-8000-000000000501',
	from: '2026-10-01',
	to: '2026-10-31',
	officeId: null,
	trigger: 'AUTO',
	status: 'SENT',
	recipientMasked: MASKED,
	documents: 147,
	sentAt: '2026-11-02T06:00:00.000Z',
	settledAt: '2026-11-02T06:01:00.000Z',
	...change
});
const SENDS = [
	send(),
	send({
		id: '0199a0d0-0000-7000-8000-000000000502',
		from: '2026-07-01',
		to: '2026-09-30',
		trigger: 'MANUAL',
		sentAt: '2026-10-05T08:42:00.000Z'
	}),
	send({
		id: '0199a0d0-0000-7000-8000-000000000503',
		from: '2026-09-01',
		to: '2026-09-30',
		sentAt: '2026-10-02T05:00:00.000Z'
	})
];

/** The months of a span by month, each with what it took (the server's dense series). */
function series(from: string, to: string) {
	const out = [];
	for (let month = from.slice(0, 7); month <= to.slice(0, 7); ) {
		const [documents, cents] = MONTHS[month] ?? [0, 0];
		out.push({ unit: month, documents, salesAmountInCents: cents, creditsAmountInCents: 0 });
		const [year, number] = month.split('-').map(Number);
		month = number === 12 ? `${year + 1}-01` : `${year}-${String(number + 1).padStart(2, '0')}`;
	}
	return out;
}

function serve(server: Server) {
	const calls: Call[] = [];
	let email = server.email === undefined ? MASKED : server.email;
	let auto = server.auto ?? true;
	const sends = [...(server.sends ?? SENDS)];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request, init: RequestInit = {}) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const search = Object.fromEntries(url.searchParams);
			const method = init.method ?? 'GET';
			const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
			calls.push({ method, path, search, body });
			const reply = (status: number, data: unknown) =>
				status === 200 || status === 201
					? ok(data, status)
					: new Response(JSON.stringify(data), { status });
			if (path === '/doctor/activation/readiness') {
				return ok({
					blockers: [],
					facts: {
						payments: {
							setupExists: true,
							offices: server.offices ?? [{ officeId: A, branchExists: true, activeSeriesCount: 2 }]
						}
					}
				});
			}
			if (path === '/erp-financial-document/reports/summary') {
				if (server.status) return reply(server.status, { status: 'error' });
				return ok({
					from: search.from,
					to: search.to,
					groupBy: search.groupBy,
					sales: { documents: 0, receipts: 0, invoices: 0, totalAmountInCents: 0 },
					credits: { documents: 0, totalAmountInCents: 0 },
					series: series(search.from, search.to),
					paymentMethods: [],
					vat: [],
					items: [],
					offices: [],
					appointments: null,
					comparison: null
				});
			}
			if (path === `${EXPORT}/preview`) {
				const [documents, cents] = server.empty
					? [0, 0]
					: (MONTHS[search.from.slice(0, 7)] ?? [0, 0]);
				const sent = sends.find(
					(entry) =>
						entry.status === 'SENT' &&
						entry.from === search.from &&
						entry.to === search.to &&
						entry.officeId === (search.officeId ?? null)
				);
				return ok({
					from: search.from,
					to: search.to,
					officeId: search.officeId ?? null,
					receipts: Math.max(documents - (server.empty ? 0 : (server.invoices ?? 3)), 0),
					invoices: server.empty ? 0 : (server.invoices ?? 3),
					credits: server.empty ? 0 : (server.credits ?? 2),
					takingsInCents: cents,
					pending: server.pending ?? { rejected: 0, awaitingTransmission: 0 },
					sentAt: sent?.sentAt ?? null
				});
			}
			if (path === `${EXPORT}/settings` && method === 'GET')
				return ok({ emailMasked: email, autoMonthly: auto });
			if (path === `${EXPORT}/settings/email` && method === 'PUT') {
				if (server.emailRefused)
					return reply(422, {
						errorCode: 'EC422',
						errorMessage: 'email must be a valid email address.'
					});
				email = 'a***t@example.test';
				return ok({ emailMasked: email, autoMonthly: auto });
			}
			if (path === `${EXPORT}/settings/auto-monthly` && method === 'PUT') {
				auto = Boolean(body?.autoMonthly);
				return ok({ emailMasked: email, autoMonthly: auto });
			}
			if (path === `${EXPORT}/sends` && method === 'POST') {
				const made = send({
					id: '0199a0d0-0000-7000-8000-000000000599',
					from: body.from,
					to: body.to,
					officeId: body.officeId ?? null,
					trigger: 'MANUAL',
					recipientMasked: email,
					sentAt: '2026-11-14T13:10:00.000Z',
					settledAt: null
				});
				sends.unshift(made);
				return ok(made, 201);
			}
			if (path === `${EXPORT}/sends`) return ok({ items: sends });
			if (path === `${EXPORT}/pdf`) {
				return (
					server.pdf?.() ??
					new Response(new Uint8Array([37, 80, 68, 70]), {
						status: 200,
						headers: {
							'Content-Type': 'application/pdf',
							'Content-Disposition': `attachment; filename="accountant-export.pdf"; filename*=UTF-8''${encodeURIComponent('Εξαγωγή Οκτώβριος 2026.pdf')}`
						}
					})
				);
			}
			return reply(404, { status: 'error' });
		})
	);
	return calls;
}

let downloads: string[] = [];

function open(
	server: Server = {},
	{
		kind = 'doctor',
		till = 'ACTIVE',
		places = ONE,
		address = { period: null, from: null, to: null, officeId: null }
	}: {
		kind?: 'doctor' | 'payments';
		till?: 'ACTIVE' | 'EXPIRED';
		places?: typeof TWO | null;
		address?: TillExportAddress;
	} = {}
) {
	const calls = serve(server);
	const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 0 } } });
	const toasts = new ToastState();
	const show = vi.spyOn(toasts, 'show');
	const session = new Session({
		status: () => 'member',
		member: () => ({ firstName: 'Ελένη' }),
		signOut: async () => undefined,
		expire: vi.fn()
	});
	const standing = new DoctorStanding({
		facts: () => ({
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status: till, endsAt: '2026-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
	render(Harness, { props: { client, session, standing, toasts, places, address } });
	return {
		calls,
		of: (needle: string, method = 'GET') =>
			calls.filter((call) => call.method === method && call.path.endsWith(needle)),
		messages: () => show.mock.calls.map(([entry]) => entry.message)
	};
}

const main = () => screen.getByTestId('till-export');
const shown = () => waitFor(() => expect(main()).toHaveAttribute('data-view', 'ready'));
const ready = async () => {
	await shown();
	await waitFor(() => expect(screen.queryByTestId('till-export-what-loading')).toBeNull());
};
const text = (testId: string) => words(screen.getByTestId(testId).textContent);
/** The rows of the periods: each its title and its line. */
const rows = () =>
	within(screen.getByTestId('till-export-periods'))
		.getAllByRole('radio')
		.map((row) => [
			row.getAttribute('data-value'),
			words(row.textContent),
			row.getAttribute('aria-checked')
		]);

beforeEach(() => {
	vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
	vi.mocked(goto).mockClear();
	(page as { state: App.PageState }).state = {};
	downloads = [];
	vi.stubGlobal('scrollTo', vi.fn());
	// jsdom has no `blob:` addresses: the download's link is what is checked (its name), never followed.
	Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() });
	vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
		this: HTMLAnchorElement
	) {
		if (this.download) downloads.push(this.download);
	});
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	(page as { state: App.PageState }).state = {};
});

describe('🔴 D-W64-91 … 96 · the page (wave 6.4, card w64-w9, screen 138)', () => {
	it('🔴 D-W64-95 · D-W64-96 (`138-export/shots/w-1440-full.png`): Γ — the title and its line; «Μήνας», six months with their counts and money, «έως σήμερα», «Στάλθηκε στις»; the previous month chosen; «Τι θα πάρει» with its three parts and no «Δείγμα του PDF»; the accountant ONLY masked, «Αλλαγή», «Κάθε μήνα αυτόματα»; «Ξανά αποστολή στον λογιστή», «Λήψη PDF»; «Αποστολές»; ONE summary by month and ONE preview — reads only', async () => {
		const { calls, of } = open();
		await ready();
		expect(text('till-export-title')).toBe('Εξαγωγή για τον λογιστή');
		expect(text('till-export-lead')).toBe(
			'Ένα PDF με όλα τα παραστατικά της περιόδου, όπως τα θέλει ο λογιστής.'
		);
		expect(main()).toHaveAttribute('data-kind', 'month');
		expect(
			['month', 'quarter', 'year'].map((kind) => [
				words(screen.getByTestId(`till-export-kind-${kind}`).textContent),
				screen.getByTestId(`till-export-kind-${kind}`).getAttribute('aria-checked')
			])
		).toEqual([
			['Μήνας', 'true'],
			['Τρίμηνο', 'false'],
			['Έτος', 'false']
		]);
		expect(rows()).toEqual([
			['2026-11', 'Νοέμβριος 2026 61 αποδείξεις · 4.120,00 € · έως σήμερα', 'false'],
			['2026-10', 'Οκτώβριος 2026 147 αποδείξεις · 9.310,00 € · Στάλθηκε στις 2 Νοεμβρίου', 'true'],
			[
				'2026-09',
				'Σεπτέμβριος 2026 125 αποδείξεις · 8.140,00 € · Στάλθηκε στις 2 Οκτωβρίου',
				'false'
			],
			['2026-08', 'Αύγουστος 2026 44 αποδείξεις · 2.880,00 €', 'false'],
			['2026-07', 'Ιούλιος 2026 86 αποδείξεις · 5.620,00 €', 'false'],
			['2026-06', 'Ιούνιος 2026 122 αποδείξεις · 7.950,00 €', 'false']
		]);
		expect(text('till-export-more')).toBe('Παλαιότεροι μήνες');
		expect(text('till-export-heading')).toBe('Οκτώβριος 2026 · 1–31 Οκτωβρίου');
		expect(text('till-export-summary')).toBe(
			// The fixture as the server counts (w64-w9b): the row's 147 sales documents are 144 receipts and 3 invoices.
			'144 αποδείξεις · 3 τιμολόγια · 2 πιστωτικά · εισπράξεις 9.310,00 €'
		);
		expect(
			within(screen.getByTestId('till-export-parts'))
				.getAllByRole('listitem')
				.map((item) => words(item.textContent).split(' ').slice(0, 3).join(' '))
		).toEqual(['Σύνοψη εισπράξεις, πιστωτικά,', 'Όλα τα παραστατικά', 'Κενά αρίθμησης ακυρωμένα']);
		expect(screen.queryByText('Δείγμα του PDF')).toBeNull();
		expect(text('till-export-accountant-email')).toBe(MASKED);
		expect(screen.getByTestId('till-export-accountant')).toHaveTextContent(
			'Το email του λογιστή σας, αποθηκευμένο κρυπτογραφημένο.'
		);
		expect(screen.getByTestId('till-export-change')).toHaveTextContent('Αλλαγή');
		expect(screen.getByTestId('till-export-auto-switch')).toHaveAttribute('aria-checked', 'true');
		expect(screen.getByTestId('till-export-auto')).toHaveTextContent(
			'Το PDF του μήνα φεύγει στις 2 του επόμενου, αν δεν περιμένει διόρθωση· αλλιώς σας ειδοποιούμε.'
		);
		expect(text('till-export-send')).toBe('Ξανά αποστολή στον λογιστή');
		expect(text('till-export-download')).toBe('Λήψη PDF');
		expect(
			within(screen.getByTestId('till-export-sends'))
				.getAllByTestId('till-export-send-row')
				.map((row) => words(row.textContent))
		).toEqual([
			'Οκτώβριος 2026 2 Νοεμβρίου, 08:00 · αυτόματα Στάλθηκε',
			'Γ΄ τρίμηνο 2026 5 Οκτωβρίου, 11:42 · από εσάς Στάλθηκε',
			'Σεπτέμβριος 2026 2 Οκτωβρίου, 08:00 · αυτόματα Στάλθηκε'
		]);
		expect(of('/reports/summary').map((call) => call.search)).toEqual([
			{ from: '2025-01-01', to: '2026-11-14', groupBy: 'month' }
		]);
		expect(of('/accountant-export/preview').map((call) => call.search)).toEqual([
			{ from: '2026-10-01', to: '2026-10-31' }
		]);
		expect(calls.filter((call) => call.method !== 'GET')).toEqual([]);
		expect(screen.queryByTestId('till-export-expired')).toBeNull();
		expect(screen.queryByTestId('till-export-failed')).toBeNull();
	});

	it('🔴 D-W64-96 · U-112 · U-128: «Τρίμηνο» / «Έτος» open on the previous whole one and ask its preview; «Παλαιότεροι μήνες» shows fourteen, «Λιγότεροι μήνες» six; the keyboard moves the choice — the current month «(έως σήμερα)» asks up to today', async () => {
		const { of } = open();
		await ready();
		await fireEvent.click(screen.getByTestId('till-export-more'));
		expect(rows()).toHaveLength(14);
		expect(rows().at(-1)?.[1]).toBe('Οκτώβριος 2025 Καμία απόδειξη');
		expect(text('till-export-more')).toBe('Λιγότεροι μήνες');
		await fireEvent.click(screen.getByTestId('till-export-more'));
		expect(rows()).toHaveLength(6);
		// The keyboard: the chosen row is the one Tab stop; ArrowUp moves the choice to the current month.
		const october = within(screen.getByTestId('till-export-periods')).getByRole('radio', {
			checked: true
		});
		expect(october).toHaveAttribute('tabindex', '0');
		october.focus();
		await fireEvent.keyDown(october, { key: 'ArrowUp' });
		await waitFor(() =>
			expect(text('till-export-heading')).toBe('Νοέμβριος 2026 · 1–14 Νοεμβρίου (έως σήμερα)')
		);
		expect(of('/accountant-export/preview').at(-1)?.search).toEqual({
			from: '2026-11-01',
			to: '2026-11-14'
		});
		expect(text('till-export-send')).toBe('Αποστολή στον λογιστή');
		await fireEvent.click(screen.getByTestId('till-export-kind-quarter'));
		expect(main()).toHaveAttribute('data-kind', 'quarter');
		await waitFor(() => expect(text('till-export-heading')).toBe('Γ΄ τρίμηνο 2026 · Ιουλ – Σεπ'));
		expect(rows().map((row) => row.slice(0, 2))).toEqual([
			['2026-Q4', 'Δ΄ τρίμηνο 2026 208 αποδείξεις · 13.430,00 € · έως σήμερα'],
			['2026-Q3', 'Γ΄ τρίμηνο 2026 255 αποδείξεις · 16.640,00 € · Στάλθηκε στις 5 Οκτωβρίου'],
			['2026-Q2', 'Β΄ τρίμηνο 2026 122 αποδείξεις · 7.950,00 €'],
			['2026-Q1', 'Α΄ τρίμηνο 2026 Καμία απόδειξη'],
			['2025-Q4', 'Δ΄ τρίμηνο 2025 Καμία απόδειξη']
		]);
		expect(screen.queryByTestId('till-export-more')).toBeNull();
		await fireEvent.click(screen.getByTestId('till-export-kind-year'));
		await waitFor(() => expect(text('till-export-heading')).toBe('2025 · Ιανουάριος – Δεκέμβριος'));
		expect(rows().map((row) => row[0])).toEqual(['2026', '2025']);
		expect(
			of('/accountant-export/preview')
				.slice(-2)
				.map((call) => call.search)
		).toEqual([
			{ from: '2026-07-01', to: '2026-09-30' },
			{ from: '2025-01-01', to: '2025-12-31' }
		]);
		// ONE summary for every kind and row.
		expect(of('/reports/summary')).toHaveLength(1);
	});

	it('🔴 D-W64-96 (`docs.js` `pend`): «3 αποδείξεις περιμένουν» with «Θέλουν προσοχή» ⇒ 135 one step on (its «‹» comes back)', async () => {
		open({ pending: { rejected: 2, awaitingTransmission: 1 } });
		await ready();
		const note = screen.getByTestId('till-export-pending');
		expect(words(note.textContent)).toContain('3 αποδείξεις περιμένουν');
		expect(words(note.textContent)).toContain(
			'2 δεν τις δέχτηκε η ΑΑΔΕ και 1 περιμένει διαβίβαση. Μπαίνουν στο PDF με την κατάστασή τους· καλύτερα να τις διορθώσετε πριν το στείλετε.'
		);
		const attention = screen.getByTestId('till-export-attention');
		expect(attention).toHaveAttribute('href', '/doctor/till-attention');
		await fireEvent.click(attention);
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-attention', {
			state: { tillAttention: { depth: 1 } },
			persistState: true
		});
	});

	it('🔴 D-W64-95 (`m-empty.png`): a period without a receipt — «Καμία απόδειξη» / «{περίοδος}: δεν υπάρχει τι να πάρει ο λογιστής.», no send and no PDF', async () => {
		open({ empty: true });
		await shown();
		await screen.findByTestId('till-export-empty');
		expect(text('till-export-empty')).toContain('Καμία απόδειξη');
		expect(text('till-export-empty')).toContain(
			'Οκτώβριος 2026: δεν υπάρχει τι να πάρει ο λογιστής.'
		);
		expect(screen.queryByTestId('till-export-actions')).toBeNull();
	});

	it('🔴 D-W64-92 · D-W64-93 (`m-none-full.png`, `m-email.png`, `m-confirm.png`, `m-done.png`): no email — «Δεν έχετε δώσει email λογιστή» with «Προσθήκη», no switch; «Αποστολή στον λογιστή» asks the email first («Αποθήκευση και συνέχεια»); a wrong one says so and writes nothing; a right one is saved trimmed ⇒ «Αποθηκεύτηκε.» ⇒ the question with the masked address ⇒ «Αποστολή» sends the period and the note ⇒ «Στάλθηκε στον λογιστή», the history read again', async () => {
		const { of, messages } = open({ email: null, auto: false, sends: [] });
		await ready();
		expect(text('till-export-accountant-email')).toBe('Δεν έχετε δώσει email λογιστή');
		expect(screen.getByTestId('till-export-accountant')).toHaveTextContent(
			'Το δίνετε μία φορά και το αλλάζετε όποτε θέλετε, π.χ. αν αλλάξετε λογιστή.'
		);
		expect(screen.getByTestId('till-export-add')).toHaveTextContent('Προσθήκη');
		expect(screen.queryByTestId('till-export-auto')).toBeNull();
		expect(screen.queryByTestId('till-export-sends')).toBeNull();
		expect(text('till-export-send')).toBe('Αποστολή στον λογιστή');
		await fireEvent.click(screen.getByTestId('till-export-send'));
		const dialog = await screen.findByTestId('till-export-email');
		expect(within(dialog).getByRole('heading', { name: 'Email του λογιστή' })).toBeInTheDocument();
		expect(text('till-export-email-lead')).toBe(
			'Το δίνετε μία φορά· τα PDF πηγαίνουν εκεί, και το αλλάζετε όποτε θέλετε.'
		);
		expect(text('till-export-email-go')).toBe('Αποθήκευση και συνέχεια');
		const input = screen.getByTestId('till-export-email-input');
		await fireEvent.focus(input);
		expect(input).toHaveAttribute('placeholder', 'π.χ. grafeio@logistis.gr');
		await fireEvent.input(input, { target: { value: 'γραφείο@example.test' } });
		await fireEvent.click(screen.getByTestId('till-export-email-go'));
		expect(text('till-export-email-field')).toContain(
			'Γράψτε ένα σωστό email, π.χ. grafeio@logistis.gr.'
		);
		expect(of('/settings/email', 'PUT')).toEqual([]);
		await fireEvent.input(input, { target: { value: '  accountant@example.test ' } });
		expect(text('till-export-email-field')).toContain(
			'Αποθηκεύεται κρυπτογραφημένο και φαίνεται κρυμμένο.'
		);
		await fireEvent.click(screen.getByTestId('till-export-email-go'));
		const confirm = await screen.findByTestId('till-export-confirm');
		expect(of('/settings/email', 'PUT').map((call) => call.body)).toEqual([
			{ email: 'accountant@example.test' }
		]);
		expect(messages()).toEqual(['Αποθηκεύτηκε.']);
		expect(
			within(confirm).getByRole('heading', { name: 'Αποστολή στον λογιστή;' })
		).toBeInTheDocument();
		await waitFor(() =>
			expect(text('till-export-confirm-lead')).toBe(
				'Το PDF «Οκτώβριος 2026» (147 αποδείξεις) πηγαίνει στο a***t@example.test.'
			)
		);
		expect(screen.getByTestId('till-export-note')).toHaveAttribute(
			'placeholder',
			'π.χ. Καλημέρα, σας στέλνω τον Οκτώβριο.'
		);
		expect(text('till-export-note-counter')).toBe('0/500');
		expect(text('till-export-note-help')).toBe(
			'Χωρίς ονόματα ασθενών· το PDF γράφει «Ιδιώτης» στις αποδείξεις.'
		);
		await fireEvent.input(screen.getByTestId('till-export-note'), {
			target: { value: '<b>Καλημέρα</b>, σας στέλνω τον Οκτώβριο.' }
		});
		await fireEvent.click(screen.getByTestId('till-export-confirm-go'));
		await screen.findByTestId('till-export-done');
		expect(of('/accountant-export/sends', 'POST').map((call) => call.body)).toEqual([
			{ from: '2026-10-01', to: '2026-10-31', note: '<b>Καλημέρα</b>, σας στέλνω τον Οκτώβριο.' }
		]);
		const done = screen.getByTestId('till-export-done');
		expect(done).toHaveTextContent('Στάλθηκε στον λογιστή');
		expect(done).toHaveTextContent(
			'Οκτώβριος 2026 · σήμερα 15:10 · a***t@example.test. Αν δεν παραδοθεί, θα το δείτε εδώ και θα σας ειδοποιήσουμε.'
		);
		expect(done).toHaveAttribute('role', 'status');
		expect(done.querySelector('b')).toBeNull();
		await waitFor(() => expect(window.scrollTo).toHaveBeenCalledWith({ top: 0 }));
		await waitFor(() => expect(screen.getByTestId('till-export-sends')).toBeInTheDocument());
		expect(text('till-export-sends')).toContain('Οκτώβριος 2026 σήμερα 15:10 · από εσάς Στάλθηκε');
		expect(text('till-export-send')).toBe('Αποστολή στον λογιστή');
		// Another period: the note goes.
		await fireEvent.click(
			within(screen.getByTestId('till-export-periods')).getAllByRole('radio')[2]
		);
		expect(screen.queryByTestId('till-export-done')).toBeNull();
	});

	it('🔴 D-W64-92 (`w-1440-email.png`): «Αλλαγή» — «Αλλαγή λογιστή», «Τώρα: {masked}. … , και η αυτόματη αποστολή συνεχίζει εκεί.», «Αποθήκευση»; the server’s refusal of the form (422) says the window’s words and the window stays', async () => {
		const { of } = open({ emailRefused: true });
		await ready();
		await fireEvent.click(screen.getByTestId('till-export-change'));
		const dialog = await screen.findByTestId('till-export-email');
		expect(within(dialog).getByRole('heading', { name: 'Αλλαγή λογιστή' })).toBeInTheDocument();
		expect(text('till-export-email-lead')).toBe(
			`Τώρα: ${MASKED}. Τα επόμενα PDF πηγαίνουν στη νέα διεύθυνση, και η αυτόματη αποστολή συνεχίζει εκεί.`
		);
		expect(text('till-export-email-go')).toBe('Αποθήκευση');
		await fireEvent.input(screen.getByTestId('till-export-email-input'), {
			target: { value: 'grafeio@logistis.example.test' }
		});
		await fireEvent.click(screen.getByTestId('till-export-email-go'));
		await waitFor(() =>
			expect(text('till-export-email-field')).toContain(
				'Γράψτε ένα σωστό email, π.χ. grafeio@logistis.gr.'
			)
		);
		expect(of('/settings/email', 'PUT')).toHaveLength(1);
		expect(screen.getByTestId('till-export-email')).toBeInTheDocument();
		await fireEvent.click(screen.getByTestId('till-export-email-back'));
		await waitFor(() => expect(screen.queryByTestId('till-export-email')).toBeNull());
	});

	it('🔴 D-W64-94 (`docs.js` `z-xauto`): «Κάθε μήνα αυτόματα» writes at once ⇒ «Αποθηκεύτηκε.»', async () => {
		const { of, messages } = open();
		await ready();
		await fireEvent.click(screen.getByTestId('till-export-auto-switch'));
		await waitFor(() => expect(messages()).toEqual(['Αποθηκεύτηκε.']));
		expect(of('/settings/auto-monthly', 'PUT').map((call) => call.body)).toEqual([
			{ autoMonthly: false }
		]);
		await waitFor(() =>
			expect(screen.getByTestId('till-export-auto-switch')).toHaveAttribute('aria-checked', 'false')
		);
	});

	it('🔴 D-W64-91 · D-W64-2I (131’s way): «Λήψη PDF» — «Ετοιμάζεται το PDF…» on its way, ONE download a press with the server’s name and the period’s office; a refusal says the till’s words; a file of no PDF is never handed over', async () => {
		let release: (response: Response) => void = () => undefined;
		const { of, messages } = open({
			pdf: () => {
				const held = new Promise<Response>((resolve) => (release = resolve));
				return held as unknown as Response;
			}
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-export-download'));
		await waitFor(() => expect(text('till-export-download')).toBe('Ετοιμάζεται το PDF…'));
		expect(screen.getByTestId('till-export-download')).toBeDisabled();
		await fireEvent.click(screen.getByTestId('till-export-download'));
		release(
			new Response(new Uint8Array([37, 80, 68, 70]), {
				status: 200,
				headers: {
					'Content-Type': 'application/pdf',
					'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent('Εξαγωγή Οκτώβριος 2026.pdf')}`
				}
			})
		);
		await waitFor(() => expect(downloads).toEqual(['Εξαγωγή Οκτώβριος 2026.pdf']));
		expect(of('/accountant-export/pdf').map((call) => call.search)).toEqual([
			{ from: '2026-10-01', to: '2026-10-31' }
		]);
		expect(text('till-export-download')).toBe('Λήψη PDF');
		cleanup();
		downloads = [];
		// No name the browser may read: the page's own rule.
		open({
			pdf: () =>
				new Response(new Uint8Array([37, 80, 68, 70]), {
					status: 200,
					headers: { 'Content-Type': 'application/pdf' }
				})
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-export-download'));
		// The server's own words of the name, as the application names it (the server's header has the same).
		await waitFor(() => expect(downloads).toEqual(['Εξαγωγή Οκτώβριος 2026.pdf']));
		cleanup();
		downloads = [];
		const refused = open({
			pdf: () =>
				new Response(JSON.stringify({ errorCode: 'EC429', errorMessage: 'Too many' }), {
					status: 429
				})
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-export-download'));
		await waitFor(() =>
			expect(refused.messages()).toEqual(['Πολλές προσπάθειες. Δοκιμάστε ξανά σε λίγο.'])
		);
		cleanup();
		const html = open({
			pdf: () =>
				new Response('<html>x</html>', { status: 200, headers: { 'Content-Type': 'text/html' } })
		});
		await ready();
		await fireEvent.click(screen.getByTestId('till-export-download'));
		await waitFor(() => expect(html.messages()).toEqual(['Το PDF δεν κατέβηκε. Δοκιμάστε ξανά.']));
		expect(downloads).toEqual([]);
		expect(messages()).toEqual([]);
	});

	it('🔴 D-W64-96 (`m-failed.png`): «Δεν παραδόθηκε: Αύγουστος 2026» — the address ONLY masked; the row says «Δεν παραδόθηκε»; gone once the month was sent again', async () => {
		const failed = send({
			id: '0199a0d0-0000-7000-8000-000000000504',
			from: '2026-08-01',
			to: '2026-08-31',
			status: 'FAILED',
			recipientMasked: 'd***s@palios-logistis.example.test',
			sentAt: '2026-09-02T05:00:00.000Z'
		});
		open({ sends: [...SENDS, failed] });
		await ready();
		expect(screen.getByTestId('till-export-failed')).toHaveTextContent(
			'Δεν παραδόθηκε: Αύγουστος 2026'
		);
		expect(screen.getByTestId('till-export-failed')).toHaveTextContent(
			'Η διεύθυνση d***s@palios-logistis.example.test δεν υπάρχει πια. Αλλάξτε το email του λογιστή και στείλτε ξανά.'
		);
		const row = screen.getAllByTestId('till-export-send-row').at(-1);
		expect(row).toHaveAttribute('data-failed', 'true');
		expect(words(row?.textContent)).toBe(
			'Αύγουστος 2026 2 Σεπτεμβρίου, 08:00 · αυτόματα Δεν παραδόθηκε'
		);
		cleanup();
		open({
			sends: [
				send({ id: '0199a0d0-0000-7000-8000-000000000505', from: '2026-08-01', to: '2026-08-31' }),
				...SENDS,
				failed
			]
		});
		await ready();
		expect(screen.queryByTestId('till-export-failed')).toBeNull();
	});

	it('🔴 D-W64-95 (137’s way): «Δεν φορτώθηκε η εξαγωγή» — never a count we do not know; «Δοκιμάστε ξανά» asks again; the wait has no count', async () => {
		const { of } = open({ status: 500 });
		await waitFor(() => expect(main()).toHaveAttribute('data-view', 'failed'));
		expect(text('till-export-error')).toContain('Δεν φορτώθηκε η εξαγωγή');
		expect(screen.queryByTestId('till-export-periods')).toBeNull();
		expect(screen.queryByText(/αποδείξεις/u)).toBeNull();
		const asked = of('/reports/summary').length;
		await fireEvent.click(screen.getByTestId('till-export-retry'));
		await waitFor(() => expect(of('/reports/summary').length).toBeGreaterThan(asked));
		cleanup();
		vi.stubGlobal(
			'fetch',
			vi.fn(() => new Promise<Response>(() => undefined))
		);
		const client = new QueryClient();
		render(Harness, {
			props: {
				client,
				session: new Session({
					status: () => 'member',
					member: () => ({ firstName: 'Ελένη' }),
					signOut: async () => undefined,
					expire: vi.fn()
				}),
				standing: new DoctorStanding({
					facts: () => ({
						kind: 'doctor',
						notice: null,
						lastMode: 'DOCTOR',
						card: null,
						till: { status: 'ACTIVE', endsAt: null }
					}),
					switchTo: vi.fn(async () => true)
				}),
				toasts: new ToastState(),
				places: ONE
			}
		});
		expect(main()).toHaveAttribute('data-view', 'loading');
		expect(main()).toHaveAttribute('aria-busy', 'true');
		expect(screen.getByTestId('till-export-loading')).toBeInTheDocument();
		expect(screen.queryByText(/€/u)).toBeNull();
	});
});

describe('🔴 D-W64-97 · D-W64-8D · the kinds of doctor, the offices, the address, «‹» (card w64-w9, screen 138)', () => {
	// 🔴 D-W64-97 (table, U-324): Β = Γ (the PDF names no appointment and no patient); Δ downloads, sends and sets as an active
	// one, the note on top; Α never reaches the page (the frame’s gate, its own guard).
	it.each([
		['Β', 'payments', 'ACTIVE', false],
		['Γ', 'doctor', 'ACTIVE', false],
		['Δ', 'payments', 'EXPIRED', true]
	] as const)(
		'🔴 D-W64-97 (table) · %s %s %s: every part and every way of 138, the note of an ended licence only for Δ',
		async (_name, kind, till, note) => {
			open({}, { kind, till });
			await ready();
			for (const testId of [
				'till-export-periods',
				'till-export-card',
				'till-export-accountant',
				'till-export-auto',
				'till-export-send',
				'till-export-download',
				'till-export-sends'
			]) {
				expect(screen.getByTestId(testId), testId).toBeInTheDocument();
			}
			expect(screen.getByTestId('till-export-send')).toBeEnabled();
			expect(screen.getByTestId('till-export-download')).toBeEnabled();
			expect(screen.getByTestId('till-export-auto-switch')).toBeEnabled();
			if (note) {
				expect(screen.getByTestId('till-export-expired')).toHaveTextContent(
					'Η άδεια ταμείου έληξε στις 31 Οκτωβρίου 2026'
				);
				expect(screen.getByTestId('till-export-expired')).toHaveTextContent(
					'Κατεβάζετε και στέλνετε τα PDF σας κανονικά, και η αυτόματη αποστολή συνεχίζει.'
				);
			} else {
				expect(screen.queryByTestId('till-export-expired')).toBeNull();
			}
			expect(document.body.textContent).not.toMatch(/ραντεβού/iu);
		}
	);

	it('🔴 D-W64-8D · D-W64-96: two offices — «Ιατρείο» («Όλα τα ιατρεία», 137’s field); one chosen asks the summary and the preview of that office, its rows say their own «Στάλθηκε»; one office alone has no field', async () => {
		const { of } = open(
			{
				offices: [
					{ officeId: A, branchExists: true, activeSeriesCount: 2 },
					{ officeId: B, branchExists: true, activeSeriesCount: 1 }
				]
			},
			{ places: TWO }
		);
		await ready();
		const field = screen.getByTestId('till-export-office');
		expect(words(field.textContent)).toBe('Ιατρείο Όλα τα ιατρεία');
		const user = userEvent.setup();
		await user.click(field);
		const dialog = await screen.findByTestId('till-export-office-dialog');
		await user.click(within(dialog).getByText('Πατησίων 45'));
		await waitFor(() =>
			expect(of('/accountant-export/preview').at(-1)?.search).toEqual({
				from: '2026-10-01',
				to: '2026-10-31',
				officeId: B
			})
		);
		expect(of('/reports/summary').at(-1)?.search).toEqual({
			from: '2025-01-01',
			to: '2026-11-14',
			groupBy: 'month',
			officeId: B
		});
		// The history’s sends are of every office: none of this office’s row says «Στάλθηκε».
		await waitFor(() => expect(rows()[1]?.[1]).toBe('Οκτώβριος 2026 147 αποδείξεις · 9.310,00 €'));
		expect(text('till-export-send')).toBe('Αποστολή στον λογιστή');
		cleanup();
		open();
		await ready();
		expect(screen.queryByTestId('till-export-office')).toBeNull();
	});

	it('🔴 D-W64-96 · D-W64-93: the address opens its period — 136’s quarter, an older month with the fourteen, 137’s office; (negative, U-65.6) an office not of the doctor is never asked', async () => {
		const quarter = open(
			{},
			{ address: { period: 'quarter', from: '2026-07-01', to: '2026-09-30', officeId: null } }
		);
		await ready();
		expect(main()).toHaveAttribute('data-kind', 'quarter');
		expect(text('till-export-heading')).toBe('Γ΄ τρίμηνο 2026 · Ιουλ – Σεπ');
		expect(quarter.of('/accountant-export/preview').map((call) => call.search)).toEqual([
			{ from: '2026-07-01', to: '2026-09-30' }
		]);
		cleanup();
		open(
			{},
			{ address: { period: 'month', from: '2026-02-01', to: '2026-02-28', officeId: null } }
		);
		await ready();
		expect(rows()).toHaveLength(14);
		expect(rows().find((row) => row[2] === 'true')?.[0]).toBe('2026-02');
		expect(text('till-export-more')).toBe('Λιγότεροι μήνες');
		cleanup();
		const foreign = open(
			{},
			{ address: { period: 'month', from: '2026-10-01', to: '2026-10-31', officeId: OTHER } }
		);
		await ready();
		expect(
			foreign.calls.filter((call) => call.search.officeId !== undefined).map((call) => call.path)
		).toEqual([]);
	});

	it('🔴 D-W64-96: «‹» goes back the step it came from (137, or the line of 75); opened directly (an email’s link), to 137 in place', async () => {
		const back = vi.spyOn(history, 'go').mockImplementation(() => undefined);
		(page as { state: App.PageState }).state = { tillExport: { depth: 1 } };
		open();
		await ready();
		expect(screen.getByTestId('till-export-back')).toHaveAttribute('href', '/doctor/till-reports');
		expect(screen.getByTestId('till-export-back')).toHaveAccessibleName('Πίσω στις αναφορές');
		await fireEvent.click(screen.getByTestId('till-export-back'));
		expect(back).toHaveBeenCalledWith(-1);
		cleanup();
		(page as { state: App.PageState }).state = {};
		open();
		await ready();
		await fireEvent.click(screen.getByTestId('till-export-back'));
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till-reports', { replace: true });
	});
});

describe('🔴 D-W64-9B · the live check of 138 (card w64-w9b)', () => {
	it('🔴 D-W64-9B (w64-w9b Ε1 · Ε2, `w9-g-138-confirm-402.png`, `w9-b-138-send-402.png`): the question counts what the row counts (receipts and invoices: «(147 αποδείξεις)» for 143 + 4); «Τι θα πάρει» names invoices and credit notes ONLY when there are some', async () => {
		open({ invoices: 4, credits: 0 });
		await ready();
		expect(rows()[1]?.[1]).toBe(
			'Οκτώβριος 2026 147 αποδείξεις · 9.310,00 € · Στάλθηκε στις 2 Νοεμβρίου'
		);
		expect(text('till-export-summary')).toBe(
			'143 αποδείξεις · 4 τιμολόγια · εισπράξεις 9.310,00 €'
		);
		await fireEvent.click(screen.getByTestId('till-export-send'));
		await screen.findByTestId('till-export-confirm');
		expect(text('till-export-confirm-lead')).toBe(
			`Το PDF «Οκτώβριος 2026» (147 αποδείξεις) πηγαίνει στο ${MASKED}.`
		);
		cleanup();
		open({ invoices: 0, credits: 0 }, { kind: 'payments' });
		await ready();
		expect(text('till-export-summary')).toBe('147 αποδείξεις · εισπράξεις 9.310,00 €');
	});
});
