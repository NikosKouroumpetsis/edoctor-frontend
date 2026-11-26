<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { doctorCalendarWhatCalendar } from '$modules/doctor-dashboard/lib/calendar-sync';
	import type { DoctorCalendarSyncOutcome } from '$modules/doctor-dashboard/lib/paths';
	import { useDoctorCalendarSync } from '../hooks';
	import type { DoctorCalendarSyncLinks } from '../types';
	import DisconnectDialog from './disconnect-dialog.svelte';
	import Hub from './hub.svelte';
	import WhatDialog from './what-dialog.svelte';

	let {
		locale,
		links,
		outcome,
		leave
	}: {
		locale: SupportedLocale;
		links: DoctorCalendarSyncLinks;
		outcome: DoctorCalendarSyncOutcome | null;
		leave?: (url: string) => void;
	} = $props();

	const options = $derived({ locale });
	const sync = useDoctorCalendarSync({
		locale: () => locale,
		hubHref: () => links.hub,
		// The whole page leaves for the provider (the `auth/api/provider` way, no script of theirs on our pages).
		leave: (url) => (leave ? leave(url) : window.location.assign(url))
	});
	const WAIT_ROWS = [0, 1];
</script>

<!-- 🔴 Wave 5.3 · screen 92: the hub ALWAYS drawn from the server's read (never empty, D-W53-42) — its wait, its failure
     with «Δοκιμάστε ξανά», or the cards; the windows of «Αποσύνδεση» and «Τι ακριβώς» over it. -->
{#if sync.state === 'failed'}
	<section
		data-testid="doctor-calendar-sync-closed"
		class="px-gutter-sm pt-3 pb-pane-inset-lg tablet:pt-section split:p-0"
	>
		<div class="mx-auto w-full max-w-form split:max-w-none">
			<IconButton
				icon="chevron-back"
				appearance="tint"
				surface="soft"
				size="sm"
				iconSize="md"
				aria-label={m.doctor_my_profile_back({}, options)}
				href={links.settings}
				class="mb-2 split:hidden"
			/>
			<h2 class="sr-only">{m.doctor_practice_settings_calendar_sync({}, options)}</h2>
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => sync.retry()}
				testId="doctor-calendar-sync-error"
				actionTestId="doctor-calendar-sync-retry"
			/>
		</div>
	</section>
{:else if sync.state !== 'ready' || !sync.connections}
	<section
		data-testid="doctor-calendar-sync-wait"
		aria-busy="true"
		aria-label={m.doctor_practice_settings_calendar_sync({}, options)}
		class="px-gutter-sm pt-3 pb-pane-inset-lg tablet:pt-section split:p-0"
	>
		<div class="mx-auto grid w-full max-w-form gap-3 split:max-w-none">
			<Skeleton class="h-control-md w-2/3 rounded-md" />
			<Skeleton class="h-control-lg w-full rounded-md" />
			{#each WAIT_ROWS as row (row)}
				<div aria-hidden="true"><Skeleton class="h-row-lg w-full rounded-lg" /></div>
			{/each}
		</div>
	</section>
{:else}
	<Hub {locale} {sync} connections={sync.connections} {links} {outcome} />
	<DisconnectDialog {locale} {sync} />
	<WhatDialog {locale} {sync} calendar={doctorCalendarWhatCalendar(sync.connections)} />
{/if}
