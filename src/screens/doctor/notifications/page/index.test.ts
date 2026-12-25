import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import type { Component } from 'svelte';
import { goto } from '$app/navigation';
import { page } from '$app/state';
import QueryHarness from '$shared/query/query.harness.svelte';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { ToastState } from '$shared/ui/molecules/toast';
import {
	DOCTOR_SAMPLE_IDS,
	DOCTOR_TILL_SAMPLE_IDS,
	sampleDoctorInboxItems,
	sampleDoctorTillInboxItems,
	type SampleInboxItem
} from '$modules/notifications/api/inbox/inbox.sample';
import type { DoctorNotificationsScreenData } from '../types';
import Harness from './screen.harness.svelte';

/*
 * Wave 5.1 · screen 75 (D-W51-89 … 92): the `/doctor/notifications` screen — screen 63's page of the DOCTOR's side,
 * inside his frame, with the addresses THIS screen resolves: «←» his «Μενού», the gear his «Ειδοποιήσεις και SMS»
 * (D-W53-104.1), each choice, and the 68 a line opens one step on in the history. The server is a small stub that keeps its own lines; made-up people.
 */

type Call = { path: string; method: string; query: Record<string, string> };
let calls: Call[];
let store: SampleInboxItem[];
/** 🔴 D-W64-74: the payments the server answers by their id (`…/payment-attempts/<id>`); any other one is a 404. */
let attempts: Record<string, unknown>;
/** 🔴 w64-w7b: the payment's read answers `401` (a session that ended). */
let refuse401: boolean;
/** 🔴 D-W64-93 (card w64-w9): the sends of 138's history (`GET …/accountant-export/sends`), the newest first. */
let exportSends: unknown[];
/** Whether each press of a line's link was taken over by the page (jsdom cannot follow a link: it stops here). */
let taken: boolean[];
const hold = (event: MouseEvent) => {
	if ((event.target as HTMLElement | null)?.closest('a[data-testid^="notifications-row-"]')) {
		taken.push(event.defaultPrevented);
	}
	event.preventDefault();
};

const json = (data: unknown) =>
	new Response(JSON.stringify({ status: 'success', message: '', data }), { status: 200 });
const unreadOf = () => store.filter((entry) => !entry.read).length;

beforeEach(() => {
	calls = [];
	taken = [];
	attempts = {};
	refuse401 = false;
	exportSends = [];
	store = sampleDoctorInboxItems();
	document.addEventListener('click', hold);
	vi.stubGlobal(
		'matchMedia',
		vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
	);
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string, init: RequestInit = {}) => {
			const parsed = new URL(url, 'https://api.test');
			const path = parsed.pathname.replace(/^.*\/notification(?=\/)/u, '');
			const call = {
				path,
				method: init.method ?? 'GET',
				query: Object.fromEntries(parsed.searchParams)
			};
			calls.push(call);
			const attempt = /\/payment-attempts\/([^/]+)$/u.exec(parsed.pathname);
			if (attempt) {
				if (refuse401) return new Response(JSON.stringify({ status: 'error' }), { status: 401 });
				const answer = attempts[attempt[1] ?? ''];
				return answer === undefined
					? new Response(JSON.stringify({ status: 'error', message: 'no' }), { status: 404 })
					: json(answer);
			}
			if (parsed.pathname.endsWith('/erp-financial-document/accountant-export/sends')) {
				return json({ items: exportSends });
			}
			if (path === '/inbox/me/unread-count') return json({ unreadCount: unreadOf() });
			if (path === '/inbox/me/read-all') {
				store = store.map((entry) => ({ ...entry, read: true }));
				return json({ marked: 3, unreadCount: 0 });
			}
			const read = /^\/inbox\/me\/([^/]+)\/read$/u.exec(path);
			if (read) {
				store = store.map((entry) => (entry.id === read[1] ? { ...entry, read: true } : entry));
				return json({ id: read[1], read: true, unreadCount: unreadOf() });
			}
			const filter = call.query.filter ?? 'all';
			const items = store.filter((entry) =>
				filter === 'new' ? !entry.read : filter === 'previous' ? entry.read : true
			);
			return json({ items, nextCursor: null, unreadCount: unreadOf() });
		})
	);
});

afterEach(() => {
	document.removeEventListener('click', hold);
	vi.unstubAllGlobals();
	page.url = new URL('http://localhost/') as typeof page.url;
	page.state = {};
});

function draw(
	address: string,
	data: DoctorNotificationsScreenData,
	standing?: DoctorStanding,
	toasts?: ToastState
) {
	page.url = new URL(address, 'https://edoctor.test') as typeof page.url;
	return render(QueryHarness, {
		props: { component: Harness as unknown as Component<never>, props: { data, standing, toasts } }
	});
}

const view = () => screen.getByTestId('notifications-page');
const row = (id: string) => screen.getByTestId(`notifications-row-${id}`);
const shown = (state: string) => waitFor(() => expect(view()).toHaveAttribute('data-view', state));
const hrefOf = (testId: string) => screen.getByTestId(testId).getAttribute('href');
const posts = () => calls.filter((call) => call.method === 'POST');
const ALL = { address: { filter: 'all' as const } };
const appointment = (id: string) => `/doctor/appointments/${id}`;
const review = (id: string) => `/doctor/reviews?review=${id}`;
const ARTICLE_ID = '0193d000-0000-7000-8000-0000000000b4';

