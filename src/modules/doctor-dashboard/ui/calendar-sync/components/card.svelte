<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { BrandGoogleCalendar } from '$shared/ui/icons/brand-google-calendar';
	import { BrandMicrosoftOutlook } from '$shared/ui/icons/brand-microsoft-outlook';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { Button } from '$shared/ui/primitives/button';
	import { Switch } from '$shared/ui/primitives/switch';
	import type {
		DoctorCalendarConnectionFacts,
		DoctorCalendarSyncProvider
	} from '$modules/doctor-dashboard/api/calendar-sync';
	import {
		doctorCalendarCardState,
		doctorCalendarName,
		doctorCalendarNames,
		doctorCalendarNote,
		doctorCalendarProductName,
		doctorCalendarStateLine
	} from '$modules/doctor-dashboard/lib/calendar-sync';
	import type { DoctorCalendarSync } from '../hooks';
	import type { DoctorCalendarSyncLinks } from '../types';

	let {
		locale,
		provider,
		connection,
		sync,
		links,
		now
	}: {
		locale: SupportedLocale;
		provider: DoctorCalendarSyncProvider;
		/** The provider's connection as the server keeps it, `null` none. */
		connection: DoctorCalendarConnectionFacts | null;
		sync: DoctorCalendarSync;
		links: DoctorCalendarSyncLinks;
		/** The instant the page reads «σήμερα» against. */
		now: number;
	} = $props();

	const options = $derived({ locale });
	const name = $derived(doctorCalendarProductName(provider));
	const testId = $derived(`doctor-calendar-sync-${provider}`);
	const lineId = useId(undefined, 'doctor-calendar-sync-line');
	const state = $derived(connection ? doctorCalendarCardState(connection) : null);
	const note = $derived(connection ? doctorCalendarNote(connection, locale) : null);
	const busy = $derived(sync.pressing !== null);
	const pressed = (kind: string) =>
		sync.pressing?.provider === provider && sync.pressing.kind === kind;
	// The two rows of a connection: the calendars read and the one written to, each with its page (D-W53-100.4).
	const rows = $derived(
		connection
			? [
					{
						page: 'read' as const,
						label: m.doctor_calendar_sync_read({}, options),
						value: doctorCalendarNames(connection.readCalendars, locale)
					},
					{
						page: 'write' as const,
						label: m.doctor_calendar_sync_write({}, options),
						value: connection.writeCalendar
							? doctorCalendarName(connection.writeCalendar, locale)
							: m.doctor_calendar_sync_unset({}, options)
					}
				]
			: []
	);
</script>

