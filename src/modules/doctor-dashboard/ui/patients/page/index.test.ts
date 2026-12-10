import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { resetServerClock } from '$shared/lib/server-clock';
import { DoctorStanding, type DoctorStandingKind } from '$shared/state/doctor-standing';
import { TODAY_NOW } from '$modules/doctor-dashboard/api/appointments/doctor-appointment.sample';
import type { DoctorPatientsAddress } from '$modules/doctor-dashboard/lib/paths';
import Harness from './patients.harness.svelte';

/*
 * Wave 5.1 · screen 73 «Οι ασθενείς μου» (D-W51-73, D-W51-74): the list with the server stubbed at `fetch` (the module's
 * precedent), «now» the prototype's Saturday 14 November 2026, 12:40 Athens. Made-up people and ids only.
 */

const id = (n: number) => `0193d000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const person = (
	n: number,
	firstName: string,
	lastName: string,
	patch: Record<string, unknown> = {}
) => ({
	key: { kind: 'account', id: id(n) },
	person: { kind: 'ACCOUNT', patientId: id(n), relativeId: null },
	firstName,
	lastName,
	phone: '306977654321',
	email: null,
	hasAccount: true,
	bookedBy: null,
	next: null,
	visits: { count: 2, firstAt: null, lastAt: '2026-11-13T16:00:00.000Z' },
	noShows: 0,
	...patch
});
const NIKOS = person(1, 'Νίκος', 'Μαυρίδης', {
	key: { kind: 'relative', id: id(11) },
	person: { kind: 'ACCOUNT', patientId: id(1), relativeId: id(11) },
	next: { startTime: '2026-11-14T15:30:00.000Z', status: 'pending' },
	visits: { count: 0, firstAt: null, lastAt: null },
	bookedBy: { firstName: 'Ελένη', lastName: 'Μαυρίδη', relationship: 'CHILD' }
});
const IOANNA = person(2, 'Ιωάννα', 'Καρρά', {
	next: { startTime: '2026-11-16T09:00:00.000Z', status: 'booked' },
	visits: { count: 4, firstAt: null, lastAt: '2026-10-22T08:00:00.000Z' }
});
const ZERVA = person(3, 'Καλλιόπη', 'Ζέρβα', {
	key: { kind: 'record', id: id(3) },
	person: { kind: 'RECORD', recordId: id(3) },
	hasAccount: false,
	visits: { count: 1, firstAt: null, lastAt: '2026-11-02T16:00:00.000Z' }
});

type Page = { items: unknown[]; nextCursor: string | null };
let pages: Record<string, Page> = {};
let reads: URL[] = [];

function serve(next: Record<string, Page>) {
	pages = next;
	reads = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string) => {
			const url = new URL(String(input));
			reads.push(url);
			const at = `${url.searchParams.get('q') ?? ''}|${url.searchParams.get('cursor') ?? ''}`;
			const data = pages[at] ?? { items: [], nextCursor: null };
			return new Response(JSON.stringify({ status: 'success', message: '', data }), {
				status: 200
			});
		})
	);
}

const links = {
	menu: '/doctor/menu',
	card: (key: { kind: string; id: string }) => `/doctor/patients/${key.kind}/${key.id}`,
	newAppointment: '/doctor/appointments/new',
	list: '/doctor/patients',
	businesses: '/doctor/patients/businesses'
};

/** The account as the layout reads it (D-W61-18): its kind and its licence of the till. */
function standingOf(kind: DoctorStandingKind, till: 'NONE' | 'ACTIVE' | 'EXPIRED') {
	return new DoctorStanding({
		facts: () => ({
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status: till, endsAt: till === 'NONE' ? null : '2026-10-31T21:59:59.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});
}

function open(
	address: DoctorPatientsAddress = { view: 'list' },
	standing?: DoctorStanding,
	businessesListed = false
) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false, gcTime: Infinity } }
	});
	return render(Harness, { props: { client, address, links, standing, businessesListed } });
}

const wideScreen = (matches: boolean) =>
	vi.stubGlobal(
		'matchMedia',
		vi.fn(() => ({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
	);
const page = () => screen.getByTestId('doctor-patients');
const settled = (view: string) => waitFor(() => expect(page()).toHaveAttribute('data-view', view));
const rowLinks = () => within(screen.getByTestId('doctor-patients-list')).getAllByRole('link');
const split = () => screen.getByTestId('doctor-patients-split');

type Observed = { callback: IntersectionObserverCallback; node: Element };
let observed: Observed[] = [];

beforeEach(() => {
	vi.useFakeTimers({ shouldAdvanceTime: true, now: TODAY_NOW });
	resetServerClock();
	wideScreen(false);
	observed = [];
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

describe('screen 73 «Οι ασθενείς μου», the list (D-W51-74)', () => {
	it('the title, its line, the search; the 55’s rows one under the other (U-112: γραμμές) in the server’s order — each a link to its card', async () => {
		serve({ '|': { items: [NIKOS, IOANNA, ZERVA], nextCursor: null } });
		open();
		await settled('ready');
		// Rewritten by D-W62-44 (wave 6.2, card w62-w4, screen 118; U-287.1, U-173): the title is «Πελατολόγιο».
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Πελατολόγιο');
		expect(screen.getByTestId('doctor-patients-lead')).toHaveTextContent(
			'Όσοι έκλεισαν ή ζήτησαν ραντεβού μαζί σας, και όσους προσθέσατε εσείς.'
		);
		const search = screen.getByTestId('doctor-patients-search');
		expect(search).toHaveAttribute('placeholder', 'Όνομα, επώνυμο ή κινητό');
		expect(search).toHaveAttribute('maxlength', '40');
		const list = screen.getByTestId('doctor-patients-list');
		expect(list).toHaveAttribute('data-look', 'lines');
		// Every word its own line (a text node of its own): the initials, the name, the lines, the quiet word.
		const words = (link: HTMLElement) =>
			[...link.querySelectorAll('span')]
				.filter((span) => span.children.length === 0)
				.map((span) => span.textContent?.trim())
				.filter(Boolean)
				.join(' ');
		expect(rowLinks().map((link) => [link.getAttribute('href'), words(link)])).toEqual([
			[
				`/doctor/patients/relative/${id(11)}`,
				'ΝΜ Νίκος Μαυρίδης Αίτημα · σήμερα, 17:30 Το κλείνει: Ελένη Μαυρίδη (γονέας)'
			],
			[
				`/doctor/patients/account/${id(2)}`,
				'ΙΚ Ιωάννα Καρρά Επόμενο: Δευτέρα 16 Νοεμβρίου, 11:00 · 4 επισκέψεις'
			],
			[
				`/doctor/patients/record/${id(3)}`,
				'ΚΖ Καλλιόπη Ζέρβα 1 επίσκεψη · τελευταία 2 Νοεμβρίου Χωρίς λογαριασμό eDoctor'
			]
		]);
		// The server's own read: no words, a page of 20, the doctor named by the session alone.
		expect(reads[0]?.pathname).toMatch(/\/appointment\/doctor\/patients$/u);
		expect(reads[0]?.searchParams.get('limit')).toBe('20');
		expect(reads[0]?.searchParams.has('q')).toBe(false);
		// The end of the list says nothing when the server has no more.
		expect(screen.queryByTestId('doctor-patients-more')).toBeNull();
	});

	it('the search: quiet a moment, cut at 40 (U-65.6); nobody found «Κανένας ασθενής σας με «…».»; cleared, every patient again', async () => {
		serve({
			'|': { items: [NIKOS, IOANNA], nextCursor: null },
			'697|': { items: [ZERVA], nextCursor: null }
		});
		open();
		await settled('ready');
		const search = screen.getByTestId('doctor-patients-search');
		await fireEvent.input(search, { target: { value: '697' } });
		await vi.advanceTimersByTimeAsync(400);
		await waitFor(() => expect(rowLinks()).toHaveLength(1));
		expect(rowLinks()[0]).toHaveTextContent('Καλλιόπη Ζέρβα');
		expect(reads.at(-1)?.searchParams.get('q')).toBe('697');
		await fireEvent.input(search, { target: { value: 'ξυζ' } });
		await vi.advanceTimersByTimeAsync(400);
		await settled('none');
		expect(screen.getByTestId('doctor-patients-none')).toHaveTextContent(
			'Κανένας ασθενής σας με «ξυζ».'
		);
		// (negative, U-65.6) a long paste reaches the server as 40 at most.
		await fireEvent.input(search, { target: { value: 'α'.repeat(60) } });
		await vi.advanceTimersByTimeAsync(400);
		await waitFor(() => expect(reads.at(-1)?.searchParams.get('q')?.length).toBe(40));
	});

	it('σελίδες: «Οι υπόλοιποι φορτώνουν καθώς κυλάτε.» while the server has more; the end nearing the screen reads the next page by its cursor', async () => {
		serve({
			'|': { items: [NIKOS, IOANNA], nextCursor: 'c2' },
			'|c2': { items: [ZERVA], nextCursor: null }
		});
		open();
		await settled('ready');
		expect(screen.getByTestId('doctor-patients-more')).toHaveTextContent(
			'Οι υπόλοιποι φορτώνουν καθώς κυλάτε.'
		);
		const end = observed.at(-1);
		end?.callback(
			[{ isIntersecting: true } as IntersectionObserverEntry],
			{} as IntersectionObserver
		);
		await waitFor(() => expect(rowLinks()).toHaveLength(3));
		expect(reads.at(-1)?.searchParams.get('cursor')).toBe('c2');
		expect(screen.queryByTestId('doctor-patients-more')).toBeNull();
	});

	it('κενή: «Δεν έχετε ακόμη ασθενείς», its words and «Νέο ραντεβού» (screen 72, one step on) — no search, no rows', async () => {
		serve({});
		open();
		await settled('empty');
		const empty = screen.getByTestId('doctor-patients-empty');
		expect(empty).toHaveTextContent('Δεν έχετε ακόμη ασθενείς');
		expect(empty).toHaveTextContent(
			'Όταν κάποιος κλείσει ή ζητήσει ραντεβού μαζί σας, θα τον βρείτε εδώ. Μπορείτε και εσείς να κλείσετε ραντεβού σε ασθενή που σας τηλεφωνεί.'
		);
		expect(screen.queryByTestId('doctor-patients-search')).toBeNull();
		await userEvent.click(screen.getByTestId('doctor-patients-empty-new'));
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/appointments/new', {
			state: { doctorAppointment: { depth: 1 } }
		});
	});

	it('a read that failed: its words and «Δοκιμάστε ξανά»', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(
				async () => new Response(JSON.stringify({ status: 'error', message: 'x' }), { status: 500 })
			)
		);
		open();
		await waitFor(() => expect(page()).toHaveAttribute('data-view', 'failed'), { timeout: 4000 });
		expect(screen.getByTestId('doctor-patients-error')).toHaveTextContent(
			'Δεν μπορέσαμε να φορτώσουμε τους ασθενείς σας.'
		);
	});
});

describe('🔴 D-W51-73 · split 1128 / 950 / 402', () => {
	it('1128: the first patient opens beside the list in place (67’s way); its row chosen; two columns', async () => {
		wideScreen(true);
		serve({ '|': { items: [NIKOS, IOANNA], nextCursor: null } });
		open();
		await settled('ready');
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/patients/relative/${id(11)}`, {
				replaceState: true,
				noScroll: true,
				keepFocus: true
			})
		);
		expect(split()).not.toHaveAttribute('data-solo');
		expect(split()).toHaveClass('laptop:grid', 'laptop:grid-split');
	});

	it('1128 with a card open: the list beside it, its row filled and `aria-current`; a press opens another in place (no step of the history)', async () => {
		wideScreen(true);
		serve({ '|': { items: [NIKOS, IOANNA], nextCursor: null } });
		open({ view: 'card', key: { kind: 'account', id: id(2) }, step: null });
		await settled('ready');
		expect(split()).toHaveAttribute('data-open');
		expect(screen.getByTestId('pane')).toHaveTextContent(`account:${id(2)}`);
		expect(rowLinks()[1]).toHaveAttribute('aria-current', 'page');
		expect(rowLinks()[1]?.closest('li')?.className).toContain('laptop:bg-chip');
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
		await userEvent.click(rowLinks()[0] as HTMLElement);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/patients/relative/${id(11)}`, {
			noScroll: true,
			keepFocus: true
		});
	});

	it('950 / 402: ONE column — nothing opens by itself; a row opens the card one step on (its «‹» comes back to the list); «‹» to «Μενού» only below 744', async () => {
		serve({ '|': { items: [NIKOS, IOANNA], nextCursor: null } });
		open();
		await settled('ready');
		expect(split()).toHaveAttribute('data-solo');
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
		const back = screen.getByTestId('doctor-patients-back');
		expect(back).toHaveAttribute('href', '/doctor/menu');
		expect(back.className).toContain('tablet:hidden');
		await userEvent.click(rowLinks()[1] as HTMLElement);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/patients/account/${id(2)}`, {
			state: { doctorPatient: { depth: 1 } }
		});
	});

	it('🔴 U-215.3: η λίστα κάτω από το λογότυπο — beside a patient’s card (from 1128) the list’s column starts 48 from the frame’s edge (D-W52-11), its right side and its ends as they were; ONE column in the middle takes none of it', async () => {
		wideScreen(true);
		serve({ '|': { items: [NIKOS, IOANNA], nextCursor: null } });
		const wide = open({ view: 'card', key: { kind: 'account', id: id(2) }, step: null });
		await settled('ready');
		expect(split()).not.toHaveAttribute('data-solo');
		expect(page()).toHaveClass(
			'px-gutter-sm',
			'laptop:max-w-none',
			'laptop:pb-pane-inset-lg',
			'laptop:pl-pane-inset'
		);
		for (const name of ['pl-pane-inset', 'split:pl-pane-inset', 'laptop:px-pane-inset'])
			expect(page(), name).not.toHaveClass(name);
		wide.unmount();
		wideScreen(false);
		open();
		await settled('ready');
		expect(split()).toHaveAttribute('data-solo');
		expect(page()).toHaveClass('px-gutter-sm', 'laptop:max-w-none', 'laptop:pb-pane-inset-lg');
		expect(page()).not.toHaveClass('laptop:pl-pane-inset');
	});
});

