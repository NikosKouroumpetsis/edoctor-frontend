<script lang="ts">
	import { untrack } from 'svelte';
	import type { Pathname } from '$app/types';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { m } from '$paraglide/messages.js';
	import { deLocalizeHref, localizeHref } from '$paraglide/runtime';
	import { getPageLocale } from '$shared/preferences/i18n/page-locale';
	import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
	import { getInboxBadgeOptional } from '$shared/state/inbox-badge';
	import { getNotificationBadgeOptional } from '$shared/state/notification-badge';
	import { getSessionOptional } from '$shared/state/session';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { AppHeader } from '$shared/ui/organisms/app-header';
	import {
		BottomNav,
		bottomNavReserveClasses,
		type BottomNavItem
	} from '$shared/ui/organisms/bottom-nav';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { buildDoctorMenuGroups, type DoctorMenuRowId } from '$modules/doctor-dashboard/lib/menu';
	import {
		doctorAccountPath,
		doctorFramePaths,
		doctorMenuPath,
		doctorTodayPath,
		doctorPatientsBusinessesPath,
		doctorPatientsPath,
		doctorProfilePath,
		doctorReviewsPath,
		doctorArticlesPath,
		doctorCalendarPath,
		doctorPracticeSettingsPath,
		doctorTillPath,
		doctorTillSettingsPath,
		isDoctorAccountPage,
		isDoctorAppointmentStepPage,
		isDoctorArticlePage,
		isDoctorBookingRulePage,
		isDoctorCalendarPushedPage,
		isDoctorCalendarSyncChoicePage,
		isDoctorCalendarTab,
		isDoctorCredentialPage,
		isDoctorHoursEditPage,
		isDoctorInsurersPage,
		isDoctorLanguagesStepPage,
		isDoctorNewOfficePage,
		isDoctorOfficeEditPage,
		isDoctorServicePage,
		isDoctorMenuTab,
		isDoctorMessagesPushedPage,
		isDoctorMessagesTab,
		isDoctorBusinessStepPage,
		isDoctorPatientsBusinessesPage,
		isDoctorPatientStepPage,
		isDoctorPhotoCropPage,
		isDoctorProfilePreviewPage,
		isDoctorReviewStepPage,
		isDoctorSmsHistoryPage,
		isDoctorSpecializationsPickPage,
		isDoctorTillAttentionPage,
		isDoctorTillReportsPage,
		isDoctorTillExportPage,
		isDoctorTillBusinessPage,
		isDoctorTillCreditPage,
		isDoctorTillDocumentPage,
		isDoctorTillFixPage,
		isDoctorTillPersonPage,
		isDoctorTillRefundPage,
		isDoctorTillItemPage,
		isDoctorTillOfficePage,
		isDoctorTillPayPage,
		isDoctorTillProviderFormPage,
		isDoctorTillSalePage,
		isDoctorTillSeriesPage,
		isDoctorTillSettingsPage,
		isDoctorTillSetupPage,
		isDoctorTillTab,
		isDoctorTillWebEcrStepPage,
		isDoctorTodayTab
	} from '$modules/doctor-dashboard/lib/paths';
	import { doctorHomePath, isDoctorTillOnlyPage } from '$modules/doctor-dashboard/lib/till-only';
	import AccountMenu from '../components/account-menu.svelte';
	import BrandLink from '../components/brand-link.svelte';
	import DoctorNav from '../components/doctor-nav.svelte';
	import type { DoctorFrameLink, DoctorFrameProps } from '../types';

	let { children }: DoctorFrameProps = $props();

	const locale = $derived(getPageLocale(page.url));
	const options = $derived({ locale });
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);
	const basePath = $derived(deLocalizeHref(page.url.pathname).replace(/\/+$/u, '') || '/');

	const session = getSessionOptional();
	const standing = getDoctorStandingOptional();
	const inbox = getInboxBadgeOptional();
	const notifications = getNotificationBadgeOptional();
	const isMember = $derived(session?.isMember ?? false);
	// 🔴 D-W61-1A (screen 95): the till's licence alone — its own home and pages; no messages (none of his), his
	// notifications as every doctor's (round 2: «Ειδοποιήσεις» first in his ☰, its dot).
	const tillOnly = $derived(standing?.tillOnly ?? false);
	const homeHref = $derived(href(doctorHomePath(standing?.kind ?? 'doctor')));
	const hasUnread = $derived(isMember && !tillOnly && (inbox?.hasUnread ?? false));
	const hasNewNotifications = $derived(isMember && (notifications?.hasNew ?? false));
	const initial = $derived(session?.member?.firstName?.trim().slice(0, 1).toUpperCase() ?? null);

	/**
	 * 🔴 Screen 65 · D-W51-19 (the gate of `/doctor/*`): the server's page knows nobody, so it draws the wait until the
	 * answers are here; then a doctor with a licence (🔴 U-247.1: of the marketplace or of the till, an expired one too)
	 * stays, anyone else goes to the patient's home (`refused`); a guest signs in first (`requireSignIn`), and one who leaves
	 * the sign-in, or signs out here, goes home too. A read that got no answer says so, with «Δοκιμάστε ξανά». 🔴 D-W61-1A:
	 * the till's licence alone, on a page of the doctor that is not his (a direct address too), goes to his home (`away`).
	 * 🔴 D-W61-01 · D-W61-2H: a page of «Ρυθμίσεις ταμείου» without a licence of the till goes to the doctor's home too;
	 * 🔴 D-W61-A6: so does «Οδηγός πρώτης ρύθμισης» (screen 97); 🔴 D-W61-B5: and the tab «Ταμείο» (screen 96); 🔴 D-W62-45
	 * (screen 118): and «Πελατολόγιο» at «Επιχειρήσεις» (the businesses are the till's, U-287); 🔴 D-W62-58 (screen 119) and
	 * every page of a business under it; 🔴 D-W64-2E (screen 131): and a document's page; 🔴 D-W64-38 (screen 132): and its
	 * «Πιστωτικό»; 🔴 D-W64-4A · D-W64-4C (screen 133): and its «Επιστροφή σε εξέλιξη»; 🔴 D-W64-6C (screen 135): and «Θέλουν
	 * προσοχή» (Α, the marketplace alone, goes to `/doctor`); 🔴 D-W64-89 (screen 137): and «Αναφορές»; 🔴 D-W64-A9 (screen
	 * 139): and the list for one person (the till's licence alone opens a business's only, `isDoctorTillOnlyPage`).
	 */
	const gate = $derived.by(() => {
		const status = session?.status ?? 'guest';
		if (status === 'guest') return 'guest' as const;
		if (standing?.failed) return 'failed' as const;
		if (!standing?.known || status !== 'member') return 'waiting' as const;
		if (!standing.canEnterDoctorMode) return 'refused' as const;
		const tillPage =
			isDoctorTillTab(basePath) ||
			isDoctorTillSettingsPage(basePath) ||
			isDoctorTillSetupPage(basePath) ||
			isDoctorTillSalePage(basePath) ||
			isDoctorTillDocumentPage(basePath) ||
			isDoctorTillCreditPage(basePath) ||
			isDoctorTillRefundPage(basePath) ||
			isDoctorTillFixPage(basePath) ||
			isDoctorTillPersonPage(basePath) ||
			isDoctorTillAttentionPage(basePath) ||
			isDoctorTillReportsPage(basePath) ||
			isDoctorTillExportPage(basePath) ||
			isDoctorPatientsBusinessesPage(basePath);
		if (tillPage && !standing.hasTill) return 'away' as const;
		return standing.tillOnly && !isDoctorTillOnlyPage(basePath)
			? ('away' as const)
			: ('open' as const);
	});

	let memberHere = false;
	let askedSignIn = false;
	const leave = () => void goto(href(doctorFramePaths.home), { replaceState: true });
	// 🔴 D-W61-1A: the doctor's own home (his «Μενού» with the till's licence alone), in place of a page that is not his.
	const toHome = () =>
		void goto(href(doctorHomePath(standing?.kind ?? 'doctor')), { replaceState: true });
	$effect(() => {
		const now = gate;
		const flowOpen = session?.flowOpen ?? false;
		untrack(() => {
			if (now === 'open' || now === 'away' || now === 'refused' || now === 'waiting') {
				if (now !== 'waiting') memberHere = memberHere || now !== 'refused';
				if (now === 'refused') leave();
				if (now === 'away') toHome();
				return;
			}
			if (now !== 'guest') return;
			if (memberHere || !session) {
				leave();
				return;
			}
			if (!askedSignIn) {
				askedSignIn = true;
				session.requireSignIn();
				return;
			}
			if (!flowOpen) leave();
		});
	});

	// 🔴 D-W51-31: «Σήμερα» stays the current tab on «Ραντεβού» and what is under it (screen 67 opens inside the tab).
	const todayCurrent = $derived(isDoctorTodayTab(basePath));
	// 🔴 D-W51-46 · U-81.2: screen 69 is pushed over the tabs below 744 (its own bar at the bottom, `m-reject.png`).
	// 🔴 D-W51-76 · U-198.2: so are «Στοιχεία ασθενή» and the join of screen 73.
	// 🔴 D-W51-85: so are a conversation, one the doctor starts and «Προηγούμενες συνομιλίες» (the patient's way).
	// 🔴 D-W52-26: so is «Δείτε πώς σας βλέπουν» (the public profile's own booking bar stands at the bottom).
	// 🔴 D-W52-40: and «Προσαρμογή» of a photo (its own «Άκυρο · Αποθήκευση» at the bottom).
	// 🔴 D-W52-59: and the choice of the specializations of screen 80 (the same bar at the bottom).
	// 🔴 D-W52-63: and the page of one row of the biography of screen 81 (the same bar at the bottom).
	// 🔴 D-W52-69 / 70: and the two pages of screen 82 — the choice of the languages, the four links (the same bar).
	// 🔴 D-W52-81 / 82: and the pages under screen 83 — one service, «Νέα υπηρεσία», a new one (the same bar).
	// 🔴 D-W52-92: and the reply to a review of screen 84 and its report (their own «Άκυρο · Αποστολή» at the bottom).
	// 🔴 D-W52-103: and «Νέο άρθρο» and one article of screen 85 (their own «Άκυρο · Αποστολή για έλεγχο»).
	// 🔴 D-W53-22: and the three steps of «Νέο ιατρείο» of screen 86 (their own «Άκυρο / Πίσω · Συνέχεια»).
	// 🔴 D-W53-39: and the pages of one office of screen 87 with their own «Άκυρο · Αποθήκευση» (its address, «Πώς θα σας
	// βρουν», «Παροχές», «Πληρωμές», a photo's «Προσαρμογή»).
	// 🔴 D-W53-58: and «Ασφαλιστικοί φορείς και ΕΟΠΥΥ» of screen 88 with «Σε ποια ιατρεία;» (their own bar at the bottom).
	// 🔴 D-W53-68: and the pages under an office's hours of screen 89 (a day, «Μία ημέρα», «Διακοπές», the step, the period).
	// 🔴 D-W53-82: and the step screens of an appointment and «Νέο ραντεβού» opened from «Ημερολόγιο» (screen 90).
	// 🔴 D-W53-90: and the page of a rule of «Ρυθμίσεις κρατήσεων» of screen 91 (its own «Άκυρο · Αποθήκευση»).
	// 🔴 D-W53-100.1: and a page of the choice of «Σύνδεση ημερολογίου» of screen 92 (the same bar).
	// 🔴 D-W53-104.1: and «Ιστορικό SMS» of screen 93 (`m-ledger.png`: no capsule).
	// 🔴 D-W53-108.1: and the three pages of «Λογαριασμός γιατρού» of screen 94 (`m-lic.png`, `m-email.png`, `m-ins.png`).
	// 🔴 D-W61-2J: and «Στοιχεία επιχείρησης» of screen 99 with its «Άκυρο · Αποθήκευση» — not with an ended licence of the
	// till (D-W61-2K: no bar, the tabs stay, `99-business.html` «Τι αποφάσισα»).
	// 🔴 D-W61-39 / 3E: and one office of screen 100 with its «Άκυρο · Αποθήκευση» / «Προσθήκη ταμείου», and the steps of an
	// address of the till's licence alone — not with an ended licence (D-W61-3F: no bar, the tabs stay).
	// 🔴 D-W61-4E: and the two forms of screen 101 with «Άκυρο · Έλεγχος και αποθήκευση» — not with an ended licence
	// (D-W61-4J); the page of the provider's state keeps the tabs.
	// 🔴 D-W61-69: and the pages of screen 103 (a new series, a series, one of its taxes) with their «Άκυρο · …» — not with
	// an ended licence (D-W61-6H); «Σειρές παραστατικών» itself keeps the tabs.
	// 🔴 D-W61-87: and the pages of screen 105 (a new item, an item) with their «Άκυρο · …» — not with an ended licence
	// (D-W61-8B); «Είδη και τιμές» itself keeps the tabs.
	// 🔴 D-W62-14: and «Τρόποι πληρωμής» of screen 120 with its «Άκυρο · Αποθήκευση» (99's way) — not with an ended licence.
	// 🔴 D-W62-38: and screen 122's «Νέο τερματικό WebECR», «Ενεργοποίηση» and «Διόρθωση στοιχείων» with their bars (never
	// with an ended licence); the terminal's page keeps the tabs, as 121.
	// 🔴 D-W62-58: and screen 119's «Νέος πελάτης» and the two pages of change of a business with their bars (as a record's
	// «Στοιχεία ασθενή»); the business's card keeps the tabs, as 73's.
	const pushed = $derived(
		isDoctorAppointmentStepPage(basePath) ||
			isDoctorPatientStepPage(basePath) ||
			isDoctorBusinessStepPage(basePath) ||
			isDoctorMessagesPushedPage(basePath) ||
			isDoctorProfilePreviewPage(basePath) ||
			isDoctorPhotoCropPage(basePath) ||
			isDoctorSpecializationsPickPage(basePath) ||
			isDoctorCredentialPage(basePath) ||
			isDoctorLanguagesStepPage(basePath) ||
			isDoctorServicePage(basePath) ||
			isDoctorReviewStepPage(basePath) ||
			isDoctorArticlePage(basePath) ||
			isDoctorNewOfficePage(basePath) ||
			isDoctorOfficeEditPage(basePath) ||
			isDoctorInsurersPage(basePath) ||
			isDoctorHoursEditPage(basePath) ||
			isDoctorBookingRulePage(basePath) ||
			isDoctorCalendarSyncChoicePage(basePath) ||
			isDoctorSmsHistoryPage(basePath) ||
			isDoctorAccountPage(basePath) ||
			isDoctorCalendarPushedPage(basePath) ||
			isDoctorTillSalePage(basePath) ||
			// 🔴 D-W64-38 (`132-credit/shots/w-mweb.png`): 132 over the capsule below 744, its own bar as 112's.
			isDoctorTillCreditPage(basePath) ||
			((isDoctorTillBusinessPage(basePath) ||
				isDoctorTillOfficePage(basePath) ||
				isDoctorTillProviderFormPage(basePath) ||
				isDoctorTillSeriesPage(basePath) ||
				isDoctorTillItemPage(basePath) ||
				isDoctorTillPayPage(basePath) ||
				isDoctorTillWebEcrStepPage(basePath)) &&
				!(standing?.tillReadOnly ?? false))
	);
	// 🔴 D-W61-A6 · U-81.2 (screen 97, `97-setup/shots/m-*.png`, `w-*-1440.png`): «Οδηγός πρώτης ρύθμισης» draws the steps' own
	// frame (the sign-up's: the mark, «Βοήθεια», «Αποθήκευση και έξοδος», the progress over «Πίσω · Επόμενο») at every
	// width — no bar of the doctor's, no capsule; the gate stays the doctor's.
	const bare = $derived(isDoctorTillSetupPage(basePath));
	// 🔴 D-W53-82 (U-186.2): «Ημερολόγιο» is the current tab on the calendar and on what it opens inside the tab.
	const calendarCurrent = $derived(isDoctorCalendarTab(basePath));
	// 🔴 D-W51-85: «Μηνύματα» is the current tab on the doctor's messages and under them.
	const messagesCurrent = $derived(isDoctorMessagesTab(basePath));
	// 🔴 D-W61-B5 (screen 96): «Ταμείο» is the current tab on its own page; it is a tab only with a licence of the till.
	// 🔴 D-W64-2E (screen 131): and on a document's page, which keeps the capsule (`131-doc/shots/w-mweb.png`); 🔴 D-W64-38
	// (screen 132): and on its «Πιστωτικό»; 🔴 D-W64-4C (screen 133): and on its «Επιστροφή σε εξέλιξη», which keeps the
	// capsule too (`133-refund/shots/w-mweb.png`); 🔴 D-W64-5A (screen 134): and on its «Διόρθωση», the capsule kept as 131's;
	// 🔴 D-W64-6A (screen 135): and on «Θέλουν προσοχή», the capsule kept (`135-attention/shots/m-attn.png`); 🔴 D-W64-86
	// (screen 137): and on «Αναφορές», the capsule kept (`137-reports/shots/w-mweb.png`); 🔴 D-W64-96 (screen 138): and on
	// «Εξαγωγή για τον λογιστή», the capsule kept (`138-export/shots/w-mweb.png`); 🔴 D-W64-A8 (screen 139): and on the list
	// for one person and its documents, the capsule kept (`139-person/shots/m-who-pt.png`).
	const tillCurrent = $derived(
		isDoctorTillTab(basePath) ||
			isDoctorTillSalePage(basePath) ||
			isDoctorTillDocumentPage(basePath) ||
			isDoctorTillCreditPage(basePath) ||
			isDoctorTillRefundPage(basePath) ||
			isDoctorTillFixPage(basePath) ||
			isDoctorTillPersonPage(basePath) ||
			isDoctorTillAttentionPage(basePath) ||
			isDoctorTillReportsPage(basePath) ||
			isDoctorTillExportPage(basePath)
	);
	const hasTill = $derived(standing?.hasTill ?? false);
	// 🔴 D-W51-73: «Μενού» stays the current tab on «Οι ασθενείς μου» and what is under it (it opens inside the tab).
	// 🔴 D-W52-22: and on «Το προφίλ μου» (screen 77), a row of the «Μενού» — never a tab of its own (U-186.2).
	const menuCurrent = $derived(isDoctorMenuTab(basePath));

	const doctorLinks = $derived<DoctorFrameLink[]>([
		{
			key: 'today',
			label: m.doctor_dashboard_today({}, options),
			href: href(doctorTodayPath),
			current: todayCurrent
		},
		{
			key: 'calendar',
			label: m.doctor_calendar_title({}, options),
			href: href(doctorCalendarPath),
			current: calendarCurrent
		},
		{
			key: 'till',
			label: m.doctor_dashboard_tabs_till({}, options),
			href: href(doctorTillPath),
			current: tillCurrent
		},
		{
			key: 'messages',
			label: m.tab_messages({}, options),
			href: href(doctorFramePaths.messages),
			current: messagesCurrent
		}
	]);
	// 🔴 D-W61-B5 · D-W61-02 (screen 96, `96-home/shots/w-ready-1440.png`, `95-entry/shots/w-only-1440.png`): «Ταμείο» after
	// «Ημερολόγιο» with a licence of the till (an ended one too, U-245.7); the till's licence alone, «Ταμείο» alone.
	// Rewrites «D-W61-1A: the till's licence alone has no tab in the bar until screen 96 brings «Ταμείο»».
	const links = $derived(
		tillOnly
			? doctorLinks.filter((link) => link.key === 'till')
			: doctorLinks.filter((link) => link.key !== 'till' || hasTill)
	);

	// 🔴 U-81.2 (below 744): the doctor's capsule — Σήμερα · Ημερολόγιο (D-W53-82) · Ταμείο (D-W61-B5, with a licence of
	// the till) · Μηνύματα · Μενού, the messages' count as the patient's tab. 🔴 D-W64-03 (U-323): «Ταμείο» wears the
	// cash register (filled when current, as «Ημερολόγιο»); the card is «πληρωμή με κάρτα» alone.
	const doctorTabs = $derived<BottomNavItem[]>([
		{
			key: 'today',
			label: m.doctor_dashboard_today({}, options),
			icon: 'bookmark',
			activeIcon: 'bookmark',
			href: href(doctorTodayPath),
			current: todayCurrent
		},
		{
			key: 'calendar',
			label: m.doctor_calendar_title({}, options),
			icon: 'calendar-outline',
			activeIcon: 'calendar',
			href: href(doctorCalendarPath),
			current: calendarCurrent
		},
		{
			key: 'till',
			label: m.doctor_dashboard_tabs_till({}, options),
			icon: 'till-register-outline',
			activeIcon: 'till-register',
			href: href(doctorTillPath),
			current: tillCurrent
		},
		{
			key: 'messages',
			label: m.tab_messages({}, options),
			icon: 'chatbubble-outline',
			activeIcon: 'chatbubble',
			href: href(doctorFramePaths.messages),
			current: messagesCurrent,
			...(hasUnread && inbox
				? {
						badge: inbox.label,
						badgeLabel: m.bottom_nav_unread({ count: inbox.count }, options)
					}
				: {})
		},
		{
			key: 'menu',
			label: m.doctor_dashboard_menu({}, options),
			icon: 'menu',
			activeIcon: 'menu',
			href: href(doctorMenuPath),
			current: menuCurrent
		}
	]);
	// 🔴 D-W61-B5 · D-W61-02: the till's licence alone, «Ταμείο · Μενού» (rewrites D-W61-1A's «Μενού» alone); «Ταμείο»
	// only with a licence of the till.
	const tabs = $derived(
		tillOnly
			? doctorTabs.filter((tab) => tab.key === 'till' || tab.key === 'menu')
			: doctorTabs.filter((tab) => tab.key !== 'till' || hasTill)
	);

	// 🔴 D-W61-2H: «Ρυθμίσεις ταμείου» with a licence of the till.
	const groups = $derived(
		buildDoctorMenuGroups(locale, 'menu', standing?.kind ?? 'doctor', standing?.hasTill ?? false)
	);
	const rowPaths: Record<Exclude<DoctorMenuRowId, 'sign-out'>, string> = {
		notifications: doctorFramePaths.notifications,
		profile: doctorProfilePath,
		patients: doctorPatientsPath,
		businesses: doctorPatientsBusinessesPath,
		reviews: doctorReviewsPath,
		articles: doctorArticlesPath,
		'practice-settings': doctorPracticeSettingsPath,
		'till-settings': doctorTillSettingsPath,
		account: doctorAccountPath,
		'account-settings': doctorFramePaths.accountSettings,
		help: doctorFramePaths.help,
		terms: doctorFramePaths.terms
	};
	const hrefOf = (row: DoctorMenuRowId) =>
		row === 'sign-out' ? href(doctorFramePaths.home) : href(rowPaths[row]);
	const toPatient = () => void standing?.switchTo('PATIENT');

	function patientMode(event: MouseEvent) {
		event.preventDefault();
		toPatient();
	}
