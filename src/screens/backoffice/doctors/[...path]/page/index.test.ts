import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/svelte-query';
import { goto } from '$app/navigation';
import { page as appPage } from '$app/state';
import { forgetStaffSession } from '$modules/backoffice/api/client';
import {
	sampleDoctorCard,
	sampleDoctorId,
	sampleDoctorRow
} from '$modules/backoffice/api/doctors/doctors.sample';
import type {
	BackofficeDoctorsAddress,
	BackofficeDoctorsList
} from '$modules/backoffice/lib/paths';
import { useBackofficeDoctorsScreen } from '../hooks';
import Harness from './screen.harness.svelte';

/*
 * Wave 7.2 · `/backoffice/doctors/**`: which part each address opens, and where every one of them leads. The server is
 * stubbed at `fetch`: the list and one card; what it does not know is a 404. Made-up people and ids only.
 */

const ID = sampleDoctorId(1);
const LICENSE = '0193f000-0000-7000-8000-000000000e01';
const LIST: BackofficeDoctorsList = { filter: 'expiring', q: 'νίκος' };
const SEARCH = `?${new URLSearchParams({ view: 'expiring', q: 'νίκος' })}`;
const BASE = '/backoffice/doctors';

let searched: (string | null)[] = [];

beforeEach(() => {
	forgetStaffSession();
	searched = [];
	appPage.state = {};
	appPage.url = new URL('http://localhost/backoffice/doctors');
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: string) => {
			const url = new URL(String(input));
			const path = url.pathname.replace(/^.*\/api\/v1/u, '');
			if (path === '/doctor/backoffice/doctors') searched.push(url.searchParams.get('q'));
			const known: Record<string, unknown> = {
				'/auth/staff/me': {},
				'/doctor/backoffice/doctors': {
					items: [sampleDoctorRow(1)],
					nextCursor: null,
					counts: { waiting: 0, expiring: 1, expired: 0, banned: 0 }
				},
				[`/doctor/backoffice/doctors/${ID}`]: sampleDoctorCard(1)
			};
			const found = Object.hasOwn(known, path);
			return new Response(JSON.stringify({ status: 'x', message: 'x', data: known[path] }), {
				status: found ? 200 : 404
			});
		})
	);
});
afterEach(() => {
	appPage.state = {};
	appPage.url = new URL('http://localhost/');
	vi.unstubAllGlobals();
});

function open(address: BackofficeDoctorsAddress) {
	const client = new QueryClient({
		defaultOptions: { queries: { retryDelay: 0, gcTime: Infinity } }
	});
	return render(Harness, { props: { client, data: { address } } });
}
const linksOf = (address: BackofficeDoctorsAddress) =>
	useBackofficeDoctorsScreen(() => ({ address }));

