import { QueryClient } from '@tanstack/svelte-query';
import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { goto } from '$app/navigation';
import { forgetStaffSession } from '$modules/backoffice/api/client';
import { backofficeQueryKeys } from '$modules/backoffice/api/keys';
import { staffSummarySample } from '$modules/backoffice/api/summary/summary.sample';
import Harness from './home.harness.svelte';

let summary: () => Response;
const ok = (data: unknown) => new Response(JSON.stringify({ status: 'success', data }));
const down = () => new Response('{}', { status: 503 });

function draw(props: Record<string, unknown> = {}) {
	const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
	render(Harness, { props: { client, ...props } });
	return client;
}

beforeEach(() => {
	vi.useFakeTimers({ now: new Date('2026-12-26T08:00:00Z'), shouldAdvanceTime: true });
	forgetStaffSession();
	summary = () => ok(staffSummarySample());
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string) => (url.endsWith('/doctor/backoffice/summary') ? summary() : ok({})))
	);
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('«Αρχική» of the team (wave 7.1, screen 141)', () => {
	it('who is here, which day it is, and a card for each thing that waits', async () => {
		draw();
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Καλημέρα, Ελένη');
		expect(screen.getByTestId('backoffice-home-today')).toHaveTextContent('Σάββατο 26 Δεκεμβρίου');
		expect(screen.getByRole('status', { name: 'Φόρτωση' })).toBeInTheDocument();
		const waiting = await screen.findByRole('region', { name: 'Γιατροί για έγκριση' });
		expect(screen.getByTestId('backoffice-home-waiting-count')).toHaveTextContent('4');
		const links = within(waiting).getAllByRole('link');
		expect(links).toHaveLength(4);
		expect(links[0]).toHaveTextContent('Δήμητρα Κόκκινου');
		expect(links[0]).toHaveTextContent('Δερματολόγος · Περιμένει από 23/12');
		expect(links[0].getAttribute('href')).toMatch(/^\/list\/0193d000-.*\?view=waiting&q=$/u);
		expect(links[0].querySelector('[data-slot="avatar-fallback"]')).toHaveTextContent('ΔΚ');
		expect(links[3]).toHaveTextContent('Δείτε και τα 4');
		expect(links[3]).toHaveAttribute('href', '/list?view=waiting&q=');
		const expiring = screen.getByRole('region', { name: 'Άδειες που λήγουν' });
		expect(within(expiring).getAllByRole('link')).toHaveLength(1);
		expect(expiring).toHaveTextContent('Marketplace λήγει σε 7 ημέρες');
	});

	it('the search opens the doctors’ list with the words', async () => {
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		draw();
		await user.type(screen.getByRole('searchbox', { name: 'Αναζήτηση γιατρού' }), 'Ράπτης{Enter}');
		expect(goto).toHaveBeenCalledExactlyOnceWith('/list?view=&q=Ράπτης', {
			state: { backofficeDoctors: { q: '' } }
		});
	});

	it.each([
		['a tax number', '098765432'],
		['a mobile', '6977654321'],
		['an email', 'nikos.alexiou@example.gr']
	])('🔴 %s goes along in the page’s state, never in the address', async (_, words) => {
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		draw();
		await user.type(
			screen.getByRole('searchbox', { name: 'Αναζήτηση γιατρού' }),
			`${words}{Enter}`
		);
		expect(goto).toHaveBeenCalledExactlyOnceWith('/list?view=&q=', {
			state: { backofficeDoctors: { q: words } }
		});
	});

	it('a doctor with a photo shows it; one without a name shows no letters of the words in its place', async () => {
		const sample = staffSummarySample();
		sample.waiting.items[0].avatarUrl = 'https://files.example.test/a.webp';
		sample.waiting.items[1].name = null;
		summary = () => ok(sample);
		draw();
		const [first, second] = await screen.findAllByTestId('doctors-row');
		expect(first.querySelector('img')).toHaveAttribute('src', 'https://files.example.test/a.webp');
		expect(second.querySelector('img')).toBeNull();
		expect(second.querySelector('[data-slot="avatar-fallback"]')).toHaveTextContent('–');
	});

	it('nothing waits: it says so, with the greeting and the search in their place', async () => {
		const none = { count: 0, items: [] };
		summary = () => ok({ waiting: none, expiring: none });
		draw();
		expect(await screen.findByText('Τίποτα δεν περιμένει')).toBeInTheDocument();
		expect(screen.getByRole('searchbox')).toBeInTheDocument();
		expect(screen.queryByRole('region')).toBeNull();
	});

	it('🔴 (negative) an answer that failed, or of another shape, is never «nothing waits»; it asks again', async () => {
		const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
		for (const broken of [down, () => ok({ waiting: null })]) {
			summary = broken;
			const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
			const view = render(Harness, { props: { client } });
			expect(await screen.findByTestId('backoffice-home-failed')).toBeInTheDocument();
			expect(screen.queryByText('Τίποτα δεν περιμένει')).toBeNull();
			summary = () => ok(staffSummarySample());
			await user.click(screen.getByRole('button', { name: 'Δοκιμάστε ξανά' }));
			expect(await screen.findByText('Γιατροί για έγκριση')).toBeInTheDocument();
			view.unmount();
		}
	});

	it('what is on the page stays there when asking for it again fails', async () => {
		const client = draw();
		await screen.findByText('Γιατροί για έγκριση');
		summary = down;
		await client.invalidateQueries({ queryKey: backofficeQueryKeys.summary() });
		expect(screen.getByText('Γιατροί για έγκριση')).toBeInTheDocument();
		expect(screen.queryByTestId('backoffice-home-failed')).toBeNull();
	});

	it('in English, and with no name the greeting stands alone', () => {
		draw({ locale: 'en', firstName: null });
		expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Good morning');
		expect(screen.getByTestId('backoffice-home-today')).toHaveTextContent('Saturday, December 26');
	});
});
