import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRawSnippet } from 'svelte';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { goto } from '$app/navigation';
import { page } from '$app/state';
import {
	DoctorStanding,
	type DoctorStandingFacts,
	type DoctorStandingKind
} from '$shared/state/doctor-standing';
import { InboxBadge } from '$shared/state/inbox-badge';
import { NotificationBadge } from '$shared/state/notification-badge';
import { Session, type SessionStatus } from '$shared/state/session';
import Harness from './frame.harness.svelte';

const children = createRawSnippet(() => ({ render: () => '<main><h1>Σήμερα σελίδα</h1></main>' }));

function visit(path: string) {
	(page as { url: URL }).url = new URL(path, 'http://localhost');
}

function sessionOf(status: SessionStatus) {
	return new Session({
		status: () => status,
		member: () => (status === 'member' ? { firstName: 'Ελένη' } : null),
		signOut: async () => undefined
	});
}

function standingOf(
	kind: DoctorStandingKind | 'unknown',
	{ failed = false, switchTo = vi.fn(async () => true) } = {}
) {
	const facts: DoctorStandingFacts | undefined =
		kind === 'unknown' ? undefined : { kind, notice: null, lastMode: 'DOCTOR', card: null };
	return {
		standing: new DoctorStanding({ facts: () => facts, failed: () => failed, switchTo }),
		switchTo
	};
}

function drawFrame({
	status = 'member',
	kind = 'doctor',
	unread = 0,
	fresh = 0,
	failed = false
}: {
	status?: SessionStatus;
	kind?: DoctorStandingKind | 'unknown';
	unread?: number;
	fresh?: number;
	failed?: boolean;
} = {}) {
	const session = sessionOf(status);
	const { standing, switchTo } = standingOf(kind, { failed });
	render(Harness, {
		props: {
			session,
			standing,
			inbox: new InboxBadge({ count: () => unread }),
			notifications: new NotificationBadge({ count: () => fresh }),
			children
		}
	});
	return { session, switchTo };
}

/** The capsule below 744 (the bar's tabs carry the same name, from 744). */
const capsule = () => screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' })[1];
/**
 * The capsule by its own slot, whatever the bar draws — rewrites «the doctor's tabs' only navigation» of the till's pages by
 * D-W61-B5 (card w61-w11, screen 96): the till's licence alone has «Ταμείο» in the bar now, so the capsule is no longer the
 * one navigation of his frame (`null`: no capsule).
 */
const capsuleOf = () => document.querySelector<HTMLElement>('nav[data-slot="bottom-nav"]');

beforeEach(() => visit('/doctor'));
afterEach(() => visit('/'));

