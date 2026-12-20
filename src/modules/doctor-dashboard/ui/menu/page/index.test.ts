import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { DoctorStanding } from '$shared/state/doctor-standing';
import { NotificationBadge } from '$shared/state/notification-badge';
import { Session } from '$shared/state/session';
import Harness from './menu.harness.svelte';

function drawMenu({ fresh = 0, bell = false, signOut = vi.fn(async () => undefined) } = {}) {
	const switchTo = vi.fn(async () => true);
	render(Harness, {
		props: {
			session: new Session({
				status: () => 'member',
				member: () => ({ firstName: 'Ελένη' }),
				signOut
			}),
			standing: new DoctorStanding({
				facts: () => ({
					kind: 'doctor',
					notice: null,
					lastMode: 'DOCTOR',
					card: { firstName: 'Ελένη', lastName: 'Παππά', specialtyName: 'Καρδιολόγος' }
				}),
				switchTo
			}),
			notifications: new NotificationBadge({ count: () => fresh }),
			bell
		}
	});
	return { switchTo, signOut };
}

describe('«Μενού» of the doctor as 5.1 ships it on the web (D-W51-04, screen 76)', () => {
	it('U-164.1: the name card with the specialty of the catalogue — never pressed', () => {
		drawMenu();
		expect(screen.getByRole('heading', { level: 1, name: 'Μενού' })).toBeInTheDocument();
		expect(screen.getByTestId('doctor-menu-name')).toHaveTextContent('Ελένη Παππά');
		expect(screen.getByTestId('doctor-menu-name-line')).toHaveTextContent('Καρδιολόγος');
		expect(screen.getByTestId('doctor-menu-name-card').closest('a, button')).toBeNull();
	});

	// Round 2 (U-81.2, `76-menu` m-51): the page's rows are the «Προφίλ»'s at 402 — no «Ειδοποιήσεις» (the bell at the
	// title has it), «Βρείτε βοήθεια» for the help; the ☰ from 744 keeps both (the frame's tests).
	// Rewritten by D-W52-22 (wave 5.2, card w52-w1; task doc §6): «Το προφίλ μου» is the first row, a link to screen 77.
	// Widened by D-W52-91 (wave 5.2, card w52-w8; task doc §1.3): «Κριτικές», a link to screen 84, after «Οι ασθενείς μου».
	// Widened by D-W52-102 (wave 5.2, card w52-w9): «Τα άρθρα μου», a link to screen 85, after «Κριτικές».
	// Rewritten by D-W53-02 · D-W53-21 (wave 5.3, card w53-w1, card §3): «Ρυθμίσεις ιατρείου», a link to its page, the
	// first row of the settings' group, with the house with a cross; «Ταμείο» stays out (wave 6).
	it('D-W53-02 · D-W53-21: the rows — Το προφίλ μου · Οι ασθενείς μου · Κριτικές · Τα άρθρα μου · Ρυθμίσεις ιατρείου · Ρυθμίσεις λογαριασμού · Βρείτε βοήθεια · Όροι γιατρών · Αποσύνδεση; U-186.2 (negative): no «Οι συγγενείς μου», no «Ταμείο», no row «Ειδοποιήσεις»', () => {
		drawMenu();
		const page = screen.getByTestId('doctor-menu');
		expect(
			[...page.querySelectorAll('[data-slot="menu-row"]')].map((row) => [
				row.textContent?.trim(),
				row.getAttribute('href')
			])
		).toEqual([
			['Το προφίλ μου', '/doctor/profile'],
			// D-W51-73 (card w51-w9): «Οι ασθενείς μου», since step 9 (D-W51-04).
			// Rewritten by D-W62-44 (wave 6.2, card w62-w4, screen 118; U-287.1): «Πελατολόγιο», the same address.
			['Πελατολόγιο', '/doctor/patients'],
			['Κριτικές', '/doctor/reviews'],
			['Τα άρθρα μου', '/doctor/articles'],
			['Ρυθμίσεις ιατρείου', '/doctor/practice-settings'],
			['Ρυθμίσεις λογαριασμού', '/profile/account-settings'],
			['Βρείτε βοήθεια', '/help'],
			['Όροι γιατρών', '/legal/doctor-marketplace-terms'],
			['Αποσύνδεση', null]
		]);
		expect(page).not.toHaveTextContent(/συγγενείς|Ταμείο/u);
		expect(
			screen.getByTestId('doctor-menu-practice-settings').querySelector('[data-slot="house-cross"]')
		).not.toBeNull();
		// U-186.2: the one row with the word — its first group's first row; the name card above it is never pressed.
		const first = within(screen.getByTestId('doctor-menu-group-0')).getAllByRole('link')[0];
		expect(first).toHaveAttribute('data-testid', 'doctor-menu-profile');
		expect(first).toHaveTextContent('Το προφίλ μου');
	});

	it('round 2: «Μενού» and, at the end of its title row, what the screen hands in (the bell of screen 63)', () => {
		drawMenu({ fresh: 2, bell: true });
		const title = screen.getByRole('heading', { level: 1, name: 'Μενού' });
		expect(title.parentElement).toContainElement(screen.getByTestId('handed-bell'));
		expect(screen.queryByRole('link', { name: /Ειδοποιήσεις/u })).toBeNull();
	});

	it('the pill «Λειτουργία ασθενή» (below 744) switches; «Αποσύνδεση» signs out once', async () => {
		const user = userEvent.setup();
		const { switchTo, signOut } = drawMenu();
		const pill = screen.getByTestId('doctor-menu-patient-mode');
		expect(pill).toHaveTextContent('Λειτουργία ασθενή');
		expect(pill.className).toMatch(/\btablet:hidden\b/u);
		await user.click(pill);
		expect(switchTo).toHaveBeenCalledWith('PATIENT');
		await user.click(screen.getByTestId('doctor-menu-sign-out'));
		expect(signOut).toHaveBeenCalledTimes(1);
	});
});

