import { describe, expect, it } from 'vitest';
import type { ResolvedPathname } from '$app/types';
import {
	buildStaffAccountEntries,
	buildStaffBottomNavItems,
	hidesFooterOnPhone,
	showsBottomNav,
	staffPlaceOf
} from './frame';

const href = (path: string) => path as ResolvedPathname;
const el = { locale: 'el' } as const;

describe('the frame for a member of the eDoctor team (wave 7.1, screen 140)', () => {
	it('the menu: «Backoffice», «Κέντρο βοήθειας», «Αποσύνδεση», and nothing of a patient’s', () => {
		const entries = buildStaffAccountEntries(el, href);
		expect(entries.map((entry) => entry.label)).toEqual([
			'Backoffice',
			'Κέντρο βοήθειας',
			'Αποσύνδεση'
		]);
		expect(entries[0]).toMatchObject({ kind: 'link', href: '/backoffice' });
	});

	it('the capsule below 744: the search, the backoffice, the account’s page', () => {
		const items = buildStaffBottomNavItems(el, href, '/profile');
		expect(items.map((item) => [item.key, item.href, item.current])).toEqual([
			['explore', '/', false],
			['backoffice', '/backoffice', false],
			['profile', '/profile', true]
		]);
	});

	it('every page that asks a patient or a doctor to sign in says so instead; «Προφίλ» is the menu', () => {
		for (const path of [
			'/favorites',
			'/messages',
			'/messages/abc',
			'/appointments',
			'/appointments/abc/reschedule',
			'/ratings/abc',
			'/notifications',
			'/profile/relatives',
			'/profile/account-settings/security',
			'/doctors/dr-athena/booking',
			'/doctor',
			'/doctor/onboarding'
		]) {
			expect(staffPlaceOf(path), path).toBe('notice');
		}
		expect(staffPlaceOf('/profile')).toBe('menu');
	});

	it('(negative) the public pages and the backoffice are drawn as they are', () => {
		for (const path of [
			'/',
			'/doctors',
			'/doctors/dr-athena',
			'/articles/x',
			'/help',
			'/login',
			'/legal/privacy-policy',
			'/profile/privacy',
			'/profile/third-party-tools',
			'/staff-invitation',
			'/backoffice',
			'/backoffice/team'
		]) {
			expect(staffPlaceOf(path), path).toBeNull();
		}
	});

	it('the invitation’s page has the sign-in’s frame: no capsule, the footer from 744', () => {
		expect(showsBottomNav('/staff-invitation')).toBe(false);
		expect(hidesFooterOnPhone('/staff-invitation')).toBe(true);
	});
});
