import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { page } from '$app/state';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { Session } from '$shared/state/session';
import type { TillReportAddress } from '$modules/till/lib/reports';
import Harness from './reports.harness.svelte';

/*
 * 🔴 Wave 6.4 · screen 137 «Αναφορές» (card w64-w8; D-W64-81 … 89, U-324): the server stubbed at `fetch` (the contract's
 * envelope, `w64-b8` §2 / §8), made-up values only — names of nobody, ids tied to no doctor. The clock is the prototype's
 * day, Saturday 14 November 2026, 12:40 in Athens.
 */

const NOW = Date.parse('2026-11-14T10:40:00.000Z');
const A = '0199a0d0-0000-7000-8000-0000000000b1';
const B = '0199a0d0-0000-7000-8000-0000000000b2';
const OTHER = '0199a0d0-0000-7000-8000-0000000000ff';
const place = (officeId: string, title: string) => ({
	id: officeId,
	title,
	town: '115 26 Αθήνα',
	address: `${title}, 115 26 Αθήνα`
});
const ONE = [place(A, 'Κηφισιάς 120')];
const TWO = [...ONE, place(B, 'Πατησίων 45')];
const words = (text: string | null | undefined) => (text ?? '').replace(/\s+/gu, ' ').trim();

/** The days of November that took something (cents, receipts), as `docs.js` `NOV` draws them. */
const NOVEMBER: Record<string, [number, number]> = {
	'2026-11-02': [56000, 8],
	'2026-11-05': [60000, 8],
	'2026-11-13': [28000, 4],
	'2026-11-14': [34000, 7]
};
const ITEMS = [
	['Επίσκεψη', 30, 180000],
	['Επανέλεγχος', 20, 80000],
	['Triplex καρδιάς', 8, 64000],
	['Ηλεκτροκαρδιογράφημα', 16, 48000],
	['Holter ρυθμού', 2, 20000],
	['<b>Ιατρική βεβαίωση</b>', 5, 20000]
] as const;

type Server = {
	status?: number;
	empty?: boolean;
	appointments?: 'null' | 'both';
	offices?: { officeId: string; branchExists: boolean; activeSeriesCount: number }[];
	unbilled?: unknown[];
};
type Call = { path: string; search: Record<string, string> };

const ok = (data: unknown) => ({ status: 'success', message: '', data });

function days(from: string, to: string): string[] {
	const out: string[] = [];
	for (
		let at = Date.parse(`${from}T00:00:00Z`);
		at <= Date.parse(`${to}T00:00:00Z`);
		at += 86_400_000
	) {
		out.push(new Date(at).toISOString().slice(0, 10));
	}
	return out;
}

/** The summary of the period the page asks for (the server's shape; the money the days above). */
function summary(search: Record<string, string>, server: Server) {
	const month = search.groupBy === 'month';
	const all = days(search.from, search.to);
	const units = month ? [...new Set(all.map((day) => day.slice(0, 7)))] : all;
	const of = (unit: string) =>
		server.empty
			? [0, 0]
			: Object.entries(NOVEMBER)
					.filter(([day]) => day.startsWith(unit))
					.reduce((sum, [, [cents, count]]) => [sum[0] + cents, sum[1] + count], [0, 0]);
	const series = units.map((unit) => ({
		unit,
		documents: of(unit)[1],
		salesAmountInCents: of(unit)[0],
		creditsAmountInCents: 0
	}));
	const total = series.reduce((sum, row) => sum + row.salesAmountInCents, 0);
	const count = series.reduce((sum, row) => sum + row.documents, 0);
	return {
		from: search.from,
		to: search.to,
		groupBy: month ? 'month' : 'day',
		sales: { documents: count, receipts: count, invoices: 0, totalAmountInCents: total },
		credits: server.empty
			? { documents: 0, totalAmountInCents: 0 }
			: { documents: 1, totalAmountInCents: 6000 },
		series,
		paymentMethods: server.empty
			? []
			: [
					{ paymentMethod: 'pos', documents: 15, totalAmountInCents: 120000 },
					{ paymentMethod: 'cash', documents: 8, totalAmountInCents: 40000 },
					{ paymentMethod: 'iris-remote', documents: 2, totalAmountInCents: 10000 },
					{ paymentMethod: 'iris', documents: 2, totalAmountInCents: 8000 }
				],
		vat: server.empty
			? []
			: [
					{
						vatRate: 0,
						vatExemption: 7,
						exemptionLabel: 'Χωρίς ΦΠΑ - άρθρο 22 του Κώδικα ΦΠΑ',
						documents: 26,
						netAmountInCents: 158000,
						vatAmountInCents: 0,
						totalAmountInCents: 158000,
						itemDescriptions: ['Επίσκεψη']
					},
					{
						vatRate: 24,
						vatExemption: null,
						exemptionLabel: null,
						documents: 1,
						netAmountInCents: 16129,
						vatAmountInCents: 3871,
						totalAmountInCents: 20000,
						itemDescriptions: ['Ιατρική βεβαίωση']
					}
				],
		items: server.empty
			? []
			: ITEMS.map(([description, quantity, cents], index) => ({
					sourceErpItemId: `0199a0d0-0000-7000-8000-00000000010${index}`,
					description,
					documents: quantity,
					quantity,
					totalAmountInCents: cents
				})),
		offices: server.empty
			? []
			: [
					{ officeId: A, documents: 20, totalAmountInCents: 120000 },
					{ officeId: B, documents: 7, totalAmountInCents: 58000 }
				],
		appointments:
			server.appointments === 'null'
				? null
				: {
						withAppointment: { documents: 20, totalAmountInCents: 140000 },
						withoutAppointment: { documents: 7, totalAmountInCents: 38000 }
					},
		comparison: search.compareFrom
			? {
					from: search.compareFrom,
					to: search.compareTo,
					documents: 30,
					salesAmountInCents: 170000
				}
			: null
	};
}