describe('the doctor’s frame (wave 5.1 · screen 65, D-W51-16)', () => {
	// Rewritten by D-W53-02 · D-W53-21 (wave 5.3, card w53-w1, card §3): «Ρυθμίσεις ιατρείου» is a row of the ☰ now (its
	// page since screen 86) — never a tab; «Ταμείο» (wave 6) stays away.
	// Rewrites «… the bar «Σήμερα · Μηνύματα», the capsule «Σήμερα · Μηνύματα · Μενού»; no «Ημερολόγιο» (90) …» by
	// D-W53-82 (screen 90, card w53-w5): «Ημερολόγιο» is the doctor's second tab (U-186.2), in the bar and the capsule; it
	// is never a row of the ☰.
	it('D-W53-82: U-186.2 · D-W53-02 · D-W53-21: πλαίσιο γιατρού χωρίς Προφίλ / Συγγενείς — the bar «Σήμερα · Ημερολόγιο · Μηνύματα», the capsule «Σήμερα · Ημερολόγιο · Μηνύματα · Μενού»; no «Ταμείο» on the web; «Ρυθμίσεις ιατρείου» only a row of the ☰', async () => {
		const user = userEvent.setup();
		drawFrame();
		const tabs = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
		const [bar, bottom] = tabs;
		expect(
			within(bar)
				.getAllByRole('link')
				.map((link) => link.textContent?.trim())
		).toEqual(['Σήμερα', 'Ημερολόγιο', 'Μηνύματα']);
		expect(within(bar).getByRole('link', { name: 'Ημερολόγιο' })).toHaveAttribute(
			'href',
			'/doctor/calendar'
		);
		expect(
			within(bottom)
				.getAllByRole('link')
				.map((link) => [link.textContent?.replace(/\s+/gu, ' ').trim(), link.getAttribute('href')])
		).toEqual([
			['Σήμερα', '/doctor'],
			['Ημερολόγιο', '/doctor/calendar'],
			['Μηνύματα', '/doctor/messages'],
			['Μενού', '/doctor/menu']
		]);
		await user.click(screen.getByTestId('doctor-account-menu'));
		const menu = await screen.findByTestId('doctor-account-menu-content');
		const words = `${document.body.textContent} ${menu.textContent}`;
		expect(words).not.toMatch(/Προφίλ|συγγενείς|Ταμείο/u);
		expect(menu.textContent).not.toMatch(/Ημερολόγιο/u);
		expect(within(bar).queryByText(/Ρυθμίσεις ιατρείου/u)).toBeNull();
		expect(within(bottom).queryByText(/Ρυθμίσεις ιατρείου/u)).toBeNull();
		expect(within(menu).getAllByRole('menuitem', { name: 'Ρυθμίσεις ιατρείου' })).toHaveLength(1);
	});

	// Rewrites «… «Μηνύματα» leads to the messages of today until step 10» → D-W51-85: the doctor's own messages.
	it('screen 65: «Σήμερα» is the current tab (underlined); 🔴 D-W51-85: «Μηνύματα» leads to the doctor’s own messages, with the dot while something is unread', () => {
		drawFrame({ unread: 2 });
		const today = screen.getByTestId('doctor-nav-today');
		expect(today).toHaveAttribute('aria-current', 'page');
		expect(today.className).toContain('after:bg-foreground');
		expect(screen.getByTestId('doctor-nav-messages')).toHaveAttribute('href', '/doctor/messages');
		expect(screen.getByTestId('doctor-nav-messages-dot')).toHaveAccessibleName('Νέα μηνύματα');
		const messages = within(capsule()).getByRole('link', { name: /Μηνύματα/u });
		expect(messages.querySelector('[data-slot="bottom-nav-badge"]')).toHaveTextContent('2');
	});

	it('🔴 D-W53-82: «Ημερολόγιο» is the current tab on the calendar and on what it opens (68 and its steps, 72) — in the bar and the capsule; the steps and 72 are pushed over the tabs, the calendar and 68 keep the capsule; a look-alike is no page of it', () => {
		const ID = '0193d000-0000-7000-8000-000000000090';
		const draw = () =>
			render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
		for (const [path, capsuleShown] of [
			['/doctor/calendar', true],
			['/doctor/calendar?view=week&date=2026-11-16', true],
			[`/doctor/calendar/${ID}`, true],
			[`/doctor/calendar/${ID}/reject`, false],
			[`/doctor/calendar/${ID}/time`, false],
			['/doctor/calendar/new', false]
		] as const) {
			visit(path);
			const view = draw();
			expect(screen.getByTestId('doctor-nav-calendar'), path).toHaveAttribute(
				'aria-current',
				'page'
			);
			expect(screen.getByTestId('doctor-nav-today'), path).not.toHaveAttribute('aria-current');
			const tabs = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
			expect(tabs, path).toHaveLength(capsuleShown ? 2 : 1);
			if (capsuleShown) {
				expect(within(tabs[1]).getByRole('link', { name: /Ημερολόγιο/u }), path).toHaveAttribute(
					'aria-current',
					'page'
				);
			}
			view.unmount();
		}
		for (const path of [
			'/doctor/calendars',
			'/doctor/calendar/x',
			`/doctor/calendar/${ID}/move`,
			'/doctor/calendar/new/x',
			'/doctor/calendarx'
		]) {
			visit(path);
			const view = draw();
			expect(screen.getByTestId('doctor-nav-calendar'), path).not.toHaveAttribute('aria-current');
			view.unmount();
		}
		// The external link of an appointment still opens it inside «Σήμερα» (D-W51-35).
		visit(`/doctor/appointments/${ID}`);
		draw();
		expect(screen.getByTestId('doctor-nav-today')).toHaveAttribute('aria-current', 'page');
		expect(screen.getByTestId('doctor-nav-calendar')).not.toHaveAttribute('aria-current');
	});

	it('🔴 D-W51-31: «Ραντεβού» opens inside the tab «Σήμερα» — on `/doctor/appointments` and under it «Σήμερα» of the bar and of the capsule stays current', () => {
		for (const path of [
			'/doctor/appointments',
			'/doctor/appointments?tab=history',
			'/doctor/appointments/',
			'/doctor/appointments/0193d000-0000-7000-8000-000000000001'
		]) {
			visit(path);
			const view = render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
			expect(screen.getByTestId('doctor-nav-today'), path).toHaveAttribute('aria-current', 'page');
			expect(within(capsule()).getByRole('link', { name: /Σήμερα/u }), path).toHaveAttribute(
				'aria-current',
				'page'
			);
			expect(within(capsule()).getByRole('link', { name: /Μενού/u })).not.toHaveAttribute(
				'aria-current'
			);
			view.unmount();
		}
	});

	// D-W51-51 / 52 (card w51-w6) push screen 70 the same way (`m-move.png`): `time` and `services` join 69's two words.
	// Rewrites «screens 69 and 70 are pushed …»: D-W51-62 (card w51-w7) pushes screen 71 the same way (`m-fix.png`).
	it('🔴 D-W51-46 · D-W51-51 · D-W51-62 · U-81.2: screens 69, 70 and 71 are pushed over the tabs below 744 — no capsule (their own bar at the bottom); the 68 and the list keep it', () => {
		const ID = '0193d000-0000-7000-8000-000000000001';
		const draw = () =>
			render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
		for (const path of [
			`/doctor/appointments/${ID}/reject`,
			`/doctor/appointments/${ID}/cancel?tab=requests`,
			`/doctor/appointments/${ID}/time?tab=requests`,
			`/doctor/appointments/${ID}/services`,
			`/doctor/appointments/${ID}/correction?tab=history`
		]) {
			visit(path);
			const view = draw();
			expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' }), path).toHaveLength(1);
			expect(screen.getByTestId('doctor-nav-today'), path).toHaveAttribute('aria-current', 'page');
			view.unmount();
		}
		for (const path of [
			'/doctor/appointments',
			`/doctor/appointments/${ID}`,
			`/doctor/appointments/${ID}/move`
		]) {
			visit(path);
			const view = draw();
			expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' }), path).toHaveLength(2);
			view.unmount();
		}
	});

	it('🔴 D-W51-89 · U-81.2: the doctor’s notifications open inside the tab «Μενού» (its bell, `nt-back`) — the capsule stays, «Μενού» current; the ☰ carries the dot of his side', () => {
		visit('/doctor/notifications');
		render(Harness, {
			props: {
				session: sessionOf('member'),
				standing: standingOf('doctor').standing,
				inbox: new InboxBadge({ count: () => 0 }),
				notifications: new NotificationBadge({ count: () => 2 }),
				children
			}
		});
		expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' })).toHaveLength(2);
		expect(within(capsule()).getByRole('link', { name: /Μενού/u })).toHaveAttribute(
			'aria-current',
			'page'
		);
		expect(within(capsule()).getByRole('link', { name: /Σήμερα/u })).not.toHaveAttribute(
			'aria-current'
		);
		expect(screen.getByTestId('doctor-account-dot')).toBeInTheDocument();
	});

	it('🔴 D-W51-73 · U-81.2: «Οι ασθενείς μου» opens inside the tab «Μενού» — on `/doctor/patients` and under it «Μενού» of the capsule stays current; «Στοιχεία ασθενή» and the join are pushed over the tabs (no capsule); a look-alike path is no page of it', () => {
		const ID = '0193d000-0000-7000-8000-000000000001';
		const draw = () =>
			render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
		for (const path of [
			'/doctor/patients',
			`/doctor/patients/account/${ID}`,
			`/doctor/patients/relative/${ID}`,
			`/doctor/patients/record/${ID}`
		]) {
			visit(path);
			const view = draw();
			expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' }), path).toHaveLength(2);
			expect(within(capsule()).getByRole('link', { name: /Μενού/u }), path).toHaveAttribute(
				'aria-current',
				'page'
			);
			expect(within(capsule()).getByRole('link', { name: /Σήμερα/u }), path).not.toHaveAttribute(
				'aria-current'
			);
			view.unmount();
		}
		for (const path of [
			`/doctor/patients/record/${ID}/edit`,
			`/doctor/patients/record/${ID}/merge`
		]) {
			visit(path);
			const view = draw();
			expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' }), path).toHaveLength(1);
			view.unmount();
		}
		for (const path of ['/doctor/patientsx', '/doctor/patient', '/patients']) {
			visit(path);
			const view = draw();
			expect(within(capsule()).getByRole('link', { name: /Μενού/u }), path).not.toHaveAttribute(
				'aria-current'
			);
			view.unmount();
		}
	});

	// Rewrites «… the capsule keeps «Σήμερα · Μηνύματα · Μενού» …» by D-W53-82 (screen 90, card w53-w5): the capsule and
	// the bar carry «Ημερολόγιο» after «Σήμερα»; «Το προφίλ μου» is still no tab, «Μενού» still current.
	it('D-W53-82: 🔴 U-186.2 · D-W52-22 · D-W52-26: «Το προφίλ μου» is no tab — it opens inside the tab «Μενού» (the capsule keeps «Σήμερα · Ημερολόγιο · Μηνύματα · Μενού», «Μενού» current, no bar link current); «Δείτε πώς σας βλέπουν» is pushed over the tabs (no capsule); a look-alike path is no page of it', () => {
		const draw = () =>
			render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
		visit('/doctor/profile');
		const profile = draw();
		const [bar, bottom] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
		expect(
			within(bar)
				.getAllByRole('link')
				.map((link) => link.textContent?.trim())
		).toEqual(['Σήμερα', 'Ημερολόγιο', 'Μηνύματα']);
		expect(within(bar).queryByRole('link', { current: 'page' })).toBeNull();
		expect(
			within(bottom)
				.getAllByRole('link')
				.map((link) => link.textContent?.replace(/\s+/gu, ' ').trim())
		).toEqual(['Σήμερα', 'Ημερολόγιο', 'Μηνύματα', 'Μενού']);
		expect(within(bottom).getByRole('link', { name: /Μενού/u })).toHaveAttribute(
			'aria-current',
			'page'
		);
		profile.unmount();
		visit('/doctor/profile/preview');
		const preview = draw();
		expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' })).toHaveLength(1);
		preview.unmount();
		for (const path of ['/doctor/profiles', '/doctor/profile/previews', '/profile']) {
			visit(path);
			const view = draw();
			expect(within(capsule()).getByRole('link', { name: /Μενού/u }), path).not.toHaveAttribute(
				'aria-current'
			);
			view.unmount();
		}
	});

	it('🔴 D-W52-41 · D-W52-40 · U-81.2: «Φωτογραφίες» opens inside the tab «Μενού» and keeps the capsule (`78-photos/shots/m-full.png`); one photo’s «Προσαρμογή» is pushed over the tabs (its own «Άκυρο · Αποθήκευση» at the bottom); a look-alike path is no page of either', () => {
		const ID = '0193d000-0000-7000-8000-000000000004';
		const draw = () =>
			render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
		visit('/doctor/profile/photos');
		const photos = draw();
		const [bar, bottom] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
		expect(within(bar).queryByRole('link', { current: 'page' })).toBeNull();
		expect(within(bottom).getByRole('link', { name: /Μενού/u })).toHaveAttribute(
			'aria-current',
			'page'
		);
		photos.unmount();
		visit(`/doctor/profile/photos/${ID}/crop`);
		const crop = draw();
		expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' })).toHaveLength(1);
		crop.unmount();
		// Widened by D-W52-49 (screen 79): `/doctor/profile/about` is a page of the tab now (the case below); its
		// look-alikes and a section without its screen yet joined the list in its place.
		for (const path of [
			'/doctor/profile/photosx',
			`/doctor/profile/photos/${ID}`,
			'/doctor/profile/photos/x/crop',
			'/doctor/profile/abouts',
			'/doctor/profile/about/x',
			// Widened by D-W52-81 / 82 (screen 83): `/doctor/profile/services` and the pages under it are pages of the tab now.
			'/doctor/profile/servicesx',
			'/doctor/profile/services/x',
			'/doctor/profile/services/new/x',
			// Widened by D-W52-59 (screen 80): `/doctor/profile/specialty` and the choice are pages of the tab now.
			'/doctor/profile/specialtyx',
			'/doctor/profile/specialty/x',
			'/doctor/profile/specialty/specializations/x',
			// Widened by D-W52-63 (screen 81): `/doctor/profile/cv` and the page of a row are pages of the tab now.
			'/doctor/profile/cvx',
			'/doctor/profile/cv/new',
			'/doctor/profile/cv/work/new',
			'/doctor/profile/cv/experience/1',
			// Widened by D-W52-69 / 70 (screen 82): `/doctor/profile/languages` and its two pages are pages of the tab now.
			'/doctor/profile/languagesx',
			'/doctor/profile/languages/x',
			'/doctor/profile/languages/spoken/x'
		]) {
			visit(path);
			const view = draw();
			expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' }), path).toHaveLength(2);
			expect(within(capsule()).getByRole('link', { name: /Μενού/u }), path).not.toHaveAttribute(
				'aria-current'
			);
			view.unmount();
		}
	});

	it('🔴 D-W52-49 · U-81.2: «Όνομα και περιγραφή» opens inside the tab «Μενού» and keeps the capsule below 744 (`79-about/shots/m-full.png`) — a page that is read, never pushed over the tabs', () => {
		visit('/doctor/profile/about');
		render(Harness, {
			props: {
				session: sessionOf('member'),
				standing: standingOf('doctor').standing,
				inbox: new InboxBadge({ count: () => 0 }),
				notifications: new NotificationBadge({ count: () => 0 }),
				children
			}
		});
		const [bar, bottom] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
		expect(within(bar).queryByRole('link', { current: 'page' })).toBeNull();
		expect(within(bottom).getByRole('link', { name: /Μενού/u })).toHaveAttribute(
			'aria-current',
			'page'
		);
	});

	it('🔴 D-W52-59 · U-81.2: «Ειδικότητα και εξειδικεύσεις» opens inside the tab «Μενού» and keeps the capsule below 744 (`80-spec/shots/m-full.png`); the choice of the specializations is pushed over the tabs — no capsule, its own «Άκυρο · Αποθήκευση» at the bottom (`m-pick.png`)', () => {
		const draw = () =>
			render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
		visit('/doctor/profile/specialty');
		const specialty = draw();
		const [bar, bottom] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
		expect(within(bar).queryByRole('link', { current: 'page' })).toBeNull();
		expect(within(bottom).getByRole('link', { name: /Μενού/u })).toHaveAttribute(
			'aria-current',
			'page'
		);
		specialty.unmount();
		visit('/doctor/profile/specialty/specializations');
		draw();
		expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' })).toHaveLength(1);
	});

	it('🔴 U-210 · D-W52-63 · U-81.2: «Βιογραφικό» opens inside the tab «Μενού» and keeps the capsule below 744 (`81-cv/shots/m-full.png`); the page of ONE row — a row that exists or a new one — is pushed over the tabs: no capsule, its own «Άκυρο · Αποθήκευση» at the bottom (`m-edit.png`, `m-new.png`)', () => {
		const ROW = '0193d000-0000-7000-8000-00000000c004';
		const draw = () =>
			render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
		visit('/doctor/profile/cv');
		const cv = draw();
		const [bar, bottom] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
		expect(within(bar).queryByRole('link', { current: 'page' })).toBeNull();
		expect(within(bottom).getByRole('link', { name: /Μενού/u })).toHaveAttribute(
			'aria-current',
			'page'
		);
		cv.unmount();
		for (const path of [
			`/doctor/profile/cv/experience/${ROW}`,
			'/doctor/profile/cv/studies/new',
			'/doctor/profile/cv/conferences/new'
		]) {
			visit(path);
			const view = draw();
			expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' }), path).toHaveLength(1);
			view.unmount();
		}
	});

	it('🔴 U-211 · D-W52-69 / 70 · U-81.2: «Γλώσσες και κοινωνικά δίκτυα» opens inside the tab «Μενού» and keeps the capsule below 744 (`82-langs/shots/m-full.png`); the choice of the languages and the four links are pushed over the tabs — no capsule, their own «Άκυρο · Αποθήκευση» at the bottom (`m-pick.png`, `m-soc.png`)', () => {
		const draw = () =>
			render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
		visit('/doctor/profile/languages');
		const languages = draw();
		const [bar, bottom] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
		expect(within(bar).queryByRole('link', { current: 'page' })).toBeNull();
		expect(within(bottom).getByRole('link', { name: /Μενού/u })).toHaveAttribute(
			'aria-current',
			'page'
		);
		languages.unmount();
		for (const path of ['/doctor/profile/languages/spoken', '/doctor/profile/languages/networks']) {
			visit(path);
			const view = draw();
			expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' }), path).toHaveLength(1);
			view.unmount();
		}
	});

	it('🔴 U-212 · D-W52-81 / 82 · U-81.2: «Υπηρεσίες και τιμές» opens inside the tab «Μενού» and keeps the capsule below 744 (`83-services/shots/m-full.png`); one service, «Νέα υπηρεσία» and a new one are pushed over the tabs — no capsule, their own bar at the bottom (`m-edit.png`, `m-pick.png`, `m-new.png`)', () => {
		const ID = '0193d000-0000-7000-8000-000000000083';
		const draw = () =>
			render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
		visit('/doctor/profile/services');
		const services = draw();
		const [bar, bottom] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
		expect(within(bar).queryByRole('link', { current: 'page' })).toBeNull();
		expect(within(bottom).getByRole('link', { name: /Μενού/u })).toHaveAttribute(
			'aria-current',
			'page'
		);
		services.unmount();
		for (const path of [
			`/doctor/profile/services/${ID}`,
			'/doctor/profile/services/new',
			`/doctor/profile/services/new/${ID}`
		]) {
			visit(path);
			const view = draw();
			expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' }), path).toHaveLength(1);
			view.unmount();
		}
	});

	it('🔴 D-W52-91 / 92 · U-81.2: «Κριτικές» opens inside the tab «Μενού» and keeps the capsule below 744 (`84-reviews/shots/m-full.png`); the reply to a review and its report are pushed over the tabs — no capsule, their own bar at the bottom', () => {
		const ID = '0193d000-0000-7000-8000-000000000084';
		const draw = () =>
			render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
		visit('/doctor/reviews');
		const reviews = draw();
		const [bar, bottom] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
		expect(within(bar).queryByRole('link', { current: 'page' })).toBeNull();
		expect(within(bottom).getByRole('link', { name: /Μενού/u })).toHaveAttribute(
			'aria-current',
			'page'
		);
		reviews.unmount();
		for (const path of [`/doctor/reviews/${ID}/reply`, `/doctor/reviews/${ID}/report`]) {
			visit(path);
			const view = draw();
			expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' }), path).toHaveLength(1);
			view.unmount();
		}
	});

	it('🔴 D-W52-102 / 103 · U-81.2: «Τα άρθρα μου» opens inside the tab «Μενού» and keeps the capsule below 744 (`85-articles/shots/m-full.png`); «Νέο άρθρο» and one article are pushed over the tabs — no capsule, their own bar at the bottom', () => {
		const ID = '0193d000-0000-7000-8000-000000000085';
		const draw = () =>
			render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
		visit('/doctor/articles');
		const articles = draw();
		const [bar, bottom] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
		expect(within(bar).queryByRole('link', { current: 'page' })).toBeNull();
		expect(within(bottom).getByRole('link', { name: /Μενού/u })).toHaveAttribute(
			'aria-current',
			'page'
		);
		articles.unmount();
		for (const path of ['/doctor/articles/new', `/doctor/articles/${ID}`]) {
			visit(path);
			const view = draw();
			expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' }), path).toHaveLength(1);
			view.unmount();
		}
	});

	it('🔴 D-W53-02 · D-W53-21 · D-W53-22 · U-81.2: «Ρυθμίσεις ιατρείου» and «Ιατρεία» open inside the tab «Μενού» and keep the capsule below 744 (`86-offices/shots/m-dset.png`, `m-full.png`); the three steps of «Νέο ιατρείο» are pushed over the tabs — no capsule, their own bar at the bottom (`m-find.png`, `m-confirm.png`, `m-pin.png`); a look-alike path is no page of them', () => {
		const draw = () =>
			render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
		for (const path of ['/doctor/practice-settings', '/doctor/practice-settings/offices']) {
			visit(path);
			const view = draw();
			const [bar, bottom] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
			expect(within(bar).queryByRole('link', { current: 'page' }), path).toBeNull();
			expect(within(bottom).getByRole('link', { name: /Μενού/u }), path).toHaveAttribute(
				'aria-current',
				'page'
			);
			view.unmount();
		}
		for (const path of [
			'/doctor/practice-settings/offices/new',
			'/doctor/practice-settings/offices/new/confirm',
			'/doctor/practice-settings/offices/new/pin'
		]) {
			visit(path);
			const view = draw();
			expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' }), path).toHaveLength(1);
			view.unmount();
		}
		for (const path of ['/doctor/practice-settingsx', '/doctor/practice-settings/offices/new/x']) {
			visit(path);
			const view = draw();
			const [, bottom] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
			expect(within(bottom).getByRole('link', { name: /Μενού/u }), path).not.toHaveAttribute(
				'aria-current'
			);
			view.unmount();
		}
	});

	it('🔴 D-W53-39 · D-W53-40 · U-81.2: one office and its photos open inside the tab «Μενού» with the capsule (`87-office/shots/m-hub.png`, `m-photos.png`); its address, «Πώς θα σας βρουν», «Παροχές», «Πληρωμές» and a photo’s «Προσαρμογή» are pushed over the tabs (`m-addr.png`, `m-reach.png`, `m-amen.png`)', () => {
		const office = '/doctor/practice-settings/offices/0193d000-0000-7000-8000-000000000087';
		const draw = () =>
			render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
		for (const path of [office, `${office}/photos`]) {
			visit(path);
			const view = draw();
			const [, bottom] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
			expect(within(bottom).getByRole('link', { name: /Μενού/u }), path).toHaveAttribute(
				'aria-current',
				'page'
			);
			view.unmount();
		}
		for (const path of [
			`${office}/address`,
			`${office}/address/search`,
			`${office}/address/pin`,
			`${office}/reach`,
			`${office}/amenities`,
			`${office}/payments`,
			`${office}/photos/0193d000-0000-7000-8000-000000000870/crop`
		]) {
			visit(path);
			const view = draw();
			expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' }), path).toHaveLength(1);
			view.unmount();
		}
	});

	it('🔴 D-W53-58 · D-W53-59 · U-81.2: «Ασφαλιστικοί φορείς και ΕΟΠΥΥ» opens inside the tab «Μενού» and is pushed over the tabs below 744 — no capsule, its own bar at the bottom (`88-insurers/shots/m-full.png`); a look-alike path, or one under it, is no page of it', () => {
		const draw = () =>
			render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
		for (const path of ['/doctor/practice-settings/insurers']) {
			visit(path);
			const view = draw();
			const navigations = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
			expect(navigations, path).toHaveLength(1);
			view.unmount();
		}
		for (const path of [
			'/doctor/practice-settings/insurersx',
			'/doctor/practice-settings/insurers/EOPYY/offices',
			'/doctor/practice-settings/insurers/EOPYY'
		]) {
			visit(path);
			const view = draw();
			const [, bottom] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
			expect(within(bottom).getByRole('link', { name: /Μενού/u }), path).not.toHaveAttribute(
				'aria-current'
			);
			view.unmount();
		}
	});

	it('🔴 D-W53-90 · U-81.2: «Ρυθμίσεις κρατήσεων» opens inside the tab «Μενού» and keeps the capsule (`91-booking/shots/m-hub.png`); the page of each rule is pushed over the tabs — no capsule, its own «Άκυρο · Αποθήκευση» (`m-mode.png`, `m-horizon.png`); a look-alike is no page of it', () => {
		const draw = () =>
			render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
		visit('/doctor/practice-settings/booking');
		const hub = draw();
		const [, bottom] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
		expect(within(bottom).getByRole('link', { name: /Μενού/u })).toHaveAttribute(
			'aria-current',
			'page'
		);
		hub.unmount();
		for (const rule of ['mode', 'cancellation', 'notice', 'horizon']) {
			const path = `/doctor/practice-settings/booking/${rule}`;
			visit(path);
			const view = draw();
			expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' }), path).toHaveLength(1);
			view.unmount();
		}
		for (const path of [
			'/doctor/practice-settings/bookingx',
			'/doctor/practice-settings/booking/x'
		]) {
			visit(path);
			const view = draw();
			const [, capsule] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
			expect(within(capsule).getByRole('link', { name: /Μενού/u }), path).not.toHaveAttribute(
				'aria-current'
			);
			view.unmount();
		}
	});

	it('🔴 D-W53-100.1 · U-81.2: «Σύνδεση ημερολογίου» opens inside the tab «Μενού» and keeps the capsule (`92-calsync/shots/m-none.png`); each page of a connection is pushed over the tabs — no capsule, its own «Άκυρο · Αποθήκευση» (`m-write.png`); a look-alike is no page of it', () => {
		const draw = () =>
			render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
		visit('/doctor/practice-settings/calendar-sync');
		const hub = draw();
		const [, bottom] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
		expect(within(bottom).getByRole('link', { name: /Μενού/u })).toHaveAttribute(
			'aria-current',
			'page'
		);
		hub.unmount();
		for (const path of [
			'/doctor/practice-settings/calendar-sync/google/read',
			'/doctor/practice-settings/calendar-sync/google/write',
			'/doctor/practice-settings/calendar-sync/microsoft/read',
			'/doctor/practice-settings/calendar-sync/microsoft/write'
		]) {
			visit(path);
			const view = draw();
			expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' }), path).toHaveLength(1);
			view.unmount();
		}
		for (const path of [
			'/doctor/practice-settings/calendar-syncx',
			'/doctor/practice-settings/calendar-sync/google'
		]) {
			visit(path);
			const view = draw();
			const [, capsule] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
			expect(within(capsule).getByRole('link', { name: /Μενού/u }), path).not.toHaveAttribute(
				'aria-current'
			);
			view.unmount();
		}
	});

	it('🔴 D-W53-104.1 · U-81.2: «Ειδοποιήσεις και SMS» opens inside the tab «Μενού» and keeps the capsule (`93-sms/shots/m-hub.png`); «Ιστορικό SMS» is pushed over the tabs — no capsule (`m-ledger.png`); a look-alike is no page of it', () => {
		const draw = () =>
			render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
		visit('/doctor/practice-settings/notifications');
		const hub = draw();
		const [, bottom] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
		expect(within(bottom).getByRole('link', { name: /Μενού/u })).toHaveAttribute(
			'aria-current',
			'page'
		);
		hub.unmount();
		visit('/doctor/practice-settings/notifications/history');
		const history = draw();
		expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' })).toHaveLength(1);
		history.unmount();
		for (const path of [
			'/doctor/practice-settings/notificationsx',
			'/doctor/practice-settings/notifications/ledger'
		]) {
			visit(path);
			const view = draw();
			const [, capsule] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
			expect(within(capsule).getByRole('link', { name: /Μενού/u }), path).not.toHaveAttribute(
				'aria-current'
			);
			view.unmount();
		}
	});

	it('🔴 D-W53-108.1 · U-81.2 (`94-account/shots/m-hub.png`, `m-lic.png`, `m-email.png`): «Λογαριασμός γιατρού» keeps the capsule, «Μενού» its current tab; its three pages are pushed over the tabs; a look-alike is no page of it', () => {
		const draw = () =>
			render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
		visit('/doctor/practice-settings/account');
		const hub = draw();
		const [, bottom] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
		expect(within(bottom).getByRole('link', { name: /Μενού/u })).toHaveAttribute(
			'aria-current',
			'page'
		);
		hub.unmount();
		for (const page of ['licences', 'email', 'insurance']) {
			visit(`/doctor/practice-settings/account/${page}`);
			const view = draw();
			expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' }), page).toHaveLength(1);
			view.unmount();
		}
		for (const path of [
			'/doctor/practice-settings/accountx',
			'/doctor/practice-settings/account/terms'
		]) {
			visit(path);
			const view = draw();
			const [, capsule] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
			expect(within(capsule).getByRole('link', { name: /Μενού/u }), path).not.toHaveAttribute(
				'aria-current'
			);
			view.unmount();
		}
	});

	it('🔴 D-W51-85 · U-81.2: the doctor’s messages are the tab «Μηνύματα» — current in the bar and the capsule on the list and under it; a conversation, one the doctor starts and the archive are pushed over the tabs (no capsule, `m-thread.png`); a look-alike path is no page of it', () => {
		const ID = '0193d000-0000-7000-8000-000000000001';
		const draw = () =>
			render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
		visit('/doctor/messages');
		let view = draw();
		expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' })).toHaveLength(2);
		expect(screen.getByTestId('doctor-nav-messages')).toHaveAttribute('aria-current', 'page');
		expect(within(capsule()).getByRole('link', { name: /Μηνύματα/u })).toHaveAttribute(
			'aria-current',
			'page'
		);
		expect(screen.getByTestId('doctor-nav-today')).not.toHaveAttribute('aria-current');
		view.unmount();
		for (const path of [
			`/doctor/messages/${ID}`,
			'/doctor/messages/archive',
			'/doctor/messages/new'
		]) {
			visit(path);
			view = draw();
			expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' }), path).toHaveLength(1);
			expect(screen.getByTestId('doctor-nav-messages'), path).toHaveAttribute(
				'aria-current',
				'page'
			);
			view.unmount();
		}
		visit('/doctor/messagesx');
		view = draw();
		expect(screen.getByTestId('doctor-nav-messages')).not.toHaveAttribute('aria-current');
		view.unmount();
	});

	it('(negative) D-W51-31: a look-alike path is no page under «Ραντεβού» — «Σήμερα» is not current there', () => {
		for (const path of ['/doctor/appointmentsx', '/doctor/appointment', '/appointments']) {
			visit(path);
			const view = render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
			expect(screen.getByTestId('doctor-nav-today'), path).not.toHaveAttribute('aria-current');
			view.unmount();
		}
	});

	// Rewritten by D-W52-22 (wave 5.2, card w52-w1; task doc §6): «Το προφίλ μου» before «Οι ασθενείς μου».
	// Widened by D-W52-91 (wave 5.2, card w52-w8; task doc §1.3): «Κριτικές» after «Οι ασθενείς μου».
	// Widened by D-W52-102 (wave 5.2, card w52-w9): «Τα άρθρα μου» after «Κριτικές».
	// Rewritten by D-W53-02 · D-W53-21 (wave 5.3, card w53-w1, card §3): «Ρυθμίσεις ιατρείου» before «Ρυθμίσεις
	// λογαριασμού», a link to its page.
	it('screen 76 (5.1) · D-W53-02 · D-W53-21: the ☰ — Ειδοποιήσεις (its dot) · Το προφίλ μου · Οι ασθενείς μου · Κριτικές · Τα άρθρα μου · Ρυθμίσεις ιατρείου · Ρυθμίσεις λογαριασμού · Κέντρο βοήθειας · Όροι γιατρών · Λειτουργία ασθενή (744–1127) · Αποσύνδεση', async () => {
		const user = userEvent.setup();
		drawFrame({ fresh: 1 });
		expect(screen.getByTestId('doctor-account-dot')).toBeInTheDocument();
		await user.click(screen.getByTestId('doctor-account-menu'));
		const menu = await screen.findByTestId('doctor-account-menu-content');
		expect(
			within(menu)
				.getAllByRole('menuitem')
				.map((item) => [item.textContent?.trim(), item.getAttribute('href')])
		).toEqual([
			// Rewrites «Ειδοποιήσεις ⇒ `/notifications`» (D-W51-18, the transition) by D-W51-89 (step 11, screen 75): the
			// doctor's own list.
			['Ειδοποιήσεις', '/doctor/notifications'],
			['Το προφίλ μου', '/doctor/profile'],
			// D-W51-73 (card w51-w9): «Οι ασθενείς μου», since step 9 (D-W51-04).
			// Rewritten by D-W62-44 (wave 6.2, card w62-w4, screen 118; U-287.1): «Πελατολόγιο», the same address.
			['Πελατολόγιο', '/doctor/patients'],
			['Κριτικές', '/doctor/reviews'],
			['Τα άρθρα μου', '/doctor/articles'],
			['Ρυθμίσεις ιατρείου', '/doctor/practice-settings'],
			['Ρυθμίσεις λογαριασμού', '/profile/account-settings'],
			['Κέντρο βοήθειας', '/help'],
			['Όροι γιατρών', '/legal/doctor-marketplace-terms'],
			['Λειτουργία ασθενή', '/'],
			['Αποσύνδεση', null]
		]);
		expect(within(menu).getByTestId('doctor-account-entry-notifications')).toHaveAccessibleName(
			'Ειδοποιήσεις, νέες'
		);
		expect(within(menu).getByTestId('doctor-account-entry-patient-mode')).toHaveClass(
			'laptop:hidden'
		);
	});

	it('«Λειτουργία ασθενή» of the bar (from 1128) and of the ☰ switch in place — the transition, then the home', async () => {
		const user = userEvent.setup();
		const { switchTo } = drawFrame();
		const inBar = screen.getByTestId('doctor-bar-patient-mode');
		expect(inBar).toHaveClass('hidden', 'laptop:inline-flex');
		await user.click(inBar);
		expect(switchTo).toHaveBeenCalledWith('PATIENT');
		await user.click(screen.getByTestId('doctor-account-menu'));
		await user.click(await screen.findByTestId('doctor-account-entry-patient-mode'));
		expect(switchTo).toHaveBeenCalledTimes(2);
	});

	it('D-W51-19: the gate — the wait until the answer, then the page for a licence of the marketplace', () => {
		drawFrame({ kind: 'unknown' });
		expect(screen.getByTestId('doctor-frame-loading')).toHaveAttribute('aria-busy', 'true');
		expect(screen.queryByRole('heading', { name: 'Σήμερα σελίδα' })).toBeNull();
	});

	it('D-W51-19: a licensed doctor reads the page', () => {
		drawFrame();
		expect(screen.getByRole('heading', { name: 'Σήμερα σελίδα' })).toBeInTheDocument();
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	// Rewrites «U-185.1 (negative): μη γιατρός / pending / μόνο ταμείου στο `/doctor` ⇒ `/`» by U-247.1 · D-W61-19 / 1A
	// (wave 6.1, screen 95, card w61-w1 §2 / §5): the till's licence alone enters (to his own home, below); the rest as it was.
	it.each(['none', 'pending'] as const)(
		'U-185.1 (negative): μη γιατρός / pending στο `/doctor` ⇒ `/` — %s',
		async (kind) => {
			drawFrame({ kind });
			await waitFor(() =>
				expect(vi.mocked(goto)).toHaveBeenCalledWith('/', { replaceState: true })
			);
			expect(screen.queryByRole('heading', { name: 'Σήμερα σελίδα' })).toBeNull();
		}
	);

	it('(negative) a guest signs in first (`requireSignIn`); one who leaves the sign-in goes home', async () => {
		const { session } = drawFrame({ status: 'guest', kind: 'doctor' });
		await waitFor(() => expect(session.flowOpen).toBe(true));
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
		session.cancelSignIn();
		await waitFor(() => expect(vi.mocked(goto)).toHaveBeenCalledWith('/', { replaceState: true }));
	});

	it('a read that got no answer says so, with «Δοκιμάστε ξανά»', () => {
		drawFrame({ kind: 'unknown', failed: true });
		expect(screen.getByTestId('doctor-frame-load-error')).toHaveTextContent(
			'Δεν μπορέσαμε να φορτώσουμε τη σελίδα.'
		);
		expect(screen.getByRole('button', { name: 'Δοκιμάστε ξανά' })).toBeInTheDocument();
	});

	it('🔴 U-215.3 / D-W52-12: η μπάρα του γιατρού είναι πάντα το πλαίσιο της σελίδας — on every page of his (with a side column or not) 24 from the edges and 48 from 1128, 1920 at most, the tabs in the exact middle from 1128; the tabs’ own gap as it was', () => {
		for (const path of ['/doctor', '/doctor/appointments', '/doctor/patients', '/doctor/menu']) {
			visit(path);
			const view = render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: standingOf('doctor').standing,
					inbox: new InboxBadge({ count: () => 0 }),
					notifications: new NotificationBadge({ count: () => 0 }),
					children
				}
			});
			const banner = screen.getByRole('banner');
			expect(banner, path).toHaveAttribute('data-frame', 'page');
			const content = banner.querySelector('[data-slot="app-header-content"]') as HTMLElement;
			expect(content, path).toHaveClass(
				'mx-auto',
				'tablet:max-w-wide',
				'tablet:px-6',
				'laptop:px-pane-inset'
			);
			const navBox = banner.querySelector('[data-slot="app-header-nav"]') as HTMLElement;
			expect(navBox, path).toHaveClass(
				'laptop:absolute',
				'laptop:left-1/2',
				'laptop:-translate-x-1/2'
			);
			// Never waiting for a `SplitView` in the page: «Σήμερα» has none and its bar is the same.
			expect(content.className + navBox.className, path).not.toMatch(/split-page:/u);
			const tabs = within(banner).getByRole('navigation', { name: 'Καρτέλες γιατρού' });
			expect(navBox).toContainElement(tabs);
			expect(tabs).toHaveClass('justify-center', 'gap-6');
			view.unmount();
		}
	});
});