describe('what each address opens beside the list', () => {
	it('the card, with the licences, the SMS and the latest actions in their places', async () => {
		open({ view: 'doctor', doctorId: ID, list: LIST });
		await waitFor(() =>
			expect(screen.getByTestId('backoffice-doctor')).toHaveAttribute('data-state', 'ready')
		);
		const order = [
			'doctor-approval',
			'backoffice-licenses-summary',
			'backoffice-packages-summary',
			'doctor-contact',
			'recent-actions',
			'doctor-account'
		].map((id) => within(screen.getByTestId('backoffice-doctor')).getByTestId(id));
		order.reduce((before, after) => {
			expect(before.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
			return after;
		});
		expect(screen.getByTestId('backoffice-doctor-back')).toHaveAttribute('href', BASE + SEARCH);
		expect(document.title).toContain('Γιατροί');
	});

	it.each([
		[{ view: 'licenses' }, 'backoffice-licenses'],
		[{ view: 'new-license', target: 'both' }, 'backoffice-license-form'],
		[{ view: 'change-license', licenseId: LICENSE }, 'backoffice-license-change'],
		[{ view: 'sms' }, 'backoffice-packages'],
		[{ view: 'new-sms' }, 'backoffice-package-form']
	] as const)('%o ⇒ %s, never the card', async (part, prefix) => {
		const { container } = open({ ...part, doctorId: ID, list: LIST } as BackofficeDoctorsAddress);
		await waitFor(() =>
			expect(container.querySelector(`[data-testid^="${prefix}"]`)).not.toBeNull()
		);
		expect(screen.queryByTestId('backoffice-doctor')).not.toBeInTheDocument();
	});

	it('the list alone opens nothing', async () => {
		open({ view: 'list', list: { filter: 'all', q: '' } });
		await waitFor(() =>
			expect(screen.getByTestId('doctors')).toHaveAttribute('data-state', 'ready')
		);
		expect(screen.getByTestId('doctors-choose')).toBeInTheDocument();
		expect(screen.queryByTestId('backoffice-doctor')).not.toBeInTheDocument();
	});
});

describe('every address keeps the list as it was', () => {
	it('the parts of the card, a new licence with both of its searches', () => {
		const { partLinks, doctorLinks } = linksOf({ view: 'doctor', doctorId: ID, list: LIST });
		expect(partLinks).toMatchObject({
			doctor: `${BASE}/${ID}${SEARCH}`,
			licenses: `${BASE}/${ID}/licenses${SEARCH}`,
			packages: `${BASE}/${ID}/sms${SEARCH}`,
			newPackage: `${BASE}/${ID}/sms/new${SEARCH}`
		});
		expect(partLinks?.newLicense('both')).toBe(
			`${BASE}/${ID}/licenses/new?for=both&${SEARCH.slice(1)}`
		);
		expect(partLinks?.newLicense(null)).toBe(`${BASE}/${ID}/licenses/new${SEARCH}`);
		// «Κάλυψη κενού»: the same form, told to open on the days before the next licence.
		expect(partLinks?.newLicense('payments', true)).toBe(
			`${BASE}/${ID}/licenses/new?for=payments&cover=1&${SEARCH.slice(1)}`
		);
		expect(partLinks?.changeLicense(LICENSE)).toBe(
			`${BASE}/${ID}/licenses/${LICENSE}/change${SEARCH}`
		);
		expect(doctorLinks.publicProfile('nikos-alexiou')).toBe('/doctors/nikos-alexiou');
	});

	it.each([
		[{ view: 'list' }, ''],
		[{ view: 'new-doctor' }, '/new'],
		[{ view: 'doctor', doctorId: ID }, `/${ID}`],
		[{ view: 'licenses', doctorId: ID }, `/${ID}/licenses`],
		[{ view: 'new-license', doctorId: ID, target: 'payments' }, `/${ID}/licenses/new?for=payments`],
		[
			{ view: 'change-license', doctorId: ID, licenseId: LICENSE },
			`/${ID}/licenses/${LICENSE}/change`
		],
		[{ view: 'sms', doctorId: ID }, `/${ID}/sms`],
		[{ view: 'new-sms', doctorId: ID }, `/${ID}/sms/new`]
	])('another choice on %o stays on it', (part, path) => {
		const { listLinks } = linksOf({ ...part, list: LIST } as BackofficeDoctorsAddress);
		expect(listLinks.here({ filter: 'all', q: '' })).toBe(BASE + path);
		expect(listLinks.here({ filter: 'banned', q: '' })).toBe(
			`${BASE}${path}${path.includes('?') ? '&' : '?'}view=banned`
		);
	});

	it('in English every address is English', () => {
		appPage.url = new URL('http://localhost/en/backoffice/doctors');
		const { listLinks, doctorLinks } = linksOf({ view: 'list', list: LIST });
		expect(listLinks.at(ID, LIST)).toBe(`/en${BASE}/${ID}${SEARCH}`);
		expect(doctorLinks.publicProfile('nikos-alexiou')).toBe('/en/doctors/nikos-alexiou');
	});
});

describe('🔴 a search that is no name is in no address', () => {
	const PRIVATE = [
		['a tax number', '098765432'],
		['a mobile', '+306977654321'],
		['an email', 'nikos.alexiou@example.gr']
	];
	const ALL: BackofficeDoctorsList = { filter: 'all', q: '' };
	const field = () => screen.getByTestId('doctors-search');
	const loaded = () =>
		waitFor(() => expect(screen.getByTestId('doctors')).toHaveAttribute('data-state', 'ready'));

	it.each(PRIVATE)(
		'%s in the page’s state: the list searches with it, no link says it',
		async (_, q) => {
			appPage.state = { backofficeDoctors: { q } };
			const { container } = open({ view: 'doctor', doctorId: ID, list: ALL });
			await loaded();
			expect(field()).toHaveValue(q);
			expect(searched).toEqual([q]);
			await waitFor(() =>
				expect(screen.getByTestId('backoffice-doctor')).toHaveAttribute('data-state', 'ready')
			);
			const inside = [...container.querySelectorAll('a')].map((link) =>
				decodeURIComponent(link.getAttribute('href') ?? '')
			);
			const addresses = inside.filter((href) => href.startsWith('/'));
			expect(addresses.length).toBeGreaterThanOrEqual(3);
			expect(addresses.filter((href) => href.includes(q) || href.includes('q='))).toEqual([]);
			expect(goto).not.toHaveBeenCalled();
		}
	);

	it.each(PRIVATE)('%s is in none of the addresses the screen writes', (_, q) => {
		appPage.state = { backofficeDoctors: { q } };
		const { address, listLinks, doctorLinks, partLinks } = linksOf({
			view: 'doctor',
			doctorId: ID,
			list: { filter: 'waiting', q: '' }
		});
		expect(address.list.q).toBe(q);
		const written = [
			listLinks.at(ID, address.list),
			listLinks.here(address.list),
			doctorLinks.back,
			partLinks?.doctor,
			partLinks?.licenses,
			partLinks?.newLicense('both'),
			partLinks?.changeLicense(LICENSE),
			partLinks?.packages,
			partLinks?.newPackage
		];
		for (const href of written) {
			const { searchParams } = new URL(href ?? '', 'http://localhost');
			expect(searchParams.get('view')).toBe('waiting');
			expect(searchParams.has('q')).toBe(false);
		}
	});

	it.each(PRIVATE)('%s that came in the address leaves it at once', async (_, q) => {
		open({ view: 'list', list: { filter: 'waiting', q } });
		await waitFor(() =>
			expect(goto).toHaveBeenCalledExactlyOnceWith(`${BASE}?view=waiting`, {
				replace: true,
				reset: false,
				state: { backofficeDoctors: { q } }
			})
		);
		expect(field()).toHaveValue(q);
	});

	it('a name stays in the address', async () => {
		open({ view: 'list', list: { filter: 'all', q: 'νίκος' } });
		await loaded();
		expect(goto).not.toHaveBeenCalled();
		expect(screen.getByTestId('doctors-row')).toHaveAttribute(
			'href',
			`${BASE}/${ID}?${new URLSearchParams({ q: 'νίκος' })}`
		);
	});

	it('the licences beside the list leave it as it was; the bare list starts without a search', async () => {
		appPage.state = { backofficeDoctors: { q: '098765432' } };
		const { rerender } = open({ view: 'doctor', doctorId: ID, list: ALL });
		await loaded();
		appPage.state = { backofficeDoctorPart: { depth: 1 } };
		await rerender({ data: { address: { view: 'licenses', doctorId: ID, list: ALL } } });
		expect(field()).toHaveValue('098765432');
		appPage.state = {};
		await rerender({ data: { address: { view: 'list', list: ALL } } });
		await waitFor(() => expect(field()).toHaveValue(''));
	});
});

describe('the doctor’s own pages, from the card and from the list (screens 150, 151)', () => {
	const ALL: BackofficeDoctorsList = { filter: 'all', q: '' };
	function serve(patch: Record<string, unknown>) {
		const answer = vi.mocked(fetch).getMockImplementation();
		vi.mocked(fetch).mockImplementation(async (input, init) =>
			String(input).endsWith(`/doctor/backoffice/doctors/${ID}`)
				? new Response(JSON.stringify({ data: sampleDoctorCard(1, patch) }))
				: ((await answer?.(input, init)) as Response)
		);
	}

	it.each([
		[{ completedAt: null, approval: 'incomplete' }, 'Συνέχεια εγγραφής', 'registration'],
		[{}, 'Ρύθμιση γιατρού', 'setup']
	])('%o ⇒ «%s»', async (patch, label, part) => {
		serve(patch);
		open({ view: 'doctor', doctorId: ID, list: ALL });
		const link = await screen.findByTestId('doctor-work');
		expect(link).toHaveTextContent(label);
		expect(link).toHaveAttribute('href', `${BASE}/${ID}/${part}`);
	});

	it('a banned account has neither', async () => {
		serve({ banned: true, ban: { at: '2026-12-20T10:00:00.000Z', reason: 'x', byName: 'x' } });
		open({ view: 'doctor', doctorId: ID, list: ALL });
		await waitFor(() =>
			expect(screen.getByTestId('backoffice-doctor')).toHaveAttribute('data-state', 'ready')
		);
		expect(screen.queryByTestId('doctor-work')).not.toBeInTheDocument();
	});

	it('«Νέα εγγραφή γιατρού» keeps the list, and opens beside it', async () => {
		open({ view: 'new-doctor', list: { filter: 'waiting', q: '' } });
		expect(screen.getByTestId('doctors-new')).toHaveAttribute('href', `${BASE}/new?view=waiting`);
		expect(screen.getByTestId('backoffice-new-doctor')).toBeInTheDocument();
	});

	describe('whose account it is', () => {
		const ACCOUNT = '0193f000-0000-7000-8000-000000000a01';
		let lookups: unknown[] = [];
		let starts: (string | undefined)[] = [];
		let found: Record<string, unknown>[] = [];
		beforeEach(() => {
			lookups = [];
			starts = [];
			found = [];
			const answer = vi.mocked(fetch).getMockImplementation();
			vi.mocked(fetch).mockImplementation(async (input, init) => {
				if (String(input).endsWith('/doctor/backoffice/registrations/lookup')) {
					lookups.push(JSON.parse(String(init?.body)));
					const data = found.length > 1 ? found.shift() : found[0];
					return new Response(JSON.stringify({ data }), { status: data ? 200 : 404 });
				}
				if (String(input).endsWith('/doctor/onboarding/start')) {
					starts.push((init?.headers as Record<string, string>)['X-Doctor-Account']);
					return new Response(JSON.stringify({ data: {} }));
				}
				return (await answer?.(input, init)) as Response;
			});
		});
		async function find(words: string) {
			open({ view: 'new-doctor', list: ALL });
			await userEvent.type(screen.getByTestId('backoffice-new-doctor-identifier'), words);
			await userEvent.click(screen.getByTestId('backoffice-new-doctor-find'));
		}

		it('🔴 no doctor yet: «Έναρξη» starts it for that account, and its sign-up opens; the words are in no address', async () => {
			found = [
				{ tenantUserId: ACCOUNT, name: 'Νίκος Αλεξίου', doctorId: null, state: 'no-doctor' },
				{ tenantUserId: ACCOUNT, name: 'Νίκος Αλεξίου', doctorId: ID, state: 'in-progress' }
			];
			await find('697 765 4321');
			expect(await screen.findByTestId('backoffice-new-doctor-found')).toHaveTextContent(
				'Νίκος Αλεξίου'
			);
			const start = screen.getByTestId('backoffice-new-doctor-start');
			await userEvent.dblClick(start);
			await waitFor(() =>
				expect(goto).toHaveBeenCalledExactlyOnceWith(`${BASE}/${ID}/registration`, {
					replace: true
				})
			);
			expect(starts).toEqual([ACCOUNT]);
			expect(lookups).toEqual([{ identifier: '+306977654321' }, { identifier: '+306977654321' }]);
			for (const [asked] of vi.mocked(fetch).mock.calls) {
				expect(decodeURIComponent(String(asked))).not.toMatch(/697|7654321/u);
			}
		});

		it('nobody’s: the doctor signs up first', async () => {
			await find('nikos@example.gr');
			expect(
				await screen.findByText(
					'Δεν υπάρχει λογαριασμός με αυτό το στοιχείο. Ο γιατρός κάνει πρώτα εγγραφή στο eDoctor.'
				)
			).toBeInTheDocument();
			expect(screen.queryByTestId('backoffice-new-doctor-found')).not.toBeInTheDocument();
		});

		it.each([
			['completed', 'Άνοιγμα καρτέλας', `${BASE}/${ID}`],
			['in-progress', 'Συνέχεια εγγραφής', `${BASE}/${ID}/registration`]
		])('a doctor already (%s): «%s»', async (state, label, href) => {
			found = [{ tenantUserId: ACCOUNT, name: null, doctorId: ID, state }];
			await find('nikos@example.gr');
			const link = await screen.findByTestId('backoffice-new-doctor-open');
			expect(link).toHaveTextContent(label);
			expect(link).toHaveAttribute('href', href);
		});

		it('words that are neither leave no request; other words take the answer away', async () => {
			await find('Αλεξίου');
			expect(await screen.findByText('Γράψτε ολόκληρο email ή κινητό.')).toBeInTheDocument();
			expect(lookups).toEqual([]);
			cleanup();
			found = [{ tenantUserId: ACCOUNT, name: 'Νίκος', doctorId: null, state: 'no-doctor' }];
			await find('nikos@example.gr');
			await screen.findByTestId('backoffice-new-doctor-start');
			await userEvent.type(screen.getByTestId('backoffice-new-doctor-identifier'), 'x');
			expect(screen.queryByTestId('backoffice-new-doctor-start')).not.toBeInTheDocument();
		});
	});
});
