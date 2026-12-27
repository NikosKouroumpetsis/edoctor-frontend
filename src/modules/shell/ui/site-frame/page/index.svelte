<script lang="ts">
	import { onMount, untrack, type Snippet } from 'svelte';
	import type { Pathname } from '$app/types';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { m } from '$paraglide/messages.js';
	import { deLocalizeHref, locales, localizeHref } from '$paraglide/runtime';
	import { getSupportEmail } from '$shared/config/support';
	import { followPageLocale } from '$shared/preferences/i18n/document-locale';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { getPageLocale } from '$shared/preferences/i18n/page-locale';
	import { theme } from '$shared/preferences/theme';
	import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
	import { getInboxBadgeOptional } from '$shared/state/inbox-badge';
	import { getNotificationBadgeOptional } from '$shared/state/notification-badge';
	import { SearchDock, setSearchDock } from '$shared/state/search-dock';
	import { getSessionOptional } from '$shared/state/session';
	import { ConsentDecision, setConsentDecision } from '$shared/state/consent';
	import { setSiteDialogs, SiteDialogs } from '$shared/state/site-dialogs';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import AppShell from '$shared/ui/organisms/app-shell';
	import { AppHeader } from '$shared/ui/organisms/app-header';
	import { BottomNav } from '$shared/ui/organisms/bottom-nav';
	import { SiteFooter } from '$shared/ui/organisms/site-footer';
	import { setToasts, Toaster, ToastState } from '$shared/ui/molecules/toast';
	import ConsentPrompt from '$modules/shell/ui/consent-prompt';
	import AccountMenu from '../components/account-menu.svelte';
	import BrandLink from '../components/brand-link.svelte';
	import CompactSearch from '../components/compact-search.svelte';
	import DoctorModeLink from '../components/doctor-mode-link.svelte';
	import PrimaryNav from '../components/primary-nav.svelte';
	import SettingsDialog from '../components/settings-dialog.svelte';
	import SocialLinks from '../components/social-links.svelte';
	import StaffPlace from '../components/staff-place.svelte';
	import {
		buildAccountEntries,
		buildBottomNavItems,
		buildFooterColumns,
		buildLanguageOptions,
		buildLegalLinks,
		buildStaffAccountEntries,
		buildStaffBottomNavItems,
		frameHeaderOf,
		hidesFooterOnPhone,
		showsBottomNav,
		showsSiteFooter,
		staffPlaceOf
	} from '../lib/frame';

	let {
		children,
		popularSearches
	}: {
		children: Snippet;
		/** The footer's popular searches (the search module's links, composed by the route layout). */
		popularSearches?: Snippet;
	} = $props();

	// The session lives on the layout's auth host (U-80.1); without it (a test of the frame alone) a guest.
	const session = getSessionOptional();
	const currentLocale = $derived(getPageLocale(page.url));
	// 🔴 D-W45-57 β: a change of language without a reload — `<html lang>` follows the page's language (the ONE place).
	$effect(() => followPageLocale(currentLocale));
	const messageOptions = $derived({ locale: currentLocale });
	const basePath = $derived(deLocalizeHref(page.url.pathname));
	// Wave 7.1 · screen 140: a page of a patient's account, opened by a member of the eDoctor team, is not drawn; the frame
	// says why inside the site's own bar and footer, as it does for an error page (U-61.1).
	const isStaff = $derived(session?.isStaff ?? false);
	const staffPlace = $derived(isStaff && page.status < 400 ? staffPlaceOf(basePath) : null);
	const frameStatus = $derived(staffPlace ? 403 : page.status);
	// P-W3 §3.1: the whole bar, only the mark (the booking) or none (the sign-up draws its own).
	const headerKind = $derived(frameHeaderOf(basePath, frameStatus));

	// The page's search and the top bar meet here, one per page tree (context, SSR-safe).
	const dock = setSearchDock(new SearchDock());

	const localizedHref = (path: string) =>
		resolve(localizeHref(path, { locale: currentLocale }) as Pathname);
	// MINOR-5 (r1): the page's own address in a language when it gives one (the results keep their search), else
	// the same path.
	const samePageIn = (locale: SupportedLocale) =>
		resolve((dock.languageHref?.(locale) ?? localizeHref(basePath, { locale })) as Pathname);

	const languageOptions = $derived(buildLanguageOptions(currentLocale, samePageIn));
	// The frame's windows and the toast, one per page tree (context, SSR-safe): a page asks, the frame draws.
	const dialogs = setSiteDialogs(new SiteDialogs());
	// Wave 4.5 · screen 62: the ONE tracking decision of the tree — the cookie card's and the page «Εργαλεία τρίτων»'s.
	setConsentDecision(new ConsentDecision());
	const toasts = setToasts(new ToastState());
	const isMember = $derived(session?.isMember ?? false);
	// 🔴 R-2: a sign-out the server did not carry out: the member is still signed in here, and must know it.
	let signOutFailures = untrack(() => session?.signOutFailures ?? 0);
	$effect(() => {
		const failures = session?.signOutFailures ?? 0;
		if (failures === signOutFailures) return;
		signOutFailures = failures;
		untrack(() =>
			toasts.show({ tone: 'danger', message: m.auth_sign_out_failed({}, messageOptions) })
		);
	});
	const initial = $derived(
		(session?.member ?? session?.staff)?.firstName?.trim().slice(0, 1).toUpperCase() ?? null
	);
	// 🔴 U-84 Π5: the messages module's one read; the frame only draws it. A guest's is always none.
	const inbox = getInboxBadgeOptional();
	const hasUnread = $derived(isMember && (inbox?.hasUnread ?? false));
	// 🔴 D-W45-17 · D-W45-49 (screen 63): the notifications module's one read of «something is new», beside the
	// messages' — the frame only draws it, on the menu's row and on the pill's dot. A guest's is always none.
	const notifications = getNotificationBadgeOptional();
	const hasNewNotifications = $derived(isMember && (notifications?.hasNew ?? false));
	// 🔴 Wave 5.1 · screen 64 (D-W51-10): the doctor-dashboard module's one read of the account's doctor standing — the
	// frame only draws it: «Λειτουργία γιατρού» in the bar (from 1128) and the ☰ (744–1127), «Η αίτησή σας ελέγχεται».
	const doctor = getDoctorStandingOptional();
	const accountEntries = $derived(
		isStaff
			? buildStaffAccountEntries(messageOptions, localizedHref)
			: buildAccountEntries(
					messageOptions,
					localizedHref,
					isMember,
					hasUnread,
					hasNewNotifications,
					doctor?.kind ?? 'none'
				)
	);
	const enterDoctorMode = () => void doctor?.switchTo('DOCTOR');
	// A switch the server did not keep: the person stays where they are, and is told (the sign-out's way, R-2).
	let switchFailures = untrack(() => doctor?.switchFailures ?? 0);
	$effect(() => {
		const failures = doctor?.switchFailures ?? 0;
		if (failures === switchFailures) return;
		switchFailures = failures;
		untrack(() =>
			toasts.show({ tone: 'danger', message: m.doctor_mode_failed({}, messageOptions) })
		);
	});
	const capsuleBadge = $derived(
		hasUnread && inbox
			? {
					badge: inbox.label,
					label: m.bottom_nav_unread({ count: inbox.count }, messageOptions)
				}
			: null
	);

	// The theme follows the system live while its preference is `system` (the toggle now lives in the settings).
	onMount(() => theme.init());
