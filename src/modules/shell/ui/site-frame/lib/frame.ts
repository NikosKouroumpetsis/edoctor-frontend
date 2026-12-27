import { m } from '$paraglide/messages.js';
import { languages, type SupportedLocale } from '$shared/preferences/i18n/locales';
import { hasDoctorMode, type DoctorStandingKind } from '$shared/state/doctor-standing';
import type { LanguageOption } from '$shared/ui/molecules/language-switcher';
import type { BottomNavItem } from '$shared/ui/organisms/bottom-nav';
import type { FooterColumn, FooterLink } from '$shared/ui/organisms/site-footer';
import { legalPath } from '$modules/shell/lib/legal';
import type { AccountEntry, FrameHeader, FrameMessageOptions, LocalizedHref } from '../types';

/**
 * 🔴 Wave 3 (record §6.4 «Είσοδος», P-W3 §3.3.1): where «Είστε γιατρός;», «Για γιατρούς» and «Γίνετε μέλος του eDoctor» lead —
 * the doctor's sign-up (its overview), no longer the empty `/plans`; «Πλάνα συνδρομής» keeps `/plans` (P-W3 Σ-11).
 */
export const doctorOnboardingPath = '/doctor/onboarding';

/**
 * 🔴 D-W51-16 (wave 5.1, screen 65): the doctor's dashboard, «Σήμερα» — where «Λειτουργία γιατρού» leads before the scripts
 * have run (the switch itself opens the account's own home: 🔴 D-W61-1A, the till's licence alone at «Ταμείο» since D-W61-B5,
 * whose gate sends this address there too).
 */
export const doctorDashboardPath = '/doctor';

/** Wave 7.1 · screen 140: where the eDoctor team works; only a member of it is ever shown the way. */
const backofficePath = '/backoffice';

/** Wave 7.1 · screen 140: the page an invited member of the team opens from the email, the sign-in's own frame. */
const staffInvitationPath = '/staff-invitation';

/** Wave 4.0 · screens 50 and 55 (D-W4-20, D-W4-51): «Τα ραντεβού μου» and «Οι συγγενείς μου», the application's words. */
const appointmentsPath = '/appointments';
const relativesPath = '/profile/relatives';

/** Wave 4.5 · screen 57 (D-W45-01): «Ρυθμίσεις λογαριασμού», the page a member's menu leads to (D-W45-21). */
const accountSettingsPath = '/profile/account-settings';

/** Wave 4.5 · screen 63 (D-W45-49): «Ειδοποιήσεις», the list — a route of its own, the application's address. */
const notificationsPath = '/notifications';

/**
 * The account menu from 744 (U-81.3), Airbnb's. A guest's four (U-17.2, U-17.5, U-19.1): «Σύνδεση ή εγγραφή» (bold) ·
 * — · «Ρυθμίσεις» · «Κέντρο βοήθειας» · — · «Είστε γιατρός;» with its line. 🔴 U-80.1 Ε3: a member's has no «Λογαριασμός»;
 * 🔴 U-134.6 + P-W4 Σ-13 (wave 4.0): «Μηνύματα» · «Τα ραντεβού μου» · «Αγαπημένα» (bold) · — · «Οι συγγενείς μου» ·
 * «Ρυθμίσεις» · «Κέντρο βοήθειας» · — · «Είστε γιατρός;» · — · «Αποσύνδεση». 🔴 D-W45-21 (wave 4.5, screen 56, U-164
 * Ε4 Α): a member's «Ρυθμίσεις» is now «Ρυθμίσεις λογαριασμού», a LINK to the page of screen 57 in the same place —
 * no window any more; a guest's menu does not change (D-W45-05: its «Ρυθμίσεις» stays the small window).
 * 🔴 D-W45-17 (screen 63, record §5.1): a member's menu has «Ειδοποιήσεις» — the first row under the rule, before «Οι
 * συγγενείς μου», not bold — with its dot and the name «Ειδοποιήσεις, νέες» while a notification is new
 * (`hasNewNotifications`); it stands BESIDE the dot of «Μηνύματα» (`hasUnread`, U-84 Π5), never in its place.
 * 🔴 Wave 5.1 · screen 64 (U-185.1, U-183.5, D-W51-16; `64-switch/sw.js:884-892`), by the member's doctor standing:
 * a licence of the marketplace (`doctor`) has no «Είστε γιατρός;» and, in its own group right after «Αγαπημένα», the row
 * «Λειτουργία γιατρού» — below 1128 only (`hideFrom`: from 1128 the bar has it); a completed registration without a
 * licence (`pending`) reads «Η αίτησή σας ελέγχεται» in the same place and to the same page; 🔴 U-247.1 · D-W61-19: a
 * licence of the till alone (`payments`) as the marketplace's — no «Είστε γιατρός;», the row «Λειτουργία γιατρού»;
 * anyone else reads «Είστε γιατρός;» as before (U-164.1).
 */
