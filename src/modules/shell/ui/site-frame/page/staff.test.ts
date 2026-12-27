import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRawSnippet } from 'svelte';
import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { page } from '$app/state';
import { Session } from '$shared/state/session';
import SessionHarness from './session.harness.svelte';

/* Wave 7.1 · screen 140: the site's frame around a member of the eDoctor team (`140-web-contract.md` §2). */

vi.mock('$modules/shell/api/consent', () => ({
	getConsentRegistry: vi.fn(async () => ({ registryVersion: '1.0.0', tools: [] }))
}));

const children = createRawSnippet(() => ({ render: () => '<main><h1>Σελίδα</h1></main>' }));
const visit = (path: string) => {
	(page as { url: typeof page.url }).url = new URL(path, 'http://localhost');
};
const staffSession = (signOut = vi.fn(async () => undefined)) =>
	new Session({
		status: () => 'staff',
		member: () => null,
		staff: () => ({
			tenantUserId: 's',
			role: 'SUPPORT',
			firstName: 'Ελένη',
			lastName: 'Παππά',
			maskedLoginEmail: 'e***i@example.gr'
		}),
		signOut
	});

afterEach(() => visit('/'));

describe('SiteFrame for the team (wave 7.1, screen 140)', () => {
	it('the menu has three rows and the member’s initial; a public page is drawn as it is', async () => {
		const user = userEvent.setup();
		render(SessionHarness, { props: { session: staffSession(), children } });
		expect(screen.getByRole('heading', { name: 'Σελίδα' })).toBeInTheDocument();
		expect(screen.getByTestId('header-account-initial')).toHaveTextContent('Ε');
		await user.click(screen.getByTestId('header-account-menu'));
		const menu = await screen.findByTestId('header-account-menu-content');
		const items = within(menu).getAllByRole('menuitem');
		expect(items.map((item) => item.textContent?.trim())).toEqual([
			'Backoffice',
			'Κέντρο βοήθειας',
			'Αποσύνδεση'
		]);
		expect(items[0]).toHaveAttribute('href', '/backoffice');
	});

	it('a patient’s page is not drawn: the notice, inside the site’s own bar and footer; «Αποσύνδεση» signs out', async () => {
		const user = userEvent.setup();
		const signOut = vi.fn(async () => undefined);
		visit('/appointments');
		render(SessionHarness, { props: { session: staffSession(signOut), children } });
		expect(screen.queryByRole('heading', { name: 'Σελίδα' })).toBeNull();
		const notice = screen.getByTestId('staff-place-notice');
		expect(notice).toHaveTextContent(
			/Ο λογαριασμός της ομάδας δεν κλείνει ραντεβού\.\s*Συνδεθείτε με άλλο email\./u
		);
		expect(screen.getByRole('banner')).toBeInTheDocument();
		expect(document.querySelector('[data-slot="site-footer"]')).not.toBeNull();
		await user.click(within(notice).getByTestId('staff-notice-sign-out'));
		expect(signOut).toHaveBeenCalledTimes(1);
	});

	it('«Προφίλ» below 744 is the same three rows, in the page’s language', () => {
		visit('/en/profile');
		render(SessionHarness, { props: { session: staffSession(), children } });
		const menu = screen.getByTestId('staff-place-menu');
		expect(within(menu).getByTestId('staff-menu-backoffice')).toHaveAttribute(
			'href',
			'/en/backoffice'
		);
		expect(within(menu).getByTestId('staff-menu-help')).toHaveAttribute('href', '/en/help');
		expect(within(menu).getByTestId('staff-menu-sign-out')).toHaveTextContent('Log out');
	});

	it('(negative) a guest on the same page sees the page, with no word of the team', () => {
		visit('/appointments');
		const session = new Session({
			status: () => 'guest',
			member: () => null,
			signOut: async () => undefined
		});
		render(SessionHarness, { props: { session, children } });
		expect(screen.getByRole('heading', { name: 'Σελίδα' })).toBeInTheDocument();
		expect(document.body.textContent).not.toMatch(/backoffice|ομάδας/iu);
	});
});