</script>

<!-- The eDoctor frame of every page (U-19): apple.com's bar from 744 (none on the phone, U-16.3), the glass capsule
     below 744, Airbnb's footer, the settings (language, theme) and the consent card. -->
<AppShell>
	{#snippet header()}
		{#if headerKind === 'brand'}
			<!-- Record §3.4: from 744 the booking's bar is the mark alone over a thin line (always drawn). -->
			<AppHeader showFrom="tablet" class="border-border">
				{#snippet brand()}
					<BrandLink href={localizedHref('/')} {messageOptions} />
				{/snippet}
			</AppHeader>
		{:else if headerKind === 'logo'}
			<!-- 🔴 D-W51-72: the cancel link's page — the mark alone over a thin line at every width, no menu of an account. -->
			<AppHeader showFrom="none" class="border-border">
				{#snippet brand()}
					<BrandLink href={localizedHref('/')} {messageOptions} />
				{/snippet}
			</AppHeader>
		{:else if headerKind === 'site'}
			{@render siteHeader()}
		{/if}
	{/snippet}

	{#if staffPlace}
		<StaffPlace
			place={staffPlace}
			entries={accountEntries}
			{messageOptions}
			onSignOut={() => session?.signOut()}
		/>
	{:else}
		{@render children()}
	{/if}

	{#snippet footer()}
		<!-- §7.2: the results end with their own thin legal line, no footer. -->
		{#if showsSiteFooter(basePath, frameStatus)}
			{#if hidesFooterOnPhone(basePath)}
				<!-- U-81.1, Ε2: the application's own pages below 744 end without it. -->
				<div data-testid="footer-from-tablet" class="hidden tablet:block">
					{@render siteFooter()}
				</div>
			{:else}
				{@render siteFooter()}
			{/if}
		{/if}
	{/snippet}

	{#snippet bottomNav()}
		{#if showsBottomNav(basePath, frameStatus)}
			<BottomNav
				aria-label={m.bottom_navigation({}, messageOptions)}
				items={isStaff
					? buildStaffBottomNavItems(messageOptions, localizedHref, basePath)
					: buildBottomNavItems(messageOptions, localizedHref, basePath, capsuleBadge)}
				hideFrom="tablet"
			/>
		{/if}
	{/snippet}
</AppShell>

<!-- 🔴 U-215.3, D-W52-12 (`50-appointments/appts.css:198-209`): on a page that stands on a `SplitView` the bar takes
     the page's frame from 950 (`frame="split-page"`, CSS alone), so the mark is over the side column; elsewhere the 1024. -->
{#snippet siteHeader()}
	<AppHeader showFrom="tablet" frame="split-page" compactOn={dock.pillShown}>
		{#snippet brand()}
			<BrandLink href={localizedHref('/')} {messageOptions} />
		{/snippet}
		{#snippet nav()}
			<PrimaryNav href={localizedHref} {messageOptions} />
		{/snippet}
		{#snippet compact()}
			<CompactSearch {dock} {messageOptions} />
		{/snippet}
		{#snippet actions()}
			<DoctorModeLink
				href={localizedHref}
				{messageOptions}
				onDoctorMode={doctor?.canEnterDoctorMode ? enterDoctorMode : undefined}
			/>
			<AccountMenu
				entries={accountEntries}
				{messageOptions}
				{initial}
				{hasUnread}
				{hasNewNotifications}
				onSettings={() => dialogs.openSettings()}
				onSignIn={session ? () => session.requireSignIn() : undefined}
				onSignOut={() => session?.signOut()}
				onDoctorMode={enterDoctorMode}
			/>
		{/snippet}
	</AppHeader>
{/snippet}

{#snippet siteFooter()}
	<SiteFooter
		columns={buildFooterColumns(messageOptions, localizedHref, getSupportEmail())}
		popular={popularSearches}
		legalNote={m.footer_rights({}, messageOptions)}
		legalLinks={buildLegalLinks(messageOptions, localizedHref)}
		reserveBottomNav={showsBottomNav(basePath, frameStatus) ? 'tablet' : false}
		reservePageBar={showsBottomNav(basePath, frameStatus) ? false : 'tablet'}
	>
		{#snippet actions()}
			<button
				type="button"
				data-testid="footer-language"
				onclick={() => dialogs.openSettings()}
				class="inline-flex min-h-touch min-w-touch flex-row items-center gap-2.5 rounded-sm text-body-sm font-semibold text-foreground outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
			>
				<Ionicon name="globe-outline" class="icon-md" />
				{m.footer_language_current({}, messageOptions)}
			</button>
			<SocialLinks />
		{/snippet}
	</SiteFooter>
{/snippet}

<SettingsDialog bind:open={dialogs.settingsOpen} {languageOptions} {messageOptions} />
<ConsentPrompt />
<Toaster {toasts} />

<!-- Every language version of this page, for crawlers (hidden from people and assistive tech). -->
<div style="display:none">
	{#each locales as locale (locale)}
		<a href={samePageIn(locale)} aria-hidden="true" tabindex="-1">{locale}</a>
	{/each}
</div>