describe('🔴 D-W51-89 · screens/doctor/notifications · the doctor’s list of his own side', () => {
	it('D-W51-89: the list of the doctor’s mode — the list and the count asked with `side=doctor`, its own title, `noindex`, inside its `main`', async () => {
		draw('/doctor/notifications', { address: { filter: null } });
		await shown('rows');
		expect(document.title).toBe('Ειδοποιήσεις | eDoctor');
		expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
			'content',
			'noindex'
		);
		expect(screen.getByRole('main')).toHaveAttribute('data-testid', 'doctor-notifications-screen');
		// Something is new: «Νέες (3)» by itself, as screen 63.
		expect(view()).toHaveAttribute('data-filter', 'new');
		expect(screen.getByTestId('notifications-filter-new')).toHaveTextContent('Νέες (3)');
		const reads = calls.filter((call) => call.method === 'GET');
		expect(reads.length).toBeGreaterThan(0);
		for (const call of reads) expect(call.query.side, call.path).toBe('doctor');
		expect(calls.find((call) => call.path === '/inbox/me')?.query).toEqual({
			side: 'doctor',
			filter: 'new',
			lang: 'el',
			limit: '20'
		});
	});

	// Rewrites «NO gear (D-W51-02)» by D-W53-104.1 (card w53-w8 §2, U-239.1: «⚙ στη λίστα της 75 ⇒ 93»): the gear of the
	// doctor's list opens his «Ειδοποιήσεις και SMS» — never the patient's «Ειδοποιήσεις» (D-W45-22); the rest as it was.
	it('every address is resolved here, in the page’s language: «←» the doctor’s «Μενού» (`nt-back`), each choice the same page; 🔴 D-W53-104.1: the gear his «Ειδοποιήσεις και SMS» (screen 93), never the patient’s settings', async () => {
		draw('/doctor/notifications?filter=all', ALL);
		await shown('rows');
		expect(hrefOf('notifications-back')).toBe('/doctor/menu');
		expect(screen.getByTestId('notifications-back')).toHaveClass('tablet:hidden');
		expect(hrefOf('notifications-settings')).toBe('/doctor/practice-settings/notifications');
		expect(hrefOf('notifications-settings')).not.toMatch(/account-settings/u);
		expect(
			(['new', 'previous', 'all'] as const).map((choice) =>
				hrefOf(`notifications-filter-${choice}`)
			)
		).toEqual([
			'/doctor/notifications?filter=new',
			'/doctor/notifications?filter=previous',
			'/doctor/notifications?filter=all'
		]);
	});

	it('in English: the same page under `/en` — its addresses and the list asked in English, of the doctor’s side', async () => {
		draw('/en/doctor/notifications?filter=all', ALL);
		await shown('rows');
		expect(document.title).toBe('Notifications | eDoctor');
		expect(hrefOf('notifications-back')).toBe('/en/doctor/menu');
		expect(hrefOf('notifications-filter-new')).toBe('/en/doctor/notifications?filter=new');
		expect(hrefOf('notifications-settings')).toBe('/en/doctor/practice-settings/notifications');
		expect(row(DOCTOR_SAMPLE_IDS.request)).toHaveAttribute(
			'href',
			`/en${appointment(DOCTOR_SAMPLE_IDS.requestAppointment)}`
		);
		expect(calls.find((call) => call.path === '/inbox/me')?.query).toMatchObject({
			side: 'doctor',
			lang: 'en'
		});
	});
});