const APPOINTMENT = {
	id: '0199a0d0-0000-7000-8000-000000000600',
	status: 'completed',
	startTime: '2026-11-14T07:00:00.000Z',
	bookedForType: 'SELF',
	finalTotalAmount: 60,
	patientSnapshot: { firstName: 'Σοφία', lastName: 'Ρήγα' },
	relativeSnapshot: null,
	serviceLines: [{ serviceTitleSnapshot: 'Επίσκεψη', isActive: true }]
};

function serve(server: Server) {
	const calls: Call[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string | URL | Request) => {
			const url = new URL(input instanceof Request ? input.url : String(input));
			const path = url.pathname.replace(/^\/api\/v1/u, '');
			const search = Object.fromEntries(url.searchParams);
			calls.push({ path, search });
			const reply = (status: number, body: unknown) =>
				new Response(JSON.stringify(body), { status });
			if (path === '/erp-financial-document/reports/summary') {
				if (server.status) return reply(server.status, { status: 'error' });
				return reply(200, ok(summary(search, server)));
			}
			if (path === '/doctor/activation/readiness') {
				return reply(
					200,
					ok({
						blockers: [],
						facts: {
							payments: {
								setupExists: true,
								offices: server.offices ?? [
									{ officeId: A, branchExists: true, activeSeriesCount: 2 }
								]
							}
						}
					})
				);
			}
			if (path === '/appointment/appointments') {
				return reply(
					200,
					ok({ items: server.unbilled ?? [APPOINTMENT], nextCursor: null, total: 0 })
				);
			}
			return reply(404, { status: 'error' });
		})
	);
	return calls;
}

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
		address?: TillReportAddress;
	} = {}
) {
	const calls = serve(server);
	const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 0 } } });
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
	render(Harness, { props: { client, session, standing, places, address } });
	return {
		calls,
		reads: () =>
			calls
				.filter((call) => call.path === '/erp-financial-document/reports/summary')
				.map((call) => call.search),
		appointments: () => calls.filter((call) => call.path === '/appointment/appointments')
	};
}

const main = () => screen.getByTestId('till-reports');
/** A breakdown's rows: each its name, its line and its amount. */
const meterRows = (testId: string) =>
	within(screen.getByTestId(testId))
		.getAllByRole('listitem')
		.map((row) =>
			['label', 'detail', 'amount'].map((slot) =>
				words(row.querySelector(`[data-slot="till-reports-row-${slot}"]`)?.textContent)
			)
		);
const shown = (view = 'report') => waitFor(() => expect(main()).toHaveAttribute('data-view', view));

beforeEach(() => {
	vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
	vi.mocked(goto).mockClear();
	(page as { state: App.PageState }).state = {};
});

afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.unstubAllGlobals();
	(page as { state: App.PageState }).state = {};
});

