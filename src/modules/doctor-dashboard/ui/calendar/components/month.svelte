<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { cn } from '$shared/lib/utils';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import type { DoctorCalendarVisitState } from '$modules/doctor-dashboard/api/calendar';
	import type { DoctorCalendarCell } from '$modules/doctor-dashboard/lib/calendar';

	let {
		locale,
		cells,
		heads,
		wide,
		onPick
	}: {
		locale: SupportedLocale;
		cells: DoctorCalendarCell[];
		/** «Δευ Τρί … Κυρ». */
		heads: string[];
		/** From 950: each cell its hours and surnames (`.w-clmonth.big`); below it the dots. */
		wide: boolean;
		onPick: (date: string) => void;
	} = $props();

	const options = $derived({ locale });
	const dotClass: Record<DoctorCalendarVisitState, string> = {
		confirmed: 'bg-foreground',
		request: 'bg-accent',
		completed: 'bg-muted-foreground'
	};
	const chipClass: Record<DoctorCalendarVisitState, string> = {
		confirmed: 'bg-chip text-foreground',
		request: 'border-l-2 border-accent bg-chip text-foreground',
		completed: 'bg-chip text-foreground opacity-60'
	};
</script>

<!-- 🔴 D-W53-81 · U-236.1 (`sw.js` `clMonth`, `sw.css:824-841`, `:866-874`; `90-calendar/shots/m-month.png`,
     `w-month-1440.png`): the month's grid, Monday first. Below 950 a day is its number and up to three dots (dark kept,
     the accent a request, grey done; a canceled one never); from 950 a cell of 112 with «10:00 Αντωνίου» up to three,
     «+2 ακόμη» and «Απασχολημένοι». A closed day is hatched with its number struck; today ringed, the day chosen filled
     dark; the days of another month fainter. Each day a button that chooses it (U-100: no colour under the pointer). -->
<div data-testid="doctor-calendar-month" data-wide={wide ? 'true' : 'false'}>
	<div class="grid grid-cols-7" aria-hidden="true">
		{#each heads as head, index (index)}
			<span class="py-1.5 text-center text-label-md font-semibold text-muted-foreground"
				>{head}</span
			>
		{/each}
	</div>
	<div
		role="group"
		aria-label={m.doctor_calendar_view_month({}, options)}
		class={cn('grid grid-cols-7', wide && 'border-t border-l border-line')}
	>
		{#each cells as cell (cell.date)}
			<button
				type="button"
				aria-label={cell.label}
				aria-pressed={cell.selected}
				onclick={() => onPick(cell.date)}
				data-testid={`doctor-calendar-day-${cell.date}`}
				data-closed={cell.closed ? 'true' : undefined}
				data-today={cell.today ? 'true' : undefined}
				class={cn(
					'relative flex w-full flex-col gap-1 text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset',
					wide
						? 'min-h-calendar-cell items-stretch border-r border-b border-line p-1.5'
						: 'min-h-calendar-cell-sm items-center rounded-md px-0.5 py-1.5',
					cell.closed && 'bg-hatch',
					cell.other && 'opacity-35'
				)}
			>
				<span
					data-slot="calendar-day-number"
					class={cn(
						'grid shrink-0 place-items-center rounded-full font-medium',
						wide ? 'size-calendar-mark text-body-sm' : 'size-control-xs text-body-md',
						cell.today && !cell.selected && 'font-bold ring-2 ring-foreground ring-inset',
						cell.selected && 'bg-foreground font-bold text-card',
						cell.closed && !cell.selected && 'text-muted-foreground line-through decoration-line-2',
						cell.past && !cell.today && !cell.selected && 'opacity-55'
					)}
				>
					{cell.number}
				</span>
				{#if wide}
					{#each cell.chips as chip (chip.key)}
						<span
							data-slot="calendar-chip"
							data-state={chip.state}
							class={cn(
								'block truncate rounded-sm px-1.5 py-0.5 text-start text-label-md',
								chipClass[chip.state]
							)}
						>
							{chip.text}
						</span>
					{/each}
					{#if cell.more > 0}
						<span class="ps-1.5 text-start text-label-md text-muted-foreground">
							{m.doctor_calendar_more({ count: cell.more }, options)}
						</span>
					{/if}
					{#if cell.busy}
						<span
							data-slot="calendar-chip"
							data-state="busy"
							class="block truncate rounded-sm bg-hatch-busy px-1.5 py-0.5 text-start text-label-md text-muted-foreground"
						>
							{m.doctor_calendar_busy({}, options)}
						</span>
					{/if}
				{:else if cell.dots.length > 0}
					<span class="flex flex-row gap-1" aria-hidden="true">
						{#each cell.dots as dot, index (index)}
							<i
								data-slot="calendar-dot"
								data-state={dot}
								class={cn('size-1.5 rounded-full', dotClass[dot])}
							></i>
						{/each}
					</span>
				{/if}
			</button>
		{/each}
	</div>
	<p class="mt-2 flex flex-row items-center gap-1.5 text-body-sm text-muted-foreground">
		<i aria-hidden="true" class="size-4 shrink-0 rounded-xs border border-line-2 bg-hatch"></i>
		{m.doctor_calendar_closed_note({}, options)}
	</p>
</div>
