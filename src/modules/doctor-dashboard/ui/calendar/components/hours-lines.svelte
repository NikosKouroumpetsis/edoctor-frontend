<script lang="ts">
	import type { ClassValue } from 'svelte/elements';
	import { m } from '$paraglide/messages.js';
	import { cn } from '$shared/lib/utils';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import type { DoctorCalendarHoursLine } from '$modules/doctor-dashboard/lib/calendar';

	let {
		locale,
		date,
		lines,
		ahead,
		changeHref,
		class: className
	}: {
		locale: SupportedLocale;
		date: string;
		lines: DoctorCalendarHoursLine[];
		ahead: boolean;
		/** «Αλλαγή» of a line: 89's «Μία ημέρα» of that office and day, or the office's hours when it has none (85.7). */
		changeHref: (line: DoctorCalendarHoursLine, date: string) => string;
		class?: ClassValue;
	} = $props();

	const options = $derived({ locale });
</script>

<!-- 🔴 D-W53-81 / 84 / 85.6 / 85.7 (`sw.js` `clHoursLines`, `sw.css:844-850`): each office of the day — its street (two
     offices or more), its hours, or «Κλειστά» / «Διακοπές» / «Χωρίς ώρες» quieter — and «Αλλαγή», underlined words that
     open 89's «Μία ημέρα» for that office and that day, or the hours of an office without them (from today on; U-100: no
     colour under the pointer). -->
<div data-testid="doctor-calendar-hours" class={cn('grid gap-1.5', className)}>
	{#each lines as line (line.officeId)}
		<div
			data-testid={`doctor-calendar-hours-${line.officeId}`}
			class="flex min-h-control-xs flex-row items-center justify-between gap-3"
		>
			<span class="grid min-w-0">
				{#if line.title}
					<span class="truncate text-body-sm font-semibold text-foreground">{line.title}</span>
				{/if}
				<span class={cn('text-body-sm', line.open ? 'text-foreground/80' : 'text-muted-foreground')}
					>{line.text}</span
				>
			</span>
			{#if ahead}
				<!-- The screen's address, already resolved (a module knows no route). -->
				<!-- eslint-disable svelte/no-navigation-without-resolve -->
				<a
					href={changeHref(line, date)}
					data-testid={`doctor-calendar-change-${line.officeId}`}
					aria-label={line.title
						? m.doctor_calendar_change_office({ office: line.title }, options)
						: undefined}
					class="inline-flex min-h-touch min-w-touch shrink-0 items-center justify-end px-1 text-body-sm font-semibold text-foreground underline underline-offset-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
				>
					{m.doctor_calendar_change({}, options)}
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			{/if}
		</div>
	{/each}
</div>