describe('🔴 D-W64-86 … 88 · the page (wave 6.4, card w64-w8, screen 137)', () => {
	it('🔴 D-W64-86 · D-W64-88 (`137-reports/shots/w-1440-full.png`): «Μήνας» by default — the label, «Εισπράξεις» with its line and comparison, the chart by day, the best day, the breakdowns, «Εκτύπωση»; ONE read with the month and October’s 1–14', async () => {
		const { reads } = open();
		await shown();
		expect(screen.getByTestId('till-reports-title')).toHaveTextContent('Αναφορές');
		expect(main()).toHaveAttribute('data-period', 'month');
		expect(
			within(main())
				.getAllByRole('radio')
				.map((chip) => [chip.textContent?.trim(), chip.getAttribute('aria-checked')])
		).toEqual([
			['Σήμερα', 'false'],
			['Εβδομάδα', 'false'],
			['Μήνας', 'true'],
			['Μήνα-μήνα', 'false'],
			['Έτος', 'false'],
			['Από-έως', 'false']
		]);
		expect(screen.getByTestId('till-reports-label')).toHaveTextContent(
			'Αυτός ο μήνας · Νοέμβριος 2026'
		);
		expect(words(screen.getByTestId('till-reports-total-amount').textContent)).toBe('1.780,00 €');
		expect(words(screen.getByTestId('till-reports-total-line').textContent)).toBe(
			// Rewritten by w64-w8b Ε4: the minus sign (U+2212), never the hyphen.
			'27 αποδείξεις · 1 πιστωτικό −60,00 € · καθαρά 1.720,00 €'
		);
		expect(words(screen.getByTestId('till-reports-compare').textContent)).toBe(
			'+5 % σε σχέση με 1–14 Οκτωβρίου (1.700,00 €)'
		);
		expect(reads()).toEqual([
			{
				from: '2026-11-01',
				to: '2026-11-30',
				groupBy: 'day',
				compareFrom: '2026-10-01',
				compareTo: '2026-10-14'
			}
		]);
		const card = screen.getByTestId('till-reports-chart-card');
		expect(within(card).getByRole('heading', { level: 2 })).toHaveTextContent('Ανά ημέρα');
		expect(within(card).getByRole('group')).toHaveAccessibleName('Εισπράξεις ανά ημέρα');
		// A bar per day up to today (after it a word without a bar), today's with its figure.
		expect(within(card).getAllByTestId('till-reports-bar')).toHaveLength(14);
		expect(words(within(card).getByTestId('till-reports-bar-cap').textContent)).toBe('340 €');
		expect(words(screen.getByTestId('till-reports-best').textContent)).toBe(
			'Η καλύτερη ημέρα: Πέμπτη 5 Νοεμβρίου · 600,00 €'
		);
		expect(meterRows('till-reports-ways')).toEqual([
			['Κάρτα', '15 αποδείξεις', '1.200,00 €'],
			['Μετρητά', '8 αποδείξεις', '400,00 €'],
			['IRIS', '4 αποδείξεις', '180,00 €']
		]);
		const vat = within(screen.getByTestId('till-reports-vat')).getAllByRole('listitem');
		expect(vat).toHaveLength(2);
		for (const [row, pieces] of [
			[vat[0], ['Απαλλαγή ΦΠΑ', 'Άρθρο 22 · ιατρικές υπηρεσίες', 'Καθαρό 1.580,00 € · ΦΠΑ 0,00 €']],
			[vat[1], ['ΦΠΑ 24 %', 'Ιατρική βεβαίωση', 'Καθαρό 161,29 € · ΦΠΑ 38,71 €', '200,00 €']]
		] as const) {
			for (const piece of pieces) expect(words(row.textContent)).toContain(piece);
		}
		expect(screen.getByTestId('till-reports-vat')).toHaveTextContent(
			'Τα πιστωτικά μετρούν χωριστά, όπως στα βιβλία.'
		);
		expect(meterRows('till-reports-items')).toHaveLength(4);
		expect(screen.getByTestId('till-reports-items-all')).toHaveTextContent('Όλα τα είδη (6)');
		expect(screen.getByTestId('till-reports-print')).toHaveTextContent('Εκτύπωση');
		// Rewritten by D-W64-88 · D-W64-96 (card w64-w9, «ο φρουρός «όχι πριν από την 138» ξαναγράφεται με απόφαση»): «Εξαγωγή για
		// τον λογιστή» is here with 138, before «Εκτύπωση» (`docs.js` `.z-rfoot`); one office: no «Ιατρείο», no «Ιατρεία».
		expect(screen.getByTestId('till-reports-export')).toHaveTextContent('Εξαγωγή για τον λογιστή');
		expect(screen.queryByTestId('till-reports-office')).toBeNull();
		expect(screen.queryByTestId('till-reports-offices')).toBeNull();
	});

	it('🔴 D-W64-87: «Σήμερα» — no chart, the same weekday a week before, «›» off; «‹» Χθες; «Έτος» by month, «Φέτος · 2026», the year before up to today', async () => {
		const { reads } = open();
		await shown();
		const user = userEvent.setup();
		await user.click(screen.getByTestId('till-reports-period-today'));
		await shown();
		expect(screen.getByTestId('till-reports-label')).toHaveTextContent(
			'Σήμερα · Σάββατο 14 Νοεμβρίου'
		);
		expect(screen.queryByTestId('till-reports-chart-card')).toBeNull();
		expect(screen.getByTestId('till-reports-next')).toBeDisabled();
		expect(words(screen.getByTestId('till-reports-compare').textContent)).toBe(
			'−80 % σε σχέση με το προηγούμενο Σάββατο (1.700,00 €)'
		);
		await user.click(screen.getByTestId('till-reports-prev'));
		await shown();
		expect(screen.getByTestId('till-reports-label')).toHaveTextContent(
			'Χθες · Παρασκευή 13 Νοεμβρίου'
		);
		expect(screen.getByTestId('till-reports-next')).toBeEnabled();
		await user.click(screen.getByTestId('till-reports-period-year'));
		await shown();
		expect(screen.getByTestId('till-reports-label')).toHaveTextContent('Φέτος · 2026');
		expect(
			within(screen.getByTestId('till-reports-chart-card')).getByRole('heading')
		).toHaveTextContent('Ανά μήνα');
		expect(reads().slice(1)).toEqual([
			{
				from: '2026-11-14',
				to: '2026-11-14',
				groupBy: 'day',
				compareFrom: '2026-11-07',
				compareTo: '2026-11-07'
			},
			{
				from: '2026-11-13',
				to: '2026-11-13',
				groupBy: 'day',
				compareFrom: '2026-11-06',
				compareTo: '2026-11-06'
			},
			{
				from: '2026-01-01',
				to: '2026-12-31',
				groupBy: 'month',
				compareFrom: '2025-01-01',
				compareTo: '2025-11-14'
			}
		]);
	});

	it('🔴 D-W64-88 · U-128: the keyboard reaches each bar — its focus shows «{ποσό}» over «{ημέρα} · {ν} αποδείξεις», each bar says it to assistive tech; «Ως πίνακας» says it in rows', async () => {
		open();
		await shown();
		const bars = screen.getAllByTestId('till-reports-bar');
		const fifth = bars.find((bar) => bar.dataset.key === '2026-11-05') as HTMLElement;
		expect(fifth).toHaveAttribute('role', 'button');
		expect(fifth).toHaveAttribute('tabindex', '0');
		expect(words(fifth.getAttribute('aria-label'))).toBe(
			'Πέμπτη 5 Νοεμβρίου · 8 αποδείξεις: 600,00 €'
		);
		fifth.focus();
		await fireEvent.focus(fifth);
		const tip = await screen.findByTestId('till-reports-tip');
		expect(words(within(tip).getByTestId('till-reports-tip-value').textContent)).toBe('600,00 €');
		expect(within(tip).getByTestId('till-reports-tip-line')).toHaveTextContent(
			'Πέμπτη 5 Νοεμβρίου · 8 αποδείξεις'
		);
		await fireEvent.blur(fifth);
		expect(screen.queryByTestId('till-reports-tip')).toBeNull();
		await fireEvent.keyDown(fifth, { key: 'Enter' });
		expect(screen.getByTestId('till-reports-tip')).toBeInTheDocument();
		// The focus is ringed in the words' colour (`ring`, never the light blue).
		expect(fifth.getAttribute('class')).toContain('focus-visible:stroke-ring');
		await userEvent.setup().click(screen.getByTestId('till-reports-table-toggle'));
		expect(screen.getByTestId('till-reports-table-toggle')).toHaveTextContent('Ως γράφημα');
		const rows = within(screen.getByTestId('till-reports-table')).getAllByTestId(
			'till-reports-table-row'
		);
		expect(rows).toHaveLength(14);
		for (const piece of ['Πέμπτη 5 Νοεμβρίου', '8 αποδείξεις', '600,00 €']) {
			expect(words(rows[4].textContent)).toContain(piece);
		}
		expect(screen.queryByTestId('till-reports-chart')).toBeNull();
	});

	it('🔴 D-W64-88: «Όλα τα είδη (6)» / «Λιγότερα»; U-65.6: a name with markup stays words', async () => {
		open();
		await shown();
		const user = userEvent.setup();
		await user.click(screen.getByTestId('till-reports-items-all'));
		const items = within(screen.getByTestId('till-reports-items')).getAllByRole('listitem');
		expect(items).toHaveLength(6);
		expect(items[5]).toHaveTextContent('<b>Ιατρική βεβαίωση</b>');
		expect(items[5].querySelector('b')).toBeNull();
		expect(screen.getByTestId('till-reports-items-all')).toHaveTextContent('Λιγότερα');
		await user.click(screen.getByTestId('till-reports-items-all'));
		expect(within(screen.getByTestId('till-reports-items')).getAllByRole('listitem')).toHaveLength(
			4
		);
	});

	it('🔴 D-W64-87: «Από-έως» — «Αλλαγή» opens its window; «έως» before «από» says so and stays; «Εφαρμογή» asks its days (no comparison)', async () => {
		const { reads } = open();
		await shown();
		const user = userEvent.setup();
		await user.click(screen.getByTestId('till-reports-period-range'));
		await shown();
		expect(screen.getByTestId('till-reports-label')).toHaveTextContent('1–14 Νοεμβρίου');
		expect(screen.queryByTestId('till-reports-prev')).toBeNull();
		await user.click(screen.getByTestId('till-reports-change'));
		const sheet = await screen.findByTestId('till-reports-range');
		expect(within(sheet).getByTestId('till-reports-range-lead')).toHaveTextContent(
			'Ποιες ημέρες να δείξει η αναφορά.'
		);
		expect(sheet).toHaveTextContent('Οποιοδήποτε διάστημα έως σήμερα, και πάνω από τρεις μήνες.');
		const [from, to] = within(sheet).getAllByLabelText(/^(Από|Έως)$/u) as HTMLInputElement[];
		await fireEvent.input(from, { target: { value: '2026-11-13' } });
		await fireEvent.input(to, { target: { value: '2026-11-12' } });
		await user.click(within(sheet).getByTestId('till-reports-range-apply'));
		expect(sheet).toHaveTextContent('Η ημερομηνία «έως» είναι πριν από την «από».');
		await fireEvent.input(from, { target: { value: '2026-11-12' } });
		await fireEvent.input(to, { target: { value: '2026-11-13' } });
		await user.click(within(sheet).getByTestId('till-reports-range-apply'));
		await waitFor(() =>
			expect(screen.getByTestId('till-reports-label')).toHaveTextContent('12–13 Νοεμβρίου')
		);
		await shown();
		expect(screen.getByTestId('till-reports-label')).toHaveTextContent('12–13 Νοεμβρίου');
		expect(reads().at(-1)).toEqual({ from: '2026-11-12', to: '2026-11-13', groupBy: 'day' });
		expect(screen.queryByTestId('till-reports-compare')).toBeNull();
	});

	it('🔴 D-W64-87: «Μήνα-μήνα» — Ιούλιος – Νοέμβριος by month; «Αλλαγή» picks from month to month, «έως» before «από» says so', async () => {
		const { reads } = open();
		await shown();
		const user = userEvent.setup();
		await user.click(screen.getByTestId('till-reports-period-months'));
		await shown();
		expect(screen.getByTestId('till-reports-label')).toHaveTextContent('Ιούλιος – Νοέμβριος 2026');
		expect(words(screen.getByTestId('till-reports-compare').textContent)).toContain(
			'σε σχέση με Ιούλιο – 14 Νοεμβρίου 2025'
		);
		await user.click(screen.getByTestId('till-reports-change'));
		const sheet = await screen.findByTestId('till-reports-months');
		expect(sheet).toHaveTextContent('Από ποιον μήνα έως ποιον.');
		await user.selectOptions(within(sheet).getByTestId('till-reports-months-from'), '2026-10');
		await user.selectOptions(within(sheet).getByTestId('till-reports-months-to'), '2026-09');
		await user.click(within(sheet).getByTestId('till-reports-months-apply'));
		expect(sheet).toHaveTextContent('Ο μήνας «έως» είναι πριν από τον μήνα «από».');
		await user.selectOptions(within(sheet).getByTestId('till-reports-months-to'), '2026-11');
		await user.click(within(sheet).getByTestId('till-reports-months-apply'));
		await shown();
		expect(screen.getByTestId('till-reports-label')).toHaveTextContent(
			'Οκτώβριος – Νοέμβριος 2026'
		);
		expect(reads().at(-1)).toEqual({
			from: '2026-10-01',
			to: '2026-11-30',
			groupBy: 'month',
			compareFrom: '2025-10-01',
			compareTo: '2025-11-14'
		});
	});
});

