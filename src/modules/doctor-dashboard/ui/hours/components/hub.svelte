<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { HouseCross } from '$shared/ui/icons/house-cross';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { Button } from '$shared/ui/primitives/button';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { InlineLinkText } from '$shared/ui/primitives/inline-link-text';
	import { SwitchCard } from '$shared/ui/molecules/switch-card';
	import { DOCTOR_WEEKDAYS } from '$modules/doctor-dashboard/api/availability';
	import { DOCTOR_SLOT_STEP_DEFAULT } from '$modules/doctor-dashboard/config';
	import {
		doctorPeriodText,
		doctorRangesText,
		doctorStepText,
		doctorWeekdayName
	} from '$modules/doctor-dashboard/lib/hours';
	import { doctorOfficeTitle } from '$modules/doctor-dashboard/lib/offices';
	import type { DoctorHours } from '../hooks';
	import type { DoctorHoursLinks } from '../types';
	import OfficeDialog from './office-dialog.svelte';

	let {
		locale,
		hours,
		links,
		onPick
	}: {
		locale: SupportedLocale;
		hours: DoctorHours;
		links: DoctorHoursLinks;
		onPick: (officeId: string) => void;
	} = $props();

	const options = $derived({ locale });
	const titleId = useId(undefined, 'doctor-hours-title');
	const office = $derived(hours.office);
	const officeId = $derived(office?.id ?? '');
	const week = $derived(hours.schedule?.week ?? null);
	let picking = $state(false);
	const headClass = 'mt-6 mb-1 text-body-md font-semibold text-muted-foreground';
	const rowClass =
		'flex min-h-row w-full flex-row items-center gap-3.5 py-1 text-start transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70';
</script>