</script>

{#snippet doctorNav()}
	<DoctorNav {links} {locale} {hasUnread} />
{/snippet}

<!-- 🔴 Wave 5.1 · screen 65 (D-W51-16, U-186.2; `64-switch/sw.js:872-877, 904-913`, `65-nav`): the doctor's own frame —
     the patient's draws none here. From 744 the bar: the mark · Σήμερα · Ημερολόγιο · Μηνύματα in the middle · «Λειτουργία
     ασθενή» (from 1128) and the ☰ with the initial. Below 744 no bar on top (U-81.2) and the capsule Σήμερα · Ημερολόγιο ·
     Μηνύματα · Μενού. 🔴 D-W53-82: «Ημερολόγιο» (screen 90) since 5.3. Never a tab «Προφίλ», never «Οι συγγενείς μου»;
     «Το προφίλ μου» (D-W52-22) and «Ρυθμίσεις ιατρείου» (D-W53-02) are rows of the ☰ and of the page «Μενού» only.
     🔴 D-W61-B5 (screen 96): «Ταμείο» after «Ημερολόγιο» in the bar and the capsule, with a licence of the till only.
     🔴 D-W61-1A (screen 95) · D-W61-B5: the till's licence alone — the mark to his home («Ταμείο»), «Ταμείο» alone in
     the bar, the capsule «Ταμείο · Μενού», the ☰ «Ειδοποιήσεις» and his three groups.
     🔴 U-215.3, D-W52-12 (`64-switch/sw.css:15-21`): on EVERY page the bar is the page's frame (`frame="page"`: 24 from
     the edges, 48 from 1128, 1920 at most), its tabs in the exact middle — every side column starts under the mark. -->