{#snippet noteAction()}
	{#if note?.kind === 'stopped'}
		<Button
			tone="contrast"
			bordered={false}
			hover={false}
			label={m.doctor_calendar_sync_reconnect({}, options)}
			loading={pressed('connect')}
			disabled={busy && !pressed('connect')}
			onclick={() => sync.connect(provider)}
			data-testid={`${testId}-reconnect`}
		/>
	{:else}
		<Button
			tone="outline"
			hover={false}
			label={m.doctor_calendar_sync_write({}, options)}
			href={links.choice({ provider, page: 'write' })}
			data-testid={`${testId}-pick-write`}
		/>
	{/if}
{/snippet}

{#snippet tile()}
	<!-- `sw.css` `.w-ckic`: the 44 tile, the 12 corner, the chip's grey; Google's own colours, Outlook's one blue (the
	     prototype's, the theme's `primary-text`: no hex, U-128). -->
	<span
		aria-hidden="true"
		data-slot="doctor-calendar-sync-tile"
		class="grid size-provider-tile shrink-0 place-items-center rounded-md bg-chip"
	>
		{#if provider === 'google'}
			<BrandGoogleCalendar class="icon-xl" />
		{:else}
			<BrandMicrosoftOutlook class="icon-xl text-primary-text" />
		{/if}
	</span>
{/snippet}

<!-- 🔴 Wave 5.3 · screen 92 (U-238.1, D-W53-100.4 / 100.5; `64-switch/sw.js:784-793` `ckCard`, `sw.css` `.w-ckcard`,
     `92-calsync/shots/m-none.png`, `m-google.png`, `m-paused.png`, `m-error.png`, `m-both.png`, `w-google-1440.png`): ONE
     provider's card, framed in the 16 corner. Without a connection: its tile, its name 16/600 and «Με τον λογαριασμό σας
     …», «Σύνδεση» on the right. Connected: the tile, the name over the account as the SERVER hides it (U-169), the switch on
     the right in the page's ink (held while the grant ended); the state's line (the green dot while it syncs); the ONE note
     of its codes (D-W53-100.5); «Ποια ημερολόγια ελέγχουμε» and «Πού γράφουμε τα ραντεβού» as rows to their pages (U-102);
     «Συγχρονισμός τώρα» (only while it syncs) and «Αποσύνδεση». No colour under the pointer (U-100); every word of the
     provider a text node (U-65.6). -->
{#if !connection}
	<div
		data-testid={testId}
		data-state="none"
		class="flex flex-row items-center gap-3.5 rounded-lg border border-line-2 p-4"
	>
		{@render tile()}
		<span class="grid min-w-0 flex-1 gap-0.5">
			<span class="text-body-lg font-semibold text-foreground">{name}</span>
			<span class="text-body-md text-muted-foreground">
				{provider === 'google'
					? m.doctor_calendar_sync_account_google({}, options)
					: m.doctor_calendar_sync_account_microsoft({}, options)}
			</span>
		</span>
		<Button
			tone="contrast"
			bordered={false}
			hover={false}
			label={m.doctor_calendar_sync_connect({}, options)}
			loading={pressed('connect')}
			disabled={busy && !pressed('connect')}
			onclick={() => sync.connect(provider)}
			data-testid={`${testId}-connect`}
			class="shrink-0"
		/>
	</div>
{:else}
	<div data-testid={testId} data-state={state} class="rounded-lg border border-line-2 p-4">
		<div class="flex flex-row items-center gap-3.5">
			{@render tile()}
			<span class="grid min-w-0 flex-1 gap-0.5">
				<span class="text-body-lg font-semibold text-foreground">{name}</span>
				{#if connection.account}
					<span
						data-testid={`${testId}-account`}
						class="truncate text-body-md text-muted-foreground">{connection.account}</span
					>
				{/if}
			</span>
			<Switch
				bind:checked={() => state === 'on', () => {}}
				disabled={state === 'stopped' || busy}
				size="lg"
				tone="contrast"
				showCheck={false}
				hover={false}
				aria-label={m.doctor_calendar_sync_switch_label({ name }, options)}
				aria-describedby={lineId}
				onCheckedChange={() => sync.switchSync(provider)}
				data-testid={`${testId}-switch`}
				class="shrink-0"
			/>
		</div>
		<p
			id={lineId}
			data-testid={`${testId}-line`}
			class="mt-2.5 flex flex-row items-baseline gap-2 text-body-md text-muted-foreground"
		>
			{#if state === 'on'}
				<span
					aria-hidden="true"
					data-slot="doctor-calendar-sync-dot"
					class="size-2 shrink-0 self-center rounded-full bg-success-text"
				></span>
			{/if}
			<span>{doctorCalendarStateLine(connection, now, locale)}</span>
		</p>
		{#if note}
			<NoticeCard
				tone="warm"
				title={note.title}
				lines={[note.text]}
				action={note.kind === 'struggling' ? undefined : noteAction}
				testId={`${testId}-note`}
				class="mt-3"
			/>
		{/if}
		<ul data-testid={`${testId}-rows`} class="mt-2 flex flex-col">
			{#each rows as row (row.page)}
				<li data-testid={`${testId}-${row.page}`}>
					<!-- The page's own address, already resolved in the page's language (a module knows no route). -->
					<!-- eslint-disable svelte/no-navigation-without-resolve -->
					<a
						href={links.choice({ provider, page: row.page })}
						class="flex min-h-row w-full flex-row items-center gap-3.5 py-2 text-start transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
					>
						<span class="flex min-w-0 flex-1 flex-col">
							<span class="text-body-lg text-foreground">{row.label}</span>
							<span
								data-slot="doctor-calendar-sync-row-value"
								class="text-body-sm wrap-anywhere text-muted-foreground">{row.value}</span
							>
						</span>
						<Ionicon name="chevron-forward" class="icon-md shrink-0 text-muted-foreground" />
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				</li>
			{/each}
		</ul>
		<div class="mt-2 flex flex-row flex-wrap items-center justify-between gap-3">
			<Button
				tone="outline"
				hover={false}
				label={m.doctor_calendar_sync_sync_now({}, options)}
				loading={pressed('sync')}
				disabled={state !== 'on' || (busy && !pressed('sync'))}
				onclick={() => sync.syncNow(provider)}
				data-testid={`${testId}-sync`}
			/>
			<button
				type="button"
				data-testid={`${testId}-disconnect`}
				disabled={busy}
				onclick={() => sync.askDisconnect(provider)}
				class="inline-flex min-h-touch min-w-touch items-center text-body-md font-semibold text-accent transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70 disabled:opacity-50"
			>
				{m.doctor_calendar_sync_disconnect({}, options)}
			</button>
		</div>
	</div>
{/if}