describe('🔴 wave 6.1 · screen 95 — «Μενού» of the till’s licence alone (U-247.1, D-W61-1A, D-W61-16)', () => {
	function drawTillMenu(status: 'ACTIVE' | 'EXPIRED' = 'ACTIVE') {
		const switchTo = vi.fn(async () => true);
		render(Harness, {
			props: {
				session: new Session({
					status: () => 'member',
					member: () => ({ firstName: 'Ελένη' }),
					signOut: vi.fn(async () => undefined)
				}),
				standing: new DoctorStanding({
					facts: () => ({
						kind: 'payments',
						notice: null,
						lastMode: 'DOCTOR',
						card: { firstName: 'Ελένη', lastName: 'Παππά', specialtyName: 'Καρδιολόγος' },
						till: { status, endsAt: '2027-01-01T00:00:00.000Z' }
					}),
					switchTo
				}),
				notifications: new NotificationBadge({ count: () => 1 }),
				bell: true
			}
		});
		return { switchTo };
	}

	// Rewritten by round 2 of card w61-w1 (`95-entry/shots/m-only-menu.png`: the bell at the title, as every doctor's).
	// Widened by D-W61-2H · D-W61-2B (card w61-w2, screen 98): «Ρυθμίσεις ταμείου» the first row of his first group.
	// Widened by D-W62-45 (wave 6.2, card w62-w4, screen 118; `118-customers/shots/m-onlymenu.png`): «Πελατολόγιο» after it,
	// a link to his businesses.
	it.each(['ACTIVE', 'EXPIRED'] as const)(
		'🔴 D-W61-1A · D-W61-16 · D-W61-2H · D-W62-45: three groups — Ρυθμίσεις ταμείου · Πελατολόγιο · Λογαριασμός γιατρού · Ρυθμίσεις λογαριασμού | Βρείτε βοήθεια · Όροι γιατρών | Αποσύνδεση; the name card; the bell at the title (no row «Ειδοποιήσεις»), no «Ταμείο» (a licence %s)',
		(status) => {
			drawTillMenu(status);
			const page = screen.getByTestId('doctor-menu');
			expect(
				[0, 1, 2].map((index) =>
					[
						...screen
							.getByTestId(`doctor-menu-group-${index}`)
							.querySelectorAll('[data-slot="menu-row"]')
					].map((row) => [row.textContent?.trim(), row.getAttribute('href')])
				)
			).toEqual([
				[
					['Ρυθμίσεις ταμείου', '/doctor/till-settings'],
					['Πελατολόγιο', '/doctor/patients/businesses'],
					['Λογαριασμός γιατρού', '/doctor/practice-settings/account'],
					['Ρυθμίσεις λογαριασμού', '/profile/account-settings']
				],
				[
					['Βρείτε βοήθεια', '/help'],
					['Όροι γιατρών', '/legal/doctor-marketplace-terms']
				],
				[['Αποσύνδεση', null]]
			]);
			expect(screen.queryByTestId('doctor-menu-group-3')).toBeNull();
			expect(screen.getByTestId('doctor-menu-name')).toHaveTextContent('Ελένη Παππά');
			expect(screen.getByTestId('handed-bell')).toBeInTheDocument();
			expect(page).not.toHaveTextContent(/Ειδοποιήσεις|Ταμείο|Ρυθμίσεις ιατρείου|Το προφίλ μου/u);
		}
	);

	it('«Λειτουργία ασθενή» below 744 switches in place', async () => {
		const { switchTo } = drawTillMenu();
		await userEvent.setup().click(screen.getByTestId('doctor-menu-patient-mode'));
		expect(switchTo).toHaveBeenCalledWith('PATIENT');
	});
});

