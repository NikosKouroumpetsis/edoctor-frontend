<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { cn } from '$shared/lib/utils';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { StatusPill } from '$shared/ui/molecules/status-pill';
	import type {
		DoctorCalendarItem,
		DoctorCalendarTone
	} from '$modules/doctor-dashboard/lib/calendar';

	let {
		locale,
		items,
		appointmentHref,
		testId
	}: {
		locale: SupportedLocale;
		items: DoctorCalendarItem[];
		/** Screen 68 of one appointment, inside the tab (D-W53-82). */
		appointmentHref: (appointmentId: string) => string;
		testId: string;
	} = $props();

	const options = $derived({ locale });
	// `sw.css:852-856` `.w-clit`: the 4 line on the left says the state — dark kept, the accent a request, the quiet line
	// for one done or closed (fainter, the closed one's name struck).
	const toneClass: Record<DoctorCalendarTone, string> = {
		confirmed: 'border-l-foreground',
		request: 'border-l-accent',
		completed: 'border-l-line-2 opacity-70',
		canceled: 'border-l-line-2 opacity-70'
	};
	const rowClass =
		'flex min-h-row w-full flex-row items-center gap-3 rounded-md border border-l-4 border-line-2 px-3.5 py-2.5 text-start text-foreground';
</script>

<!-- 🔴 D-W53-81 · U-236.1 (`sw.js` `clItem` / `clBusyItem`, `sw.css:851-861`; `m-month-day.png`, `m-today.png`): a day's rows
     by their hour — each appointment a link to its 68 (the hour, who comes, «Επίσκεψη · 30΄ · street», the state's pill:
     «Αίτημα», «Ολοκληρώθηκε», a closed one in 67's words and struck), each busy time hatched, without a title
     («Απασχολημένοι · 15:00–16:00 · Google Calendar»). Every word a text node (U-65.6). -->
<ul data-testid={testId} class="grid gap-2">
	{#each items as item (item.kind === 'appointment' ? item.id : item.key)}
		<li>
			{#if item.kind === 'appointment'}
				<!-- The screen's address, already resolved (a module knows no route). -->
				<!-- eslint-disable svelte/no-navigation-without-resolve -->
				<a
					href={appointmentHref(item.id)}
					data-testid={`doctor-calendar-appointment-${item.id}`}
					data-tone={item.tone}
					class={cn(
						rowClass,
						'bg-card outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
						toneClass[item.tone]
					)}
				>
					<span class="w-control-md shrink-0 text-body-md font-semibold tabular-nums"
						>{item.time}</span
					>
					<span class="grid min-w-0 flex-1">
						<span
							class={cn(
								'truncate text-body-md font-semibold',
								item.tone === 'canceled' && 'line-through'
							)}>{item.name}</span
						>
						{#if item.meta}
							<span class="truncate text-label-lg text-muted-foreground">{item.meta}</span>
						{/if}
					</span>
					{#if item.pill}
						<StatusPill pill={item.pill} class="shrink-0 self-center" />
					{/if}
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			{:else}
				<div
					data-testid="doctor-calendar-busy"
					class={cn(rowClass, 'border-l-line-2 bg-hatch-busy')}
				>
					<span class="w-control-md shrink-0 text-body-md font-semibold tabular-nums"
						>{item.time}</span
					>
					<span class="grid min-w-0 flex-1">
						<span class="truncate text-body-md font-semibold"
							>{m.doctor_calendar_busy({}, options)}</span
						>
						<span class="truncate text-label-lg text-muted-foreground">{item.line}</span>
					</span>
				</div>
			{/if}
		</li>
	{/each}
</ul>