describe('🔴 D-W51-90 · each line ⇒ where it leads', () => {
	// Rewrites «… «Νέα κριτική» too (the 5.2 «κριτικές σας» is not here yet)» by D-W52-88 / 91 (wave 5.2, card w52-w8;
	// the card: «ειδοποιήσεις με στόχο RATING ⇒ η κριτική»): a review's line opens «Κριτικές» at that review (screen 84).
	it('D-W51-90 · 🔴 D-W52-91: an appointment’s line opens his 68 (`/doctor/appointments/<id>`); «Νέα κριτική» (`RATING`) opens «Κριτικές» at that review (`/doctor/reviews?review=<id>`)', async () => {
		draw('/doctor/notifications?filter=all', ALL);
		await shown('rows');
		for (const [line, target] of [
			[DOCTOR_SAMPLE_IDS.request, DOCTOR_SAMPLE_IDS.requestAppointment],
			[DOCTOR_SAMPLE_IDS.outcome, DOCTOR_SAMPLE_IDS.outcomeAppointment],
			[DOCTOR_SAMPLE_IDS.canceled, DOCTOR_SAMPLE_IDS.canceledAppointment]
		]) {
			expect(row(line).tagName, line).toBe('A');
			expect(row(line)).toHaveAttribute('href', appointment(target));
		}
		expect(row(DOCTOR_SAMPLE_IDS.review).tagName).toBe('A');
		expect(row(DOCTOR_SAMPLE_IDS.review)).toHaveAttribute(
			'href',
			review(DOCTOR_SAMPLE_IDS.reviewRating)
		);
		// Never the patient's screens (51, 54). Widened by D-W53-100.8 (card w53-w7 §2, screen 92): the sync's line now opens
		// the doctor's «Σύνδεση ημερολογίου»; widened by D-W53-108.8 (card w53-w9 §2, screen 94): the licence's line his
		// «Λογαριασμός γιατρού» — still the doctor's own pages alone.
		for (const link of document.querySelectorAll('[data-testid^="notifications-row-"][href]')) {
			expect(link.getAttribute('href')).toMatch(
				/^\/doctor\/(appointments\/|reviews\?review=|practice-settings\/(calendar-sync|account(\/insurance)?)$)/u
			);
		}
	});

	it('🔴 D-W52-86 / 91: «Η απάντησή σας δεν δημοσιεύτηκε» (`RATING_REPLY_REJECTED`, `RATING`) opens the same review; (negative) a review’s line with an id that is not the server’s, or a target the page does not know, opens nothing', async () => {
		store = [
			...store,
			{
				...store[3],
				id: '018f3c1e-0000-7000-8000-000000000d07',
				kind: 'RATING_REPLY_REJECTED',
				title: 'Η απάντησή σας δεν δημοσιεύτηκε',
				target: { kind: 'RATING', id: DOCTOR_SAMPLE_IDS.reviewRating }
			},
			{
				...store[3],
				id: '018f3c1e-0000-7000-8000-000000000d08',
				target: { kind: 'RATING', id: '<script>' } as never
			},
			{
				...store[3],
				id: '018f3c1e-0000-7000-8000-000000000d09',
				target: { kind: 'REVIEW', id: DOCTOR_SAMPLE_IDS.reviewRating } as never
			}
		];
		draw('/doctor/notifications?filter=all', ALL);
		await shown('rows');
		expect(row('018f3c1e-0000-7000-8000-000000000d07')).toHaveAttribute(
			'href',
			review(DOCTOR_SAMPLE_IDS.reviewRating)
		);
		for (const id of [
			'018f3c1e-0000-7000-8000-000000000d08',
			'018f3c1e-0000-7000-8000-000000000d09'
		]) {
			expect(row(id), id).not.toHaveAttribute('href');
		}
		expect(document.body.innerHTML).not.toContain('<script>');
	});

	it('🔴 D-W52-98 / 102: «Το άρθρο σας δημοσιεύτηκε / δεν δημοσιεύτηκε» (`ARTICLE`) opens that article (`/doctor/articles/<id>`); (negative) an id that is not the server’s opens nothing', async () => {
		store = [
			...store,
			{
				...store[3],
				id: '018f3c1e-0000-7000-8000-000000000d11',
				kind: 'ARTICLE_NOT_PUBLISHED',
				title: 'Το άρθρο σας δεν δημοσιεύτηκε',
				body: '«Χοληστερίνη» · δείτε τι γράφει η ομάδα του eDoctor',
				icon: 'DOCUMENT',
				target: { kind: 'ARTICLE', id: ARTICLE_ID }
			},
			{
				...store[3],
				id: '018f3c1e-0000-7000-8000-000000000d12',
				kind: 'ARTICLE_PUBLISHED',
				title: 'Το άρθρο σας δημοσιεύτηκε',
				icon: 'DOCUMENT',
				target: { kind: 'ARTICLE', id: '<img src=x>' } as never
			}
		];
		draw('/doctor/notifications?filter=all', ALL);
		await shown('rows');
		expect(row('018f3c1e-0000-7000-8000-000000000d11')).toHaveAttribute(
			'href',
			`/doctor/articles/${ARTICLE_ID}`
		);
		expect(row('018f3c1e-0000-7000-8000-000000000d11')).toHaveTextContent(
			'Το άρθρο σας δεν δημοσιεύτηκε'
		);
		expect(row('018f3c1e-0000-7000-8000-000000000d12')).not.toHaveAttribute('href');
		expect(document.body.innerHTML).not.toContain('<img src=x>');
	});

	it('D-W51-90: the glyph of each kind of line — a calendar, a visit to settle, a cancelled one, a star, the sync, the licence', async () => {
		draw('/doctor/notifications?filter=all', ALL);
		await shown('rows');
		const glyphOf = (id: string) => row(id).querySelector('svg')?.getAttribute('data-icon');
		expect(
			[
				DOCTOR_SAMPLE_IDS.request,
				DOCTOR_SAMPLE_IDS.outcome,
				DOCTOR_SAMPLE_IDS.canceled,
				DOCTOR_SAMPLE_IDS.review,
				DOCTOR_SAMPLE_IDS.sync,
				DOCTOR_SAMPLE_IDS.licence
			].map(glyphOf)
		).toEqual([
			'calendar-outline',
			'checkmark-circle-outline',
			'calendar-remove-outline',
			'star-outline',
			'sync-outline',
			'ribbon-outline'
		]);
	});

	// Rewrites «the calendar’s sync and the licence open NOTHING on the web in 5.1» by D-W53-100.8 (card w53-w7 §2, screen
	// 92): «Ο συγχρονισμός σταμάτησε» opens the hub of «Σύνδεση ημερολογίου» — still no id of the connection in the page.
	// Rewrites «the licence still opens nothing» by D-W53-108.8 (card w53-w9 §2, screen 94, U-240.1): the licence's line
	// opens «Λογαριασμός γιατρού» — never with the doctor's id; a press opens it ONE step on and reads the line.
	it('D-W51-90 · 🔴 D-W53-100.8 · D-W53-108.8: the calendar’s sync opens «Σύνδεση ημερολογίου» (`/doctor/practice-settings/calendar-sync`); the licence opens «Λογαριασμός γιατρού» (`/doctor/practice-settings/account`) — no id of theirs in the page; a new one is read at the press', async () => {
		store = store.map((entry) =>
			entry.id === DOCTOR_SAMPLE_IDS.licence ? { ...entry, read: false } : entry
		);
		draw('/doctor/notifications?filter=all', ALL);
		await shown('rows');
		expect(row(DOCTOR_SAMPLE_IDS.sync)).toHaveAttribute(
			'href',
			'/doctor/practice-settings/calendar-sync'
		);
		expect(row(DOCTOR_SAMPLE_IDS.sync).tagName).toBe('A');
		expect(row(DOCTOR_SAMPLE_IDS.licence).tagName).toBe('A');
		expect(row(DOCTOR_SAMPLE_IDS.licence)).toHaveAttribute(
			'href',
			'/doctor/practice-settings/account'
		);
		expect(document.body.innerHTML).not.toContain(DOCTOR_SAMPLE_IDS.connection);
		expect(document.body.innerHTML).not.toContain(DOCTOR_SAMPLE_IDS.doctor);
		await fireEvent.click(row(DOCTOR_SAMPLE_IDS.licence));
		await waitFor(() => expect(posts()).toHaveLength(1));
		expect(posts()[0]).toMatchObject({
			path: `/inbox/me/${DOCTOR_SAMPLE_IDS.licence}/read`,
			query: {}
		});
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/practice-settings/account', {
			state: { doctorNotification: { depth: 1 } },
			persistState: true
		});
		await waitFor(() =>
			expect(screen.queryByTestId(`notifications-row-${DOCTOR_SAMPLE_IDS.licence}-dot`)).toBeNull()
		);
	});

	it('🔴 D-W53-108.8 (screen 94, U-240.3): the two reminders of the insurance (`LIABILITY_INSURANCE_EXPIRING` / `_EXPIRES_TODAY`, `DOCTOR`) open «Ασφάλιση αστικής ευθύνης» (`…/account/insurance`); (negative) a `DOCTOR` line with an id that is not the server’s opens nothing, and no id of the doctor’s is in the page', async () => {
		store = [
			...store,
			{
				...store[5],
				id: '018f3c1e-0000-7000-8000-000000000d21',
				kind: 'LIABILITY_INSURANCE_EXPIRING',
				title: 'Η ασφάλισή σας λήγει σε 30 ημέρες',
				target: { kind: 'DOCTOR', id: DOCTOR_SAMPLE_IDS.doctor }
			},
			{
				...store[5],
				id: '018f3c1e-0000-7000-8000-000000000d22',
				kind: 'LIABILITY_INSURANCE_EXPIRES_TODAY',
				title: 'Η ασφάλισή σας λήγει σήμερα',
				target: { kind: 'DOCTOR', id: DOCTOR_SAMPLE_IDS.doctor }
			},
			{
				...store[5],
				id: '018f3c1e-0000-7000-8000-000000000d23',
				kind: 'LIABILITY_INSURANCE_EXPIRING',
				target: { kind: 'DOCTOR', id: '<img src=x>' } as never
			}
		];
		draw('/doctor/notifications?filter=all', ALL);
		await shown('rows');
		for (const id of [
			'018f3c1e-0000-7000-8000-000000000d21',
			'018f3c1e-0000-7000-8000-000000000d22'
		]) {
			expect(row(id), id).toHaveAttribute('href', '/doctor/practice-settings/account/insurance');
		}
		expect(row('018f3c1e-0000-7000-8000-000000000d23')).not.toHaveAttribute('href');
		expect(row(DOCTOR_SAMPLE_IDS.licence)).toHaveAttribute(
			'href',
			'/doctor/practice-settings/account'
		);
		expect(document.body.innerHTML).not.toContain(DOCTOR_SAMPLE_IDS.doctor);
	});

	it('`sw.js:989` `ap-back`: a press opens the 68 ONE step on in the history (so its «‹» comes back to the list) and reads the line — one request', async () => {
		draw('/doctor/notifications?filter=all', ALL);
		await shown('rows');
		await fireEvent.click(row(DOCTOR_SAMPLE_IDS.request));
		expect(taken).toEqual([true]);
		expect(vi.mocked(goto)).toHaveBeenCalledWith(
			appointment(DOCTOR_SAMPLE_IDS.requestAppointment),
			{
				state: { doctorNotification: { depth: 1 } },
				persistState: true
			}
		);
		await waitFor(() => expect(posts()).toHaveLength(1));
		expect(posts()[0]?.path).toBe(`/inbox/me/${DOCTOR_SAMPLE_IDS.request}/read`);
	});

	// Rewritten by D-W52-91 (card w52-w8): «Νέα κριτική» opens «Κριτικές» at that review, the same way one step on.
	it('the same for «Νέα κριτική» — «Κριτικές» at that review (read already: no request), and (negative) a new tab keeps the link’s own way — nothing taken over', async () => {
		draw('/doctor/notifications?filter=all', ALL);
		await shown('rows');
		await fireEvent.click(row(DOCTOR_SAMPLE_IDS.review));
		expect(vi.mocked(goto)).toHaveBeenCalledWith(review(DOCTOR_SAMPLE_IDS.reviewRating), {
			state: { doctorNotification: { depth: 1 } },
			persistState: true
		});
		expect(posts()).toHaveLength(0);
		vi.mocked(goto).mockClear();
		await fireEvent.click(row(DOCTOR_SAMPLE_IDS.outcome), { metaKey: true });
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
		expect(taken).toEqual([true, false]);
	});
});