describe('🔴 D-W64-88 · the states (card w64-w8)', () => {
	it('🔴 D-W64-88: «Δεν φορτώθηκαν οι αναφορές» — never «0,00 €»; «Δοκιμάστε ξανά» asks again', async () => {
		const { reads } = open({ status: 500 });
		await shown('failed');
		const error = screen.getByTestId('till-reports-error');
		expect(error).toHaveTextContent('Δεν φορτώθηκαν οι αναφορές');
		expect(error).toHaveTextContent(
			'Δεν δείχνουμε ποσά που δεν ξέρουμε. Ελέγξτε τη σύνδεση και δοκιμάστε ξανά.'
		);
		expect(main().textContent).not.toMatch(/€/u);
		const before = reads().length;
		await userEvent.setup().click(screen.getByTestId('till-reports-retry'));
		await waitFor(() => expect(reads().length).toBeGreaterThan(before));
	});

	it('🔴 D-W64-88: «Καμία είσπραξη» — «Δεν κόπηκε καμία απόδειξη: Νοέμβριος 2026.»; the wait has no amount', async () => {
		open({ empty: true });
		expect(main()).toHaveAttribute('data-view', 'loading');
		expect(screen.getByTestId('till-reports-loading')).toBeInTheDocument();
		expect(main().textContent).not.toMatch(/€/u);
		await shown('empty');
		expect(screen.getByTestId('till-reports-empty')).toHaveTextContent('Καμία είσπραξη');
		expect(screen.getByTestId('till-reports-empty')).toHaveTextContent(
			'Δεν κόπηκε καμία απόδειξη: Νοέμβριος 2026.'
		);
		expect(screen.queryByTestId('till-reports-print')).toBeNull();
	});
});