describe('🔴 wave 6.1 · screen 98 — the row «Ρυθμίσεις ταμείου» of «Μενού» (D-W61-2H, D-W61-2B)', () => {
	function drawBoth(till: 'ACTIVE' | 'EXPIRED' | null) {
		render(Harness, {
			props: {
				session: new Session({
					status: () => 'member',
					member: () => ({ firstName: 'Ελένη' }),
					signOut: vi.fn(async () => undefined)
				}),
				standing: new DoctorStanding({
					facts: () => ({
						kind: 'doctor',
						notice: null,
						lastMode: 'DOCTOR',
						card: null,
						...(till ? { till: { status: till, endsAt: '2027-01-01T00:00:00.000Z' } } : {})
					}),
					switchTo: vi.fn(async () => true)
				}),
				notifications: new NotificationBadge({ count: () => 0 }),
				bell: false
			}
		});
	}

	// Rewritten by D-W64-03 (U-323, card w64-w1): the row wears the till's cash register — the card glyph was its first.
	it.each(['ACTIVE', 'EXPIRED'] as const)(
		'🔴 D-W61-2H · D-W64-03: both licences (the till %s) — «Ρυθμίσεις ταμείου» right after «Ρυθμίσεις ιατρείου», the cash register glyph, a link to its page',
		(till) => {
			drawBoth(till);
			const rows = [
				...screen.getByTestId('doctor-menu').querySelectorAll('[data-slot="menu-row"]')
			].map((row) => [row.textContent?.trim(), row.getAttribute('href')]);
			const at = rows.findIndex(([label]) => label === 'Ρυθμίσεις ιατρείου');
			expect(rows.slice(at, at + 3)).toEqual([
				['Ρυθμίσεις ιατρείου', '/doctor/practice-settings'],
				['Ρυθμίσεις ταμείου', '/doctor/till-settings'],
				['Ρυθμίσεις λογαριασμού', '/profile/account-settings']
			]);
			expect(
				screen
					.getByTestId('doctor-menu-till-settings')
					.querySelector('[data-icon="till-register-outline"]')
			).not.toBeNull();
			expect(
				screen.getByTestId('doctor-menu-till-settings').querySelector('[data-icon="card-outline"]')
			).toBeNull();
		}
	);

	it('(negative) a doctor of the marketplace without the till has no such row', () => {
		drawBoth(null);
		expect(screen.queryByTestId('doctor-menu-till-settings')).toBeNull();
	});
});