describe('🔴 wave 6.1 · screen 95 — the till’s licence alone in the doctor’s frame (U-247.1, D-W61-19, D-W61-1A)', () => {
	const ACCOUNT = '/doctor/practice-settings/account';

	function drawTillAlone({
		status = 'ACTIVE',
		unread = 0,
		fresh = 0
	}: { status?: 'ACTIVE' | 'EXPIRED'; unread?: number; fresh?: number } = {}) {
		const facts: DoctorStandingFacts = {
			kind: 'payments',
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status, endsAt: '2027-01-01T00:00:00.000Z' }
		};
		const switchTo = vi.fn(async () => true);
		const view = render(Harness, {
			props: {
				session: sessionOf('member'),
				standing: new DoctorStanding({ facts: () => facts, switchTo }),
				inbox: new InboxBadge({ count: () => unread }),
				notifications: new NotificationBadge({ count: () => fresh }),
				children
			}
		});
		return { switchTo, unmount: () => view.unmount() };
	}

	// 🔴 D-W61-1A: the closed list (`lib/till-only`) — his home and «Λογαριασμός γιατρού» with its three pages; every other
	// page of the doctor, a direct address too, goes to his home, the page never drawn.
	// Rewrites «… ⇒ his «Μενού»» by D-W61-02 · D-W61-B5 (card w61-w11, screen 96): his home is the tab «Ταμείο» now.
	// Rewritten by D-W64-77 (card w64-w7 §3, screen 136): 93's address left this list (his, below); «Ιστορικό SMS» stays.
	it.each([
		'/doctor',
		'/doctor/calendar',
		'/doctor/calendar/new',
		'/doctor/messages',
		'/doctor/messages/0193d000-0000-7000-8000-000000000003',
		'/doctor/appointments',
		'/doctor/appointments/0193d000-0000-7000-8000-000000000001',
		'/doctor/patients',
		'/doctor/profile',
		'/doctor/profile/services',
		'/doctor/reviews',
		'/doctor/articles',
		'/doctor/practice-settings',
		'/doctor/practice-settings/offices',
		'/doctor/practice-settings/hours',
		'/doctor/practice-settings/notifications/history',
		'/en/doctor/calendar'
	])(
		'🔴 D-W61-1A · D-W61-B5: %s ⇒ his «Ταμείο», in the page’s place — the page never drawn',
		async (path) => {
			visit(path);
			drawTillAlone();
			const home = path.startsWith('/en/') ? '/en/doctor/till' : '/doctor/till';
			await waitFor(() =>
				expect(vi.mocked(goto)).toHaveBeenCalledWith(home, { replaceState: true })
			);
			expect(vi.mocked(goto)).toHaveBeenCalledTimes(1);
			expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
			expect(screen.queryByRole('heading', { name: 'Σήμερα σελίδα' })).toBeNull();
			expect(screen.getByTestId('doctor-frame-loading')).toHaveAttribute('aria-busy', 'true');
		}
	);

	it.each([
		'/doctor/menu',
		'/doctor/menu/',
		// Widened by round 2 of card w61-w1: his «Ειδοποιήσεις» (screen 75).
		'/doctor/notifications',
		ACCOUNT,
		`${ACCOUNT}/licences`,
		`${ACCOUNT}/email`,
		`${ACCOUNT}/insurance`,
		// Widened by D-W64-77 (card w64-w7 §3, screen 136): the gear of his 75 — 93's address, his rows alone.
		'/doctor/practice-settings/notifications',
		'/en/doctor/practice-settings/notifications',
		'/en/doctor/menu'
	])('🔴 U-247.1 · D-W61-1A: %s is his — the page drawn, nobody moved', (path) => {
		visit(path);
		drawTillAlone();
		expect(screen.getByRole('heading', { name: 'Σήμερα σελίδα' })).toBeInTheDocument();
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'open');
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 U-245.7: an ended licence of the till keeps the doctor mode — the same pages, the same home', async () => {
		visit('/doctor/menu');
		drawTillAlone({ status: 'EXPIRED' });
		expect(screen.getByRole('heading', { name: 'Σήμερα σελίδα' })).toBeInTheDocument();
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	// Rewrites «D-W61-1A: the bar has no tab (no «Ταμείο» until screen 96) … the capsule «Μενού» alone» by D-W61-02 ·
	// D-W61-B5 (card w61-w11, screen 96, `95-entry/shots/w-only-1440.png`): «Ταμείο» alone in the bar, «Ταμείο · Μενού» in the
	// capsule, the mark to his «Ταμείο».
	it('🔴 D-W61-1A · D-W61-B5: the bar «Ταμείο» alone, the mark leads to his «Ταμείο», «Λειτουργία ασθενή» and the ☰ stay; the capsule «Ταμείο · Μενού»', () => {
		visit('/doctor/menu');
		drawTillAlone({ unread: 2 });
		const banner = screen.getByRole('banner');
		expect(screen.queryByTestId('doctor-nav-today')).toBeNull();
		expect(within(banner).getByRole('link', { name: /eDoctor/u })).toHaveAttribute(
			'href',
			'/doctor/till'
		);
		expect(screen.getByTestId('doctor-bar-patient-mode')).toHaveAttribute('href', '/');
		expect(screen.getByTestId('doctor-account-menu')).toBeInTheDocument();
		const [bar, bottom] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
		expect(
			within(bar)
				.getAllByRole('link')
				.map((link) => [link.textContent?.trim(), link.getAttribute('href')])
		).toEqual([['Ταμείο', '/doctor/till']]);
		expect(within(bar).getByRole('link', { name: 'Ταμείο' })).not.toHaveAttribute('aria-current');
		expect(bottom).toBe(capsuleOf());
		expect(
			within(bottom)
				.getAllByRole('link')
				.map((link) => [link.textContent?.replace(/\s+/gu, ' ').trim(), link.getAttribute('href')])
		).toEqual([
			['Ταμείο', '/doctor/till'],
			['Μενού', '/doctor/menu']
		]);
		expect(within(bottom).getByRole('link', { name: 'Μενού' })).toHaveAttribute(
			'aria-current',
			'page'
		);
		// The frame's own words (the page drawn inside it is the spec's «Σήμερα σελίδα»).
		const frameWords = `${banner.textContent} ${bottom.textContent}`;
		expect(frameWords).not.toMatch(/Σήμερα|Ημερολόγιο|Μηνύματα/u);
	});

	it('🔴 D-W61-B5: on `/doctor/till` «Ταμείο» is the current tab of the bar and of the capsule — his page, nobody moved; an ended licence too', () => {
		for (const status of ['ACTIVE', 'EXPIRED'] as const) {
			visit('/doctor/till');
			const view = drawTillAlone({ status });
			expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'open');
			expect(screen.getByRole('heading', { name: 'Σήμερα σελίδα' })).toBeInTheDocument();
			expect(screen.getByTestId('doctor-nav-till')).toHaveAttribute('aria-current', 'page');
			expect(
				within(capsuleOf() as HTMLElement).getByRole('link', { name: 'Ταμείο' })
			).toHaveAttribute('aria-current', 'page');
			view.unmount();
		}
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 D-W64-03 (U-323): «Ταμείο» of the capsule wears the cash register — its outline at rest, filled when current; never the card', () => {
		const glyphOf = () =>
			within(capsuleOf() as HTMLElement)
				.getByRole('link', { name: 'Ταμείο' })
				.querySelector('[data-slot="ionicon"]')
				?.getAttribute('data-icon');
		visit('/doctor/till');
		const here = drawTillAlone();
		expect(glyphOf()).toBe('till-register');
		here.unmount();
		visit(ACCOUNT);
		drawTillAlone();
		expect(glyphOf()).toBe('till-register-outline');
		expect((capsuleOf() as HTMLElement).querySelector('[data-icon="card-outline"]')).toBeNull();
	});

	// Rewritten by round 2 of card w61-w1 (`95-entry/shots/w-only-menu-1440.png`): «Ειδοποιήσεις» first, as every doctor's,
	// with its dot; the messages' dot stays away (he has no messages).
	// Widened by D-W61-2H · D-W61-2B (card w61-w2, screen 98): «Ρυθμίσεις ταμείου» the first row of his group.
	// Widened by D-W62-45 (wave 6.2, card w62-w4, screen 118): «Πελατολόγιο» after it, his businesses.
	it('🔴 D-W61-1A · D-W61-16 · D-W61-2H · D-W62-45: the ☰ — Ειδοποιήσεις (its dot) | Ρυθμίσεις ταμείου · Πελατολόγιο · Λογαριασμός γιατρού · Ρυθμίσεις λογαριασμού | Κέντρο βοήθειας · Όροι γιατρών | Λειτουργία ασθενή (744–1127) · Αποσύνδεση', async () => {
		const user = userEvent.setup();
		visit(ACCOUNT);
		drawTillAlone({ fresh: 2 });
		expect(screen.getByTestId('doctor-account-dot')).toBeInTheDocument();
		expect(screen.getByTestId('doctor-account-menu')).toHaveAccessibleName(
			'Μενού και προφίλ, νέες ειδοποιήσεις'
		);
		await user.click(screen.getByTestId('doctor-account-menu'));
		const menu = await screen.findByTestId('doctor-account-menu-content');
		expect(
			within(menu)
				.getAllByRole('menuitem')
				.map((item) => [item.textContent?.trim(), item.getAttribute('href')])
		).toEqual([
			['Ειδοποιήσεις', '/doctor/notifications'],
			['Ρυθμίσεις ταμείου', '/doctor/till-settings'],
			['Πελατολόγιο', '/doctor/patients/businesses'],
			['Λογαριασμός γιατρού', ACCOUNT],
			['Ρυθμίσεις λογαριασμού', '/profile/account-settings'],
			['Κέντρο βοήθειας', '/help'],
			['Όροι γιατρών', '/legal/doctor-marketplace-terms'],
			['Λειτουργία ασθενή', '/'],
			['Αποσύνδεση', null]
		]);
		expect(within(menu).getByTestId('doctor-account-entry-notifications')).toHaveAccessibleName(
			'Ειδοποιήσεις, νέες'
		);
		expect(menu.textContent).not.toMatch(/Ταμείο|Ρυθμίσεις ιατρείου|Το προφίλ μου|Μηνύματα/u);
		expect(within(menu).getByTestId('doctor-account-entry-till-settings')).toHaveTextContent(
			'Ρυθμίσεις ταμείου'
		);
	});

	it('🔴 D-W61-1A (negative): the messages’ unread count lights no dot for him — he has no messages; nothing new, no dot', () => {
		visit('/doctor/menu');
		drawTillAlone({ unread: 3 });
		expect(screen.queryByTestId('doctor-account-dot')).toBeNull();
		expect(screen.getByTestId('doctor-account-menu')).toHaveAccessibleName('Μενού και προφίλ');
	});

	it('🔴 D-W61-1A: «Λογαριασμός γιατρού» and its pages keep «Μενού» the current tab; its three pages are pushed over the capsule below 744', () => {
		visit(ACCOUNT);
		const view = render(Harness, {
			props: {
				session: sessionOf('member'),
				standing: new DoctorStanding({
					facts: () => ({ kind: 'payments', notice: null, lastMode: 'DOCTOR', card: null }),
					switchTo: vi.fn(async () => true)
				}),
				children
			}
		});
		const capsuleNav = capsuleOf() as HTMLElement;
		expect(within(capsuleNav).getByRole('link', { name: 'Μενού' })).toHaveAttribute(
			'aria-current',
			'page'
		);
		view.unmount();
		visit(`${ACCOUNT}/licences`);
		drawTillAlone();
		expect(capsuleOf()).toBeNull();
	});

	// Rewrites «(negative) two licences keep the doctor’s frame as it is — the three tabs, the four of the capsule» by D-W61-B5 ·
	// D-W61-02 (card w61-w11, screen 96, `96-home/shots/w-ready-1440.png`, `m-mweb.png`): with a licence of the till «Ταμείο»
	// after «Ημερολόγιο», in the bar and the capsule — an ended one too (U-245.7); «Σήμερα» stays their home.
	it('🔴 D-W61-B5: two licences — «Σήμερα · Ημερολόγιο · Ταμείο · Μηνύματα», the capsule «Σήμερα · Ημερολόγιο · Ταμείο · Μηνύματα · Μενού», «Σήμερα» their own; an ended till too', () => {
		visit('/doctor');
		const facts: DoctorStandingFacts = {
			kind: 'doctor',
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			till: { status: 'EXPIRED', endsAt: '2026-11-17T22:00:00.000Z' }
		};
		render(Harness, {
			props: {
				session: sessionOf('member'),
				standing: new DoctorStanding({ facts: () => facts, switchTo: vi.fn(async () => true) }),
				children
			}
		});
		expect(screen.getByRole('heading', { name: 'Σήμερα σελίδα' })).toBeInTheDocument();
		const [bar, bottom] = screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' });
		expect(
			within(bar)
				.getAllByRole('link')
				.map((link) => link.textContent?.trim())
		).toEqual(['Σήμερα', 'Ημερολόγιο', 'Ταμείο', 'Μηνύματα']);
		expect(within(bar).getByRole('link', { name: 'Ταμείο' })).toHaveAttribute(
			'href',
			'/doctor/till'
		);
		expect(
			within(bottom)
				.getAllByRole('link')
				.map((link) => link.textContent?.replace(/\s+/gu, ' ').trim())
		).toEqual(['Σήμερα', 'Ημερολόγιο', 'Ταμείο', 'Μηνύματα', 'Μενού']);
		expect(
			within(screen.getByRole('banner')).getByRole('link', { name: /eDoctor/u })
		).toHaveAttribute('href', '/doctor');
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 D-W61-B5 (negative): without a licence of the till `/doctor/till` goes to the doctor’s home — the page never drawn, no tab «Ταμείο»', async () => {
		for (const path of ['/doctor/till', '/en/doctor/till']) {
			visit(path);
			const view = render(Harness, {
				props: {
					session: sessionOf('member'),
					standing: new DoctorStanding({
						facts: () => ({ kind: 'doctor', notice: null, lastMode: 'DOCTOR', card: null }),
						switchTo: vi.fn(async () => true)
					}),
					children
				}
			});
			const home = path.startsWith('/en/') ? '/en/doctor' : '/doctor';
			await waitFor(() =>
				expect(vi.mocked(goto)).toHaveBeenCalledWith(home, { replaceState: true })
			);
			expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
			expect(screen.queryByRole('heading', { name: 'Σήμερα σελίδα' })).toBeNull();
			expect(screen.queryByTestId('doctor-nav-till')).toBeNull();
			view.unmount();
			vi.mocked(goto).mockClear();
		}
	});
});

