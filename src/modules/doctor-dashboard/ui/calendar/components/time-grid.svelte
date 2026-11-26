<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { cn } from '$shared/lib/utils';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import type {
		DoctorCalendarColumn,
		DoctorCalendarTone
	} from '$modules/doctor-dashboard/lib/calendar';

	let {
		locale,
		columns,
		rail,
		hours,
		heads = [],
		busyName,
		appointmentHref,
		onPickDay
	}: {
		locale: SupportedLocale;
		columns: DoctorCalendarColumn[];
		/** «08:00» … «21:00» down the side, each at its share of the height. */
		rail: { label: string; top: number }[];
		/** How many hours the grid draws (its height: an hour of 52 in the week, 84 in the day). */
		hours: number;
		/** The week's seven heads («Δευ 16»), none in the day. */
		heads?: { date: string; label: string; today: boolean; selected: boolean }[];
		/** The connected calendar's name under «Απασχολημένοι» («Google Calendar»). */
		busyName: string;
		appointmentHref: (appointmentId: string) => string;
		onPickDay: (date: string) => void;
	} = $props();

	const options = $derived({ locale });
	const week = $derived(heads.length > 0);
	// 🔴 D-W53-85.1: a column is as many hours high as it draws, an hour of the theme's 52 in the week, 84 in the day —
	// the layout's utilities read the hour (Tailwind writes a theme variable only where CSS reads it), the grid tells them
	// how many hours (`--calendar-hours`).
	const height = $derived(week ? 'h-calendar-week' : 'h-calendar-day');
	// `sw.css:886-891` `.w-clblk`: kept dark, a request ringed in the accent on the page's colour, done on the chip's grey,
	// a closed one quiet, ringed and struck.
	const toneClass: Record<DoctorCalendarTone, string> = {
		confirmed: 'bg-foreground text-card',
		request: 'bg-card text-foreground ring-2 ring-accent ring-inset',
		completed: 'bg-chip text-foreground',
		canceled: 'bg-card text-muted-foreground line-through ring-1 ring-line-2 ring-inset'
	};
	const at = (place: { top: number; height?: number }) =>
		place.height === undefined
			? `top: ${place.top}%`
			: `top: ${place.top}%; height: ${place.height}%`;
</script>

<!-- 🔴 D-W53-81 / 84 · U-236.1 (`sw.js` `clGrid`, `sw.css:875-899`; `w-week-1440.png`, `w-day-1440.png`, `m-day.png`): the
     week's seven columns from 950 (each head opens «Ημέρα») and the day's one column, 08:00 – 21:00 (widened to hold what
     falls outside) — the hours open on the page's colour over the hatch of the closed ones, the busy times hatched, each
     appointment a block of its hour and length that opens its 68, and the accent line of «now» on today. -->
<div data-testid="doctor-calendar-grid" data-kind={week ? 'week' : 'day'} class="mt-2">
	{#if week}
		<div
			class="sticky top-bar-top z-10 grid grid-calendar-week border-b border-line bg-card"
			data-testid="doctor-calendar-heads"
		>
			<span aria-hidden="true"></span>
			{#each heads as head (head.date)}
				<button
					type="button"
					onclick={() => onPickDay(head.date)}
					aria-current={head.today ? 'date' : undefined}
					data-testid={`doctor-calendar-head-${head.date}`}
					class={cn(
						'min-h-touch w-full rounded-sm px-1 text-start text-body-sm font-semibold text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset',
						head.today && 'underline underline-offset-4',
						head.selected && 'bg-chip'
					)}
				>
					{head.label}
				</button>
			{/each}
		</div>
	{/if}
	<!-- 🔴 D-W53-85.8: the week's first hour («07:00» on its line) half above the columns — room for it under the days' heads,
	     which cover what rises into them; the day has no heads, its first hour rises into the page's own gap. -->
	<div
		class={week ? 'grid grid-calendar-week pt-2' : 'grid grid-calendar-day'}
		style:--calendar-hours={hours}
		data-testid="doctor-calendar-body"
	>
		<div class={cn('relative', height)} aria-hidden="true">
			{#each rail as row (row.label)}
				<span
					class="absolute right-2 -translate-y-1/2 text-label-md text-muted-foreground tabular-nums"
					style={at(row)}>{row.label}</span
				>
			{/each}
		</div>
		{#each columns as column (column.date)}
			<div
				data-testid={`doctor-calendar-column-${column.date}`}
				data-closed={column.closed ? 'true' : undefined}
				class={cn('relative border-l border-line bg-hatch', height)}
			>
				{#each column.open as band, index (index)}
					<i
						aria-hidden="true"
						data-slot="calendar-open"
						class="absolute inset-x-0 border-y border-line bg-card"
						style={at(band)}
					></i>
				{/each}
				{#each rail as row (row.label)}
					<i aria-hidden="true" class="absolute inset-x-0 border-t border-line" style={at(row)}></i>
				{/each}
				{#each column.busy as busy (busy.key)}
					<div
						data-testid="doctor-calendar-busy-block"
						class="absolute inset-x-1 z-1 grid content-start overflow-hidden rounded-sm bg-hatch-busy px-2 py-1 text-label-md text-muted-foreground ring-1 ring-line-2 ring-inset"
						style={at(busy)}
					>
						<span class="truncate font-semibold">{m.doctor_calendar_busy({}, options)}</span>
						<span class="truncate">{busyName}</span>
					</div>
				{/each}
				{#each column.blocks as block (block.id)}
					<!-- The screen's address, already resolved (a module knows no route). 🔴 D-W53-85.2 (U-29.2): as high as its
					     length, 24 at least (`sw.js` `clGrid`), the touch registry's exception; the day's list has the 48 row. -->
					<!-- eslint-disable svelte/no-navigation-without-resolve -->
					<a
						href={appointmentHref(block.id)}
						data-slot="calendar-block"
						data-testid={`doctor-calendar-block-${block.id}`}
						data-tone={block.tone}
						class={cn(
							'absolute inset-x-1 z-2 grid min-h-6 content-start overflow-hidden rounded-sm px-2 py-1 text-start text-label-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
							toneClass[block.tone]
						)}
						style={at(block)}
					>
						<span class="truncate font-semibold"
							>{block.label}{#if block.detail}<span class="font-normal opacity-80"
									>{` · ${block.detail}`}</span
								>{/if}</span
						>
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				{/each}
				{#if column.now !== null}
					<i
						aria-hidden="true"
						data-testid="doctor-calendar-now"
						class="absolute right-0 -left-1 z-3 h-0.5 bg-accent"
						style={at({ top: column.now })}
					>
						<i class="absolute -top-1 left-0 size-2.5 rounded-full bg-accent"></i>
					</i>
				{/if}
			</div>
		{/each}
	</div>
</div>
