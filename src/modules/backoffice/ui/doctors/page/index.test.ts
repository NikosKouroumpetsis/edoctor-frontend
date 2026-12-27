import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { resetServerClock } from '$shared/lib/server-clock';
import { forgetStaffSession } from '$modules/backoffice/api/client';
import {
	SAMPLE_DOCTORS_NOW,
	sampleDoctorId,
	sampleDoctorRow,
	sampleLicense
} from '$modules/backoffice/api/doctors/doctors.sample';
import { splitStaffDoctorsSearch } from '$modules/backoffice/lib/doctors';
import {
	doctorPath,
	doctorsSearch,
	type BackofficeDoctorsAddress,
	type BackofficeDoctorsList
} from '$modules/backoffice/lib/paths';
import Harness from './doctors.harness.svelte';

/*
 * Wave 7.2 · screen 145 «Γιατροί»: the list with the server stubbed at `fetch`, on Saturday 26 December 2026. Made-up
 * people and ids only.
 */

const ALL: BackofficeDoctorsList = { filter: 'all', q: '' };
const COUNTS = { waiting: 2, expiring: 1, expired: 0, banned: 0 };
const WAITING = sampleDoctorRow(1, { approval: 'waiting', marketplace: null });
const EXPIRING = sampleDoctorRow(2, {
	name: 'Σοφία Ρήγα',
	specialty: 'Δερματολόγος',
	city: 'Πάτρα',
	avatarUrl: 'https://images.example/2.webp',
	marketplace: sampleLicense('expiring', '2027-01-02T21:59:59.000Z')
});

type Answer = { status?: number; data?: unknown };
type Read = { url: URL; signal: AbortSignal | null };
let reads: Read[] = [];

/** The server: `answer` for each read of the list, the session's renewal apart. */
function serve(answer: (url: URL) => Answer | Promise<Answer>) {
	reads = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string, init: RequestInit = {}) => {
			const url = new URL(String(input));
			if (url.pathname.endsWith('/auth/staff/me')) return new Response('{"data":{}}');
			reads.push({ url, signal: init.signal ?? null });
			const { status = 200, data } = await answer(url);
			return new Response(JSON.stringify({ status: 'x', message: '', data }), { status });
		})
	);
}
const pageOf = (items: unknown[], nextCursor: string | null = null) => ({
	data: { items, nextCursor, counts: COUNTS }
});

/** The search of an address as the screen writes it: a name alone. */
const inAddress = (list: BackofficeDoctorsList) =>
	doctorsSearch({ ...list, q: splitStaffDoctorsSearch(list.q).address });
const links = {
	at: (doctorId: string, list: BackofficeDoctorsList) =>
		`${doctorPath(doctorId)}${inAddress(list)}`,
	here: (list: BackofficeDoctorsList) => `/here${inAddress(list)}`,
	newDoctor: () => '/backoffice/doctors/new'
};
/** What goes along with an address: the words it does not say (`''`: it says them all). */
const stateOf = (q = '') => ({ backofficeDoctors: { q } });

function open(address: BackofficeDoctorsAddress = { view: 'list', list: ALL }) {
	const client = new QueryClient({
		defaultOptions: { queries: { retryDelay: 0, gcTime: Infinity } }
	});
	return render(Harness, { props: { client, address, links } });
}

