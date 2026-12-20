import { m } from '$paraglide/messages.js';
import { isTillOnly, type DoctorStandingKind } from '$shared/state/doctor-standing';
import type { MenuRowIcon } from '$shared/ui/molecules/menu-row';

type Locale = 'el' | 'en';

/**
 * The doctor menu's rows on the web (D-W51-04, D-W51-16, `76-menu`): «Ειδοποιήσεις» (the doctor's own list since step 11,
 * screen 75) · «Το προφίλ μου» (screen 77, since wave 5.2: 🔴 D-W52-22, U-186.2 — the FIRST row of the first group of the
 * page, before «Οι ασθενείς μου») · «Οι ασθενείς μου» (screen 73, since step 9: D-W51-73) · «Ρυθμίσεις λογαριασμού» (the
 * shared 57) · «Κέντρο βοήθειας» · «Όροι γιατρών» · «Αποσύνδεση». 🔴 D-W53-02 · D-W53-21 (wave 5.3, screen 86): «Ρυθμίσεις
 * ιατρείου» the FIRST row of the settings' group, before «Ρυθμίσεις λογαριασμού», as the application's (its sections join
 * it one screen at a time). Never «Οι συγγενείς μου» (U-186.1) and no «Ταμείο» (wave 6). «Το προφίλ μου» is a ROW of the menu only — never a tab
 * of the bar or of the capsule (U-186.2). 🔴 D-W52-91: «Κριτικές» (screen 84, wave 5.2 step 8) after «Οι ασθενείς μου»;
 * 🔴 D-W52-102: «Τα άρθρα μου» (screen 85, step 9) after «Κριτικές». «Λειτουργία ασθενή» is not a row: the bar has it
 * from 1128, the ☰ below it, the page's pill below 744. 🔴 D-W61-1A · D-W61-16 (screen 95): with the till's licence alone,
 * «Λογαριασμός γιατρού» (`account`, the row of screen 94) leads his rows, after the ☰'s «Ειδοποιήσεις». 🔴 D-W61-2H
 * (screen 98): «Ρυθμίσεις ταμείου» (`till-settings`), only for an account that holds a licence of the till. 🔴 D-W62-44
 * (wave 6.2, screen 118, U-287.1): «Οι ασθενείς μου» is «Πελατολόγιο» (`patients`, its pill «Ασθενείς»); 🔴 D-W62-45 the
 * till's licence alone has «Πελατολόγιο» too, at its businesses (`businesses`), after «Ρυθμίσεις ταμείου».
 */
export type DoctorMenuRowId =
	| 'notifications'
	| 'profile'
	| 'patients'
	| 'businesses'
	| 'reviews'
	| 'articles'
	| 'practice-settings'
	| 'till-settings'
	| 'account'
	| 'account-settings'
	| 'help'
	| 'terms'
	| 'sign-out';

export type DoctorMenuRow = { id: DoctorMenuRowId; label: string; icon: MenuRowIcon };

/**
 * Where the rows stand: the ☰ of the bar from 744 (`menu`), or the page «Μενού» (`page`, the application's tab below 744,
 * U-81.2; `76-menu` `m-51`): the page has the bell at its title instead of the row «Ειδοποιήσεις», and the «Προφίλ»'s
 * words for the help («Βρείτε βοήθεια», as the web's «Προφίλ» at 402); the ☰ keeps the bar's («Κέντρο βοήθειας»).
 */
export type DoctorMenuPlace = 'menu' | 'page';

/**
 * The rows in their groups (a rule between two groups), the prototype's order, by the account's standing. 🔴 D-W61-1A ·
 * D-W61-16 (`review/wave6/till.js:152-157`, `95-entry/shots/w-only-menu-1440.png`, the application's): the till's licence
 * alone has his three groups — «Λογαριασμός γιατρού» · «Ρυθμίσεις λογαριασμού» | the help · «Όροι γιατρών» | «Αποσύνδεση»
 * — and, in the ☰, «Ειδοποιήσεις» first as every doctor's (round 2: on the page its bell is at the title, `m-only-menu.png`).
 * 🔴 D-W61-2H · D-W61-2B (screen 98, `review/wave6/till.js` `menu`, the card of the tab «Ταμείο»): with a licence of the till
 * (`till`, active or ended) «Ρυθμίσεις ταμείου» — for both licences right after «Ρυθμίσεις ιατρείου», for the till's alone
 * the FIRST row of his first group; none without one. Both licences keep the doctor's menu as it is otherwise. 🔴
 * D-W62-45 (U-287.1, `till.js` `menu` `crmRow`, `118-customers/shots/m-onlymenu.png`): the till's licence alone has
 * «Πελατολόγιο» (the people) right after «Ρυθμίσεις ταμείου» — his businesses; every other account its «Πελατολόγιο» in
 * the place of «Οι ασθενείς μου» (D-W62-44: the same row, its word changed).
 */