export function buildAccountEntries(
	messageOptions: FrameMessageOptions,
	href: LocalizedHref,
	isMember = false,
	hasUnread = false,
	hasNewNotifications = false,
	doctor: DoctorStandingKind = 'none'
): AccountEntry[] {
	const standing = isMember ? doctor : 'none';
	const doctorEntry: AccountEntry[] = hasDoctorMode(standing)
		? []
		: [
				{
					key: 'doctor',
					kind: 'link',
					label:
						standing === 'pending'
							? m.doctor_application_review_title({}, messageOptions)
							: m.account_menu_doctor_title({}, messageOptions),
					description:
						standing === 'pending'
							? m.doctor_application_review_body({}, messageOptions)
							: m.account_menu_doctor_body({}, messageOptions),
					href: href(doctorOnboardingPath),
					separated: true
				}
			];
	const shared: AccountEntry[] = [
		isMember
			? {
					key: 'account-settings',
					kind: 'link',
					label: m.profile_menu_account_settings({}, messageOptions),
					href: href(accountSettingsPath)
				}
			: {
					key: 'settings',
					kind: 'settings',
					label: m.account_menu_settings({}, messageOptions),
					separated: true
				},
		{ key: 'help', kind: 'link', label: m.nav_help({}, messageOptions), href: href('/help') },
		...doctorEntry
	];
	if (!isMember) {
		return [
			{
				key: 'sign-in',
				kind: 'link',
				label: m.account_menu_sign_in({}, messageOptions),
				href: href('/login'),
				emphasis: true
			},
			...shared
		];
	}
	return [
		{
			key: 'messages',
			kind: 'link',
			label: m.account_menu_messages({}, messageOptions),
			href: href('/messages'),
			emphasis: true,
			...(hasUnread ? { dotLabel: m.account_menu_new_messages({}, messageOptions) } : {})
		},
		{
			key: 'appointments',
			kind: 'link',
			label: m.account_menu_appointments({}, messageOptions),
			href: href(appointmentsPath),
			emphasis: true
		},
		{
			key: 'favorites',
			kind: 'link',
			label: m.account_menu_favorites({}, messageOptions),
			href: href('/favorites'),
			emphasis: true
		},
		...(hasDoctorMode(standing)
			? [
					{
						key: 'doctor-mode',
						kind: 'switch',
						label: m.doctor_mode_doctor({}, messageOptions),
						href: href(doctorDashboardPath),
						separated: true,
						hideFrom: 'laptop'
					} satisfies AccountEntry
				]
			: []),
		{
			key: 'notifications',
			kind: 'link',
			label: m.notifications_inbox_bell_label({}, messageOptions),
			href: href(notificationsPath),
			separated: true,
			...(hasNewNotifications
				? {
						name: m.notifications_inbox_bell_unread({}, messageOptions),
						dotLabel: m.notifications_inbox_bell_unread({}, messageOptions)
					}
				: {})
		},
		{
			key: 'relatives',
			kind: 'link',
			label: m.account_menu_relatives({}, messageOptions),
			href: href(relativesPath)
		},
		...shared,
		{
			key: 'sign-out',
			kind: 'sign-out',
			label: m.account_menu_sign_out({}, messageOptions),
			separated: true
		}
	];
}

/**
 * Wave 7.1 · screen 140: the account menu of a member of the eDoctor team on the public site — «Backoffice», «Κέντρο
 * βοήθειας», «Αποσύνδεση», and nothing of a patient's. Below 744 the same three are the page of «Προφίλ».
 */
export function buildStaffAccountEntries(
	messageOptions: FrameMessageOptions,
	href: LocalizedHref
): AccountEntry[] {
	return [
		{
			key: 'backoffice',
			kind: 'link',
			label: m.account_menu_backoffice({}, messageOptions),
			href: href(backofficePath),
			emphasis: true
		},
		{
			key: 'help',
			kind: 'link',
			label: m.nav_help({}, messageOptions),
			href: href('/help'),
			separated: true
		},
		{
			key: 'sign-out',
			kind: 'sign-out',
			label: m.account_menu_sign_out({}, messageOptions),
			separated: true
		}
	];
}

const trimmed = (basePath: string) =>
	basePath.length > 1 ? basePath.replace(/\/+$/, '') : basePath;

/** The search's own pages: the home and its results (U-25.2, the approved prototype's `s4-375`). */
const exploreFlowPages = ['/', '/doctors'];

/** U-84: the messages' list, and what is pushed over it below 744 (a conversation, «Προηγούμενες συνομιλίες»). */
const MESSAGES_PAGES = /^\/messages(?:\/[^/]+)?$/u;

/**
 * Wave 4.0 · screens 50–54 (D-W4-51): «Τα ραντεβού μου», an appointment and every screen it opens (`/appointments/…`), and
 * the rating of a visit (`/ratings/<id>`), which shows beside the same list from 950 (P-W4 Σ-6).
 */
const APPOINTMENTS_PAGES = /^\/(?:appointments(?:\/.+)?|ratings\/.+)$/u;

