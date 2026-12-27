import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/svelte';
import { goto } from '$app/navigation';
import { page } from '$app/state';
import { knownAccountStorageKey, staffDeviceStorageKey } from '$shared/config/env';
import Harness from './login.harness.svelte';

/* Wave 7.1 · screen 140: `/login` for a member of the eDoctor team (`140-web-contract.md` §1, §2). */

let signedIn: boolean;

beforeEach(() => {
	signedIn = false;
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: RequestInfo | URL) => {
			const { pathname } = new URL(String(input));
			if (!signedIn) return new Response('{}', { status: 401 });
			if (pathname.endsWith('/auth/staff/me')) {
				return new Response(JSON.stringify({ data: { tenantUserId: 's', role: 'SUPPORT' } }));
			}
			if (pathname.endsWith('/patient/me')) return new Response(JSON.stringify({ data: null }));
			return new Response('{}', { status: 403 });
		})
	);
});

afterEach(() => {
	vi.unstubAllGlobals();
	window.sessionStorage.clear();
	window.localStorage.clear();
	(page as { url: typeof page.url }).url = new URL('http://localhost/');
});

/** A member signed in on this browser: the second step left its mark. */
function staffIsHere() {
	signedIn = true;
	window.localStorage.setItem(staffDeviceStorageKey, '1');
}

const params = { next: null, action: null, error: null, via: null };

describe('the `/login` page of the team (wave 7.1, screen 140)', () => {
	it('a member never stays: the backoffice, or the page of it that asked', async () => {
		staffIsHere();
		const view = render(Harness, { props: { params } });
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/backoffice', { replace: true }));
		view.unmount();
		render(Harness, { props: { params: { ...params, next: '/backoffice/team' } } });
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/backoffice/team', { replace: true }));
	});

	it('(negative) a patient’s `next` and action do not go on: no loop between the two', async () => {
		staffIsHere();
		render(Harness, { props: { params: { ...params, next: '/favorites', action: 'fav' } } });
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/backoffice', { replace: true }));
		expect(goto).toHaveBeenCalledTimes(1);
	});

	it('`/en/login` keeps the language', async () => {
		staffIsHere();
		(page as { url: typeof page.url }).url = new URL('http://localhost/en/login');
		render(Harness, { props: { params } });
		await waitFor(() => expect(goto).toHaveBeenCalledWith('/en/backoffice', { replace: true }));
	});

	it('`reason=idle` says why, on the first step even where a patient is remembered; without it nothing is said', async () => {
		window.localStorage.setItem(
			knownAccountStorageKey,
			JSON.stringify({
				firstName: 'Μαρία',
				maskedIdentifier: 'm***e@example.test',
				channel: 'email',
				lastMethod: 'otp'
			})
		);
		const view = render(Harness, { props: { params: { ...params, reason: 'idle' } } });
		expect(await screen.findByTestId('auth-notice')).toHaveTextContent(
			'Αποσυνδεθήκατε, γιατί δεν υπήρχε κίνηση για 30 λεπτά.'
		);
		expect(screen.getByTestId('auth-identifier')).toBeInTheDocument();
		view.unmount();
		render(Harness, { props: { params } });
		expect(await screen.findByTestId('auth-step-welcome')).toBeInTheDocument();
		expect(screen.queryByTestId('auth-notice')).not.toBeInTheDocument();
	});
});