{#snippet go()}
	<Ionicon name="chevron-forward" class="icon-md shrink-0 text-muted-foreground" />
{/snippet}

<!-- 🔴 Wave 5.3 · screen 89 «Ώρες διαθεσιμότητας» (U-235, D-W53-67 / 68; `64-switch/sw.js` `hrHub`, `89-hours/shots/m-hub.png`,
     `m-hub-end.png`, `m-one.png`, `m-empty.png`, `m-nophone.png`, `w-hub-1440.png`): below 950 a page of its own with «‹»
     to «Ρυθμίσεις ιατρείου» and the capsule; from 950 the right column, no «‹» (U-217). The title and its line; with two
     offices or more the box «Ιατρείο» (its window changes the office); «Δέχεστε ραντεβού online εδώ» — off and held
     without a phone (with the way to 87) or without hours; «Εβδομάδα» seven rows; «Αλλαγές σε ημερομηνίες» (the server's
     own, D-W53-70.6, and the vacations) with «Μία ημέρα» and «Διακοπές»; «Ραντεβού» (the step, the period); the end's line.
     Every row a link to its page (U-102); no colour under the pointer (U-100); every word a text node (U-65.6). -->
<section
	aria-labelledby={titleId}
	data-testid="doctor-hours"
	data-office={officeId || undefined}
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
			data-testid="doctor-hours-back"
			class="mb-2 split:hidden"
		/>
		<h2
			id={titleId}
			class="flex min-h-touch items-center text-heading-lg font-semibold text-foreground split:min-h-0 split:text-heading-md"
		>
			{m.doctor_practice_settings_hours({}, options)}
		</h2>
		<p data-testid="doctor-hours-lead" class="text-body-md text-muted-foreground">
			{hours.many ? m.doctor_hours_lead_many({}, options) : m.doctor_hours_lead_one({}, options)}
		</p>

		{#if office}
			{#if hours.many}
				<!-- `sw.css` `.w-hrpick`: the 40 tile with the clinic, «Ιατρείο» 12 over the street 16/600, «⌄». -->
				<button
					type="button"
					aria-haspopup="dialog"
					onclick={() => (picking = true)}
					data-testid="doctor-hours-office"
					class="mt-4 flex min-h-touch w-full min-w-touch flex-row items-center gap-3 rounded-md border border-input py-2.5 pr-4 pl-3 text-start text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
				>
					<span
						class="grid size-control-sm shrink-0 place-items-center rounded-sm bg-chip text-muted-foreground"
					>
						<HouseCross class="icon-md" />
					</span>
					<span class="grid min-w-0 flex-1">
						<span class="text-label-md text-muted-foreground"
							>{m.doctor_hours_office({}, options)}</span
						>
						<span class="truncate text-body-lg font-semibold">{doctorOfficeTitle(office)}</span>
					</span>
					<Ionicon name="chevron-down" class="icon-md shrink-0" />
				</button>
			{/if}

			<SwitchCard
				title={m.doctor_hours_online({}, options)}
				line={hours.online
					? m.doctor_hours_online_on({}, options)
					: m.doctor_hours_online_off({}, options)}
				checked={hours.online}
				disabled={hours.saving || !hours.phone || !hours.hasHours}
				onChange={(next) => hours.save({ kind: 'change', change: { isEnabled: next } })}
				testId="doctor-hours-online"
			/>
			{#if hours.phone === null}
				<!-- 87's «Πώς θα σας βρουν», already resolved (a module knows no route); the link is part of the sentence. -->
				<InlineLinkText
					text={m.doctor_hours_no_phone({}, options)}
					linkLabel={m.doctor_hours_no_phone_link({}, options)}
					href={links.officePhone(officeId)}
					linkTestId="doctor-hours-no-phone-link"
					data-testid="doctor-hours-no-phone"
					class="mx-0.5 mt-2 text-accent"
				/>
			{:else if hours.phone !== undefined && !hours.hasHours}
				<p data-testid="doctor-hours-no-hours" class="mx-0.5 mt-2 text-body-sm text-accent">
					{m.doctor_hours_no_hours({}, options)}
				</p>
			{/if}
			{#if hours.failure}
				<p
					role="alert"
					data-testid="doctor-hours-failure"
					class="mt-3 text-label-lg font-medium text-danger-text"
				>
					{hours.failure}
				</p>
			{/if}

			<h3 class={headClass}>{m.doctor_hours_week({}, options)}</h3>
			<ul data-testid="doctor-hours-week" class="flex flex-col">
				{#each DOCTOR_WEEKDAYS as weekday (weekday)}
					{@const ranges = week?.[weekday] ?? []}
					<li>
						<!-- eslint-disable svelte/no-navigation-without-resolve -->
						<a
							href={links.page(officeId, { view: 'day', weekday })}
							data-testid={`doctor-hours-day-${weekday}`}
							class={rowClass}
						>
							<span class="min-w-0 flex-1 text-body-lg text-foreground"
								>{doctorWeekdayName(weekday, locale)}</span
							>
							<span
								data-slot="doctor-hours-day-value"
								class={[
									'text-end text-body-md',
									ranges.length ? 'text-foreground' : 'text-muted-foreground'
								]}
							>
								{ranges.length ? doctorRangesText(ranges) : m.doctor_hours_closed({}, options)}
							</span>
							{@render go()}
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					</li>
				{/each}
			</ul>

			<h3 class={headClass}>{m.doctor_hours_changes({}, options)}</h3>
			{#if hours.changes.length > 0}
				<ul data-testid="doctor-hours-changes" class="flex flex-col">
					{#each hours.changes as change (change.kind === 'date' ? change.date : change.id)}
						<li>
							<!-- eslint-disable svelte/no-navigation-without-resolve -->
							<a
								href={change.kind === 'date'
									? links.page(officeId, { view: 'date', date: change.date })
									: links.page(officeId, { view: 'vacation', vacationId: change.id })}
								data-testid={change.kind === 'date'
									? `doctor-hours-change-${change.date}`
									: `doctor-hours-vacation-${change.id}`}
								class={rowClass}
							>
								<span class="flex min-w-0 flex-1 flex-col">
									<span class="text-body-lg text-foreground">{change.title}</span>
									<span class="text-body-sm text-muted-foreground">{change.detail}</span>
								</span>
								{@render go()}
							</a>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						</li>
					{/each}
				</ul>
			{:else}
				<p data-testid="doctor-hours-changes-none" class="mt-1 text-body-md text-muted-foreground">
					{m.doctor_hours_changes_none({}, options)}
				</p>
			{/if}
			<div class="mt-3 flex flex-row flex-wrap gap-2">
				<Button
					tone="outline"
					hover={false}
					label={m.doctor_hours_one_day({}, options)}
					href={links.page(officeId, { view: 'date', date: null })}
					data-testid="doctor-hours-new-day"
				>
					{#snippet leading()}<Ionicon name="add" class="icon-sm" />{/snippet}
				</Button>
				<Button
					tone="outline"
					hover={false}
					label={m.doctor_hours_vacation({}, options)}
					href={links.page(officeId, { view: 'vacation', vacationId: null })}
					data-testid="doctor-hours-new-vacation"
				>
					{#snippet leading()}<Ionicon name="add" class="icon-sm" />{/snippet}
				</Button>
			</div>

			<h3 class={headClass}>{m.doctor_hours_appointments({}, options)}</h3>
			<ul data-testid="doctor-hours-booking" class="flex flex-col">
				<li>
					<!-- eslint-disable svelte/no-navigation-without-resolve -->
					<a
						href={links.page(officeId, { view: 'step' })}
						data-testid="doctor-hours-step"
						class={rowClass}
					>
						<span class="flex min-w-0 flex-1 flex-col">
							<span class="text-body-lg text-foreground">{m.doctor_hours_step({}, options)}</span>
							<span class="text-body-sm text-muted-foreground"
								>{doctorStepText(
									hours.schedule?.slotStepMinutes ?? DOCTOR_SLOT_STEP_DEFAULT,
									locale
								)}</span
							>
						</span>
						{@render go()}
					</a>
				</li>
				<li>
					<a
						href={links.page(officeId, { view: 'period' })}
						data-testid="doctor-hours-period"
						class={rowClass}
					>
						<span class="flex min-w-0 flex-1 flex-col">
							<span class="text-body-lg text-foreground">{m.doctor_hours_period({}, options)}</span>
							<span class="text-body-sm text-muted-foreground"
								>{doctorPeriodText(hours.schedule, hours.today, locale)}</span
							>
						</span>
						{@render go()}
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				</li>
			</ul>
			<p
				data-testid="doctor-hours-foot"
				class="mt-5 border-t border-line pt-4 text-body-sm text-muted-foreground"
			>
				{m.doctor_hours_foot({}, options)}
			</p>
		{/if}
	</div>
</section>

<OfficeDialog {locale} {hours} bind:open={picking} {onPick} />