/** Wave 4.0 · screen 55: «Οι συγγενείς μου» (`/profile/relatives`) and the form it opens (`/profile/relatives/…`). */
const RELATIVES_PAGES = /^\/profile\/relatives(?:\/.+)?$/u;

/**
 * Wave 4.5 · screen 57 (D-W45-01, D-W45-07): «Ρυθμίσεις λογαριασμού» (`/profile/account-settings`) and every section
 * under it (`/profile/account-settings/…`) — pushed pages of the «Προφίλ» tab: no footer, no capsule, the list too.
 * Screen 62 (card w45-w4): «Απόρρητο» (`/profile/privacy`) and «Εργαλεία τρίτων και cookies»
 * (`/profile/third-party-tools`) are that shell's pages at the application's addresses, so the same frame.
 */
const SETTINGS_PAGES = /^\/profile\/(?:account-settings(?:\/.+)?|privacy|third-party-tools)$/u;

/**
 * Wave 4.5 · screen 63 (D-W45-49, record §5.8): «Ειδοποιήσεις», the list (`/notifications`; its choice is the address's
 * query) — a pushed page of the «Προφίλ» below 744 (no capsule) and, from 950, a menu and a list that fill the screen
 * (no footer), the settings' own frame.
 */
const NOTIFICATIONS_PAGES = /^\/notifications$/u;

/**
 * 🔴 MINOR-4 (r1, U-25.2): whether `basePath` (the path without the language) belongs to the search, so the capsule
 * marks «Εξερευνήστε» there: the home and the results — never a profile or any other page (U-26.1's rule).
 */
export function isExploreFlow(basePath: string): boolean {
	return exploreFlowPages.includes(trimmed(basePath));
}

/**
 * 🔴 U-81.2 / U-134.6: below 744 the web is the application, navigation too — the capsule's five tabs in the
 * application's order (U-81.4), the same for a guest and a member, each its page: «Εξερευνήστε» the search (the home and
 * its results, U-25.2), «Αγαπημένα», «Ραντεβού» (wave 4.0), «Μηνύματα» and «Προφίλ» (U-81.1: a page as the
 * application's tab, no sheet of a menu; current on «Οι συγγενείς μου» too, the prototype's `rel.js:159`, and on
 * «Ρυθμίσεις λογαριασμού», D-W45-07).
 */
export function buildBottomNavItems(
	messageOptions: FrameMessageOptions,
	href: LocalizedHref,
	basePath: string,
	/** 🔴 U-84 Π5: the unread badge of «Μηνύματα» (`9+` past nine), as the application's tab; none for a guest. */
	unread?: { badge: string; label: string } | null
): BottomNavItem[] {
	const path = trimmed(basePath);
	return [
		{
			key: 'explore',
			label: m.tab_explore({}, messageOptions),
			icon: 'search-outline',
			activeIcon: 'search',
			href: href('/'),
			current: isExploreFlow(basePath)
		},
		{
			key: 'favorites',
			label: m.tab_favorites({}, messageOptions),
			icon: 'heart-outline',
			activeIcon: 'heart',
			href: href('/favorites'),
			current: path === '/favorites'
		},
		{
			key: 'appointments',
			label: m.tab_appointments({}, messageOptions),
			icon: 'calendar-outline',
			activeIcon: 'calendar',
			href: href(appointmentsPath),
			current: APPOINTMENTS_PAGES.test(path)
		},
		{
			key: 'messages',
			label: m.tab_messages({}, messageOptions),
			icon: 'chatbubble-outline',
			activeIcon: 'chatbubble',
			href: href('/messages'),
			current: MESSAGES_PAGES.test(path),
			...(unread ? { badge: unread.badge, badgeLabel: unread.label } : {})
		},
		{
			key: 'profile',
			label: m.tab_profile({}, messageOptions),
			icon: 'person-outline',
			activeIcon: 'person',
			href: href('/profile'),
			current:
				path === '/profile' ||
				RELATIVES_PAGES.test(path) ||
				SETTINGS_PAGES.test(path) ||
				NOTIFICATIONS_PAGES.test(path)
		}
	];
}

/** Wave 7.1 · screen 140: the capsule of a member of the eDoctor team — the search, the backoffice and the account's page. */
export function buildStaffBottomNavItems(
	messageOptions: FrameMessageOptions,
	href: LocalizedHref,
	basePath: string
): BottomNavItem[] {
	const [explore, , , , profile] = buildBottomNavItems(messageOptions, href, basePath);
	return [
		explore,
		{
			key: 'backoffice',
			label: m.tab_backoffice({}, messageOptions),
			icon: 'briefcase-outline',
			href: href(backofficePath),
			current: false
		},
		profile
	];
}

/**
 * Airbnb's three columns (U-16.9): «Υποστήριξη», «Για γιατρούς», «eDoctor». Every entry goes somewhere (U-20): the
 * pages of wave 1.5 open their placeholder at their final address (help, articles), «Επικοινωνία» writes to the
 * support mailbox, «Γίνετε μέλος» opens the doctor's sign-up and «Πλάνα συνδρομής» the plans.
 */
