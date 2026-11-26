<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { InlineLinkText } from '$shared/ui/primitives/inline-link-text';
	import type { DoctorCalendarStateFacts } from '$modules/doctor-dashboard/api/calendar-sync';
	import { doctorCalendarBanner } from '$modules/doctor-dashboard/lib/calendar-sync';
	import {
		DOCTOR_CALENDAR_SYNC_PROVIDERS,
		type DoctorCalendarSyncOutcome
	} from '$modules/doctor-dashboard/lib/paths';
	import type { DoctorCalendarSync } from '../hooks';
	import type { DoctorCalendarSyncLinks } from '../types';
	import Card from './card.svelte';

	let {
		locale,
		sync,
		connections,
		links,
		outcome
	}: {
		locale: SupportedLocale;
		sync: DoctorCalendarSync;
		/** The doctor's connections as the server keeps them now. */
		connections: DoctorCalendarStateFacts;
		links: DoctorCalendarSyncLinks;
		/** The return from the provider's consent page, `null` none. */
		outcome: DoctorCalendarSyncOutcome | null;
	} = $props();

	const options = $derived({ locale });
	const titleId = useId(undefined, 'doctor-calendar-sync-title');
	// The latest word wins: a «Σύνδεση» the server would not start, else the return the page opened with.
	const banner = $derived.by(() => {
		const said = sync.refusedStart ?? outcome;
		return said ? doctorCalendarBanner(said, locale) : null;
	});
	const anyConnected = $derived(connections.google !== null || connections.microsoft !== null);
	// «σήμερα» against the instant the state was last read (a read again after midnight says «χθες»).
	const now = $derived.by(() => {
		void connections;
		return Date.now();
	});
</script>

<!-- 🔴 Wave 5.3 · screen 92 «Σύνδεση ημερολογίου» (U-238.1, D-W53-100; `64-switch/sw.js:806-814` `ckHub`,
     `92-calsync/shots/m-none.png`, `m-done.png`, `m-denied.png`, `w-none-1440.png`, `w-google-1440.png`, `w-768.png`): below
     950 a page of its own with «‹» to «Ρυθμίσεις ιατρείου» and the capsule; from 950 the right column, no «‹» (U-217). The
     title and its line; the message of a return from the provider (our words for its closed code, D-W53-100.3); a card
     for Google Calendar and one for Microsoft Outlook (both may be connected, D-W53-97.5); at the end what we write in the
     doctor's calendar with «Τι ακριβώς» (D-33) once one is connected, else that no connection is needed. -->
<section
	aria-labelledby={titleId}
	data-testid="doctor-calendar-sync"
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
			data-testid="doctor-calendar-sync-back"
			class="mb-2 split:hidden"
		/>
		<h2
			id={titleId}
			class="flex min-h-touch items-center text-heading-lg font-semibold text-foreground split:min-h-0 split:text-heading-md"
		>
			{m.doctor_practice_settings_calendar_sync({}, options)}
		</h2>
		<p data-testid="doctor-calendar-sync-lead" class="text-body-md text-muted-foreground">
			{m.doctor_calendar_sync_lead({}, options)}
		</p>
		{#if banner}
			<NoticeCard
				tone={banner.tone}
				icon={banner.tone === 'done' ? 'checkmark-circle-outline' : 'alert-circle-outline'}
				title={banner.title}
				lines={[banner.text]}
				role="status"
				testId="doctor-calendar-sync-banner"
				class="mt-3"
			/>
		{/if}
		<div data-testid="doctor-calendar-sync-cards" class="mt-4 grid gap-3">
			{#each DOCTOR_CALENDAR_SYNC_PROVIDERS as provider (provider)}
				<Card {locale} {provider} connection={connections[provider]} {sync} {links} {now} />
			{/each}
		</div>
		{#if anyConnected}
			<InlineLinkText
				text={m.doctor_calendar_sync_foot_what({}, options)}
				linkLabel={m.doctor_calendar_sync_what_link({}, options)}
				onLinkPress={() => sync.openWhat()}
				linkTestId="doctor-calendar-sync-what-link"
				data-testid="doctor-calendar-sync-foot"
				class="mt-4 border-t border-line pt-4"
			/>
		{:else}
			<p
				data-testid="doctor-calendar-sync-foot"
				class="mt-4 border-t border-line pt-4 text-body-sm text-muted-foreground"
			>
				{m.doctor_calendar_sync_foot_none({}, options)}
			</p>
		{/if}
	</div>
</section>
