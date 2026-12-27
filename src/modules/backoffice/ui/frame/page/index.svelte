<script lang="ts">
	import type { Pathname } from '$app/types';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { m } from '$paraglide/messages.js';
	import { deLocalizeHref, localizeHref } from '$paraglide/runtime';
	import { getPageLocale } from '$shared/preferences/i18n/page-locale';
	import { getSessionOptional } from '$shared/state/session';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { AppHeader } from '$shared/ui/organisms/app-header';
	import {
		BottomNav,
		bottomNavReserveClasses,
		type BottomNavItem
	} from '$shared/ui/organisms/bottom-nav';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import {
		buildBackofficeMenuGroups,
		type BackofficeMenuRowId
	} from '$modules/backoffice/lib/menu';
	import {
		backofficePaths,
		isBackofficeDoctorsTab,
		isBackofficeMenuTab,
		isBackofficePushedPage
	} from '$modules/backoffice/lib/paths';
	import { staffRoleName } from '$modules/backoffice/lib/team';
	import IdleGuard from '$modules/backoffice/ui/idle';
	import AccountMenu from '../components/account-menu.svelte';
	import BrandLink from '../components/brand-link.svelte';
	import Nav from '../components/nav.svelte';
	import { useGate } from '../hooks';
	import type { BackofficeFrameLink, BackofficeFrameProps } from '../types';

	let { children, onRefused }: BackofficeFrameProps = $props();

	const locale = $derived(getPageLocale(page.url));
	const options = $derived({ locale });
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);
	const basePath = $derived(deLocalizeHref(page.url.pathname).replace(/\/+$/u, '') || '/');

	const session = getSessionOptional();
	const staff = $derived(session?.staff ?? null);
	const guard = useGate({ session, locale: () => locale, onRefused: () => onRefused() });

	const homeCurrent = $derived(basePath === backofficePaths.home);
	const doctorsCurrent = $derived(isBackofficeDoctorsTab(basePath));
	const links = $derived<BackofficeFrameLink[]>([
		{
			key: 'home',
			label: m.backoffice_frame_home({}, options),
			href: href(backofficePaths.home),
			current: homeCurrent
		},
		{
			key: 'doctors',
			label: m.backoffice_frame_doctors({}, options),
			href: href(backofficePaths.doctors),
			current: doctorsCurrent
		}
	]);
	const tabs = $derived<BottomNavItem[]>([
		{
			key: 'home',
			label: m.backoffice_frame_home({}, options),
			icon: 'home-outline',
			activeIcon: 'home',
			href: href(backofficePaths.home),
			current: homeCurrent
		},
		{
			key: 'doctors',
			label: m.backoffice_frame_doctors({}, options),
			icon: 'stethoscope',
			href: href(backofficePaths.doctors),
			current: doctorsCurrent
		},
		{
			key: 'menu',
			label: m.backoffice_frame_menu({}, options),
			icon: 'menu',
			href: href(backofficePaths.menu),
			current: isBackofficeMenuTab(basePath)
		}
	]);
	const pushed = $derived(isBackofficePushedPage(basePath));

	const name = $derived(
		[staff?.firstName, staff?.lastName]
			.map((part) => part?.trim())
			.filter(Boolean)
			.join(' ') || null
	);
	const rowHref = (row: Exclude<BackofficeMenuRowId, 'sign-out'>) => href(backofficePaths[row]);
	const signOut = () => void session?.signOut();
</script>

<svelte:head>
	{#if guard.gate !== 'open'}
		<title>{m.brand_name({}, options)}</title>
		<meta name="robots" content="noindex, nofollow" />
	{/if}
</svelte:head>

{#snippet nav()}
	<Nav {links} {locale} />
{/snippet}

<!-- Wave 7.1 · screen 141 (`shots/{d,t,w,m}-home.png`, `d-menu.png`): the frame of the eDoctor team — the site's draws none
     here. From 744 the bar on the page's own frame (U-215: 1920 at most, in the middle): the mark with «Ομάδα», «Αρχική ·
     Γιατροί» in the middle, the ☰ with the initial. Below 744 no bar, and the capsule «Αρχική · Γιατροί · Μενού» on the
     sections themselves. Until the answer says «ομάδα» the page has no bar and no word of what it is; the whole page belongs
     to one member, so another one starts with fresh pages. -->
{#if guard.gate === 'open'}
	<IdleGuard
		{locale}
		onOver={() => void guard.endIdle()}
		onMove={guard.moved}
		onSignOut={signOut}
	/>
	<div data-testid="backoffice-frame" class="flex min-h-dvh flex-col bg-card">
		<AppHeader showFrom="tablet" frame="page" {nav}>
			{#snippet brand()}
				<BrandLink href={href(backofficePaths.home)} {locale} />
			{/snippet}
			{#snippet actions()}
				<AccountMenu
					groups={buildBackofficeMenuGroups(staff?.role, locale)}
					{locale}
					{name}
					role={staffRoleName(staff?.role ?? null, locale)}
					hrefOf={rowHref}
					onSignOut={signOut}
				/>
			{/snippet}
		</AppHeader>
		<div class={['flex-1', !pushed && bottomNavReserveClasses.tablet]}>
			{#key staff?.tenantUserId}
				{@render children()}
			{/key}
		</div>
		{#if !pushed}
			<BottomNav aria-label={m.backoffice_frame_tabs({}, options)} items={tabs} hideFrom="tablet" />
		{/if}
	</div>
{:else}
	<div data-testid="frame-closed" data-gate={guard.gate} class="min-h-dvh bg-card">
		{#if guard.gate === 'failed'}
			<div class="mx-auto w-full max-w-content px-gutter-sm pt-section">
				<InlineNotice
					variant="danger"
					message={m.backoffice_frame_failed({}, options)}
					actionLabel={m.backoffice_frame_retry({}, options)}
					onAction={() => void session?.retryRead()}
					testId="frame-load-error"
				/>
			</div>
		{:else if guard.gate === 'waiting'}
			<div
				data-testid="frame-loading"
				role="status"
				aria-busy="true"
				aria-label={m.backoffice_frame_loading({}, options)}
				class="mx-auto grid w-full max-w-content gap-4 px-gutter-sm pt-3 tablet:pt-section"
			>
				<Skeleton class="h-control-md w-1/3 rounded-md" />
				<Skeleton class="h-placeholder-lg w-full rounded-xl" />
			</div>
		{/if}
	</div>
{/if}