export function buildFooterColumns(
	messageOptions: FrameMessageOptions,
	href: LocalizedHref,
	supportEmail: string
): FooterColumn[] {
	return [
		{
			title: m.footer_support_title({}, messageOptions),
			links: [
				{ label: m.footer_help({}, messageOptions), href: href('/help') },
				{ label: m.footer_how_to_book({}, messageOptions), href: `${href('/help')}#booking` },
				{
					label: m.footer_cancel_appointment({}, messageOptions),
					href: `${href('/help')}#cancellation`
				},
				{ label: m.footer_contact({}, messageOptions), href: `mailto:${supportEmail}` },
				{ label: m.footer_account_deletion({}, messageOptions), href: href('/account-deletion') }
			]
		},
		{
			title: m.footer_doctors_title({}, messageOptions),
			links: [
				{ label: m.footer_join({}, messageOptions), href: href(doctorOnboardingPath) },
				{ label: m.footer_plans({}, messageOptions), href: href('/plans') },
				{ label: m.nav_clinics({}, messageOptions), href: href('/clinics') }
			]
		},
		{
			title: m.footer_company_title({}, messageOptions),
			links: [
				{ label: m.nav_doctors({}, messageOptions), href: href('/doctors') },
				{ label: m.nav_articles({}, messageOptions), href: href('/articles') }
			]
		}
	];
}

/** Where our places come from: the licence (CC BY 4.0) asks for the name and a way to the source. */
const PLACES_SOURCE_URL = 'https://www.geonames.org/';

/**
 * «Απόρρητο · Όροι · Cookies» after the rights line: the legal pages at the application's slugs (`legal/[slug]`), then the
 * credit of the places (Γ-11), which the licence keeps on every page that shows them.
 */
export function buildLegalLinks(
	messageOptions: FrameMessageOptions,
	href: LocalizedHref
): FooterLink[] {
	return [
		{ label: m.footer_privacy({}, messageOptions), href: href(legalPath('privacy-policy')) },
		{ label: m.footer_terms_short({}, messageOptions), href: href(legalPath('terms-of-use')) },
		{ label: m.footer_cookies({}, messageOptions), href: href(legalPath('cookies-policy')) },
		{ label: m.footer_places_credit({}, messageOptions), href: PLACES_SOURCE_URL }
	];
}

/** The pages that end without the footer: the results (§7.2 of the wave record, Airbnb's map page). */
const pagesWithoutFooter = ['/doctors'];

/** Wave 3 · screens 30, 31 and their «Αλλαγή» screens (U-102): `/doctors/<slug>/booking` and what is under it. */
const BOOKING_PAGES = /^\/doctors\/[^/]+\/booking(?:\/.+)?$/u;

/** Wave 3 · screens 33–42: the doctor's sign-up, its overview and every step (`/doctor/onboarding/…`). */
const ONBOARDING_PAGES = /^\/doctor\/onboarding(?:\/.+)?$/u;

