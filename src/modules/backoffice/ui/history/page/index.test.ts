import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { page as appPage } from '$app/state';
import { resetServerClock } from '$shared/lib/server-clock';
import type { StaffRole } from '$shared/state/session';
import { forgetStaffSession } from '$modules/backoffice/api/client';
import {
	SAMPLE_HISTORY_DOCTOR_ID,
	SAMPLE_HISTORY_NOW,
	sampleHistoryEntries,
	sampleHistoryEntry,
	sampleHistoryId
} from '$modules/backoffice/api/history/history.sample';
import { readBackofficeHistoryAddress } from '$modules/backoffice/lib/paths';
import Harness from './history.harness.svelte';

/*
 * Wave 7.1 · screen 143 «Ιστορικό»: the page with the server stubbed at `fetch` (the module's precedent), «now» the
 * prototype's Saturday 26 December 2026, 15:00 Athens. Made-up people and ids only.
 */

type Answer = { status?: number; data?: unknown };
let answer: (url: URL) => Answer;
let asked: URL[] = [];
let observed: { callback: IntersectionObserverCallback; node: Element }[] = [];

const listAnswer = (items: unknown[], nextCursor: string | null = null): Answer => ({
	data: { items, nextCursor }
});
const history = () => asked.filter((url) => url.pathname.includes('/staff-history'));

function addressOf(path: string) {
	const url = new URL(path, 'https://edoctor.test');
	const address = readBackofficeHistoryAddress(
		url.pathname.replace(/^\/backoffice\/history\/?/u, ''),
		url.searchParams
	);
	if (!address) throw new Error(`no such address: ${path}`);
	return address;
}

function open(path = '/backoffice/history', role: StaffRole = 'ADMIN', locale: 'el' | 'en' = 'el') {
	const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
	const view = render(Harness, { props: { client, address: addressOf(path), role, locale } });
	return { client, go: (next: string) => view.rerender({ address: addressOf(next) }) };
}

