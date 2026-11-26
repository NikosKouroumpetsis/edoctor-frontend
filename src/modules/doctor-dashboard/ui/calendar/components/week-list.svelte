<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { cn } from '$shared/lib/utils';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import type { DoctorCalendarItem } from '$modules/doctor-dashboard/lib/calendar';
	import Items from './items.svelte';

	let {
		locale,
		days,
		appointmentHref,
		onPickDay
	}: {
		locale: SupportedLocale;
		/** The week's seven days: each its name, its hours' line, its rows. */
		days: {
			date: string;
			name: string;
			today: boolean;
			hours: string;
			open: boolean;
			items: DoctorCalendarItem[];
		}[];
		appointmentHref: (appointmentId: string) => string;
		onPickDay: (date: string) => void;
	} = $props();

	const options = $derived({ locale });
</script>

<!-- 🔴 D-W53-81 / 84 · U-236.1 (`sw.js` `clWeekList`, `sw.css:893-899`; `m-week.png`): below 950 the week is a list — each
     day its name (« · σήμερα» on today) and its offices' hours (or «Κλειστά»), a press opens «Ημέρα»; then its rows. -->
<div data-testid="doctor-calendar-week-list" class="mt-2">
	{#each days as day (day.date)}
		<section
			aria-label={day.name}
			data-testid={`doctor-calendar-week-${day.date}`}
			class="border-b border-line py-3.5"
		>
			<button
				type="button"
				onclick={() => onPickDay(day.date)}
				data-testid={`doctor-calendar-week-head-${day.date}`}
				class="grid min-h-touch w-full text-start text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
			>
				<span class="text-body-lg font-semibold"
					>{day.name}{#if day.today}<span class="font-normal text-muted-foreground"
							>{` · ${m.doctor_calendar_today_word({}, options)}`}</span
						>{/if}</span
				>
				<span class={cn('text-body-sm', day.open ? 'text-foreground/80' : 'text-muted-foreground')}
					>{day.hours}</span
				>
			</button>
			{#if day.items.length > 0}
				<div class="mt-3">
					<Items
						{locale}
						items={day.items}
						{appointmentHref}
						testId={`doctor-calendar-week-items-${day.date}`}
					/>
				</div>
			{/if}
		</section>
	{/each}
</div>