describe('🔴 wave 6.1 · screens 98 / 99 — «Ρυθμίσεις ταμείου» in the doctor’s frame (D-W61-2H, D-W61-2J, D-W61-2K)', () => {
	const TILL = '/doctor/till-settings';

	function drawWith({ kind, till }: { kind: DoctorStandingKind; till?: 'ACTIVE' | 'EXPIRED' }) {
		const facts: DoctorStandingFacts = {
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			...(till ? { till: { status: till, endsAt: '2026-11-17T22:00:00.000Z' } } : {})
		};
		return render(Harness, {
			props: {
				session: sessionOf('member'),
				standing: new DoctorStanding({ facts: () => facts, switchTo: vi.fn(async () => true) }),
				children
			}
		});
	}

	it.each([
		['doctor', 'ACTIVE'],
		['doctor', 'EXPIRED'],
		['payments', 'ACTIVE'],
		['payments', 'EXPIRED']
	] as const)(
		'🔴 D-W61-01 · D-W61-2H: %s with a %s licence of the till — its pages open, «Μενού» the current tab',
		(kind, till) => {
			for (const path of [TILL, `${TILL}/business`]) {
				visit(path);
				const view = render(Harness, {
					props: {
						session: sessionOf('member'),
						standing: new DoctorStanding({
							facts: () => ({
								kind,
								notice: null,
								lastMode: 'DOCTOR',
								card: null,
								till: { status: till, endsAt: '2026-11-17T22:00:00.000Z' }
							}),
							switchTo: vi.fn(async () => true)
						}),
						children
					}
				});
				expect(screen.getByTestId('doctor-frame'), path).toHaveAttribute('data-gate', 'open');
				expect(screen.getByRole('heading', { name: 'Σήμερα σελίδα' })).toBeInTheDocument();
				view.unmount();
			}
			expect(vi.mocked(goto)).not.toHaveBeenCalled();
		}
	);

	it.each([TILL, `${TILL}/business`, `/en${TILL}`])(
		'🔴 D-W61-01 · D-W61-2H (negative): %s without a licence of the till ⇒ the doctor’s home, in the page’s place — the page never drawn',
		async (path) => {
			visit(path);
			drawWith({ kind: 'doctor' });
			const home = path.startsWith('/en/') ? '/en/doctor' : '/doctor';
			await waitFor(() =>
				expect(vi.mocked(goto)).toHaveBeenCalledWith(home, { replaceState: true })
			);
			expect(vi.mocked(goto)).toHaveBeenCalledTimes(1);
			expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
			expect(screen.queryByRole('heading', { name: 'Σήμερα σελίδα' })).toBeNull();
		}
	);

	it('🔴 D-W61-2H · D-W61-2B: both licences — the ☰ has «Ρυθμίσεις ταμείου» right after «Ρυθμίσεις ιατρείου»; without the till none', async () => {
		const user = userEvent.setup();
		visit('/doctor');
		drawWith({ kind: 'doctor', till: 'ACTIVE' });
		await user.click(screen.getByTestId('doctor-account-menu'));
		const menu = await screen.findByTestId('doctor-account-menu-content');
		const items = within(menu)
			.getAllByRole('menuitem')
			.map((item) => [item.textContent?.trim(), item.getAttribute('href')]);
		const at = items.findIndex(([label]) => label === 'Ρυθμίσεις ιατρείου');
		expect(items.slice(at, at + 3)).toEqual([
			['Ρυθμίσεις ιατρείου', '/doctor/practice-settings'],
			['Ρυθμίσεις ταμείου', TILL],
			['Ρυθμίσεις λογαριασμού', '/profile/account-settings']
		]);
	});

	it('(negative) a doctor of the marketplace without the till — no «Ρυθμίσεις ταμείου» in the ☰', async () => {
		const user = userEvent.setup();
		visit('/doctor');
		drawWith({ kind: 'doctor' });
		await user.click(screen.getByTestId('doctor-account-menu'));
		const menu = await screen.findByTestId('doctor-account-menu-content');
		expect(within(menu).queryByTestId('doctor-account-entry-till-settings')).toBeNull();
	});

	it('🔴 D-W61-39 · D-W61-3E · D-W61-3F · U-81.2 (`100-offices/shots/m-office.png`, `m-list.png`, `m-one-expired.png`): one office of «Έδρα και ιατρεία» and the steps of an address are pushed over the capsule below 744 — not with an ended licence; «Έδρα και ιατρεία» itself keeps it; the till’s licence alone opens them all', () => {
		const ID = '0193d000-0000-7000-8000-000000000100';
		for (const path of [
			`${TILL}/offices/${ID}`,
			`${TILL}/offices/new`,
			`${TILL}/offices/${ID}/address/pin`
		]) {
			visit(path);
			const view = drawWith({ kind: 'payments', till: 'ACTIVE' });
			expect(screen.getByTestId('doctor-frame'), path).toHaveAttribute('data-gate', 'open');
			expect(capsuleOf(), path).toBeNull();
			view.unmount();
		}
		visit(`${TILL}/offices/${ID}`);
		const ended = drawWith({ kind: 'payments', till: 'EXPIRED' });
		expect(capsuleOf()).not.toBeNull();
		ended.unmount();
		visit(`${TILL}/offices`);
		drawWith({ kind: 'payments', till: 'ACTIVE' });
		const listNav = capsuleOf() as HTMLElement;
		expect(within(listNav).getByRole('link', { name: 'Μενού' })).toHaveAttribute(
			'aria-current',
			'page'
		);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 D-W61-4E · D-W61-4J · U-81.2 (`101-provider/shots/m-form.png`, `m-gsis.png`, `m-ok.png`, `m-expired.png`; D-W61-3H’s lesson): the two forms of «Σύνδεση με τον πάροχο» are pushed over the capsule below 744 — not with an ended licence; the page of the provider’s state keeps it, «Μενού» current; the till’s licence alone opens all three', () => {
		for (const path of [`${TILL}/provider/connection`, `${TILL}/provider/registry`]) {
			visit(path);
			const view = drawWith({ kind: 'payments', till: 'ACTIVE' });
			expect(screen.getByTestId('doctor-frame'), path).toHaveAttribute('data-gate', 'open');
			expect(capsuleOf(), path).toBeNull();
			view.unmount();
			visit(path);
			const ended = drawWith({ kind: 'doctor', till: 'EXPIRED' });
			expect(
				screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' }).length,
				path
			).toBeGreaterThan(0);
			ended.unmount();
		}
		visit(`${TILL}/provider`);
		drawWith({ kind: 'payments', till: 'ACTIVE' });
		const stateNav = capsuleOf() as HTMLElement;
		expect(within(stateNav).getByRole('link', { name: 'Μενού' })).toHaveAttribute(
			'aria-current',
			'page'
		);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 D-W61-69 · D-W61-6H · U-81.2 (`103-serie/shots/m-open.png`, `m-new.png`, `m-tax.png`, `m-expired.png`): «Νέα σειρά», one series and its taxes are pushed over the capsule below 744 — not with an ended licence; «Σειρές παραστατικών» keeps it, «Μενού» current; the till’s licence alone opens them', () => {
		const ID = '0199c000-0000-7000-8000-000000000201';
		for (const path of [
			`${TILL}/series/new`,
			`${TILL}/series/${ID}`,
			`${TILL}/series/${ID}/taxes/fee`
		]) {
			visit(path);
			const view = drawWith({ kind: 'payments', till: 'ACTIVE' });
			expect(screen.getByTestId('doctor-frame'), path).toHaveAttribute('data-gate', 'open');
			expect(capsuleOf(), path).toBeNull();
			view.unmount();
			visit(path);
			const ended = drawWith({ kind: 'doctor', till: 'EXPIRED' });
			expect(
				screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' }).length,
				path
			).toBeGreaterThan(0);
			ended.unmount();
		}
		visit(`${TILL}/series`);
		drawWith({ kind: 'payments', till: 'ACTIVE' });
		const listNav = capsuleOf() as HTMLElement;
		expect(within(listNav).getByRole('link', { name: 'Μενού' })).toHaveAttribute(
			'aria-current',
			'page'
		);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 D-W62-14 · U-81.2 (`120-pay-methods/shots/m-pay.png`, `m-expired.png`; `till.js` `noTabs` «pay»): «Τρόποι πληρωμής» is pushed over the capsule below 744 (its own «Άκυρο · Αποθήκευση», 99’s way) — not with an ended licence; the till’s licence alone opens it', () => {
		for (const kind of ['payments', 'doctor'] as const) {
			visit(`${TILL}/pay`);
			const view = drawWith({ kind, till: 'ACTIVE' });
			expect(screen.getByTestId('doctor-frame'), kind).toHaveAttribute('data-gate', 'open');
			expect(capsuleOf(), kind).toBeNull();
			view.unmount();
		}
		visit(`${TILL}/pay`);
		drawWith({ kind: 'doctor', till: 'EXPIRED' });
		const ended = capsuleOf() as HTMLElement;
		expect(within(ended).getByRole('link', { name: 'Μενού' })).toHaveAttribute(
			'aria-current',
			'page'
		);
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 D-W61-78 · U-81.2 (`104-items/shots/m-list.png`, `m-only.png`, `m-expired.png`): «Είδη και τιμές» keeps the capsule below 744 — with both licences, the till’s alone and an ended one — «Μενού» current; the till’s licence alone opens it', () => {
		for (const facts of [
			{ kind: 'payments', till: 'ACTIVE' },
			{ kind: 'doctor', till: 'ACTIVE' },
			{ kind: 'doctor', till: 'EXPIRED' }
		] as const) {
			visit(`${TILL}/items`);
			const view = drawWith(facts);
			expect(screen.getByTestId('doctor-frame'), facts.kind).toHaveAttribute('data-gate', 'open');
			// The capsule is the tabs' navigation that holds «Μενού» (the top bar's holds the others from 744).
			const capsule = screen
				.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' })
				.find((nav) => within(nav).queryByRole('link', { name: 'Μενού' }));
			expect(capsule, `${facts.kind} ${facts.till}`).toBeDefined();
			expect(within(capsule as HTMLElement).getByRole('link', { name: 'Μενού' })).toHaveAttribute(
				'aria-current',
				'page'
			);
			view.unmount();
		}
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 D-W61-87 · D-W61-8B · U-81.2 (`105-item/shots/m-open.png`, `m-new.png`, `m-expired.png`): «Νέο είδος» and one item are pushed over the capsule below 744 — not with an ended licence; the till’s licence alone opens them', () => {
		const ID = '0199c000-0000-7000-8000-000000000301';
		for (const path of [`${TILL}/items/new`, `${TILL}/items/${ID}`]) {
			visit(path);
			const view = drawWith({ kind: 'payments', till: 'ACTIVE' });
			expect(screen.getByTestId('doctor-frame'), path).toHaveAttribute('data-gate', 'open');
			expect(capsuleOf(), path).toBeNull();
			view.unmount();
			visit(path);
			const ended = drawWith({ kind: 'doctor', till: 'EXPIRED' });
			expect(
				screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' }).length,
				path
			).toBeGreaterThan(0);
			ended.unmount();
		}
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 D-W61-93 · U-81.2 (`106-from-services/shots/m-open.png`): «Από τις υπηρεσίες μου» is pushed over the capsule below 744 — not with an ended licence; the till’s licence alone passes the frame (its screen sends him back to the section, never to his home)', () => {
		const path = `${TILL}/items/from-services`;
		visit(path);
		const both = drawWith({ kind: 'doctor', till: 'ACTIVE' });
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'open');
		// The capsule is the tabs' navigation that holds «Μενού» (the top bar's holds the others from 744): none.
		const capsule = screen
			.queryAllByRole('navigation', { name: 'Καρτέλες γιατρού' })
			.find((nav) => within(nav).queryByRole('link', { name: 'Μενού' }));
		expect(capsule).toBeUndefined();
		both.unmount();
		visit(path);
		const only = drawWith({ kind: 'payments', till: 'ACTIVE' });
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'open');
		only.unmount();
		visit(path);
		const ended = drawWith({ kind: 'doctor', till: 'EXPIRED' });
		expect(
			screen
				.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' })
				.find((nav) => within(nav).queryByRole('link', { name: 'Μενού' }))
		).toBeDefined();
		ended.unmount();
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('🔴 D-W61-A6 · U-81.2 (card w61-w10, `97-setup/shots/m-*.png`, `w-*-1440.png`): «Οδηγός πρώτης ρύθμισης» draws its own steps’ frame — no bar of the doctor’s, no capsule, at every width; the gate stays: both licences and the till’s alone open it', () => {
		for (const kind of ['doctor', 'payments'] as const) {
			visit('/doctor/till-setup');
			const view = drawWith({ kind, till: 'ACTIVE' });
			expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'open');
			expect(screen.getByRole('heading', { name: 'Σήμερα σελίδα' })).toBeInTheDocument();
			expect(screen.queryByRole('navigation', { name: 'Καρτέλες γιατρού' })).toBeNull();
			expect(screen.queryByTestId('doctor-bar-patient-mode')).toBeNull();
			view.unmount();
		}
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
		// (negative) a look-alike is no wizard: the doctor’s own frame, with its bar.
		visit('/doctor/till-settings');
		drawWith({ kind: 'doctor', till: 'ACTIVE' });
		expect(screen.getByTestId('doctor-bar-patient-mode')).toBeInTheDocument();
	});

	it('🔴 D-W61-01 · D-W61-A6 (negative): «Οδηγός πρώτης ρύθμισης» without a licence of the till ⇒ the doctor’s home, the page never drawn', async () => {
		visit('/doctor/till-setup');
		drawWith({ kind: 'doctor' });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor', { replaceState: true })
		);
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
		expect(screen.queryByRole('heading', { name: 'Σήμερα σελίδα' })).toBeNull();
	});

	it('🔴 D-W61-01 · D-W61-78 (negative): «Είδη και τιμές» without a licence of the till ⇒ the doctor’s home, the page never drawn', async () => {
		visit(`${TILL}/items`);
		drawWith({ kind: 'doctor' });
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor', { replaceState: true })
		);
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
	});

	it.each([`${TILL}/provider`, `${TILL}/provider/connection`, `${TILL}/provider/registry`])(
		'🔴 D-W61-01 · D-W61-4E (negative): %s without a licence of the till ⇒ the doctor’s home, the page never drawn',
		async (path) => {
			visit(path);
			drawWith({ kind: 'doctor' });
			await waitFor(() =>
				expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor', { replaceState: true })
			);
			expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
		}
	);

	it('🔴 D-W61-3E (negative): the till’s licence alone never reaches screen 86’s steps under «Ρυθμίσεις ιατρείου» — his home, in their place', async () => {
		visit('/doctor/practice-settings/offices/new');
		drawWith({ kind: 'payments', till: 'ACTIVE' });
		// Rewrites «his home» `/doctor/menu` by D-W61-02 · D-W61-B5 (card w61-w11): the tab «Ταμείο».
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
	});

	it('🔴 D-W61-2J · D-W61-2K · U-81.2: «Στοιχεία επιχείρησης» is pushed over the capsule below 744 (its own bar) — not with an ended licence (no bar, the tabs stay); the list keeps the capsule', () => {
		visit(`${TILL}/business`);
		const pushed = render(Harness, {
			props: {
				session: sessionOf('member'),
				standing: new DoctorStanding({
					facts: () => ({
						kind: 'payments',
						notice: null,
						lastMode: 'DOCTOR',
						card: null,
						till: { status: 'ACTIVE', endsAt: '2027-01-01T00:00:00.000Z' }
					}),
					switchTo: vi.fn(async () => true)
				}),
				children
			}
		});
		expect(capsuleOf()).toBeNull();
		pushed.unmount();
		const ended = drawWith({ kind: 'payments', till: 'EXPIRED' });
		const capsuleNav = capsuleOf() as HTMLElement;
		expect(within(capsuleNav).getByRole('link', { name: 'Μενού' })).toHaveAttribute(
			'aria-current',
			'page'
		);
		ended.unmount();
		visit(TILL);
		drawWith({ kind: 'payments', till: 'ACTIVE' });
		const listNav = capsuleOf() as HTMLElement;
		expect(within(listNav).getByRole('link', { name: 'Μενού' })).toHaveAttribute(
			'aria-current',
			'page'
		);
	});
});