describe('D-W51-90 · the rest as screen 63', () => {
	it('«Σήμανση όλων ως διαβασμένων»: ONE request of the doctor’s side (`?side=doctor`); every dot goes', async () => {
		draw('/doctor/notifications?filter=all', ALL);
		await shown('rows');
		expect(screen.getAllByTestId(/^notifications-row-.+-dot$/u)).toHaveLength(3);
		await fireEvent.click(screen.getByTestId('notifications-read-all'));
		await waitFor(() => expect(posts()).toHaveLength(1));
		expect(posts()[0]).toMatchObject({ path: '/inbox/me/read-all', query: { side: 'doctor' } });
		await waitFor(() =>
			expect(screen.queryAllByTestId(/^notifications-row-.+-dot$/u)).toHaveLength(0)
		);
	});

	// Rewrites «… no choices» and «no gear» by D-W53-104.1 (card w53-w8 §2): with no notification the gear stays (screen
	// 63's way, «NO choices, the gear stays»), the doctor's own; the rest as it was.
	it('D-W51-90 · 88 §75 · 🔴 D-W53-104.1: with no notification at all — «Δεν έχετε ειδοποιήσεις» and the doctor’s own words, no choices; the gear stays, his «Ειδοποιήσεις και SMS»', async () => {
		store = [];
		draw('/doctor/notifications', { address: { filter: null } });
		await shown('none');
		expect(screen.getByTestId('notifications-empty-all')).toHaveTextContent(
			'Δεν έχετε ειδοποιήσεις'
		);
		expect(screen.getByTestId('notifications-empty-all')).toHaveTextContent(
			'Εδώ θα βλέπετε ό,τι αλλάζει στα ραντεβού σας: νέα αιτήματα, ακυρώσεις, αλλαγές ώρας, και τις νέες κριτικές.'
		);
		expect(screen.queryByTestId('notifications-filter-new')).toBeNull();
		expect(hrefOf('notifications-settings')).toBe('/doctor/practice-settings/notifications');
	});

	it('the same in English', async () => {
		store = [];
		draw('/en/doctor/notifications', { address: { filter: null } });
		await shown('none');
		expect(screen.getByTestId('notifications-empty-all')).toHaveTextContent(
			'Here you will see what changes in your appointments: new requests, cancellations, time changes, and the new reviews.'
		);
	});

	it('402 / 768 / 1128 / 1440: below 744 «←» to «Μενού»; from 950 the three choices are the left menu and the list is in the middle (screen 63’s measures)', async () => {
		vi.stubGlobal(
			'matchMedia',
			vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
		);
		draw('/doctor/notifications?filter=all', ALL);
		await shown('rows');
		expect(screen.getByTestId('notifications-back')).toHaveClass('tablet:hidden');
		const split = screen.getByTestId('notifications-split');
		expect(split).toContainElement(view());
		expect(screen.getByTestId('notifications-choice')).toHaveTextContent('Όλες');
		expect(screen.getByTestId('notifications-choice')).toHaveClass('hidden', 'split:block');
		expect(screen.getByTestId('notifications-filter-new')).toHaveTextContent('Νέες (3)');
	});
});