<div data-testid="doctor-frame" data-gate={gate} class="flex min-h-dvh flex-col bg-card">
	{#if !bare}
		<AppHeader showFrom="tablet" frame="page" nav={links.length > 0 ? doctorNav : undefined}>
			{#snippet brand()}
				<BrandLink href={homeHref} {locale} />
			{/snippet}
			{#snippet actions()}
				<!-- The patient's home, before the scripts have run; the switch in place (U-185.3: the transition). -->
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
				<a
					href={href(doctorFramePaths.home)}
					onclick={patientMode}
					data-testid="doctor-bar-patient-mode"
					class="hidden min-h-touch min-w-touch items-center rounded-full px-3.5 text-body-sm font-semibold whitespace-nowrap text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 laptop:inline-flex"
				>
					{m.doctor_mode_patient({}, options)}
				</a>
				<AccountMenu
					{groups}
					{locale}
					{initial}
					{hasUnread}
					{hasNewNotifications}
					{hrefOf}
					patientModeHref={href(doctorFramePaths.home)}
					onPatientMode={toPatient}
					onSignOut={() => void session?.signOut()}
				/>
			{/snippet}
		</AppHeader>
	{/if}

	<div class={['flex-1', !pushed && !bare && bottomNavReserveClasses.tablet]}>
		{#if gate === 'open'}
			{@render children()}
		{:else if gate === 'failed'}
			<div class="mx-auto w-full max-w-content px-gutter-sm pt-section">
				<InlineNotice
					variant="danger"
					message={m.doctor_dashboard_load_error({}, options)}
					actionLabel={m.doctor_dashboard_retry({}, options)}
					onAction={() => standing?.retry()}
					testId="doctor-frame-load-error"
				/>
			</div>
		{:else}
			<div
				data-testid="doctor-frame-loading"
				aria-busy="true"
				aria-label={m.doctor_dashboard_today({}, options)}
				class="mx-auto grid w-full max-w-content gap-4 px-gutter-sm pt-3 tablet:pt-section"
			>
				<Skeleton class="h-control-md w-1/3 rounded-md" />
				<Skeleton class="h-placeholder-lg w-full rounded-xl" />
			</div>
		{/if}
	</div>

	{#if !pushed && !bare}
		<BottomNav aria-label={m.doctor_dashboard_tabs({}, options)} items={tabs} hideFrom="tablet" />
	{/if}
</div>