const wideScreen = (matches: boolean) =>
	vi.stubGlobal(
		'matchMedia',
		vi.fn(() => ({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
	);
const settled = (view: string) =>
	waitFor(() => expect(screen.getByTestId('history')).toHaveAttribute('data-view', view));
const rows = () => screen.getAllByTestId('history-row');

beforeEach(() => {
	vi.useFakeTimers({ shouldAdvanceTime: true, now: SAMPLE_HISTORY_NOW });
	resetServerClock();
	forgetStaffSession();
	appPage.state = {};
	wideScreen(false);
	asked = [];
	observed = [];
	answer = () => listAnswer(sampleHistoryEntries());
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string) => {
			const url = new URL(String(input));
			asked.push(url);
			const { status = 200, data = {} } = url.pathname.includes('/staff-history')
				? answer(url)
				: {};
			return new Response(JSON.stringify({ status: 'success', data }), { status });
		})
	);
	vi.stubGlobal(
		'IntersectionObserver',
		class {
			constructor(private callback: IntersectionObserverCallback) {}
			observe(node: Element) {
				observed.push({ callback: this.callback, node });
			}
			disconnect() {}
		}
	);
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('screen 143 «Ιστορικό», the list', () => {
	it('the days with their lines, each a link read whole: what, about whom, by whom and when', async () => {
		open();
		await settled('ready');
		expect(screen.getAllByTestId('history-day').map((day) => day.dataset.day)).toEqual([
			'2026-12-26',
			'2026-12-25',
			'2026-12-23'
		]);
		expect(rows()).toHaveLength(5);
		expect(rows()[0]).toHaveAccessibleName(
			/Ανανέωση και των δύο αδειών\s*Δρ Νίκος Αλεξίου\s*Μαρία Κωστή · 14:32/u
		);
		expect(rows()[0]).toHaveAttribute('href', `/backoffice/history/${sampleHistoryId(1)}`);
	});

	it('a kind is an address, and the lines keep what was chosen; the read asks for that kind alone', async () => {
		const { go } = open();
		await settled('ready');
		await fireEvent.click(screen.getByTestId('history-kind-LICENSE'));
		expect(goto).toHaveBeenLastCalledWith('/backoffice/history?kind=license', {
			replace: true,
			reset: false
		});
		await go('/backoffice/history?kind=license');
		await waitFor(() => expect(history().at(-1)?.searchParams.get('kind')).toBe('LICENSE'));
		await settled('ready');
		expect(rows()[0]).toHaveAttribute(
			'href',
			`/backoffice/history/${sampleHistoryId(1)}?kind=license`
		);
	});

	it('the search goes to the address once the typing rests, and an address that changes brings its words back', async () => {
		const { go } = open();
		await settled('ready');
		const field = screen.getByTestId('history-search');
		await fireEvent.input(field, { target: { value: 'Αλ' } });
		await fireEvent.input(field, { target: { value: 'Αλεξίου ' } });
		expect(goto).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(350);
		expect(goto).toHaveBeenCalledTimes(1);
		expect(decodeURIComponent(String(vi.mocked(goto).mock.lastCall?.[0]))).toBe(
			'/backoffice/history?q=Αλεξίου'
		);
		await go('/backoffice/history?q=Αλεξίου');
		await waitFor(() => expect(history().at(-1)?.searchParams.get('q')).toBe('Αλεξίου'));
		await go('/backoffice/history');
		await waitFor(() => expect(screen.getByTestId('history-search')).toHaveValue(''));
	});

	it('nothing yet, nothing found (with the way back to everything), and a failure asked again', async () => {
		answer = () => listAnswer([]);
		const { go } = open();
		await settled('empty');
		expect(screen.queryByTestId('history-search')).not.toBeInTheDocument();
		await go('/backoffice/history?q=xyz');
		await settled('none');
		await fireEvent.click(screen.getByTestId('history-none-clear'));
		expect(goto).toHaveBeenLastCalledWith('/backoffice/history', { replace: true, reset: false });

		answer = () => ({ status: 500 });
		await go('/backoffice/history?kind=team');
		await vi.advanceTimersByTimeAsync(1500);
		await settled('failed');
		answer = () => listAnswer(sampleHistoryEntries());
		await fireEvent.click(screen.getByRole('button', { name: 'Δοκιμάστε ξανά' }));
		await settled('ready');
	});

	it('the older lines come as the end nears the screen; a page that fails keeps the lines and may be asked again', async () => {
		let failing = true;
		answer = (url) => {
			if (!url.searchParams.get('cursor')) return listAnswer([sampleHistoryEntry(1)], 'next');
			return failing ? { status: 500 } : listAnswer([sampleHistoryEntry(2)]);
		};
		open();
		await settled('ready');
		const near = observed.at(-1);
		near?.callback(
			[{ isIntersecting: true } as IntersectionObserverEntry],
			{} as IntersectionObserver
		);
		await vi.advanceTimersByTimeAsync(1500);
		await screen.findByTestId('history-more-failed');
		expect(rows()).toHaveLength(1);
		failing = false;
		await fireEvent.click(screen.getByTestId('history-more-retry'));
		await waitFor(() => expect(rows()).toHaveLength(2));
		expect(screen.queryByTestId('history-more')).not.toBeInTheDocument();
	});
});

describe('screen 143, one action', () => {
	it('beside the list from 950: its line marked, who, when, before and after, why, and the way to the doctor', async () => {
		wideScreen(true);
		const { go } = open();
		await settled('ready');
		await go(`/backoffice/history/${sampleHistoryId(1)}`);
		expect(rows()[0]).toHaveAttribute('aria-current', 'page');
		const entry = screen.getByTestId('history-entry');
		expect(within(entry).getByRole('heading', { level: 1 })).toHaveTextContent(
			'Ανανέωση και των δύο αδειών'
		);
		expect(screen.getByTestId('history-entry-who')).toHaveTextContent('Μαρία Κωστή, Back office');
		expect(screen.getByTestId('history-entry-when')).toHaveTextContent('Σήμερα, 14:32');
		expect(within(entry).getByRole('row', { name: /Marketplace, λήξη/u })).toHaveTextContent(
			/10\/1\/2027\s*10\/1\/2028/u
		);
		expect(screen.getByTestId('history-entry-why')).toHaveTextContent(
			'Πλήρωσε με κατάθεση στην τράπεζα.'
		);
		expect(screen.getByRole('link', { name: 'Άνοιγμα γιατρού' })).toHaveAttribute(
			'href',
			`/backoffice/doctors/${SAMPLE_HISTORY_DOCTOR_ID}`
		);
		// The line of the list is the action: opened from it, nothing is read twice.
		expect(history()).toHaveLength(1);
	});

	it('opened alone (a link, a reload) it does not wait for the list: both are asked at once, each one time', async () => {
		answer = (url) =>
			url.pathname.endsWith('/staff-history')
				? listAnswer(sampleHistoryEntries())
				: { data: sampleHistoryEntry(1) };
		open(`/backoffice/history/${sampleHistoryId(1)}`);
		await settled('ready');
		expect(screen.getByTestId('history-entry')).toHaveAttribute('data-state', 'ready');
		expect(
			history()
				.map((url) => url.pathname.replace('/api/v1/staff-history', ''))
				.sort()
		).toEqual(['', `/${sampleHistoryId(1)}`]);
	});

	it('a line opens beside the list in place from 950, one step on below it', async () => {
		wideScreen(true);
		const first = open();
		await settled('ready');
		expect(screen.getByTestId('history-choose')).toBeInTheDocument();
		await fireEvent.click(rows()[1]);
		expect(goto).toHaveBeenLastCalledWith(`/backoffice/history/${sampleHistoryId(2)}`, {
			reset: false
		});
		await first.go(`/backoffice/history/${sampleHistoryId(2)}`);
		await waitFor(() =>
			expect(screen.getByTestId('history-entry')).toHaveTextContent('Ανάκληση άδειας Marketplace')
		);
	});

	it('below 950 a line is one step on, so «‹» comes back to the same list', async () => {
		open('/backoffice/history?kind=license');
		await settled('ready');
		await fireEvent.click(rows()[0]);
		expect(goto).toHaveBeenLastCalledWith(
			`/backoffice/history/${sampleHistoryId(1)}?kind=license`,
			{ state: { backofficeHistory: { depth: 1 } }, persistState: true }
		);
	});

	it('an action the list does not hold is read by its id; a wrong one says so, an outage may be asked again', async () => {
		answer = (url) =>
			url.pathname.endsWith(sampleHistoryId(9))
				? { data: sampleHistoryEntry(9, { reason: null, changes: [] }) }
				: listAnswer(sampleHistoryEntries());
		const { go } = open(`/backoffice/history/${sampleHistoryId(9)}`);
		await waitFor(() =>
			expect(screen.getByTestId('history-entry')).toHaveAttribute('data-state', 'ready')
		);
		expect(screen.queryByTestId('history-entry-why')).not.toBeInTheDocument();
		expect(screen.queryByTestId('history-entry-changes')).not.toBeInTheDocument();

		answer = (url) => (url.pathname.endsWith('/staff-history') ? listAnswer([]) : { status: 404 });
		await go(`/backoffice/history/${sampleHistoryId(8)}`);
		await screen.findByTestId('history-entry-missing');

		answer = (url) => (url.pathname.endsWith('/staff-history') ? listAnswer([]) : { status: 503 });
		await go(`/backoffice/history/${sampleHistoryId(7)}`);
		await vi.advanceTimersByTimeAsync(1500);
		await screen.findByTestId('history-entry-failed');
		answer = () => ({ data: sampleHistoryEntry(7) });
		await fireEvent.click(screen.getByTestId('history-entry-retry'));
		await waitFor(() =>
			expect(screen.getByTestId('history-entry')).toHaveAttribute('data-state', 'ready')
		);
	});

	it('the open action stays when another kind takes its line out of the list', async () => {
		wideScreen(true);
		const { go, client } = open();
		await settled('ready');
		await go(`/backoffice/history/${sampleHistoryId(1)}`);
		await screen.findByTestId('history-entry-who');
		// 🔴 Everything read here goes at a sign-out: names of doctors and of the team.
		for (const query of client.getQueryCache().getAll())
			expect(query.meta).toEqual({ personal: true });
		answer = () => listAnswer([sampleHistoryEntries()[2]]);
		await go(`/backoffice/history/${sampleHistoryId(1)}?kind=team`);
		await waitFor(() => expect(rows()).toHaveLength(1));
		expect(screen.getByTestId('history-entry')).toHaveAttribute('data-state', 'ready');
		expect(history().every((url) => url.pathname.endsWith('/staff-history'))).toBe(true);
	});

	it('«Άνοιγμα ομάδας» for the admin alone: the semi admin has no such page', async () => {
		wideScreen(true);
		open(`/backoffice/history/${sampleHistoryId(5)}`, 'SEMI_ADMIN');
		await settled('ready');
		expect(screen.getByTestId('history-entry-who')).toBeInTheDocument();
		expect(screen.queryByTestId('history-entry-open')).not.toBeInTheDocument();
	});
});

describe('screen 143, who may read it', () => {
	it('(negative) the support asks nothing and is told where it finds a doctor’s actions', async () => {
		open(`/backoffice/history/${sampleHistoryId(1)}`, 'SUPPORT');
		await settled('denied');
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Δεν έχετε πρόσβαση εδώ');
		expect(screen.getByRole('link', { name: 'Γιατροί' })).toHaveAttribute(
			'href',
			'/backoffice/doctors'
		);
		expect(history()).toHaveLength(0);
	});

	it('(negative) a role the server took back meanwhile reads the same refusal', async () => {
		answer = () => ({ status: 403 });
		open();
		await settled('denied');
	});

	it('(negative) an action of a newer server shows neutral words, never a code', async () => {
		wideScreen(true);
		answer = () =>
			listAnswer([
				sampleHistoryEntry(1, {
					kind: 'INVOICE',
					action: 'INVOICE_VOIDED',
					changes: [{ field: 'invoiceState', before: 'OPEN', after: 'VOID' }]
				})
			]);
		open(`/backoffice/history/${sampleHistoryId(1)}`);
		await settled('ready');
		expect(screen.getByTestId('history-entry')).toHaveTextContent('Άλλη ενέργεια');
		expect(screen.getByTestId('history-entry-changes')).toHaveTextContent(
			'Άλλαξαν και άλλα στοιχεία.'
		);
		expect(document.body).not.toHaveTextContent(/INVOICE|VOID|invoiceState/u);
	});

	it('the English page speaks English', async () => {
		open('/backoffice/history', 'ADMIN', 'en');
		await settled('ready');
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('History');
		expect(rows()[0]).toHaveTextContent('Both licences renewed');
	});
});