describe('🔴 wave 6.2 · screen 118 — «Πελατολόγιο» at «Επιχειρήσεις» in the doctor’s frame (U-286, U-287; D-W62-45, D-W62-47)', () => {
	const BUSINESSES = '/doctor/patients/businesses';

	function drawAs(kind: DoctorStandingKind, till: 'ACTIVE' | 'EXPIRED' | null) {
		const facts: DoctorStandingFacts = {
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			...(till ? { till: { status: till, endsAt: '2026-11-17T22:00:00.000Z' } } : {})
		};
		return render(Harness, {
			props: {
				session: sessionOf('member'),
				standing: new DoctorStanding({ facts: () => facts, switchTo: vi.fn(async () => true) }),
				children
			}
		});
	}

	it.each([
		['doctor', 'ACTIVE'],
		['doctor', 'EXPIRED'],
		['payments', 'ACTIVE'],
		['payments', 'EXPIRED']
	] as const)(
		'🔴 D-W62-45: %s with a %s licence of the till — the businesses open inside «Μενού» (its current tab), the capsule stays; nobody moved',
		(kind, till) => {
			visit(BUSINESSES);
			drawAs(kind, till);
			expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'open');
			expect(screen.getByRole('heading', { name: 'Σήμερα σελίδα' })).toBeInTheDocument();
			const nav = capsuleOf() as HTMLElement;
			expect(within(nav).getByRole('link', { name: 'Μενού' })).toHaveAttribute(
				'aria-current',
				'page'
			);
			expect(vi.mocked(goto)).not.toHaveBeenCalled();
		}
	);

	it.each([BUSINESSES, `/en${BUSINESSES}`])(
		'🔴 D-W62-45 (negative, U-287: the businesses are the till’s): %s without a licence of the till ⇒ the doctor’s home, in the page’s place — the page never drawn',
		async (path) => {
			visit(path);
			drawAs('doctor', null);
			const home = path.startsWith('/en/') ? '/en/doctor' : '/doctor';
			await waitFor(() =>
				expect(vi.mocked(goto)).toHaveBeenCalledWith(home, { replaceState: true })
			);
			expect(vi.mocked(goto)).toHaveBeenCalledTimes(1);
			expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
			expect(screen.queryByRole('heading', { name: 'Σήμερα σελίδα' })).toBeNull();
		}
	);

	it.each([
		['doctor', 'ACTIVE'],
		['payments', 'ACTIVE'],
		['payments', 'EXPIRED']
	] as const)(
		'🔴 D-W62-58 (screen 119): %s with a %s licence of the till — a business’s card opens inside «Μενού» with the capsule; its two pages of change and «Νέος πελάτης» are pushed over the tabs (no capsule); nobody moved',
		(kind, till) => {
			const ID = '0199a0d0-0000-7000-8000-000000000101';
			for (const [path, navs] of [
				[`${BUSINESSES}/${ID}`, 2],
				[`${BUSINESSES}/${ID}/contact`, 1],
				[`${BUSINESSES}/${ID}/edit`, 1],
				[`${BUSINESSES}/new`, 1]
			] as const) {
				visit(path);
				const view = drawAs(kind, till);
				expect(screen.getByTestId('doctor-frame'), path).toHaveAttribute('data-gate', 'open');
				expect(screen.getAllByRole('navigation', { name: 'Καρτέλες γιατρού' }), path).toHaveLength(
					navs
				);
				view.unmount();
			}
			expect(vi.mocked(goto)).not.toHaveBeenCalled();
		}
	);

	it('🔴 D-W62-58 (negative, U-287): a business’s card or «Νέος πελάτης» without a licence of the till ⇒ the doctor’s home', async () => {
		for (const path of [
			`${BUSINESSES}/0199a0d0-0000-7000-8000-000000000101`,
			`${BUSINESSES}/new`
		]) {
			visit(path);
			const view = drawAs('doctor', null);
			await waitFor(() =>
				expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor', { replaceState: true })
			);
			expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
			view.unmount();
			vi.mocked(goto).mockClear();
		}
	});

	it('🔴 D-W62-45 (negative): the till’s licence alone never sees the patients — `/doctor/patients` and a card ⇒ his «Ταμείο»', async () => {
		for (const path of [
			'/doctor/patients',
			'/doctor/patients/account/0193d000-0000-7000-8000-000000000001'
		]) {
			visit(path);
			const view = drawAs('payments', 'ACTIVE');
			await waitFor(() =>
				expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
			);
			expect(screen.queryByRole('heading', { name: 'Σήμερα σελίδα' })).toBeNull();
			view.unmount();
			vi.mocked(goto).mockClear();
		}
	});
});

