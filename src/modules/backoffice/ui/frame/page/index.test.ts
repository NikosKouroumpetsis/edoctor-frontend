import { createRawSnippet } from 'svelte';
import { QueryClient } from '@tanstack/svelte-query';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { goto } from '$app/navigation';
import { page } from '$app/state';
import { staffActivityStorageKey } from '$shared/config/env';
import type { SessionStaff, SessionStatus } from '$shared/state/session';
import { forgetStaffActivity, writeStaffActivity } from '$shared/storage/staff-session-storage';
import { forgetStaffSession, staffGet } from '$modules/backoffice/api/client';
import { backofficeQueryKeys } from '$modules/backoffice/api/keys';
import { IDLE_END_MS, IDLE_QUESTION_MS } from '$modules/backoffice/ui/idle/lib/timing';
import { IDLE_SIGN_OUT_WAIT_MS } from '../hooks';
import Harness, { type FrameControls } from './frame.harness.svelte';

const ID = '0193d000-0000-7000-8000-0000000000a1';
const eleni: SessionStaff = {
	tenantUserId: ID,
	role: 'ADMIN',
	firstName: 'Ελένη',
	lastName: 'Παππά',
	maskedLoginEmail: 'e***i@example.test'
};
const children = createRawSnippet(() => ({ render: () => '<main>Η σελίδα της ομάδας</main>' }));
const PAGE = 'Η σελίδα της ομάδας';

let answers: (path: string) => Response;

function visit(path: string) {
	(page as { url: typeof page.url }).url = new URL(path, 'http://localhost');
}

function draw(status: SessionStatus, props: Record<string, unknown> = {}) {
	const onRefused = vi.fn();
	const client = new QueryClient();
	let controls!: FrameControls;
	const view = render(Harness, {
		props: {
			client,
			status,
			staff: status === 'staff' ? eleni : null,
			onRefused,
			onReady: (ready: FrameControls) => (controls = ready),
			children,
			...props
		}
	});
	return { ...view, client, onRefused, controls };
}

const wentTo = () => vi.mocked(goto).mock.calls.map(([address]) => String(address));
const later = () => new Promise((done) => setTimeout(done, 5));

beforeEach(() => {
	visit('/backoffice');
	forgetStaffSession();
	window.localStorage.clear();
	answers = () => new Response(JSON.stringify({ status: 'success', data: {} }));
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string) => answers(new URL(url).pathname.replace('/api/v1', '')))
	);
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	visit('/');
});