describe('🔴 D-W64-89 · the three kinds (U-324, card w64-w8)', () => {
	// 🔴 D-W64-89 (table): Β the till alone — everything but «Από ραντεβού» (the server answers none), no appointment read;
	// Γ both — «Από ραντεβού» with 96's «Ραντεβού χωρίς απόδειξη: {ν}» on this month; Δ the till ended — the note on top,
	// everything to read and print, never «Ραντεβού χωρίς απόδειξη» nor its read. (Α has no «Ταμείο»: the frame's guard.)
	it.each([
		['Β', 'payments', 'ACTIVE', 'null', false, false, false],
		['Γ', 'doctor', 'ACTIVE', 'both', true, true, false],
		['Δ', 'payments', 'EXPIRED', 'null', false, false, true]
	] as const)(
		'🔴 D-W64-89 (table) · %s %s %s',
		async (_name, kind, till, appointments, fromAppointments, unbilled, note) => {
			const read = open({ appointments }, { kind, till });
			await shown();
			expect(screen.queryByTestId('till-reports-appointments') !== null).toBe(fromAppointments);
			if (unbilled) {
				const link = await screen.findByTestId('till-reports-unbilled');
				expect(link).toHaveTextContent('Ραντεβού χωρίς απόδειξη: 1');
				expect(link).toHaveAttribute('href', '/doctor/till#till-home-unbilled-title');
				expect(read.appointments()[0].search.officeId).toBe(A);
			} else {
				expect(screen.queryByTestId('till-reports-unbilled')).toBeNull();
				expect(read.appointments()).toEqual([]);
			}
			expect(screen.queryByTestId('till-reports-expired') !== null).toBe(note);
			if (note) {
				expect(screen.getByTestId('till-reports-expired')).toHaveTextContent(
					'Βλέπετε και εκτυπώνετε τις αναφορές σας. Νέες αποδείξεις κόβονται μετά την ανανέωση.'
				);
			}
			expect(screen.getByTestId('till-reports-print')).toBeInTheDocument();
		}
	);

	it('🔴 D-W64-88 · D-W64-89: Δ with the server’s appointments still never shows «Ραντεβού χωρίς απόδειξη»; Γ on another month neither', async () => {
		const read = open({ appointments: 'both' }, { kind: 'doctor', till: 'EXPIRED' });
		await shown();
		expect(screen.getByTestId('till-reports-appointments')).toBeInTheDocument();
		expect(screen.queryByTestId('till-reports-unbilled')).toBeNull();
		expect(read.appointments()).toEqual([]);
		cleanup();
		const old = open(
			{},
			{ address: { period: 'month', from: '2026-10-01', to: '2026-10-31', officeId: null } }
		);
		await shown();
		expect(screen.getByTestId('till-reports-appointments')).toBeInTheDocument();
		expect(screen.queryByTestId('till-reports-unbilled')).toBeNull();
		expect(old.appointments()).toEqual([]);
	});
});