describe('🔴 wave 6.2 · screen 107 «Νέα απόδειξη» in the doctor’s frame (D-W62-66, card w62-w6)', () => {
	const SALE = '/doctor/till-sale/0199a0d0-0000-7000-8000-0000000000d1';

	function drawAs(kind: DoctorStandingKind, till: 'ACTIVE' | 'EXPIRED' | null) {
		const facts: DoctorStandingFacts = {
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			...(till ? { till: { status: till, endsAt: '2026-11-17T22:00:00.000Z' } } : {})
		};
		return render(Harness, {
			props: {
				session: sessionOf('member'),
				standing: new DoctorStanding({ facts: () => facts, switchTo: vi.fn(async () => true) }),
				children
			}
		});
	}

	it.each([
		['doctor', 'ACTIVE'],
		['doctor', 'EXPIRED'],
		['payments', 'ACTIVE'],
		['payments', 'EXPIRED']
	] as const)(
		'D-W62-66 · U-81.2 (`sale.js:1766` `noTabs`): %s with a %s licence of the till — the sale opens, «Ταμείο» the current tab of the bar, no capsule below 744; nobody moved',
		(kind, till) => {
			visit(SALE);
			drawAs(kind, till);
			expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'open');
			expect(screen.getByRole('heading', { name: 'Σήμερα σελίδα' })).toBeInTheDocument();
			expect(screen.getByTestId('doctor-nav-till')).toHaveAttribute('aria-current', 'page');
			expect(capsuleOf()).toBeNull();
			expect(vi.mocked(goto)).not.toHaveBeenCalled();
		}
	);

	it.each([
		['doctor', `${SALE}/customer`],
		['payments', `${SALE}/customer`],
		['doctor', `${SALE}/customer/new`],
		['payments', `${SALE}/customer/new`],
		// D-W62-B7 (card w62-w11, screen 112): «Πληρωμή» of the same receipt.
		['doctor', `${SALE}/pay`],
		['payments', `${SALE}/pay`],
		// D-W62-C5 (card w62-w12, screen 113): «Κάρτα σε εξέλιξη», one payment of the same receipt.
		['doctor', `${SALE}/payments/0199a0d0-0000-7000-8000-0000000000a1`],
		['payments', `${SALE}/payments/0199a0d0-0000-7000-8000-0000000000a1`]
	] as const)(
		'🔴 D-W62-A7 (card w62-w10, screen 111): %s at %s — «Πελάτης» of the sale opens in the frame, «Ταμείο» current, no capsule below 744',
		(kind, path) => {
			visit(path);
			drawAs(kind, 'ACTIVE');
			expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'open');
			expect(screen.getByTestId('doctor-nav-till')).toHaveAttribute('aria-current', 'page');
			expect(capsuleOf()).toBeNull();
			expect(vi.mocked(goto)).not.toHaveBeenCalled();
		}
	);

	it('D-W62-66 (negative): without a licence of the till the sale goes to the doctor’s home — the page never drawn', async () => {
		visit(SALE);
		drawAs('doctor', null);
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor', { replaceState: true })
		);
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
		expect(screen.queryByRole('heading', { name: 'Σήμερα σελίδα' })).toBeNull();
	});

	it('D-W62-66 (negative): a look-alike of the sale is no page of the till’s licence alone — his home, in its place', async () => {
		visit('/doctor/till-sale/x');
		drawAs('payments', 'ACTIVE');
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
	});

	it.each([
		['doctor', 'ACTIVE'],
		['payments', 'ACTIVE']
	] as const)(
		'D-W62-75 (card w62-w7, screen 108): `…/add` for %s with a %s licence — the same frame as 107: «Ταμείο» current, no capsule below 744',
		(kind, till) => {
			visit(`${SALE}/add`);
			drawAs(kind, till);
			expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'open');
			expect(screen.getByTestId('doctor-nav-till')).toHaveAttribute('aria-current', 'page');
			expect(capsuleOf()).toBeNull();
			expect(vi.mocked(goto)).not.toHaveBeenCalled();
		}
	);

	it('D-W62-75 (negative): `…/add` without a licence of the till goes to the doctor’s home; a page under it is no page of the till’s licence alone', async () => {
		visit(`${SALE}/add`);
		const view = drawAs('doctor', null);
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor', { replaceState: true })
		);
		view.unmount();
		vi.mocked(goto).mockClear();
		visit(`${SALE}/add/x`);
		drawAs('payments', 'ACTIVE');
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
	});

	it.each([
		['doctor', 'ACTIVE'],
		['payments', 'ACTIVE'],
		['payments', 'EXPIRED']
	] as const)(
		'D-W62-84 (card w62-w8, screen 109): `…/line/<n>` for %s with a %s licence — the same frame as 107: «Ταμείο» current, no capsule below 744',
		(kind, till) => {
			visit(`${SALE}/line/1`);
			drawAs(kind, till);
			expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'open');
			expect(screen.getByTestId('doctor-nav-till')).toHaveAttribute('aria-current', 'page');
			expect(capsuleOf()).toBeNull();
			expect(vi.mocked(goto)).not.toHaveBeenCalled();
		}
	);

	it('D-W62-84 (negative): `…/line/<n>` without a licence of the till goes to the doctor’s home; a look-alike of it is no page of the till’s licence alone', async () => {
		visit(`${SALE}/line/1`);
		const view = drawAs('doctor', null);
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor', { replaceState: true })
		);
		view.unmount();
		vi.mocked(goto).mockClear();
		visit(`${SALE}/line/0`);
		drawAs('payments', 'ACTIVE');
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
	});
});