describe('the frame of the eDoctor team (wave 7.1, screen 141)', () => {
	it('the bar and the capsule have only what has a screen: Αρχική · Γιατροί, and Μενού on the phone', () => {
		draw('staff');
		const [bar, capsule] = screen.getAllByRole('navigation', { name: 'Καρτέλες ομάδας' });
		const linksOf = (nav: HTMLElement) =>
			within(nav)
				.getAllByRole('link')
				.map((link) => [link.textContent?.trim(), link.getAttribute('href')]);
		expect(linksOf(bar)).toEqual([
			['Αρχική', '/backoffice'],
			['Γιατροί', '/backoffice/doctors']
		]);
		expect(linksOf(capsule)).toEqual([
			['Αρχική', '/backoffice'],
			['Γιατροί', '/backoffice/doctors'],
			['Μενού', '/backoffice/menu']
		]);
		expect(screen.getByTestId('backoffice-nav-home')).toHaveAttribute('aria-current', 'page');
		expect(screen.getByRole('link', { name: 'eDoctor Ομάδα' })).toHaveAttribute(
			'href',
			'/backoffice'
		);
	});

	it.each([
		['ADMIN', 'Admin', ['Ιστορικό', 'Ομάδα', 'Ο λογαριασμός μου', 'Αποσύνδεση']],
		['SEMI_ADMIN', 'Semi admin', ['Ιστορικό', 'Ο λογαριασμός μου', 'Αποσύνδεση']],
		['SUPPORT', 'Back office', ['Ο λογαριασμός μου', 'Αποσύνδεση']]
	] as const)('the ☰ of %s: who is here and the rows of the role', async (role, word, rows) => {
		draw('staff', { staff: { ...eleni, role } });
		await userEvent.click(screen.getByRole('button', { name: 'Μενού λογαριασμού' }));
		const menu = await screen.findByTestId('backoffice-account-menu-content');
		expect(screen.getByTestId('backoffice-account-who')).toHaveTextContent(`Ελένη Παππά ${word}`);
		expect(
			within(menu)
				.getAllByRole('menuitem')
				.map((item) => item.textContent?.trim())
		).toEqual(rows);
	});

	it('what a section opens covers the capsule, the section keeps it; the English pages stay English', () => {
		const capsuleAt = (path: string) => {
			visit(path);
			const view = draw('staff');
			const drawn = document.querySelector('[data-slot="bottom-nav"]') !== null;
			view.unmount();
			return drawn;
		};
		expect(capsuleAt('/backoffice/doctors')).toBe(true);
		expect(capsuleAt(`/backoffice/doctors/${ID}`)).toBe(false);
		expect(capsuleAt('/backoffice/account/password')).toBe(false);
		visit('/en/backoffice/doctors');
		draw('staff');
		const doctors = screen.getByTestId('backoffice-nav-doctors');
		expect(doctors).toHaveAttribute('href', '/en/backoffice/doctors');
		expect(doctors).toHaveAttribute('aria-current', 'page');
	});

	it('🔴 until the answer is here the page says nothing of what it is, and draws none of it', async () => {
		draw('unknown');
		await later();
		expect(screen.getByRole('status', { name: 'Φόρτωση' })).toBeInTheDocument();
		expect(screen.queryByText(PAGE)).toBeNull();
		expect(document.body.innerHTML).not.toMatch(/backoffice|ομάδα/iu);
		expect(goto).not.toHaveBeenCalled();
	});

	it('🔴 (negative) somebody who is not of the team: the site’s «not found», no page and no word of the backoffice', async () => {
		const { onRefused } = draw('member');
		await waitFor(() => expect(onRefused).toHaveBeenCalledOnce());
		expect(screen.queryByText(PAGE)).toBeNull();
		expect(document.body.innerHTML).not.toMatch(/backoffice|ομάδα/iu);
		expect(goto).not.toHaveBeenCalled();
	});

	it('a guest signs in first and comes back to the same page with its search', async () => {
		visit(`/en/backoffice/doctors/${ID}?view=waiting`);
		const { onRefused } = draw('guest');
		await waitFor(() => expect(goto).toHaveBeenCalledOnce());
		const [address] = wentTo();
		expect(address.startsWith('/en/login?')).toBe(true);
		expect(new URL(address, 'http://x').searchParams.get('next')).toBe(
			`/en/backoffice/doctors/${ID}?view=waiting`
		);
		expect(vi.mocked(goto).mock.calls[0][1]).toEqual({ replace: true });
		expect(onRefused).not.toHaveBeenCalled();
	});

	it('an answer that was lost opens nothing and closes nothing: it says so and asks again', async () => {
		const retry = vi.fn();
		const { onRefused } = draw('unknown', { failed: true, retry });
		await userEvent.click(screen.getByRole('button', { name: 'Δοκιμάστε ξανά' }));
		expect(retry).toHaveBeenCalledOnce();
		expect(onRefused).not.toHaveBeenCalled();
		expect(goto).not.toHaveBeenCalled();
	});

	it('🔴 «Αποσύνδεση» hides the page at once, keeps nothing of the team in the tab and ends at the sign-in, with no way back', async () => {
		const { client } = draw('staff');
		client.setQueryData(backofficeQueryKeys.team(), { members: [] });
		await userEvent.click(screen.getByRole('button', { name: 'Μενού λογαριασμού' }));
		await userEvent.click(await screen.findByRole('menuitem', { name: 'Αποσύνδεση' }));
		await waitFor(() => expect(wentTo()).toEqual(['/login']));
		expect(screen.queryByText(PAGE)).toBeNull();
		expect(client.getQueryData(backofficeQueryKeys.team())).toBeUndefined();
		expect(window.localStorage.getItem(staffActivityStorageKey)).toBeNull();
	});

	it('a sign-out in another tab ends this one the same way', async () => {
		const { controls } = draw('staff');
		controls.answer('guest');
		controls.session.signedOutElsewhere();
		await waitFor(() => expect(wentTo()).toEqual(['/login']));
	});

	it('🔴 a `401` of any call: the page is hidden, the sign-in opens as a page (no window over this one) and comes back here', async () => {
		visit('/backoffice/history?kind=team');
		const { controls } = draw('staff');
		await later();
		answers = () => new Response(JSON.stringify({ errorCode: 'EC401' }), { status: 401 });
		await expect(staffGet('/staff-history')).rejects.toMatchObject({ status: 401 });
		await waitFor(() => expect(goto).toHaveBeenCalledOnce());
		expect(new URL(wentTo()[0], 'http://x').searchParams.get('next')).toBe(
			'/backoffice/history?kind=team'
		);
		expect(controls.session.flowOpen).toBe(false);
		expect(screen.queryByText(PAGE)).toBeNull();
	});

	it('🔴 sec-staff m5: what the member searched for never stays in the address of the sign-in', async () => {
		visit('/backoffice/doctors?view=waiting&q=094259216');
		draw('staff');
		await later();
		answers = () => new Response(JSON.stringify({ errorCode: 'EC401' }), { status: 401 });
		await expect(staffGet('/staff-history')).rejects.toMatchObject({ status: 401 });
		await waitFor(() => expect(goto).toHaveBeenCalledOnce());
		expect(wentTo()[0]).not.toContain('094259216');
		expect(new URL(wentTo()[0], 'http://x').searchParams.get('next')).toBe(
			'/backoffice/doctors?view=waiting'
		);
	});

	it('another member in the same tab starts with fresh pages and a renewal of its own', async () => {
		const { controls } = draw('staff');
		const before = screen.getByText(PAGE);
		await later();
		controls.answer('staff', { ...eleni, tenantUserId: `${ID.slice(0, -1)}2`, firstName: 'Μάνος' });
		await waitFor(() => expect(screen.getByText(PAGE)).not.toBe(before));
		const asked = vi.mocked(fetch).mock.calls.length;
		await staffGet('/x');
		expect(vi.mocked(fetch).mock.calls.length - asked).toBe(2);
	});

	describe('30 minutes without movement', () => {
		beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-26T08:00:00Z') }));

		it('the question at 29, the end at 30: signed out, everything of the team gone, the sign-in says why', async () => {
			const { client } = draw('staff');
			client.setQueryData(backofficeQueryKeys.team(), { members: [] });
			await vi.advanceTimersByTimeAsync(IDLE_QUESTION_MS);
			expect(screen.getByTestId('backoffice-idle')).toBeInTheDocument();
			expect(screen.getByText(PAGE)).toBeInTheDocument();
			await vi.advanceTimersByTimeAsync(IDLE_END_MS - IDLE_QUESTION_MS);
			expect(screen.queryByText(PAGE)).toBeNull();
			const [address, ...more] = wentTo();
			expect(more).toEqual([]);
			const search = new URL(address, 'http://x').searchParams;
			expect([search.get('reason'), search.get('next')]).toEqual(['idle', '/backoffice']);
			expect(client.getQueryData(backofficeQueryKeys.team())).toBeUndefined();
		});

		it('🔴 m2: the other tab reached the 30 minutes first and signed out: this one says the same reason and comes back to its page', async () => {
			visit('/backoffice/team');
			const { controls } = draw('staff', { signsOut: 'never' });
			// A blocked timer of this tab: the clock has passed, its own look has not run yet.
			vi.setSystemTime(Date.now() + IDLE_END_MS);
			forgetStaffActivity();
			controls.answer('guest');
			controls.session.signedOutElsewhere();
			await vi.advanceTimersByTimeAsync(0);
			await vi.advanceTimersByTimeAsync(10);
			expect(wentTo()).toHaveLength(1);
			const search = new URL(wentTo()[0], 'http://x').searchParams;
			expect([search.get('reason'), search.get('next')]).toEqual(['idle', '/backoffice/team']);
		});

		it('🔴 m2 (negative): a sign-out by hand in the other tab is never the idle time, however long nobody touched this one', async () => {
			const { controls } = draw('staff');
			await vi.advanceTimersByTimeAsync(20 * 60_000);
			// Somebody works in the other tab, and signs out there 25 minutes later.
			writeStaffActivity(Date.now());
			const newValue = window.localStorage.getItem(staffActivityStorageKey);
			window.dispatchEvent(new StorageEvent('storage', { key: staffActivityStorageKey, newValue }));
			await vi.advanceTimersByTimeAsync(25 * 60_000);
			forgetStaffActivity();
			controls.answer('guest');
			controls.session.signedOutElsewhere();
			await vi.advanceTimersByTimeAsync(10);
			expect(wentTo()).toEqual(['/login']);
		});

		it.each([
			['did not hear the sign-out', false, 0],
			['never answers it', 'never', IDLE_SIGN_OUT_WAIT_MS]
		] as const)(
			'🔴 the same when the server %s: this tab knows nobody all the same',
			async (_case, signsOut, wait) => {
				const { controls } = draw('staff', { signsOut });
				await vi.advanceTimersByTimeAsync(IDLE_END_MS);
				expect(screen.queryByText(PAGE)).toBeNull();
				await vi.advanceTimersByTimeAsync(wait);
				expect(controls.session.status).toBe('guest');
				expect(controls.session.flowOpen).toBe(false);
				expect(wentTo()).toHaveLength(1);
				expect(wentTo()[0]).toContain('reason=idle');
			}
		);
	});
});