const wideScreen = (matches: boolean) =>
	vi.stubGlobal(
		'matchMedia',
		vi.fn(() => ({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
	);
const settled = (state: string) =>
	waitFor(() => expect(screen.getByTestId('doctors')).toHaveAttribute('data-state', state));
const rows = () => within(screen.getByTestId('doctors-list')).getAllByRole('link');
/** The words typed at once: how long the typing takes is never a machine's load. */
const type = (value: string) =>
	fireEvent.input(screen.getByTestId('doctors-search'), { target: { value } });
const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });

type Observed = { callback: IntersectionObserverCallback; node: Element };
let observed: Observed[] = [];
const reachTheEnd = () => {
	const last = observed.at(-1);
	last?.callback(
		[{ isIntersecting: true, target: last.node } as unknown as IntersectionObserverEntry],
		{} as IntersectionObserver
	);
};

beforeEach(() => {
	vi.useFakeTimers({ shouldAdvanceTime: true, now: SAMPLE_DOCTORS_NOW });
	resetServerClock();
	forgetStaffSession();
	wideScreen(false);
	observed = [];
	vi.stubGlobal(
		'IntersectionObserver',
		class {
			constructor(private callback: IntersectionObserverCallback) {}
			observe(node: Element) {
				observed.push({ callback: this.callback, node });
			}
			unobserve() {}
			disconnect() {}
		}
	);
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('the rows', () => {
	it('who, what and where, and the one thing that matters; the choices with their counts', async () => {
		serve(() => pageOf([WAITING, EXPIRING]));
		const { container } = open();
		expect(screen.getByTestId('doctors-loading')).toHaveAttribute('aria-busy', 'true');
		await settled('ready');
		expect(screen.getByRole('heading', { level: 1, name: 'Γιατροί' })).toBeInTheDocument();
		const [first, second] = rows();
		expect(first).toHaveTextContent('Νίκος Αλεξίου');
		expect(first).toHaveTextContent('Καρδιολόγος · Αθήνα');
		expect(within(first).getByTestId('doctors-row-note')).toHaveTextContent('Περιμένει από 23/12');
		expect(first).toHaveAttribute('href', doctorPath(sampleDoctorId(1)));
		expect(second).toHaveTextContent('Marketplace λήγει σε 7 ημέρες');
		expect(container.querySelectorAll('img')).toHaveLength(1);
		expect(screen.getAllByRole('tab').map((tab) => tab.textContent?.trim())).toEqual([
			'Όλοι',
			'Για έγκριση (2)',
			'Λήγουν (1)',
			'Έληξαν',
			'Αποκλεισμένοι'
		]);
	});

	it('what a doctor typed is text, whatever it holds (U-65.6)', async () => {
		serve(() => pageOf([sampleDoctorRow(1, { name: '<img src=x onerror=alert(1)>' })]));
		const { container } = open();
		await settled('ready');
		expect(rows()[0]).toHaveTextContent('<img src=x onerror=alert(1)>');
		expect(container.querySelector('img')).toBeNull();
	});

	it('the next page as the end nears; one that fails says so and keeps the rows', async () => {
		let fails = true;
		serve((url) => {
			if (!url.searchParams.get('cursor')) return pageOf([WAITING], 'next');
			return fails ? { status: 500 } : pageOf([WAITING, EXPIRING]);
		});
		open();
		await settled('ready');
		reachTheEnd();
		const retry = await screen.findByTestId('doctors-more-retry');
		expect(rows()).toHaveLength(1);
		fails = false;
		await user.click(retry);
		await waitFor(() => expect(rows()).toHaveLength(2));
		expect(reads.at(-1)?.url.searchParams.get('cursor')).toBe('next');
	});
});

describe('the search', () => {
	it('waits for a moment of quiet, then goes to the address in place, whatever stands beside', async () => {
		serve(() => pageOf([WAITING]));
		open({ view: 'list', list: { filter: 'waiting', q: '' } });
		await settled('ready');
		await type('αλε');
		expect(goto).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(400);
		expect(goto).toHaveBeenCalledTimes(1);
		expect(goto).toHaveBeenCalledWith(`/here${doctorsSearch({ filter: 'waiting', q: 'αλε' })}`, {
			replace: true,
			reset: false,
			state: stateOf()
		});
	});

	it.each([
		['a tax number', '098765432'],
		['a mobile', '6977654321'],
		['an email', 'nikos.alexiou@example.gr']
	])(
		'🔴 %s searches the same, and is in the page’s state, never in the address',
		async (_, words) => {
			serve(() => pageOf([WAITING]));
			const { rerender } = open({ view: 'list', list: { filter: 'waiting', q: '' } });
			await settled('ready');
			await type(words);
			await vi.advanceTimersByTimeAsync(400);
			expect(goto).toHaveBeenCalledExactlyOnceWith('/here?view=waiting', {
				replace: true,
				reset: false,
				state: stateOf(words)
			});
			await rerender({ address: { view: 'list', list: { filter: 'waiting', q: words } } });
			await waitFor(() => expect(reads.at(-1)?.url.searchParams.get('q')).toBe(words));
			await settled('ready');
			expect(screen.getByTestId('doctors-search')).toHaveValue(words);
			expect(rows()[0].getAttribute('href')).toBe(`${doctorPath(sampleDoctorId(1))}?view=waiting`);
		}
	);

	it('one character searches nothing and says why', async () => {
		serve(() => pageOf([WAITING]));
		open();
		await settled('ready');
		await type('α');
		await vi.advanceTimersByTimeAsync(400);
		expect(goto).not.toHaveBeenCalled();
		const hint = screen.getByTestId('doctors-search-short');
		expect(screen.getByTestId('doctors-search')).toHaveAttribute('aria-describedby', hint.id);
	});

	it('the words of the address are in the field, and another address brings its own', async () => {
		serve(() => pageOf([WAITING]));
		const { rerender } = open({ view: 'list', list: { filter: 'all', q: 'νίκος' } });
		expect(screen.getByTestId('doctors-search')).toHaveValue('νίκος');
		await rerender({ address: { view: 'list', list: ALL } });
		await waitFor(() => expect(screen.getByTestId('doctors-search')).toHaveValue(''));
	});

	it('a read left behind is cancelled, and its late answer never shows', async () => {
		let release: (answer: Answer) => void = () => undefined;
		serve((url) =>
			url.searchParams.get('q') === 'νίκος'
				? new Promise<Answer>((resolve) => (release = resolve))
				: pageOf([EXPIRING])
		);
		const { rerender } = open({ view: 'list', list: { filter: 'all', q: 'νίκος' } });
		await waitFor(() => expect(reads).toHaveLength(1));
		await rerender({ address: { view: 'list', list: { filter: 'all', q: 'σοφία' } } });
		await settled('ready');
		expect(reads[0].signal?.aborted).toBe(true);
		release(pageOf([WAITING]));
		await vi.advanceTimersByTimeAsync(50);
		expect(rows()).toHaveLength(1);
		expect(rows()[0]).toHaveTextContent('Σοφία Ρήγα');
	});

	it('nobody for the words: it says for which, and searches everywhere from another choice', async () => {
		serve(() => pageOf([]));
		open({ view: 'list', list: { filter: 'expired', q: 'ζζζ' } });
		await settled('none');
		expect(screen.getByTestId('doctors-none')).toHaveTextContent('Κανένας γιατρός για «ζζζ».');
		await user.click(screen.getByTestId('doctors-none-everywhere'));
		expect(goto).toHaveBeenCalledWith(`/here${doctorsSearch({ filter: 'all', q: 'ζζζ' })}`, {
			replace: true,
			reset: false,
			state: stateOf()
		});
	});
});

describe('the choices', () => {
	it('a pill is an address; another choice waits with its skeleton and keeps the counts', async () => {
		let release: (answer: Answer) => void = () => undefined;
		serve((url) =>
			url.searchParams.get('view') === 'all'
				? pageOf([WAITING, EXPIRING])
				: new Promise<Answer>((resolve) => (release = resolve))
		);
		const { rerender } = open();
		await settled('ready');
		await user.click(screen.getByTestId('doctors-filter-expiring'));
		expect(goto).toHaveBeenCalledWith('/here?view=expiring', {
			replace: true,
			reset: false,
			state: stateOf()
		});
		await rerender({ address: { view: 'list', list: { filter: 'expiring', q: '' } } });
		await settled('loading');
		expect(screen.queryByTestId('doctors-list')).not.toBeInTheDocument();
		expect(screen.getByTestId('doctors-filter-waiting')).toHaveTextContent('Για έγκριση (2)');
		release(pageOf([EXPIRING]));
		await settled('ready');
		expect(rows()).toHaveLength(1);
	});

	it.each([
		['waiting', 'Κανένας γιατρός δεν περιμένει έγκριση'],
		['banned', 'Κανένας λογαριασμός δεν είναι αποκλεισμένος']
	] as const)('nobody under «%s» says so', async (filter, title) => {
		serve(() => pageOf([]));
		open({ view: 'list', list: { filter, q: '' } });
		await settled('empty');
		expect(screen.getByTestId('doctors-empty')).toHaveTextContent(title);
	});
});

describe('a refusal', () => {
	it('a failure tries again on a press', async () => {
		let fails = true;
		serve(() => (fails ? { status: 500 } : pageOf([WAITING])));
		open();
		await settled('failed');
		fails = false;
		await user.click(screen.getByRole('button', { name: 'Δοκιμάστε ξανά' }));
		await settled('ready');
	});

	it('403: no access, and nothing of a list', async () => {
		serve(() => ({ status: 403 }));
		open();
		await settled('denied');
		expect(screen.getByRole('heading', { name: 'Δεν έχετε πρόσβαση εδώ' })).toBeInTheDocument();
		expect(screen.queryByTestId('doctors-search')).not.toBeInTheDocument();
	});

	it('401: it waits, the frame goes to the sign-in', async () => {
		serve(() => ({ status: 401 }));
		open();
		await waitFor(() => expect(reads.length).toBeGreaterThan(0));
		await vi.advanceTimersByTimeAsync(50);
		expect(screen.getByTestId('doctors')).toHaveAttribute('data-state', 'loading');
	});
});

describe('what a row opens', () => {
	const row = () => rows()[0];
	it('below 950 one step on, so «‹» comes back to the list as it was', async () => {
		serve(() => pageOf([WAITING]));
		open({ view: 'list', list: { filter: 'waiting', q: '' } });
		await settled('ready');
		await user.click(row());
		expect(goto).toHaveBeenCalledWith(`${doctorPath(sampleDoctorId(1))}?view=waiting`, {
			state: { backofficeDoctor: { depth: 1 } },
			persistState: true
		});
	});

	it('from 950 beside the list, its row the current page', async () => {
		wideScreen(true);
		serve(() => pageOf([WAITING, EXPIRING]));
		const { rerender } = open();
		await settled('ready');
		expect(screen.getByTestId('doctors-choose')).toBeInTheDocument();
		await user.click(row());
		expect(goto).toHaveBeenCalledWith(doctorPath(sampleDoctorId(1)), {
			reset: false,
			state: stateOf()
		});
		await rerender({ address: { view: 'doctor', doctorId: sampleDoctorId(1), list: ALL } });
		expect(screen.getByTestId('pane')).toHaveTextContent('doctor');
		expect(row()).toHaveAttribute('aria-current', 'page');
		expect(rows()[1]).not.toHaveAttribute('aria-current');
	});

	it('🔴 from 950 a search that is no name goes along in the state, below it in none of the two', async () => {
		wideScreen(true);
		serve(() => pageOf([WAITING]));
		const address = { view: 'list', list: { filter: 'all', q: '098765432' } } as const;
		const wide = open(address);
		await settled('ready');
		await user.click(row());
		expect(goto).toHaveBeenLastCalledWith(doctorPath(sampleDoctorId(1)), {
			reset: false,
			state: stateOf('098765432')
		});
		wide.unmount();
		wideScreen(false);
		open(address);
		await settled('ready');
		await user.click(row());
		// Kept across a reload (the steps back), so it says nothing of the search: the list's own entry has it.
		expect(goto).toHaveBeenLastCalledWith(doctorPath(sampleDoctorId(1)), {
			state: { backofficeDoctor: { depth: 1 } },
			persistState: true
		});
	});

	it('a press with ⌘ is the browser’s own', async () => {
		serve(() => pageOf([WAITING]));
		open();
		await settled('ready');
		window.addEventListener('click', (event) => event.preventDefault(), { once: true });
		await user.keyboard('{Meta>}');
		await user.click(row());
		await user.keyboard('{/Meta}');
		expect(goto).not.toHaveBeenCalled();
	});

	it('a page under the card stays while the list is searched (nothing typed is lost)', async () => {
		serve(() => pageOf([WAITING]));
		open({ view: 'new-sms', doctorId: sampleDoctorId(1), list: ALL });
		expect(screen.getByTestId('pane')).toHaveTextContent('new-sms');
		await settled('ready');
		await type('νίκος');
		await vi.advanceTimersByTimeAsync(400);
		expect(goto).toHaveBeenCalledWith(`/here${doctorsSearch({ filter: 'all', q: 'νίκος' })}`, {
			replace: true,
			reset: false,
			state: stateOf()
		});
		expect(screen.getByTestId('pane')).toHaveTextContent('new-sms');
	});
});