describe('🔴 wave 6.4 · screen 131 «Το παραστατικό» in the doctor’s frame (D-W64-2E · D-W64-2K, card w64-w2)', () => {
	const DOCUMENT = '/doctor/till-documents/0199a0d0-0000-7000-8000-0000000000dd';

	function drawAs(kind: DoctorStandingKind, till: 'ACTIVE' | 'EXPIRED' | null) {
		const facts: DoctorStandingFacts = {
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			...(till ? { till: { status: till, endsAt: '2026-11-17T22:00:00.000Z' } } : {})
		};
		return render(Harness, {
			props: {
				session: sessionOf('member'),
				standing: new DoctorStanding({ facts: () => facts, switchTo: vi.fn(async () => true) }),
				children
			}
		});
	}

	// 🔴 D-W64-2K (table): Β the till alone, Γ both, Δ an ended licence — the page opens, «Ταμείο» current, the capsule
	// kept below 744 (`131-doc/shots/w-mweb.png`: a page of the tab, not a step of a sale).
	it.each([
		['Β', 'payments', 'ACTIVE'],
		['Γ', 'doctor', 'ACTIVE'],
		['Δ', 'doctor', 'EXPIRED'],
		['Δ (the till alone)', 'payments', 'EXPIRED']
	] as const)(
		'🔴 D-W64-2E · D-W64-2K (table) · %s: the document opens in the frame — «Ταμείο» the current tab, the capsule kept; nobody moved',
		(_name, kind, till) => {
			visit(DOCUMENT);
			drawAs(kind, till);
			expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'open');
			expect(screen.getByRole('heading', { name: 'Σήμερα σελίδα' })).toBeInTheDocument();
			expect(screen.getByTestId('doctor-nav-till')).toHaveAttribute('aria-current', 'page');
			expect(capsuleOf()).not.toBeNull();
			expect(vi.mocked(goto)).not.toHaveBeenCalled();
		}
	);

	it('🔴 D-W64-2K · U-324 (negative): Α, the marketplace alone, never sees a document — the doctor’s home in its place', async () => {
		visit(DOCUMENT);
		drawAs('doctor', null);
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor', { replaceState: true })
		);
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
		expect(screen.queryByRole('heading', { name: 'Σήμερα σελίδα' })).toBeNull();
	});

	it('🔴 D-W64-2E (negative): a look-alike is no page of the till’s licence alone — his home, in its place', async () => {
		visit('/doctor/till-documents/x');
		drawAs('payments', 'ACTIVE');
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
	});
});

describe('🔴 wave 6.4 · screen 132 «Πιστωτικό» in the doctor’s frame (D-W64-38 · D-W64-36, card w64-w3)', () => {
	const CREDIT = '/doctor/till-documents/0199a0d0-0000-7000-8000-0000000000dd/credit';

	function drawAs(kind: DoctorStandingKind, till: 'ACTIVE' | 'EXPIRED' | null) {
		const facts: DoctorStandingFacts = {
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			...(till ? { till: { status: till, endsAt: '2026-11-17T22:00:00.000Z' } } : {})
		};
		return render(Harness, {
			props: {
				session: sessionOf('member'),
				standing: new DoctorStanding({ facts: () => facts, switchTo: vi.fn(async () => true) }),
				children
			}
		});
	}

	// 🔴 D-W64-36 (table): Β the till alone and Γ both — 132 opens, «Ταμείο» current, over the capsule below 744 (its own
	// bar, as 112: `132-credit/shots/w-mweb.png`); Δ passes the frame too and 132 itself leaves for its 131 (U-245.7).
	it.each([
		['Β', 'payments', 'ACTIVE'],
		['Γ', 'doctor', 'ACTIVE'],
		['Δ', 'doctor', 'EXPIRED']
	] as const)(
		'🔴 D-W64-38 · D-W64-36 (table) · %s: «Πιστωτικό» in the frame — «Ταμείο» the current tab, no capsule below 744; nobody moved',
		(_name, kind, till) => {
			visit(CREDIT);
			drawAs(kind, till);
			expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'open');
			expect(screen.getByRole('heading', { name: 'Σήμερα σελίδα' })).toBeInTheDocument();
			expect(screen.getByTestId('doctor-nav-till')).toHaveAttribute('aria-current', 'page');
			expect(capsuleOf()).toBeNull();
			expect(vi.mocked(goto)).not.toHaveBeenCalled();
		}
	);

	it('🔴 D-W64-36 · U-324 (negative): Α, the marketplace alone, never sees a credit note — the doctor’s home in its place', async () => {
		visit(CREDIT);
		drawAs('doctor', null);
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor', { replaceState: true })
		);
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
		expect(screen.queryByRole('heading', { name: 'Σήμερα σελίδα' })).toBeNull();
	});

	it('🔴 D-W64-38 (negative): a look-alike is no page of the till’s licence alone — his home, in its place', async () => {
		visit('/doctor/till-documents/x/credit');
		drawAs('payments', 'ACTIVE');
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
	});
});

describe('🔴 wave 6.4 · screen 133 «Επιστροφή σε εξέλιξη» in the doctor’s frame (D-W64-4C · D-W64-4A, card w64-w4)', () => {
	const REFUND =
		'/doctor/till-documents/0199a0d0-0000-7000-8000-0000000000dd/refund/0199a0d0-0000-7000-8000-0000000000a4';

	function drawAs(kind: DoctorStandingKind, till: 'ACTIVE' | 'EXPIRED' | null) {
		const facts: DoctorStandingFacts = {
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			...(till ? { till: { status: till, endsAt: '2026-11-17T22:00:00.000Z' } } : {})
		};
		return render(Harness, {
			props: {
				session: sessionOf('member'),
				standing: new DoctorStanding({ facts: () => facts, switchTo: vi.fn(async () => true) }),
				children
			}
		});
	}

	// 🔴 D-W64-4A (table): Β the till alone and Γ both — 133 opens, «Ταμείο» current, the capsule kept below 744
	// (`133-refund/shots/w-mweb.png`); Δ passes the frame too and 133 reads its refund as it is (U-245.7: nothing written).
	it.each([
		['Β', 'payments', 'ACTIVE'],
		['Γ', 'doctor', 'ACTIVE'],
		['Δ', 'doctor', 'EXPIRED']
	] as const)(
		'🔴 D-W64-4C · D-W64-4A (table) · %s: «Επιστροφή σε εξέλιξη» in the frame — «Ταμείο» the current tab, the capsule kept; nobody moved',
		(_name, kind, till) => {
			visit(REFUND);
			drawAs(kind, till);
			expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'open');
			expect(screen.getByRole('heading', { name: 'Σήμερα σελίδα' })).toBeInTheDocument();
			expect(screen.getByTestId('doctor-nav-till')).toHaveAttribute('aria-current', 'page');
			expect(capsuleOf()).not.toBeNull();
			expect(vi.mocked(goto)).not.toHaveBeenCalled();
		}
	);

	it('🔴 D-W64-4A · U-324 (negative): Α, the marketplace alone, never sees a refund — the doctor’s home in its place', async () => {
		visit(REFUND);
		drawAs('doctor', null);
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor', { replaceState: true })
		);
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
		expect(screen.queryByRole('heading', { name: 'Σήμερα σελίδα' })).toBeNull();
	});

	it('🔴 D-W64-4C (negative): a look-alike is no page of the till’s licence alone — his home, in its place', async () => {
		visit('/doctor/till-documents/0199a0d0-0000-7000-8000-0000000000dd/refund/x');
		drawAs('payments', 'ACTIVE');
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
	});
});