describe('🔴 D-W64-86 · D-W64-88 · the address, the offices, the way back and the print (card w64-w8)', () => {
	it('🔴 D-W64-86 · D-W64-8A: the weekly summary’s week opens as it is — «2–8 Νοεμβρίου», the week before compared', async () => {
		const { reads } = open(
			{},
			{ address: { period: 'week', from: '2026-11-02', to: '2026-11-08', officeId: null } }
		);
		await shown();
		expect(main()).toHaveAttribute('data-period', 'week');
		expect(screen.getByTestId('till-reports-label')).toHaveTextContent('2–8 Νοεμβρίου');
		expect(reads()).toEqual([
			{
				from: '2026-11-02',
				to: '2026-11-08',
				groupBy: 'day',
				compareFrom: '2026-10-26',
				compareTo: '2026-11-01'
			}
		]);
		// Rewritten by D-W64-87 «Διόρθωση 16/12» (w64-w8b Ε1): the week's days after a comma, ONE parenthesis — the amount's.
		expect(words(screen.getByTestId('till-reports-compare').textContent)).toMatch(
			/^−32 % σε σχέση με την προηγούμενη εβδομάδα, 26 Οκτωβρίου – 1 Νοεμβρίου \(1\.700,00 €\)$/u
		);
	});

	it('🔴 D-W64-88: two offices — «Ιατρείο» («Όλα τα ιατρεία») and «Ιατρεία»; one chosen reads that office alone, «Ιατρεία» gone; 130’s office opens chosen', async () => {
		const offices = [
			{ officeId: A, branchExists: true, activeSeriesCount: 2 },
			{ officeId: B, branchExists: true, activeSeriesCount: 2 }
		];
		const { reads } = open({ offices }, { places: TWO });
		await shown();
		// Rewritten by w64-w8b Ε5 (`137-reports/shots/m-office-o2.png`; before: a chip «Όλα τα ιατρεία ⌄»): the web's labelled
		// field of a choice — «Ιατρείο» over the office, the whole width, no glyph; the same window.
		const chip = await screen.findByTestId('till-reports-office');
		expect(chip).toHaveAttribute('data-slot', 'choice-picker');
		expect(chip).toHaveClass('w-full', 'border-input', 'rounded-md');
		expect(chip.querySelector('.bg-chip')).toBeNull();
		expect(words(chip.textContent)).toBe('Ιατρείο Όλα τα ιατρεία');
		expect(meterRows('till-reports-offices')).toEqual([
			['Κηφισιάς 120', '20 αποδείξεις', '1.200,00 €'],
			['Πατησίων 45', '7 αποδείξεις', '580,00 €']
		]);
		const user = userEvent.setup();
		await user.click(chip);
		const dialog = await screen.findByTestId('till-reports-office-dialog');
		expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent('Ιατρείο');
		expect(
			within(screen.getByTestId('till-reports-office-dialog-rows'))
				.getAllByRole('radio')
				.map((row) => words(row.textContent))
		).toEqual(['Όλα τα ιατρεία', 'Κηφισιάς 120 115 26 Αθήνα', 'Πατησίων 45 115 26 Αθήνα']);
		await user.click(within(dialog).getByText('Πατησίων 45'));
		await shown();
		expect(reads().at(-1)?.officeId).toBe(B);
		expect(words(screen.getByTestId('till-reports-office').textContent)).toBe(
			'Ιατρείο Πατησίων 45'
		);
		expect(screen.queryByTestId('till-reports-offices')).toBeNull();
		cleanup();
		const chosen = open(
			{ offices },
			{ places: TWO, address: { period: 'month', from: null, to: null, officeId: A } }
		);
		await shown();
		expect(chosen.reads()).toHaveLength(1);
		expect(chosen.reads()[0].officeId).toBe(A);
	});

	it('🔴 D-W64-86 · U-65.6 (negative): an office of the address that is not the doctor’s is never asked — every office', async () => {
		const { reads } = open(
			{},
			{ address: { period: 'month', from: null, to: null, officeId: OTHER } }
		);
		await shown();
		expect(reads()).toHaveLength(1);
		expect(reads()[0].officeId).toBeUndefined();
	});

	it('🔴 D-W64-86: «‹» goes back the step it came from (96, or 96’s «Παραστατικά»); opened directly (the email), to 96 in place', async () => {
		const go = vi.spyOn(history, 'go').mockImplementation(() => {});
		(page as { state: App.PageState }).state = { tillReports: { depth: 1 } };
		open();
		const back = await screen.findByTestId('till-reports-back');
		expect(back).toHaveAttribute('href', '/doctor/till');
		expect(back).toHaveAccessibleName('Πίσω στο ταμείο');
		await fireEvent.click(back);
		expect(go).toHaveBeenCalledWith(-1);
		cleanup();
		(page as { state: App.PageState }).state = {};
		open();
		await fireEvent.click(await screen.findByTestId('till-reports-back'));
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replace: true });
		go.mockRestore();
	});

	it('🔴 D-W64-88 · D-W62-E9: «Εκτύπωση» is the browser’s print; the paper is the report’s sheet in the body alone — the total, the table (no chart), every breakdown, no button', async () => {
		const print = vi.fn();
		vi.stubGlobal('print', print);
		open();
		await shown();
		const sheet = document.body.querySelector<HTMLElement>(':scope > [data-print-sheet]');
		expect(sheet).not.toBeNull();
		expect(sheet).toHaveAttribute('data-testid', 'till-reports-print-sheet');
		expect(sheet?.className).toContain('hidden');
		expect(sheet?.className).toContain('print:block');
		const paper = within(sheet as HTMLElement);
		expect(paper.getByTestId('till-reports-print-period')).toHaveTextContent(
			'Αυτός ο μήνας · Νοέμβριος 2026'
		);
		expect(paper.getByTestId('till-reports-print-table').querySelectorAll('li')).toHaveLength(14);
		expect(paper.getByTestId('till-reports-print-items').querySelectorAll('li')).toHaveLength(6);
		expect(sheet?.querySelector('svg, button, a')).toBeNull();
		await userEvent.setup().click(screen.getByTestId('till-reports-print'));
		expect(print).toHaveBeenCalledTimes(1);
	});

	it('🔴 D-W64-88 · D-W64-96 (card w64-w9, `docs.js` `.z-rfoot`): «Εξαγωγή για τον λογιστή» before «Εκτύπωση» opens 138 one step on (`tillExport`: its «‹» comes back) — on the month 137 shows, else on the previous whole month; the office 137 keeps', async () => {
		const offices = [
			{ officeId: A, branchExists: true, activeSeriesCount: 2 },
			{ officeId: B, branchExists: true, activeSeriesCount: 2 }
		];
		open(
			{ offices },
			{ places: TWO, address: { period: 'month', from: null, to: null, officeId: B } }
		);
		await shown();
		const link = screen.getByTestId('till-reports-export');
		expect(
			[...(link.parentElement?.children ?? [])].map((entry) => entry.getAttribute('data-testid'))
		).toEqual(['till-reports-export', 'till-reports-print']);
		const november = `/doctor/till-export?period=month&from=2026-11-01&to=2026-11-30&officeId=${B}`;
		expect(link).toHaveAttribute('href', november);
		await fireEvent.click(link);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(november, {
			state: { tillExport: { depth: 1 } },
			persistState: true
		});
		await fireEvent.click(screen.getByTestId('till-reports-prev'));
		await shown();
		expect(screen.getByTestId('till-reports-export')).toHaveAttribute(
			'href',
			`/doctor/till-export?period=month&from=2026-10-01&to=2026-10-31&officeId=${B}`
		);
		await fireEvent.click(screen.getByTestId('till-reports-period-week'));
		await shown();
		expect(screen.getByTestId('till-reports-export')).toHaveAttribute(
			'href',
			`/doctor/till-export?period=month&from=2026-10-01&to=2026-10-31&officeId=${B}`
		);
		await fireEvent.click(screen.getByTestId('till-reports-period-year'));
		await shown();
		await fireEvent.click(screen.getByTestId('till-reports-prev'));
		await shown();
		// Another period than a month: the previous whole month, whatever the year shown.
		expect(screen.getByTestId('till-reports-export')).toHaveAttribute(
			'href',
			`/doctor/till-export?period=month&from=2026-10-01&to=2026-10-31&officeId=${B}`
		);
	});
});