export function buildDoctorMenuGroups(
	locale: Locale,
	place: DoctorMenuPlace = 'menu',
	kind: DoctorStandingKind = 'doctor',
	till = false
): DoctorMenuRow[][] {
	const options = { locale };
	// 🔴 D-W64-03 (U-323): the till's row wears its cash register, as the tab «Ταμείο».
	const tillRows: DoctorMenuRow[] = till
		? [
				{
					id: 'till-settings',
					label: m.till_settings_title({}, options),
					icon: 'till-register-outline'
				}
			]
		: [];
	// 🔴 D-W53-02 (`64-switch/sw.js` `DOC_MENU`, the application's `house-cross`): «Ρυθμίσεις ιατρείου» first.
	const settings: DoctorMenuRow[] = [
		{
			id: 'practice-settings',
			label: m.doctor_practice_settings_title({}, options),
			icon: 'house-cross'
		},
		...tillRows,
		{
			id: 'account-settings',
			label: m.profile_menu_account_settings({}, options),
			icon: 'settings-outline'
		}
	];
	const help: DoctorMenuRow[] = [
		{
			id: 'help',
			label: place === 'page' ? m.profile_menu_help({}, options) : m.nav_help({}, options),
			icon: 'help-circle-outline'
		},
		{ id: 'terms', label: m.doctor_dashboard_terms({}, options), icon: 'document-text-outline' }
	];
	const signOut: DoctorMenuRow[] = [
		{ id: 'sign-out', label: m.account_menu_sign_out({}, options), icon: 'log-out-outline' }
	];
	const notifications: DoctorMenuRow[] = [
		{
			id: 'notifications',
			label: m.notifications_inbox_bell_label({}, options),
			icon: 'notifications-outline'
		}
	];
	if (isTillOnly(kind)) {
		// 🔴 D-W53-108.1: the row's words and glyph as «Ρυθμίσεις ιατρείου» lists it (the prototype's `I.medkit`).
		const account: DoctorMenuRow = {
			id: 'account',
			label: m.doctor_practice_settings_account({}, options),
			icon: 'medkit-outline'
		};
		// 🔴 D-W62-45: «Πελατολόγιο» of the till's licence alone opens his businesses (screen 118) — a row of the till, so
		// only with its licence (D-W61-01), right after «Ρυθμίσεις ταμείου».
		const businesses: DoctorMenuRow[] = till
			? [{ id: 'businesses', label: m.doctor_patients_title({}, options), icon: 'people-outline' }]
			: [];
		const own = [
			[
				...tillRows,
				...businesses,
				account,
				...settings.filter((row) => row.id === 'account-settings')
			],
			help,
			signOut
		];
		return place === 'page' ? own : [notifications, ...own];
	}
	// 🔴 D-W51-73 (`76-menu` `?stage=51`: «Οι ασθενείς μου» the first group of the page, «also on the web in 5.1»).
	// 🔴 D-W52-22 (`64-switch/sw.js:192`): «Το προφίλ μου» the first row of that group, in the ☰ and on the page alike.
	// 🔴 D-W52-91 (`sw.js:192`, U-219.2): «Κριτικές» after «Οι ασθενείς μου», in the ☰ and on the page alike.
	// 🔴 D-W52-102 (`sw.js:192`, U-221.1): «Τα άρθρα μου» after «Κριτικές», in the ☰ and on the page alike.
	const patients: DoctorMenuRow[] = [
		{ id: 'profile', label: m.doctor_my_profile_title({}, options), icon: 'person-outline' },
		{ id: 'patients', label: m.doctor_patients_title({}, options), icon: 'people-outline' },
		{ id: 'reviews', label: m.doctor_my_reviews_title({}, options), icon: 'star-outline' },
		{ id: 'articles', label: m.doctor_my_articles_title({}, options), icon: 'create-outline' }
	];
	return place === 'page'
		? [patients, settings, help, signOut]
		: [notifications, patients, settings, help, signOut];
}