/**
 * 🔴 Wave 5.1 · screen 65 (D-W51-16): the doctor's dashboard, «Σήμερα» (`/doctor`) and «Μενού» (`/doctor/menu`) — a group
 * of routes with its own frame (bar, ☰, capsule), so the patient's frame draws none of its own there. 🔴 Screen 67
 * (D-W51-31): «Ραντεβού» (`/doctor/appointments`) and every page under it too; screen 73 (D-W51-73): «Οι ασθενείς μου»
 * (`/doctor/patients`) and every page under it (live 15/11: it drew the patient's header over the doctor's); screen 74
 * (D-W51-85): the doctor's messages (`/doctor/messages`) and every page under them; screen 75 (D-W51-89): the doctor's
 * notifications (`/doctor/notifications`). 🔴 Wave 5.2 · screen 77 (D-W52-22, D-W52-26): «Το προφίλ μου»
 * (`/doctor/profile`) and «Δείτε πώς σας βλέπουν» (`/doctor/profile/preview`); 🔴 screen 78 (D-W52-41): «Φωτογραφίες»
 * (`/doctor/profile/photos`) and one photo's «Προσαρμογή» (`/doctor/profile/photos/<id>/crop`); 🔴 screen 79 (D-W52-49):
 * «Όνομα και περιγραφή» (`/doctor/profile/about`); 🔴 screen 80 (D-W52-59): «Ειδικότητα και εξειδικεύσεις»
 * (`/doctor/profile/specialty`) and the choice of the specializations (`…/specialty/specializations`); 🔴 screen 81
 * (D-W52-63): «Βιογραφικό» (`/doctor/profile/cv`) and one row of it (`…/cv/<group>/<id>`, `…/cv/<group>/new`); 🔴 screen
 * 82 (D-W52-69 / 70): «Γλώσσες και κοινωνικά δίκτυα» (`/doctor/profile/languages`), the choice of the languages
 * (`…/languages/spoken`) and the four links (`…/languages/networks`); 🔴 screen 83 (D-W52-81 / 82): «Υπηρεσίες και τιμές»
 * (`/doctor/profile/services`), one service (`…/services/<id>`), «Νέα υπηρεσία» (`…/services/new`) and a new one
 * (`…/services/new/<id>`); 🔴 screen 84 (D-W52-91 / 92): «Κριτικές» (`/doctor/reviews`) and the reply to one review and
 * its report (`…/reviews/<id>/reply|report`); 🔴 screen 85 (D-W52-102 / 103): «Τα άρθρα μου» (`/doctor/articles`),
 * «Νέο άρθρο» (`…/articles/new`) and one article (`…/articles/<id>`); 🔴 Wave 5.3 · screen 86 (D-W53-02, D-W53-21):
 * «Ρυθμίσεις ιατρείου» (`/doctor/practice-settings`), «Ιατρεία» (`…/practice-settings/offices`) and the three steps of
 * «Νέο ιατρείο» (`…/offices/new`, `…/offices/new/confirm|pin`); 🔴 screen 87 (D-W53-39): one office
 * (`…/offices/<id>`) and its pages (`…/<id>/photos`, `…/<id>/photos/<imageId>/crop`, `…/<id>/address`,
 * `…/<id>/address/search|pin`, `…/<id>/reach|amenities|payments`); 🔴 screen 88 (D-W53-58 / 59): «Ασφαλιστικοί φορείς
 * και ΕΟΠΥΥ» (`…/practice-settings/insurers`, nothing under it); 🔴 screen 89 (D-W53-68): «Ώρες διαθεσιμότητας»
 * (`…/practice-settings/hours`, `…/hours/<officeId>` and its pages `…/day/<weekday>`, `…/date[/<YYYY-MM-DD>]`,
 * `…/vacation[/<id>]`, `…/step`, `…/period`); 🔴 screen 91 (D-W53-90): «Ρυθμίσεις κρατήσεων» (`…/practice-settings/booking`)
 * and the page of each rule (`…/booking/mode|cancellation|notice|horizon`); 🔴 screen 92 (D-W53-100.1): «Σύνδεση
 * ημερολογίου» (`…/practice-settings/calendar-sync`) and the two pages of each connection
 * (`…/calendar-sync/google|microsoft/read|write`); 🔴 screen 93 (D-W53-104.1): «Ειδοποιήσεις και SMS»
 * (`…/practice-settings/notifications`) and its «Ιστορικό SMS» (`…/notifications/history`); 🔴 screen 94 (D-W53-108.1):
 * «Λογαριασμός γιατρού» (`…/practice-settings/account`) and its pages (`…/account/licences|email|insurance`); 🔴 wave 6.1 ·
 * screens 98 / 99 (D-W61-2H): «Ρυθμίσεις ταμείου» (`/doctor/till-settings`) and «Στοιχεία επιχείρησης» (`…/business`); 🔴
 * screen 100 (D-W61-39 / 3E): «Έδρα και ιατρεία» (`…/offices`), one office (`…/offices/<id>`), the steps of its address
 * (`…/<id>/address`, `…/address/search|pin`) and of «Νέο ιατρείο» (`…/offices/new`, `…/new/confirm|pin`); 🔴 screen 101
 * (D-W61-4E): «Σύνδεση με τον πάροχο» (`…/provider`) and its two forms (`…/provider/connection|registry`); 🔴 screen 102
 * (D-W61-59): «Σειρές παραστατικών» (`…/series`, its office in the search); 🔴 screen 103 (D-W61-69): «Νέα σειρά»
 * (`…/series/new`), one series (`…/series/<id>`) and its two taxes (`…/<id>/taxes/withholding|fee`); 🔴 screen 104
 * (D-W61-78): «Είδη και τιμές» (`…/items`); 🔴 screen 105 (D-W61-87): «Νέο είδος» (`…/items/new`) and one item
 * (`…/items/<id>`); 🔴 screen 106 (D-W61-93): «Από τις υπηρεσίες μου» (`…/items/from-services`); 🔴 screen 97 (D-W61-A6):
 * «Οδηγός πρώτης ρύθμισης» (`/doctor/till-setup`, nothing under it); 🔴 wave 6.2 · screen 120 (D-W62-14): «Τρόποι
 * πληρωμής» (`…/till-settings/pay`, its office in the search, nothing under it); 🔴 screen 121 (D-W62-2D): «Τερματικά
 * καρτών» (`…/till-settings/terminals`, the same); 🔴 screen 122 (D-W62-38): «Νέο τερματικό WebECR»
 * (`…/terminals/webecr/new`), one terminal (`…/terminals/webecr/<id>`) and its steps (`…/<id>/activate|correct`); 🔴 wave
 * 6.3 · screen 124 (D-W63-11): «Συσκευές και εκτυπωτές» (`…/till-settings/devices`, its office in the search) and 🔴 screen
 * 125 (D-W63-25) one device under it (`…/devices/<id>`); 🔴 screen 127 (D-W63-40): «Εμφάνιση απόδειξης»
 * (`…/till-settings/look`, its office in the search, nothing under it); 🔴 screen 128 (D-W63-58): «Αποστολή με email
 * και SMS» (`…/till-settings/delivery`, nothing in its search, nothing under it); 🔴 screen 96 (D-W61-B5): the tab «Ταμείο»
 * (`/doctor/till`, nothing under it); 🔴 wave 6.4 · screen 135 (D-W64-6A): «Θέλουν προσοχή» (`/doctor/till-attention`,
 * nothing under it); 🔴 screen 137 (D-W64-86): «Αναφορές» (`/doctor/till-reports`, its period in the search, nothing under it); 🔴
 * screen 138 (D-W64-96): «Εξαγωγή για τον λογιστή» (`/doctor/till-export`, its period in the search, nothing under it); 🔴 screen 131 (D-W64-2E): one document of the till
 * (`/doctor/till-documents/<id>`), 🔴 screen 132 (D-W64-38) its «Πιστωτικό» (`…/<id>/credit`) and 🔴 screen 133
 * (D-W64-4C) its «Επιστροφή σε εξέλιξη» (`…/<id>/refund/<id>`, nothing else under it) and 🔴 screen 134 (D-W64-5A) its
 * «Διόρθωση» (`…/<id>/fix`, with «Άλλος πελάτης» `…/fix/customer` and its `…/customer/new`); 🔴 screen 139
 * (D-W64-A8): the list for one person (`/doctor/till-documents/for/<account|relative|record|business>/<id>`) and one of its
 * documents (`…/<id>/<documentId>`, nothing else under it); 🔴 screen 118 (D-W62-47): «Πελατολόγιο» at «Επιχειρήσεις» (`/doctor/patients/businesses`, under the patients' rule
 * below; 🔴 screen 119, D-W62-58: a business's card, its pages and «Νέος πελάτης» too); 🔴 screen
 * 90 (D-W53-82):
 * «Ημερολόγιο» (`/doctor/calendar`), «Νέο ραντεβού»
 * of it (`…/calendar/new`), one appointment it opened (`…/calendar/<id>`) and its steps
 * (`…/<id>/reject|cancel|time|services|correction`) — a closed list, each section's page joins it with its card.
 */