describe('🔴 wave 6.4 · screen 134 «Διόρθωση απορριφθέντος» in the doctor’s frame (D-W64-5A · D-W64-5B, card w64-w5)', () => {
	const FIX = '/doctor/till-documents/0199a0d0-0000-7000-8000-0000000000dd/fix';

	function drawAs(kind: DoctorStandingKind, till: 'ACTIVE' | 'EXPIRED' | null) {
		const facts: DoctorStandingFacts = {
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			...(till ? { till: { status: till, endsAt: '2026-11-17T22:00:00.000Z' } } : {})
		};
		return render(Harness, {
			props: {
				session: sessionOf('member'),
				standing: new DoctorStanding({ facts: () => facts, switchTo: vi.fn(async () => true) }),
				children
			}
		});
	}

	// 🔴 D-W64-5B (table): Β the till alone and Γ both — 134 and its pages open, «Ταμείο» current, the capsule kept below 744
	// (`134-fix/shots/w-mweb.png`); Δ passes the frame and 134 itself goes back to its 131 (nothing corrected, U-245.7).
	it.each([
		['Β', 'payments', 'ACTIVE', FIX],
		['Γ', 'doctor', 'ACTIVE', FIX],
		['Γ', 'doctor', 'ACTIVE', `${FIX}/customer`],
		['Β', 'payments', 'ACTIVE', `${FIX}/customer/new`],
		['Δ', 'doctor', 'EXPIRED', FIX]
	] as const)(
		'🔴 D-W64-5A · D-W64-5B (table) · %s %s %s %s: «Διόρθωση» in the frame — «Ταμείο» the current tab, the capsule kept; nobody moved by the frame',
		(_name, kind, till, path) => {
			visit(path);
			drawAs(kind, till);
			expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'open');
			expect(screen.getByTestId('doctor-nav-till')).toHaveAttribute('aria-current', 'page');
			expect(capsuleOf()).not.toBeNull();
			expect(vi.mocked(goto)).not.toHaveBeenCalled();
		}
	);

	it('🔴 D-W64-5B · U-324 (negative): Α, the marketplace alone, never sees a correction — the doctor’s home in its place', async () => {
		visit(FIX);
		drawAs('doctor', null);
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor', { replaceState: true })
		);
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
	});

	it('🔴 D-W64-5A (negative): a look-alike is no page of the till’s licence alone — his home, in its place', async () => {
		visit(`${FIX}/date`);
		drawAs('payments', 'ACTIVE');
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
	});
});

describe('🔴 wave 6.4 · screen 135 «Θέλουν προσοχή» in the doctor’s frame (D-W64-6A · D-W64-6C, card w64-w6)', () => {
	const ATTENTION = '/doctor/till-attention';

	function drawAs(kind: DoctorStandingKind, till: 'ACTIVE' | 'EXPIRED' | null) {
		const facts: DoctorStandingFacts = {
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			...(till ? { till: { status: till, endsAt: '2026-11-17T22:00:00.000Z' } } : {})
		};
		return render(Harness, {
			props: {
				session: sessionOf('member'),
				standing: new DoctorStanding({ facts: () => facts, switchTo: vi.fn(async () => true) }),
				children
			}
		});
	}

	// 🔴 D-W64-6C (table, U-324): Β the till alone, Γ both and Δ the till ended — 135 opens, «Ταμείο» the current tab, the
	// capsule kept below 744 (`135-attention/shots/m-attn.png`); Δ reads it (its buttons are the page's, D-W64-67).
	it.each([
		['Β', 'payments', 'ACTIVE'],
		['Γ', 'doctor', 'ACTIVE'],
		['Δ', 'payments', 'EXPIRED']
	] as const)(
		'🔴 D-W64-6A · D-W64-6C (table) · %s %s %s: «Θέλουν προσοχή» in the frame — «Ταμείο» the current tab, the capsule kept; nobody moved by the frame',
		(_name, kind, till) => {
			visit(ATTENTION);
			drawAs(kind, till);
			expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'open');
			expect(screen.getByTestId('doctor-nav-till')).toHaveAttribute('aria-current', 'page');
			expect(capsuleOf()).not.toBeNull();
			expect(vi.mocked(goto)).not.toHaveBeenCalled();
		}
	);

	it('🔴 D-W64-6C · U-324 (negative): Α, the marketplace alone, never sees «Θέλουν προσοχή» — the doctor’s home in its place', async () => {
		visit(ATTENTION);
		drawAs('doctor', null);
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor', { replaceState: true })
		);
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
	});

	it('🔴 D-W64-6A (negative): a look-alike is no page of the till’s licence alone — his home, in its place', async () => {
		visit(`${ATTENTION}s`);
		drawAs('payments', 'ACTIVE');
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
	});
});

describe('🔴 wave 6.4 · screen 137 «Αναφορές» in the doctor’s frame (D-W64-86 · D-W64-89, card w64-w8)', () => {
	const REPORTS = '/doctor/till-reports';

	function drawAs(kind: DoctorStandingKind, till: 'ACTIVE' | 'EXPIRED' | null) {
		const facts: DoctorStandingFacts = {
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			...(till ? { till: { status: till, endsAt: '2026-11-17T22:00:00.000Z' } } : {})
		};
		return render(Harness, {
			props: {
				session: sessionOf('member'),
				standing: new DoctorStanding({ facts: () => facts, switchTo: vi.fn(async () => true) }),
				children
			}
		});
	}

	// 🔴 D-W64-89 (table, U-324): Β the till alone, Γ both and Δ the till ended — 137 opens, «Ταμείο» the current tab, the
	// capsule kept below 744 (`137-reports/shots/w-mweb.png`); Δ reads and prints it.
	it.each([
		['Β', 'payments', 'ACTIVE'],
		['Γ', 'doctor', 'ACTIVE'],
		['Δ', 'payments', 'EXPIRED']
	] as const)(
		'🔴 D-W64-86 · D-W64-89 (table) · %s %s %s: «Αναφορές» in the frame — «Ταμείο» the current tab, the capsule kept; nobody moved by the frame',
		(_name, kind, till) => {
			visit(REPORTS);
			drawAs(kind, till);
			expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'open');
			expect(screen.getByTestId('doctor-nav-till')).toHaveAttribute('aria-current', 'page');
			expect(capsuleOf()).not.toBeNull();
			expect(vi.mocked(goto)).not.toHaveBeenCalled();
		}
	);

	it('🔴 D-W64-89 · U-324 (negative): Α, the marketplace alone, never sees «Αναφορές» — the doctor’s home in its place', async () => {
		visit(REPORTS);
		drawAs('doctor', null);
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor', { replaceState: true })
		);
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
	});

	it('🔴 D-W64-86 (negative): a look-alike is no page of the till’s licence alone — his home, in its place', async () => {
		visit(`${REPORTS}/x`);
		drawAs('payments', 'ACTIVE');
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
	});
});

describe('🔴 wave 6.4 · screen 138 «Εξαγωγή για τον λογιστή» in the doctor’s frame (D-W64-96 · D-W64-97, card w64-w9)', () => {
	const EXPORT = '/doctor/till-export';

	function drawAs(kind: DoctorStandingKind, till: 'ACTIVE' | 'EXPIRED' | null) {
		const facts: DoctorStandingFacts = {
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			...(till ? { till: { status: till, endsAt: '2026-11-17T22:00:00.000Z' } } : {})
		};
		return render(Harness, {
			props: {
				session: sessionOf('member'),
				standing: new DoctorStanding({ facts: () => facts, switchTo: vi.fn(async () => true) }),
				children
			}
		});
	}

	// 🔴 D-W64-97 (table, U-324): Β the till alone, Γ both and Δ the till ended — 138 opens, «Ταμείο» the current tab, the
	// capsule kept below 744 (`138-export/shots/w-mweb.png`); Δ downloads and sends as an active one.
	it.each([
		['Β', 'payments', 'ACTIVE'],
		['Γ', 'doctor', 'ACTIVE'],
		['Δ', 'payments', 'EXPIRED']
	] as const)(
		'🔴 D-W64-96 · D-W64-97 (table) · %s %s %s: «Εξαγωγή για τον λογιστή» in the frame — «Ταμείο» the current tab, the capsule kept; nobody moved by the frame',
		(_name, kind, till) => {
			visit(EXPORT);
			drawAs(kind, till);
			expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'open');
			expect(screen.getByTestId('doctor-nav-till')).toHaveAttribute('aria-current', 'page');
			expect(capsuleOf()).not.toBeNull();
			expect(vi.mocked(goto)).not.toHaveBeenCalled();
		}
	);

	it('🔴 D-W64-97 · U-324 (negative): Α, the marketplace alone, never sees «Εξαγωγή για τον λογιστή» — the doctor’s home in its place', async () => {
		visit(EXPORT);
		drawAs('doctor', null);
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor', { replaceState: true })
		);
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
	});

	it('🔴 D-W64-96 (negative): a look-alike is no page of the till’s licence alone — his home, in its place', async () => {
		visit(`${EXPORT}/x`);
		drawAs('payments', 'ACTIVE');
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
	});
});

describe('🔴 wave 6.4 · screen 139 «Παραστατικά στον ασθενή και στην επιχείρηση» in the doctor’s frame (D-W64-A8 · D-W64-A9, card w64-w10)', () => {
	const ID = '0193d000-0000-7000-8000-000000000139';
	const PATIENT_LIST = `/doctor/till-documents/for/account/${ID}`;
	const BUSINESS_DOCUMENT = `/doctor/till-documents/for/business/${ID}/${ID}`;

	function drawAs(kind: DoctorStandingKind, till: 'ACTIVE' | 'EXPIRED' | null) {
		const facts: DoctorStandingFacts = {
			kind,
			notice: null,
			lastMode: 'DOCTOR',
			card: null,
			...(till ? { till: { status: till, endsAt: '2026-11-17T22:00:00.000Z' } } : {})
		};
		return render(Harness, {
			props: {
				session: sessionOf('member'),
				standing: new DoctorStanding({ facts: () => facts, switchTo: vi.fn(async () => true) }),
				children
			}
		});
	}

	// 🔴 D-W64-A9 (table, U-324): the list for one opens in the frame — «Ταμείο» the current tab, the capsule kept below 744
	// (`139-person/shots/m-who-pt.png`) — for Γ (both, the till active or ended) a patient's and a business's; Β and Δ (the
	// till alone) a business's.
	it.each([
		['Γ', 'doctor', 'ACTIVE', PATIENT_LIST],
		['Γ', 'doctor', 'EXPIRED', PATIENT_LIST],
		['Γ', 'doctor', 'ACTIVE', BUSINESS_DOCUMENT],
		['Β', 'payments', 'ACTIVE', BUSINESS_DOCUMENT],
		['Δ', 'payments', 'EXPIRED', BUSINESS_DOCUMENT]
	] as const)(
		'🔴 D-W64-A8 · D-W64-A9 (table) · %s %s %s %s: in the frame — «Ταμείο» the current tab, the capsule kept; nobody moved by the frame',
		(_name, kind, till, path) => {
			visit(path);
			drawAs(kind, till);
			expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'open');
			expect(screen.getByTestId('doctor-nav-till')).toHaveAttribute('aria-current', 'page');
			expect(capsuleOf()).not.toBeNull();
			expect(vi.mocked(goto)).not.toHaveBeenCalled();
		}
	);

	it('🔴 D-W64-A9 · U-324 (negative): Α, the marketplace alone, has no till — the doctor’s home in place of any list for one', async () => {
		visit(PATIENT_LIST);
		drawAs('doctor', null);
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor', { replaceState: true })
		);
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
	});

	it('🔴 D-W64-A9 · D-W62-45 (negative): the till’s licence alone reads no patient — a patient’s list is no page of his, his home in its place', async () => {
		visit(PATIENT_LIST);
		drawAs('payments', 'ACTIVE');
		await waitFor(() =>
			expect(vi.mocked(goto)).toHaveBeenCalledWith('/doctor/till', { replaceState: true })
		);
		expect(screen.getByTestId('doctor-frame')).toHaveAttribute('data-gate', 'away');
	});
});