describe('🔴 wave 6.1 · screen 95 (round 2) — the till’s licence alone reads his notifications (D-W61-1A)', () => {
	const tillAlone = new DoctorStanding({
		facts: () => ({
			kind: 'payments',
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status: 'ACTIVE', endsAt: '2027-01-01T00:00:00.000Z' }
		}),
		switchTo: vi.fn(async () => true)
	});

	// Rewrites «… and NO gear: «Ειδοποιήσεις και SMS» is a section of «Ρυθμίσεις ιατρείου», none of his» by D-W64-77 (card
	// w64-w7 §3, screen 136, U-324): his gear opens the SAME address, with his own rows alone (the practice's page tests it).
	it('the doctor’s side, «←» his «Μενού», each choice the same page — 🔴 D-W64-77: the gear opens the same address as two licences’ (`/doctor/practice-settings/notifications`)', async () => {
		draw('/doctor/notifications?filter=all', ALL, tillAlone);
		await shown('rows');
		expect(hrefOf('notifications-back')).toBe('/doctor/menu');
		expect(hrefOf('notifications-settings')).toBe('/doctor/practice-settings/notifications');
		expect(hrefOf('notifications-filter-new')).toBe('/doctor/notifications?filter=new');
		const reads = calls.filter((call) => call.method === 'GET');
		expect(reads.length).toBeGreaterThan(0);
		for (const call of reads) expect(call.query.side, call.path).toBe('doctor');
	});

	// Rewrites «… speaks of the till and the account» by D-W64-77 (card w64-w7 §2, screen 136, `sw.js:2298`): the
	// prototype's words of what needs action in the till.
	it('🔴 D-W61-4Y · D-W64-77: with nothing in it, the till-only doctor’s list says what needs action in the till — never appointments', async () => {
		store = [];
		draw('/doctor/notifications', { address: { filter: null } }, tillAlone);
		await shown('none');
		expect(screen.getByTestId('notifications-empty-all')).toHaveTextContent(
			'Εδώ θα βλέπετε ό,τι θέλει κίνηση στο ταμείο: αποδείξεις που δεν δέχτηκε η ΑΑΔΕ, πληρωμές με κάρτα που δεν ξέρουμε αν πέρασαν, και την άδεια ταμείου.'
		);
		expect(screen.getByTestId('notifications-empty-all')).not.toHaveTextContent('ραντεβού');
	});

	it('D-W64-77 · U-140: the till-only empty list in English', async () => {
		store = [];
		draw('/en/doctor/notifications', { address: { filter: null } }, tillAlone);
		await shown('none');
		expect(screen.getByTestId('notifications-empty-all')).toHaveTextContent(
			'Here you will see what needs action at your till: receipts the AADE did not accept, card payments we do not know went through, and your till licence.'
		);
	});

	it('(negative) a doctor with the marketplace’s licence keeps the gear', async () => {
		const both = new DoctorStanding({
			facts: () => ({ kind: 'doctor', notice: null, lastMode: 'DOCTOR', card: null }),
			switchTo: vi.fn(async () => true)
		});
		draw('/doctor/notifications?filter=all', ALL, both);
		await shown('rows');
		expect(hrefOf('notifications-settings')).toBe('/doctor/practice-settings/notifications');
	});
});

describe('🔴 D-W64-K1 · U-324 (96 §3.2): a line leads only to a page the kind of doctor has', () => {
	const ARTICLE_LINE = '018f3c1e-0000-7000-8000-000000000d31';
	const standingOf = (kind: 'doctor' | 'payments', till: 'NONE' | 'ACTIVE' | 'EXPIRED') =>
		new DoctorStanding({
			facts: () => ({
				kind,
				notice: null,
				lastMode: 'DOCTOR',
				card: null,
				...(till === 'NONE' ? {} : { till: { status: till, endsAt: '2027-01-01T00:00:00.000Z' } })
			}),
			switchTo: vi.fn(async () => true)
		});
	// Α the marketplace alone · Β the till's licence alone · Γ both · Δ an ended till alone (a revoked marketplace beside a
	// till is `payments` too, and keeps the lines of its marketplace from before).
	const KINDS = [
		{ case: 'Α', standing: () => standingOf('doctor', 'NONE'), marketplace: true },
		{ case: 'Β', standing: () => standingOf('payments', 'ACTIVE'), marketplace: false },
		{ case: 'Γ', standing: () => standingOf('doctor', 'ACTIVE'), marketplace: true },
		{ case: 'Δ', standing: () => standingOf('payments', 'EXPIRED'), marketplace: false }
	];

	it.each(KINDS)(
		'$case: an appointment, a review, an article, the calendar open their page only with the marketplace; the licence always «Λογαριασμός γιατρού»',
		async ({ standing, marketplace }) => {
			store = [
				...store,
				{
					...store[3],
					id: ARTICLE_LINE,
					kind: 'ARTICLE_PUBLISHED',
					title: 'Το άρθρο σας δημοσιεύτηκε',
					icon: 'DOCUMENT',
					target: { kind: 'ARTICLE', id: ARTICLE_ID }
				}
			];
			draw('/doctor/notifications?filter=all', ALL, standing());
			await shown('rows');
			const pages: [string, string][] = [
				[DOCTOR_SAMPLE_IDS.request, appointment(DOCTOR_SAMPLE_IDS.requestAppointment)],
				[DOCTOR_SAMPLE_IDS.review, review(DOCTOR_SAMPLE_IDS.reviewRating)],
				[ARTICLE_LINE, `/doctor/articles/${ARTICLE_ID}`],
				[DOCTOR_SAMPLE_IDS.sync, '/doctor/practice-settings/calendar-sync']
			];
			for (const [line, href] of pages) {
				if (marketplace) expect(row(line), line).toHaveAttribute('href', href);
				else expect(row(line), line).not.toHaveAttribute('href');
			}
			expect(row(DOCTOR_SAMPLE_IDS.licence)).toHaveAttribute(
				'href',
				'/doctor/practice-settings/account'
			);
		}
	);
});

/*
 * Wave 6.4 · screen 136 «Ειδοποιήσεις ταμείου» (D-W64-71 … 79; card w64-w7 §2 / §4): the till's lines in the doctor's own
 * list (75) — each with the tab's cash register, the server's words, and where it is fixed.
 */