const DOCTOR_DASHBOARD_PAGES =
	/^\/doctor(?:\/menu|\/notifications|\/practice-settings(?:\/offices(?:\/new(?:\/(?:confirm|pin))?|\/[\dA-Fa-f-]{36}(?:\/photos(?:\/[\dA-Fa-f-]{36}\/crop)?|\/address(?:\/(?:search|pin))?|\/reach|\/amenities|\/payments)?)?|\/insurers|\/hours(?:\/[\dA-Fa-f-]{36}(?:\/day\/(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|\/date(?:\/\d{4}-\d{2}-\d{2})?|\/vacation(?:\/[\dA-Fa-f-]{36})?|\/step|\/period)?)?|\/booking(?:\/(?:mode|cancellation|notice|horizon))?|\/calendar-sync(?:\/(?:google|microsoft)\/(?:read|write))?|\/notifications(?:\/history)?|\/account(?:\/(?:licences|email|insurance))?)?|\/till|\/till-attention|\/till-reports|\/till-export|\/till-setup|\/till-sale\/[\dA-Fa-f-]{36}(?:\/add|\/line\/[1-9]\d{0,5}|\/customer(?:\/new)?|\/pay|\/payments\/[\dA-Fa-f-]{36})?|\/till-sale\/done\/[\dA-Fa-f-]{36}|\/till-documents\/[\dA-Fa-f-]{36}(?:\/credit|\/refund\/[\dA-Fa-f-]{36}|\/fix(?:\/customer(?:\/new)?)?)?|\/till-documents\/for\/(?:account|relative|record|business)\/[\dA-Fa-f-]{36}(?:\/[\dA-Fa-f-]{36})?|\/till-settings(?:\/business|\/pay|\/devices(?:\/[\dA-Fa-f-]{36})?|\/look|\/delivery|\/terminals(?:\/webecr\/(?:new|[\dA-Fa-f-]{36}(?:\/(?:activate|correct))?))?|\/items(?:\/new|\/from-services|\/[\dA-Fa-f-]{36})?|\/series(?:\/new|\/[\dA-Fa-f-]{36}(?:\/taxes\/(?:withholding|fee))?)?|\/provider(?:\/(?:connection|registry))?|\/offices(?:\/new(?:\/(?:confirm|pin))?|\/[\dA-Fa-f-]{36}(?:\/address(?:\/(?:search|pin))?)?)?)?|\/profile(?:\/preview|\/about|\/specialty(?:\/specializations)?|\/cv(?:\/(?:studies|experience|conferences)\/[^/]+)?|\/languages(?:\/(?:spoken|networks))?|\/services(?:\/new(?:\/[^/]+)?|\/[^/]+)?|\/photos(?:\/[^/]+\/crop)?)?|\/reviews(?:\/[^/]+\/(?:reply|report))?|\/articles(?:\/[^/]+)?|\/calendar(?:\/new|\/[\dA-Fa-f-]{36}(?:\/(?:reject|cancel|time|services|correction))?)?|\/(?:appointments|patients|messages)(?:\/.+)?)?$/u;

/**
 * 🔴 Wave 5.1 · D-W51-72 (U-198.1): the cancel link's page (`/a/<token>`), screen 53 for a patient without an account —
 * the mark alone at every width, no menu, no footer, no capsule: nothing of an account, nowhere else to go.
 */
const CANCEL_LINK_PAGES = /^\/a\/[^/]+$/u;

/**
 * Wave 7.1 · screen 141: the pages of the eDoctor team (`/backoffice`, its menu and its four sections with what is under them)
 * — a group of routes with its own bar, ☰ and capsule, so the site's frame draws none of its own there. An address under
 * them that is no page, and any of them for somebody who is not of the team, is the site's «not found» (`status` ≥ 400).
 */
const BACKOFFICE_PAGES = /^\/backoffice(?:\/menu|\/(?:doctors|team|history|account)(?:\/.+)?)?$/u;

/**
 * 🔴 U-81.2 / P-W3 §3.1: the frame's top bar on `basePath` (the path without the language) — `site` the whole bar
 * (from 744, U-16.3), `brand` only the mark over a thin line (the booking from 744, record §3.4: nothing leads away
 * from it), `logo` the same mark at every width (the cancel link's page, D-W51-72), `none` no bar of the frame (the
 * sign-up draws its own: the mark, «Βοήθεια», «Αποθήκευση και έξοδος»).
 * 🔴 U-61.1 (review w3-w1 MINOR-1): an error page (`status` ≥ 400) under either is the site's, inside the whole frame.
 */
export function frameHeaderOf(basePath: string, status = 200): FrameHeader {
	if (status >= 400) return 'site';
	const path = trimmed(basePath);
	if (ONBOARDING_PAGES.test(path) || DOCTOR_DASHBOARD_PAGES.test(path)) return 'none';
	if (BACKOFFICE_PAGES.test(path)) return 'none';
	if (BOOKING_PAGES.test(path)) return 'brand';
	if (CANCEL_LINK_PAGES.test(path)) return 'logo';
	return 'site';
}

/** The pages of one person's account, a patient's or a doctor's, and the ways to a visit: none of them is the team's. */
const ACCOUNT_PAGES = [
	/^\/(?:favorites|profile)$/u,
	MESSAGES_PAGES,
	APPOINTMENTS_PAGES,
	RELATIVES_PAGES,
	SETTINGS_PAGES,
	NOTIFICATIONS_PAGES,
	BOOKING_PAGES,
	ONBOARDING_PAGES,
	DOCTOR_DASHBOARD_PAGES
];

/** «Απόρρητο» and «Εργαλεία τρίτων και cookies» (D-W45-29): anybody's, a guest's too, so the team's as well. */
const OPEN_PROFILE_PAGES = /^\/profile\/(?:privacy|third-party-tools)$/u;

/** What the frame shows a member of the eDoctor team in place of a page: the menu of «Προφίλ», or the notice. */
export type StaffPlace = 'menu' | 'notice';

/**
 * Wave 7.1 · screen 140: a page that asks a patient (or a doctor) to sign in, opened by a member of the eDoctor team: the
 * page is not drawn, so it neither waits for ever nor asks the sign-in again and again. `null`: every other page.
 */
export function staffPlaceOf(basePath: string): StaffPlace | null {
	const path = trimmed(basePath);
	if (path === '/profile') return 'menu';
	if (OPEN_PROFILE_PAGES.test(path)) return null;
	return ACCOUNT_PAGES.some((pages) => pages.test(path)) ? 'notice' : null;
}

/** The pages that end without the footer at every width; an error page under them has it again (U-61.1). */
const FOOTERLESS_PAGES = [
	BOOKING_PAGES,
	CANCEL_LINK_PAGES,
	ONBOARDING_PAGES,
	DOCTOR_DASHBOARD_PAGES,
	BACKOFFICE_PAGES,
	APPOINTMENTS_PAGES,
	RELATIVES_PAGES,
	SETTINGS_PAGES,
	NOTIFICATIONS_PAGES
];

/**
 * Whether the frame draws its footer on `basePath` (the path without the language): every page but the results,
 * which end their list with the thin legal line instead («© 2026 eDoctor · Απόρρητο · Όροι · Cookies · 🌐»).
 */
export function showsSiteFooter(basePath: string, status = 200): boolean {
	const path = trimmed(basePath);
	// U-61.1: an error page under the booking, the sign-up or the patient's pages keeps the footer (the site's frame,
	// MINOR-1 of w3-w1).
	if (status >= 400 && FOOTERLESS_PAGES.some((pages) => pages.test(path))) return true;
	// U-84 Π1: the messages end without it at every width (Airbnb). Wave 3: neither the booking nor the sign-up has it
	// (their bar is pinned to the bottom, the application's below 744 and Airbnb's from it). 🔴 D-W4-55 (wave 4.0): nor
	// the appointments, the rating or the relatives — from 950 their two columns fill the screen, as the messages'.
	// 🔴 D-W45-07 (wave 4.5): nor «Ρυθμίσεις λογαριασμού» and its sections, for the same two columns; nor «Ειδοποιήσεις»,
	// the list (screen 63), whose menu and list fill the screen the same way.
	return (
		!pagesWithoutFooter.includes(path) &&
		!MESSAGES_PAGES.test(path) &&
		!FOOTERLESS_PAGES.some((pages) => pages.test(path))
	);
}

/**
 * 🔴 Π1 (wave 1.5, screen 5): whether the phone's capsule shows on `basePath` (the path without the language) — every
 * page but a doctor's profile and its windows (`/doctors/<slug>`, `/doctors/<slug>/details/<section>`), a page over
 * the tabs with its own booking bar at the bottom, as in the application and on Airbnb's 402. 🔴 U-61.2 Ε3: an error
 * page (`status` ≥ 400) shows it everywhere, a doctor's «δεν βρέθηκε» too (no booking bar there).
 */
export function showsBottomNav(basePath: string, status = 200): boolean {
	if (status >= 400) return true;
	const path = trimmed(basePath);
	if (path === '/login' || path === staffInvitationPath) return false;
	// U-84 Π2: a conversation and «Προηγούμενες συνομιλίες» are pushed over the tabs, as in the application.
	if (/^\/messages\/[^/]+$/u.test(path)) return false;
	// 🔴 U-81.2 (wave 3): the booking and the sign-up are pushed over the tabs, as in the application: their own bar.
	if (BOOKING_PAGES.test(path) || ONBOARDING_PAGES.test(path)) return false;
	// 🔴 D-W51-16 (wave 5.1): the doctor's dashboard has its own capsule (Σήμερα · Μηνύματα · Μενού), never the patient's.
	if (DOCTOR_DASHBOARD_PAGES.test(path)) return false;
	// Wave 7.1 (screen 141): the team's pages have their own capsule (Αρχική · Γιατροί · Μενού), never the patient's.
	if (BACKOFFICE_PAGES.test(path)) return false;
	// 🔴 D-W51-72: the cancel link's page leads nowhere — no capsule of an account.
	if (CANCEL_LINK_PAGES.test(path)) return false;
	// 🔴 U-81.2 (wave 4.0, P-W4 §3.3): an appointment and what it opens, the rating and a relative's form are pushed over
	// the tabs (the prototype's `body.pushed`); «Τα ραντεβού μου» and «Οι συγγενείς μου» keep them (P-W4 Σ-25).
	if (APPOINTMENTS_PAGES.test(path) && path !== appointmentsPath) return false;
	if (RELATIVES_PAGES.test(path) && path !== relativesPath) return false;
	// 🔴 D-W45-07 (wave 4.5, the prototype's `body.pushed`, record §5.2): «Ρυθμίσεις λογαριασμού» is pushed over the tabs
	// whole — its list too, as the application's screen — and so is every section under it.
	if (SETTINGS_PAGES.test(path)) return false;
	// 🔴 Record §5.8 (wave 4.5, screen 63): «Ειδοποιήσεις» is pushed over the tabs, «←» to the «Προφίλ», as the application's.
	if (NOTIFICATIONS_PAGES.test(path)) return false;
	// U-77, U-73.1: a doctor's articles and page are over the tabs too, as the profile (the application has none there).
	return !/^\/doctors\/[^/]+(?:\/details\/[^/]+|\/articles|\/about)?$/u.test(path);
}

/** The pages that are the application's own below 744 (U-81.1, Ε2): no footer there, the site's footer from 744. */
const pagesWithoutPhoneFooter = ['/login', staffInvitationPath, '/profile', '/favorites'];

/**
 * Whether the footer waits for 744 on `basePath`: the tabs of `/profile` and `/favorites`, the sheet of `/login` and,
 * U-73.1 Π2, of a doctor's page.
 */
export function hidesFooterOnPhone(basePath: string): boolean {
	const path = trimmed(basePath);
	return pagesWithoutPhoneFooter.includes(path) || /^\/doctors\/[^/]+\/about$/u.test(path);
}

/** One option per language, each pointing at the same page in that language. */
export function buildLanguageOptions(
	current: SupportedLocale,
	samePageIn: (locale: SupportedLocale) => string
): LanguageOption[] {
	return languages.map((language) => ({
		locale: language.locale,
		href: samePageIn(language.locale),
		label: language.label,
		shortLabel: language.shortLabel,
		current: language.locale === current
	}));
}
