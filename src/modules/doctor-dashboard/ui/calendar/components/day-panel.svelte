<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { cn } from '$shared/lib/utils';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import type {
		DoctorCalendarHoursLine,
		DoctorCalendarItem
	} from '$modules/doctor-dashboard/lib/calendar';
	import type { DoctorCalendarReadState } from '../types';
	import HoursLines from './hours-lines.svelte';
	import Items from './items.svelte';

	let {
		locale,
		date,
		title,
		lines,
		items,
		itemsState,
		ahead,
		aside,
		changeHref,
		appointmentHref,
		newHref,
		onRetry
	}: {
		locale: SupportedLocale;
		date: string;
		/** «Δευτέρα 16 Νοεμβρίου», « · σήμερα» on today. */
		title: string;
		lines: DoctorCalendarHoursLine[];
		items: DoctorCalendarItem[];
		itemsState: DoctorCalendarReadState;
		/** Today or later: «Αλλαγή» and «Νέο ραντεβού» show (`sw.js`: `date >= CL_TODAY`). */
		ahead: boolean;
		/** Beside the month from 950 (no line over it); else under it. */
		aside: boolean;
		changeHref: (line: DoctorCalendarHoursLine, date: string) => string;
		appointmentHref: (appointmentId: string) => string;
		newHref: (date: string) => string;
		onRetry: () => void;
	} = $props();

	const options = $derived({ locale });
	const WAIT_ROWS = [0, 1, 2];
</script>

<!-- 🔴 D-W53-81 / 84 · U-236.1 (`sw.js` `clDayPanel`, `sw.css:842-865`; `m-month-day.png`, `w-month-1440.png`, `m-dec.png`):
     the day chosen — its name, each office's hours with «Αλλαγή» (89's «Μία ημέρα» for that day, an office's hours when it
     has none — D-W53-85.7), its rows, «Κανένα ραντεβού.» without one, «Νέο ραντεβού» (72 for that day); from today on
     only. Under the month below 950, beside it from 950. -->
<section
	aria-label={title}
	data-testid="doctor-calendar-panel"
	data-date={date}
	class={cn(!aside && 'mt-4 border-t border-line pt-4')}
>
	<h2 class="text-title-sm font-semibold text-foreground">{title}</h2>
	<HoursLines {locale} {date} {lines} {ahead} {changeHref} class="mt-2" />
	<div class="mt-3">
		{#if itemsState === 'failed'}
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={onRetry}
				testId="doctor-calendar-panel-error"
			/>
		{:else if itemsState === 'loading'}
			<div aria-busy="true" class="grid gap-2" data-testid="doctor-calendar-panel-wait">
				{#each WAIT_ROWS as row (row)}
					<Skeleton class="h-row w-full rounded-md" />
				{/each}
			</div>
		{:else if items.length > 0}
			<Items {locale} {items} {appointmentHref} testId="doctor-calendar-items" />
		{:else}
			<p data-testid="doctor-calendar-none" class="text-body-md text-muted-foreground">
				{m.doctor_calendar_none({}, options)}
			</p>
		{/if}
	</div>
	{#if ahead}
		<Button
			tone="outline"
			hover={false}
			label={m.doctor_new_title({}, options)}
			href={newHref(date)}
			data-testid="doctor-calendar-new-day"
			class="mt-3"
		>
			{#snippet leading()}<Ionicon name="add" class="icon-sm" />{/snippet}
		</Button>
	{/if}
</section>