describe('🔴 D-W64-74 · screen 136: a line of the till opens where it is fixed', () => {
	const ids = DOCTOR_TILL_SAMPLE_IDS;
	const CART = '018f3c1e-0000-7000-8000-000000000ed1';
	const ORIGINAL = '018f3c1e-0000-7000-8000-000000000ed2';
	const CREDIT = '018f3c1e-0000-7000-8000-000000000ed3';
	const standingOf = (kind: 'doctor' | 'payments', till: 'NONE' | 'ACTIVE' | 'EXPIRED') =>
		new DoctorStanding({
			facts: () => ({
				kind,
				notice: null,
				lastMode: 'DOCTOR',
				card: null,
				...(till === 'NONE' ? {} : { till: { status: till, endsAt: '2027-01-01T00:00:00.000Z' } })
			}),
			switchTo: vi.fn(async () => true)
		});
	/** One payment as `GET …/payment-attempts/<id>` answers it (`w64-b4`): a sale of a receipt, or a refund. */
	const payment = (id: string, change: Record<string, unknown> = {}) => ({
		id,
		phase: 'UNCERTAIN',
		place: {
			kind: 'WEBECR',
			id: '018f3c1e-0000-7000-8000-000000000ef1',
			name: 'Τερματικό',
			provider: 'webecr'
		},
		method: 'pos',
		amountInCents: 6000,
		series: { name: null, abbreviation: 'ΑΠΥ-Α', number: 60 },
		itemCount: 1,
		customerName: null,
		delivery: { method: 'PRINT', recipientMasked: null, printsOnTarget: false },
		expiresAt: null,
		serverNow: '2026-11-12T10:00:00.000Z',
		pollIntervalMs: 2000,
		cancellable: false,
		documentId: null,
		cartId: CART,
		outcome: 'UNCERTAIN',
		kind: 'SALE',
		...change
	});
	const refund = (original: unknown) =>
		payment(ids.refundAttempt, {
			kind: 'REFUND',
			cartId: null,
			refund: { creditNote: { id: CREDIT, abbreviation: 'ΠΣΛ-Α', number: 4 }, original }
		});
	const gets = (needle: string) =>
		calls.filter((call) => call.method === 'GET' && call.path.includes(needle));
	const TILL = '/doctor/till-attention';
	/** 🔴 D-W64-7C: the history receipt a `MANUAL_REVIEW` payment of no cart is of (the seed's). */
	const HISTORY = '018f3c1e-0000-7000-8000-000000000ed4';

	beforeEach(() => {
		store = sampleDoctorTillInboxItems();
	});

	// Rewritten by D-W64-93 · D-W64-96 (card w64-w9, «αντί για `doctor/till`, D-W64-7A»): the export's line leads to 138 now.
	it('🔴 D-W64-74 · D-W64-03 (`docs.js` `ntfHook`, `136-notify/shots/w-1440-inbox.png`): Γ — every line of the till with the cash register, its title and «λόγος · ποσό · ποιος» as the server wrote them, and where it is fixed: 101, 134, 135, 135 (the card and the refund until the press reads them), 135, 138, 94', async () => {
		draw('/doctor/notifications?filter=all', ALL, standingOf('doctor', 'ACTIVE'));
		await shown('rows');
		const all = [
			ids.blocked,
			ids.rejected,
			ids.many,
			ids.card,
			ids.refund,
			ids.overdue,
			ids.exported,
			ids.licence
		];
		expect(all.map((id) => row(id).querySelector('svg')?.getAttribute('data-icon'))).toEqual(
			Array(8).fill('till-register-outline')
		);
		expect(all.map((id) => row(id).getAttribute('href'))).toEqual([
			'/doctor/till-settings/provider',
			`/doctor/till-documents/${ids.document}/fix`,
			TILL,
			TILL,
			TILL,
			TILL,
			'/doctor/till-export',
			'/doctor/practice-settings/account'
		]);
		expect(screen.getByTestId(`notifications-row-${ids.rejected}-title`)).toHaveTextContent(
			'Η ΑΑΔΕ δεν δέχτηκε την ΑΠΥ-Α 125'
		);
		expect(screen.getByTestId(`notifications-row-${ids.rejected}-body`)).toHaveTextContent(
			'Δεν βρήκε την πληρωμή με κάρτα · 40,00 € · Ελένη Σταύρου'
		);
		expect(screen.getByTestId(`notifications-row-${ids.rejected}-when`)).toHaveTextContent(
			/πριν από|τώρα|Χθες|Νοεμβρίου/u
		);
		// No id of the doctor, of a waiting receipt of 135, of a payment or of an export in the page.
		for (const id of [
			DOCTOR_SAMPLE_IDS.doctor,
			ids.overdueDocument,
			ids.cardAttempt,
			ids.refundAttempt,
			ids.export
		]) {
			expect(document.body.innerHTML, id).not.toContain(id);
		}
		expect(gets('payment-attempts')).toHaveLength(0);
	});

	it('🔴 D-W64-74 · card §2 «το πίσω γυρίζει στη λίστα»: a press opens ONE step on, counted by the page that goes back — 134 by `tillFix`, 135 by `tillAttention`; 101, 96 and 94 as every line (`doctorNotification`); the line is read', async () => {
		draw('/doctor/notifications?filter=all', ALL, standingOf('doctor', 'ACTIVE'));
		await shown('rows');
		const press = async (id: string) => {
			vi.mocked(goto).mockClear();
			await fireEvent.click(row(id));
			return vi.mocked(goto).mock.calls;
		};
		expect(await press(ids.rejected)).toEqual([
			[
				`/doctor/till-documents/${ids.document}/fix`,
				{ state: { tillFix: { depth: 1 } }, persistState: true }
			]
		]);
		expect(await press(ids.many)).toEqual([
			[TILL, { state: { tillAttention: { depth: 1 } }, persistState: true }]
		]);
		expect(await press(ids.overdue)).toEqual([
			[TILL, { state: { tillAttention: { depth: 1 } }, persistState: true }]
		]);
		expect(await press(ids.blocked)).toEqual([
			[
				'/doctor/till-settings/provider',
				{ state: { doctorNotification: { depth: 1 } }, persistState: true }
			]
		]);
		// Rewritten by D-W64-93 · D-W64-96 (card w64-w9): 138, one step on counted by `tillExport` — the press reads the send's
		// period first (none in the history here: 138 as it opens; its own guard below reads one).
		vi.mocked(goto).mockClear();
		await fireEvent.click(row(ids.exported));
		await waitFor(() =>
			expect(vi.mocked(goto).mock.calls).toEqual([
				['/doctor/till-export', { state: { tillExport: { depth: 1 } }, persistState: true }]
			])
		);
		expect(await press(ids.licence)).toEqual([
			[
				'/doctor/practice-settings/account',
				{ state: { doctorNotification: { depth: 1 } }, persistState: true }
			]
		]);
		expect(taken.every(Boolean)).toBe(true);
		await waitFor(() =>
			expect(posts().map((call) => call.path)).toEqual(
				expect.arrayContaining([
					`/inbox/me/${ids.rejected}/read`,
					`/inbox/me/${ids.many}/read`,
					`/inbox/me/${ids.blocked}/read`
				])
			)
		);
	});

	it('🔴 D-W64-72.3 · D-W64-74: «Δεν ξέρουμε αν πέρασε η κάρτα» — the payment read FIRST (ONE `GET`), then its 113 / 114 by its receipt; «Δεν ξέρουμε αν έγινε η επιστροφή» — its 133 by the original it cancels', async () => {
		attempts[ids.cardAttempt] = payment(ids.cardAttempt);
		attempts[ids.refundAttempt] = refund({ id: ORIGINAL, abbreviation: 'ΑΠΥ-Α', number: 128 });
		draw('/doctor/notifications?filter=all', ALL, standingOf('doctor', 'ACTIVE'));
		await shown('rows');
		vi.mocked(goto).mockClear();
		await fireEvent.click(row(ids.card));
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(
				`/doctor/till-sale/${CART}/payments/${ids.cardAttempt}`
			)
		);
		expect(gets(`payment-attempts/${ids.cardAttempt}`)).toHaveLength(1);
		expect(vi.mocked(goto)).not.toHaveBeenCalledWith(TILL, expect.anything());
		vi.mocked(goto).mockClear();
		await fireEvent.click(row(ids.refund));
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(
				`/doctor/till-documents/${ORIGINAL}/refund/${ids.refundAttempt}`
			)
		);
		expect(gets(`payment-attempts/${ids.refundAttempt}`)).toHaveLength(1);
		expect(taken).toEqual([true, true]);
	});

	it('D-W64-74 · D-W64-4C: a refund whose original is gone opens 133 by its credit note (the page moves itself to what the server names)', async () => {
		attempts[ids.refundAttempt] = refund(null);
		draw('/doctor/notifications?filter=all', ALL, standingOf('payments', 'ACTIVE'));
		await shown('rows');
		vi.mocked(goto).mockClear();
		await fireEvent.click(row(ids.refund));
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(
				`/doctor/till-documents/${CREDIT}/refund/${ids.refundAttempt}`
			)
		);
	});

	// Rewritten by w64-w7b (live check of 136, Γ at 402: a press of the first «…/till-attention» link — the card of the
	// seed's history receipt, a payment with no receipt to address it by — stayed on the list): a card or a refund whose own
	// page cannot be opened goes to the line's own link, 135, one step on; never «Δεν μπορέσαμε…» with the doctor left there.
	// Widened by D-W64-7C (w64-w7c): these payments name no document either — the line's own link, 135.
	it('🔴 w64-w7b · D-W64-74: a payment its page cannot be opened for — a sale with no receipt (the seed’s MANUAL_REVIEW of a history receipt), a refund the server does not name as one, one gone (404) — opens the line’s own link, 135, one step on (`tillAttention`), no message; a new tab keeps the link’s way and reads nothing', async () => {
		attempts[ids.cardAttempt] = payment(ids.cardAttempt, {
			phase: 'MANUAL_REVIEW',
			outcome: 'MANUAL_REVIEW',
			cartId: null
		});
		attempts[ids.refundAttempt] = payment(ids.refundAttempt, { cartId: null });
		const toasts = new ToastState();
		const show = vi.spyOn(toasts, 'show');
		draw('/doctor/notifications?filter=all', ALL, standingOf('doctor', 'ACTIVE'), toasts);
		await shown('rows');
		const toAttention = [TILL, { state: { tillAttention: { depth: 1 } }, persistState: true }];
		for (const id of [ids.card, ids.refund]) {
			vi.mocked(goto).mockClear();
			await fireEvent.click(row(id));
			await waitFor(() => expect(vi.mocked(goto).mock.calls, id).toEqual([toAttention]));
		}
		// Gone: the server no longer has it (a read is fresh at every press: nothing kept answers for it).
		delete attempts[ids.cardAttempt];
		expect(gets(`payment-attempts/${ids.cardAttempt}`)).toHaveLength(1);
		vi.mocked(goto).mockClear();
		await fireEvent.click(row(ids.card));
		await waitFor(() => expect(vi.mocked(goto).mock.calls).toEqual([toAttention]));
		expect(gets(`payment-attempts/${ids.cardAttempt}`)).toHaveLength(2);
		expect(show).not.toHaveBeenCalled();
		const before = gets('payment-attempts').length;
		vi.mocked(goto).mockClear();
		await fireEvent.click(row(ids.card), { metaKey: true });
		expect(gets('payment-attempts')).toHaveLength(before);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
		expect(taken.at(-1)).toBe(false);
	});

	// Rewritten by D-W64-7C (w64-w7c, `97` §4.7): the live card's payment, of no receipt but of a document, opens that
	// document's 131 one step on (`tillDocument`), no longer 135; the two lines of 135 as before.
	it('🔴 w64-w7b · w64-w7c · D-W64-7C (the live check’s own press, Γ `demo-doctor-active`, 402): the FIRST «/doctor/till-attention» link of the list, as the seed orders it — the card nobody declared (a `MANUAL_REVIEW` of a history receipt, no cart) above «2 αποδείξεις…» and «… 36 ώρες» — opens its document’s 131; each of those two opens 135', async () => {
		// The server's order is `occurredAt desc`: the seed tells the card 10′ after its payment (or a minute ago), above both.
		const lines = sampleDoctorTillInboxItems();
		const card = {
			...(lines.find((entry) => entry.id === ids.card) as SampleInboxItem),
			occurredAt: '2026-11-12T09:59:00.000Z'
		};
		store = [card, ...lines.filter((entry) => entry.id !== ids.card)];
		attempts[ids.cardAttempt] = payment(ids.cardAttempt, {
			phase: 'MANUAL_REVIEW',
			outcome: 'MANUAL_REVIEW',
			cartId: null,
			erpFinancialDocumentId: HISTORY
		});
		draw('/doctor/notifications?filter=all', ALL, standingOf('doctor', 'ACTIVE'));
		await shown('rows');
		const first = document.querySelector<HTMLAnchorElement>('a[href="/doctor/till-attention"]');
		expect(first).toBe(row(ids.card));
		vi.mocked(goto).mockClear();
		await fireEvent.click(first as HTMLAnchorElement);
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith(`/doctor/till-documents/${HISTORY}`, {
				state: { tillDocument: { depth: 1 } },
				persistState: true
			})
		);
		for (const id of [ids.many, ids.overdue]) {
			vi.mocked(goto).mockClear();
			await fireEvent.click(row(id));
			expect(vi.mocked(goto).mock.calls, id).toEqual([
				[TILL, { state: { tillAttention: { depth: 1 } }, persistState: true }]
			]);
		}
	});

	it('🔴 w64-w7c · D-W64-7C (U-309): a card payment with no receipt of its own opens the 131 of the document it is of, one step on (`tillDocument`: its «‹» comes back to the list) — the press reads ONE payment, no message', async () => {
		attempts[ids.cardAttempt] = payment(ids.cardAttempt, {
			phase: 'MANUAL_REVIEW',
			outcome: 'MANUAL_REVIEW',
			cartId: null,
			erpFinancialDocumentId: HISTORY
		});
		const toasts = new ToastState();
		const show = vi.spyOn(toasts, 'show');
		draw('/doctor/notifications?filter=all', ALL, standingOf('payments', 'ACTIVE'), toasts);
		await shown('rows');
		vi.mocked(goto).mockClear();
		await fireEvent.click(row(ids.card));
		await waitFor(() =>
			expect(vi.mocked(goto).mock.calls).toEqual([
				[
					`/doctor/till-documents/${HISTORY}`,
					{ state: { tillDocument: { depth: 1 } }, persistState: true }
				]
			])
		);
		expect(gets(`payment-attempts/${ids.cardAttempt}`)).toHaveLength(1);
		expect(show).not.toHaveBeenCalled();
	});

	it('w64-w7b (negative): a session that ended (401) on the payment’s read opens nothing — the session’s end takes over', async () => {
		draw('/doctor/notifications?filter=all', ALL, standingOf('doctor', 'ACTIVE'));
		await shown('rows');
		refuse401 = true;
		vi.mocked(goto).mockClear();
		await fireEvent.click(row(ids.card));
		await waitFor(() => expect(gets(`payment-attempts/${ids.cardAttempt}`)).toHaveLength(1));
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 D-W64-93 · D-W64-96 (card w64-w9): «Η εξαγωγή … στάλθηκε» opens 138 on ITS period — the press reads the history and finds the send by its id (a quarter, its office); the id never reaches the page', async () => {
		const office = '018f3c1e-0000-7000-8000-000000000ee1';
		exportSends = [
			{
				id: ids.export,
				from: '2026-07-01',
				to: '2026-09-30',
				officeId: office,
				trigger: 'MANUAL',
				status: 'SENT',
				recipientMasked: 'a***t@example.test',
				documents: 212,
				sentAt: '2026-10-05T08:42:00.000Z',
				settledAt: null
			}
		];
		draw('/doctor/notifications?filter=all', ALL, standingOf('doctor', 'ACTIVE'));
		await shown('rows');
		expect(row(ids.exported)).toHaveAttribute('href', '/doctor/till-export');
		vi.mocked(goto).mockClear();
		await fireEvent.click(row(ids.exported));
		await waitFor(() =>
			expect(vi.mocked(goto).mock.calls).toEqual([
				[
					`/doctor/till-export?period=quarter&from=2026-07-01&to=2026-09-30&officeId=${office}`,
					{ state: { tillExport: { depth: 1 } }, persistState: true }
				]
			])
		);
		expect(gets('accountant-export/sends')).toHaveLength(1);
		expect(document.body.innerHTML).not.toContain(ids.export);
	});

	it('🔴 D-W64-94 (card w64-w9): «Η εξαγωγή {μήνα} δεν στάλθηκε» (HELD, the doctor’s id) opens 138 on the month before its own — in its link, no read of the history', async () => {
		store = [
			{
				...sampleDoctorTillInboxItems()[0],
				id: ids.exported,
				kind: 'TILL_EXPORT_HELD',
				title: 'Η εξαγωγή Νοεμβρίου δεν στάλθηκε',
				body: '2 αποδείξεις περιμένουν διόρθωση',
				// 2 December 08:00 in Athens: the monthly send of the 2nd tells of November.
				occurredAt: '2026-12-02T06:00:00.000Z',
				target: { kind: 'TILL_EXPORT', id: DOCTOR_SAMPLE_IDS.doctor }
			}
		];
		draw('/doctor/notifications?filter=all', ALL, standingOf('payments', 'ACTIVE'));
		await shown('rows');
		const held = '/doctor/till-export?period=month&from=2026-11-01&to=2026-11-30';
		expect(row(ids.exported)).toHaveAttribute('href', held);
		vi.mocked(goto).mockClear();
		await fireEvent.click(row(ids.exported));
		expect(vi.mocked(goto).mock.calls).toEqual([
			[held, { state: { tillExport: { depth: 1 } }, persistState: true }]
		]);
		expect(gets('accountant-export/sends')).toHaveLength(0);
		expect(document.body.innerHTML).not.toContain(DOCTOR_SAMPLE_IDS.doctor);
	});

	// 🔴 D-W64-77 (U-324): the four kinds of doctor — Α the marketplace alone, Β the till alone, Γ both, Δ an ended till alone.
	it.each([
		{ case: 'Α', standing: () => standingOf('doctor', 'NONE'), till: false },
		{ case: 'Β', standing: () => standingOf('payments', 'ACTIVE'), till: true },
		{ case: 'Γ', standing: () => standingOf('doctor', 'ACTIVE'), till: true },
		{ case: 'Δ', standing: () => standingOf('payments', 'EXPIRED'), till: true }
	])(
		'🔴 D-W64-77: $case — a line of the till leads to its page only with a till’s licence (Α never: the server sends him none); the till’s licence always «Λογαριασμός γιατρού»; the gear his 93 in every kind',
		async ({ standing, till }) => {
			draw('/doctor/notifications?filter=all', ALL, standing());
			await shown('rows');
			for (const [id, href] of [
				[ids.blocked, '/doctor/till-settings/provider'],
				[ids.rejected, `/doctor/till-documents/${ids.document}/fix`],
				[ids.many, TILL],
				[ids.card, TILL],
				// Rewritten by D-W64-93 · D-W64-96 (card w64-w9): 138.
				[ids.exported, '/doctor/till-export']
			] as const) {
				if (till) expect(row(id), id).toHaveAttribute('href', href);
				else expect(row(id), id).not.toHaveAttribute('href');
			}
			expect(row(ids.licence)).toHaveAttribute('href', '/doctor/practice-settings/account');
			expect(hrefOf('notifications-settings')).toBe('/doctor/practice-settings/notifications');
		}
	);

	it('D-W64-74 · U-65.6 (negative): the server’s words of a till line stay text — markup in a title or a second line is never HTML', async () => {
		store = [
			{
				...sampleDoctorTillInboxItems()[1],
				title: '<img src=x onerror=alert(1)>',
				body: '<script>alert(1)</script> · 40,00 €'
			}
		];
		draw('/doctor/notifications?filter=all', ALL, standingOf('doctor', 'ACTIVE'));
		await shown('rows');
		expect(screen.getByTestId(`notifications-row-${ids.rejected}-title`)).toHaveTextContent(
			'<img src=x onerror=alert(1)>'
		);
		expect(document.body.querySelector('img[src="x"]')).toBeNull();
		expect(document.body.querySelector('script')).toBeNull();
	});
});