describe('🔴 wave 6.2 · screen 118 «Πελατολόγιο» (U-286, U-287; D-W62-44 … 47)', () => {
	it('D-W62-45: marketplace and a licence of the till — «Ασθενείς · Επιχειρήσεις» (the solid pills of 66) under the title, «Ασθενείς» chosen on the patients; a pill is an address, in place', async () => {
		serve({ '|': { items: [NIKOS], nextCursor: null } });
		open({ view: 'list' }, standingOf('doctor', 'ACTIVE'));
		await settled('ready');
		const pills = screen.getByTestId('doctor-patients-pills');
		expect(within(pills).getByRole('tablist')).toHaveAccessibleName('Πελατολόγιο');
		expect(
			within(pills)
				.getAllByRole('tab')
				.map((tab) => tab.textContent?.trim())
		).toEqual(['Ασθενείς', 'Επιχειρήσεις']);
		expect(screen.getByTestId('doctor-patients-pill-patients')).toHaveAttribute(
			'aria-selected',
			'true'
		);
		expect(screen.getByTestId('doctor-patients-pill-patients')).toHaveAttribute(
			'data-variant',
			'solid'
		);
		// The pills between the title and the lead (`sw.js` `ptsPage`).
		const heading = screen.getByRole('heading', { level: 1 });
		expect(heading.compareDocumentPosition(pills) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(
			pills.compareDocumentPosition(screen.getByTestId('doctor-patients-lead')) &
				Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		await userEvent.click(screen.getByTestId('doctor-patients-pill-businesses'));
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/patients/businesses', {
			replaceState: true,
			noScroll: true,
			keepFocus: true
		});
	});

	it('D-W62-45 · D-W62-47: at «Επιχειρήσεις» the till’s list the screen composes, in the place of the patients’ lead, search and rows — NO patient is read; ONE column (nothing on the right until 119); «Ασθενείς» back to the list', async () => {
		wideScreen(true);
		serve({ '|': { items: [NIKOS], nextCursor: null } });
		open({ view: 'businesses' }, standingOf('doctor', 'EXPIRED'));
		await waitFor(() => expect(screen.getByTestId('businesses')).toBeInTheDocument());
		expect(page()).toHaveAttribute('data-view', 'businesses');
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Πελατολόγιο');
		expect(screen.getByTestId('doctor-patients-pill-businesses')).toHaveAttribute(
			'aria-selected',
			'true'
		);
		for (const testId of [
			'doctor-patients-lead',
			'doctor-patients-search',
			'doctor-patients-loading',
			'doctor-patients-list',
			'doctor-patients-empty'
		]) {
			expect(screen.queryByTestId(testId), testId).toBeNull();
		}
		// The screen's pane draws a card only for a card's address: nothing on the right.
		expect(screen.getByTestId('pane').textContent?.trim()).toBe('');
		await vi.advanceTimersByTimeAsync(400);
		expect(reads).toEqual([]);
		expect(split()).toHaveAttribute('data-solo');
		expect(split()).not.toHaveAttribute('data-open');
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
		await userEvent.click(screen.getByTestId('doctor-patients-pill-patients'));
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/patients', {
			replaceState: true,
			noScroll: true,
			keepFocus: true
		});
	});

	it('🔴 D-W62-58 (screen 119, the end of D-W62-47): from 1128 a list WITH businesses stands beside the right column («Διαλέξτε…», the screen’s); a business’s card, its pages and «Νέος πελάτης» open on the right — no patient read', async () => {
		wideScreen(true);
		serve({ '|': { items: [NIKOS], nextCursor: null } });
		const listed = open({ view: 'businesses' }, standingOf('doctor', 'ACTIVE'), true);
		await waitFor(() => expect(screen.getByTestId('businesses')).toBeInTheDocument());
		expect(split()).not.toHaveAttribute('data-solo');
		expect(split()).not.toHaveAttribute('data-open');
		listed.unmount();
		const card = open(
			{ view: 'business', traderId: id(3), step: null },
			standingOf('doctor', 'ACTIVE'),
			true
		);
		await waitFor(() => expect(screen.getByTestId('pane')).toHaveTextContent(`business:${id(3)}:`));
		expect(page()).toHaveAttribute('data-view', 'businesses');
		expect(screen.getByTestId('businesses')).toBeInTheDocument();
		expect(split()).toHaveAttribute('data-open');
		expect(split()).not.toHaveAttribute('data-solo');
		card.unmount();
		open({ view: 'new-business' }, standingOf('payments', 'ACTIVE'));
		await waitFor(() => expect(screen.getByTestId('pane')).toHaveTextContent('new-business'));
		expect(split()).toHaveAttribute('data-open');
		await vi.advanceTimersByTimeAsync(400);
		expect(reads).toEqual([]);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('D-W62-45 (negative): the marketplace alone — «Πελατολόγιο» with its patients and NO pill; the till’s licence alone — its businesses and NO pill, no patient read', async () => {
		serve({ '|': { items: [NIKOS], nextCursor: null } });
		const marketplace = open({ view: 'list' }, standingOf('doctor', 'NONE'));
		await settled('ready');
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Πελατολόγιο');
		expect(screen.queryByTestId('doctor-patients-pills')).toBeNull();
		expect(screen.queryByRole('tablist')).toBeNull();
		marketplace.unmount();
		serve({ '|': { items: [NIKOS], nextCursor: null } });
		open({ view: 'businesses' }, standingOf('payments', 'ACTIVE'));
		await waitFor(() => expect(screen.getByTestId('businesses')).toBeInTheDocument());
		expect(screen.queryByTestId('doctor-patients-pills')).toBeNull();
		await vi.advanceTimersByTimeAsync(400);
		expect(reads).toEqual([]);
	});

	it('D-W62-44: in English «Customers», «Patients · Businesses»', async () => {
		serve({ '|': { items: [NIKOS], nextCursor: null } });
		const client = new QueryClient({
			defaultOptions: { queries: { retry: false, gcTime: Infinity } }
		});
		render(Harness, {
			props: {
				client,
				address: { view: 'list' },
				links,
				locale: 'en',
				standing: standingOf('doctor', 'ACTIVE')
			}
		});
		await settled('ready');
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Customers');
		expect(
			within(screen.getByTestId('doctor-patients-pills'))
				.getAllByRole('tab')
				.map((tab) => tab.textContent?.trim())
		).toEqual(['Patients', 'Businesses']);
	});
});
