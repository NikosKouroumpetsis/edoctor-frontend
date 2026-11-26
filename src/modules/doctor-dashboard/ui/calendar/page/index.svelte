<script lang="ts">
	import { untrack } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { m } from '$paraglide/messages.js';
	import { breakpoints } from '$shared/design/tokens';
	import { HouseCross } from '$shared/ui/icons/house-cross';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { PillTabs } from '$shared/ui/molecules/pill-tabs';
	import { Button } from '$shared/ui/primitives/button';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import {
		buildDoctorCalendarCell,
		buildDoctorCalendarColumn,
		buildDoctorCalendarHours,
		buildDoctorCalendarItems,
		doctorCalendarDayTitle,
		doctorCalendarGridMinutes,
		doctorCalendarHoursSummary,
		doctorCalendarProviderName,
		doctorCalendarProviderOf,
		doctorCalendarRail,
		doctorCalendarShortDay,
		doctorCalendarSpan,
		doctorCalendarTitle,
		doctorCalendarWeekdayHeads,
		shiftDoctorCalendarDay,
		type DoctorCalendarHoursLine
	} from '$modules/doctor-dashboard/lib/calendar';
	import { doctorHoursDayName } from '$modules/doctor-dashboard/lib/hours';
	import {
		DOCTOR_CALENDAR_VIEWS,
		type DoctorCalendarView
	} from '$modules/doctor-dashboard/lib/paths';
	import DayPanel from '../components/day-panel.svelte';
	import FilterDialog from '../components/filter-dialog.svelte';
	import HoursLines from '../components/hours-lines.svelte';
	import Month from '../components/month.svelte';
	import TimeGrid from '../components/time-grid.svelte';
	import WeekList from '../components/week-list.svelte';
	import { useDoctorCalendar } from '../hooks';
	import type { DoctorCalendarProps } from '../types';

	let { locale, shown, links, onState }: DoctorCalendarProps = $props();

	const options = $derived({ locale });
	const read = useDoctorCalendar({ state: () => shown });
	// 🔴 D-W53-81 (`sw.js` `calPage` `big`): from 950 the month's cells carry their hours and the day stands beside it, the
	// week is seven columns; below it the dots, the day under the month, the week a list (the practice settings' way).
	const wide = new MediaQuery(`(min-width: ${breakpoints.split}px)`, false);
	let filtering = $state(false);

	const VIEW_WORDS: Record<DoctorCalendarView, () => string> = {
		month: () => m.doctor_calendar_view_month({}, options),
		week: () => m.doctor_calendar_view_week({}, options),
		day: () => m.doctor_calendar_view_day({}, options)
	};
	const views = $derived(
		DOCTOR_CALENDAR_VIEWS.map((view) => ({ value: view, label: VIEW_WORDS[view]() }))
	);
	const selected = $derived(read.selected);
	const ahead = $derived(selected >= read.today);
	const title = $derived(doctorCalendarTitle(shown.view, selected, locale));
	const showOffice = $derived(shown.officeId === null && read.many);
	// The office chosen, by its street on the filter (any office of the doctor's the address names).
	const chosenTitle = $derived(
		shown.officeId
			? (read.offices.find((office) => office.id === shown.officeId)?.title ?? null)
			: null
	);
	const provider = $derived(doctorCalendarProviderOf(read.busy));
	const busyName = $derived(doctorCalendarProviderName(provider ?? 'GOOGLE', locale));

	/** A choice of the page: the screen writes it into the address, in place. */
	function go(next: Partial<typeof shown>) {
		return onState({ ...shown, ...next });
	}
	// 🔴 `sw.js` `cl-pick`: below 950 the day chosen opens under the month — brought into view once it is drawn.
	let below = $state<HTMLElement | null>(null);
	const pickDay = (date: string) => {
		const written = go({ date: date === read.today ? null : date });
		if (!wide.current)
			void Promise.resolve(written).then(() => below?.scrollIntoView?.({ block: 'nearest' }));
	};
	// 🔴 D-W53-42 (the lesson of 87): an address that names an office of another, or none left, is every office — never an
	// empty page, never a refusal on the screen.
	$effect(() => {
		if (read.officeGone) untrack(() => void go({ officeId: null }));
	});
	const openDay = (date: string) => go({ view: 'day', date: date === read.today ? null : date });
	const shift = (direction: 1 | -1) => {
		const date = shiftDoctorCalendarDay(shown.view, selected, direction);
		go({ date: date === read.today ? null : date });
	};

	// The month: its cells (the server's sums, the busy times), and the day chosen.
	const cells = $derived(
		shown.view === 'month'
			? read.days.map((date) =>
					buildDoctorCalendarCell({
						date,
						month: selected.slice(0, 7),
						today: read.today,
						selected,
						facts: read.factOf(date),
						busy: read.busy,
						locale
					})
				)
			: []
	);
	const heads = $derived(doctorCalendarWeekdayHeads(locale));
	const linesOf = (date: string) =>
		buildDoctorCalendarHours({
			facts: read.factOf(date),
			offices: read.offices,
			named: read.many,
			locale
		});
	// 🔴 D-W53-85.7: «Αλλαγή» — one day of an office's week; an office without hours has no week, so its hours.
	const changeHref = (line: DoctorCalendarHoursLine, date: string) =>
		line.hasHours ? links.day(line.officeId, date) : links.office(line.officeId, date);
	const itemsOf = (date: string) =>
		buildDoctorCalendarItems({
			day: date,
			appointments: read.appointments,
			busy: read.busy,
			showOffice,
			locale
		});

	// The week and the day: the hours they draw (08:00 – 21:00, widened to what falls outside), each column.
	const span = $derived(
		doctorCalendarSpan(
			doctorCalendarGridMinutes({
				days: read.days,
				appointments: read.appointments,
				busy: read.busy
			})
		)
	);
	const rail = $derived(doctorCalendarRail(span));
	const columns = $derived(
		shown.view === 'month'
			? []
			: read.days.map((date) =>
					buildDoctorCalendarColumn({
						date,
						facts: read.factOf(date),
						appointments: read.appointments,
						busy: read.busy,
						span,
						today: read.today,
						now: read.now,
						week: shown.view === 'week',
						showOffice,
						locale
					})
				)
	);
	const weekHeads = $derived(
		shown.view === 'week'
			? read.days.map((date) => ({
					date,
					label: doctorCalendarShortDay(date, locale),
					today: date === read.today,
					selected: date === selected
				}))
			: []
	);
	const weekDays = $derived(
		shown.view === 'week' && !wide.current
			? read.days.map((date) => {
					const lines = linesOf(date);
					return {
						date,
						name: doctorHoursDayName(date, locale),
						today: date === read.today,
						hours: doctorCalendarHoursSummary(lines, locale),
						open: lines.some((line) => line.open),
						items: itemsOf(date)
					};
				})
			: []
	);
</script>

<svelte:head>
	<title>{m.doctor_calendar_title({}, options)} | {m.brand_name({}, options)}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#snippet panel(aside: boolean)}
	<DayPanel
		{locale}
		date={selected}
		title={doctorCalendarDayTitle(selected, read.today, locale)}
		lines={linesOf(selected)}
		items={itemsOf(selected)}
		itemsState={read.windowState}
		{ahead}
		{aside}
		{changeHref}
		appointmentHref={links.appointment}
		newHref={(date) => links.newAppointment(date)}
		onRetry={() => read.retry()}
	/>
{/snippet}

<!-- 🔴 Wave 5.3 · screen 90 «Ημερολόγιο» (U-236.1, D-W53-81 … 85; `64-switch/sw.js` `calPage`, `sw.css:809-899`; the shots
     `90-calendar/shots/{m,w}-*`): the doctor's second tab. On top «Ημερολόγιο», «Ώρες» (89, with the way back here) and «+»
     (72); the three views as the 66's pills; «Όλα τα ιατρεία ▾» with two offices with hours or more (D-W53-85.5); «‹ title ›»
     and «Σήμερα». Then the month (its day beside it from 950, under it below), the week (seven columns from 950, a list
     below) or the day (one column of hours). The page is 760 wide below 950 and 1280 from it, in the middle of the frame
     (U-215). -->
<main
	data-testid="doctor-calendar"
	data-view={shown.view}
	data-state={read.view}
	class="mx-auto w-full max-w-content px-gutter-sm pt-3 pb-section-lg tablet:pt-section split:max-w-calendar-page"
>
	<div class="flex flex-row items-center justify-between gap-3">
		<h1 class="flex min-h-touch items-center text-heading-lg font-semibold text-foreground">
			{m.doctor_calendar_title({}, options)}
		</h1>
		<div class="flex flex-row items-center gap-2">
			<Button
				tone="outline"
				hover={false}
				label={m.doctor_calendar_hours({}, options)}
				href={links.hours}
				data-testid="doctor-calendar-hours-link"
			>
				{#snippet leading()}<Ionicon name="time-outline" class="icon-md" />{/snippet}
			</Button>
			<IconButton
				icon="add"
				appearance="tint"
				surface="soft"
				size="sm"
				iconSize="md"
				aria-label={m.doctor_new_title({}, options)}
				href={links.newAppointment(null)}
				data-testid="doctor-calendar-new"
			/>
		</div>
	</div>

	<div class="mt-3 flex flex-row flex-wrap items-center justify-between gap-3">
		<PillTabs
			variant="solid"
			tabs={views}
			value={shown.view}
			onChange={(view) => go({ view: view as DoctorCalendarView })}
			aria-label={m.doctor_calendar_views({}, options)}
			testIdPrefix="doctor-calendar-view"
		/>
		{#if read.filterable}
			<button
				type="button"
				aria-haspopup="dialog"
				onclick={() => (filtering = true)}
				data-testid="doctor-calendar-filter"
				data-chosen={shown.officeId ? 'office' : 'all'}
				class="inline-flex min-h-touch min-w-touch flex-row items-center gap-2 rounded-full border border-line-2 px-3.5 text-body-sm font-semibold text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
			>
				<HouseCross class="icon-md text-muted-foreground" />
				<span class="truncate">{chosenTitle ?? m.doctor_appointments_offices_all({}, options)}</span
				>
				<Ionicon name="chevron-down" class="icon-sm shrink-0" />
			</button>
		{/if}
	</div>

	<!-- 🔴 D-W53-85.3 (`sw.css:819-823` `.w-clnav`): «Νοέμβριος 2026», «16–22 Νοεμβρίου» on one line at 402 — each arrow
	     takes the prototype's 40 of the row (its 48 target reaches 4 into the gaps), «Σήμερα» the small button's sides. -->
	<div class="mt-4 mb-2 flex flex-row items-center gap-1">
		<IconButton
			icon="chevron-back"
			appearance="bare"
			iconSize="md"
			class="-mx-1"
			aria-label={m.doctor_calendar_previous({}, options)}
			onclick={() => shift(-1)}
			data-testid="doctor-calendar-prev"
		/>
		<h2
			data-testid="doctor-calendar-heading"
			class="mx-1 flex-1 text-center text-title-sm font-semibold text-foreground"
		>
			{title}
		</h2>
		<IconButton
			icon="chevron-forward"
			appearance="bare"
			iconSize="md"
			class="-mx-1"
			aria-label={m.doctor_calendar_next({}, options)}
			onclick={() => shift(1)}
			data-testid="doctor-calendar-next"
		/>
		<Button
			tone="outline"
			hover={false}
			label={m.doctor_dashboard_today({}, options)}
			class="px-3.5"
			disabled={selected === read.today}
			onclick={() => go({ date: null })}
			data-testid="doctor-calendar-today"
		/>
	</div>

	{#if read.view === 'failed'}
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => read.retry()}
			testId="doctor-calendar-error"
			actionTestId="doctor-calendar-retry"
		/>
	{:else if read.view === 'loading'}
		<div
			data-testid="doctor-calendar-wait"
			aria-busy="true"
			aria-label={m.doctor_calendar_title({}, options)}
			class="grid gap-3"
		>
			<Skeleton class="h-placeholder-xl w-full rounded-md" />
			<Skeleton class="h-row w-full rounded-md" />
			<Skeleton class="h-row w-full rounded-md" />
		</div>
	{:else if shown.view === 'month'}
		{#if wide.current}
			<div class="grid grid-calendar-split items-start">
				<Month {locale} {cells} {heads} wide onPick={pickDay} />
				<aside class="sticky top-calendar-side-top">{@render panel(true)}</aside>
			</div>
		{:else}
			<Month {locale} {cells} {heads} wide={false} onPick={pickDay} />
			<div bind:this={below}>{@render panel(false)}</div>
		{/if}
	{:else}
		{#if shown.view === 'day'}
			<HoursLines
				{locale}
				date={selected}
				lines={linesOf(selected)}
				{ahead}
				{changeHref}
				class="mt-1 mb-3"
			/>
		{/if}
		{#if read.windowState === 'failed'}
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => read.retry()}
				testId="doctor-calendar-window-error"
			/>
		{:else if read.windowState === 'loading'}
			<div aria-busy="true" class="grid gap-3" data-testid="doctor-calendar-window-wait">
				<Skeleton class="h-placeholder-xl w-full rounded-md" />
			</div>
		{:else if shown.view === 'week' && !wide.current}
			<WeekList {locale} days={weekDays} appointmentHref={links.appointment} onPickDay={openDay} />
		{:else}
			<TimeGrid
				{locale}
				{columns}
				{rail}
				hours={(span.to - span.from) / 60}
				heads={weekHeads}
				{busyName}
				appointmentHref={links.appointment}
				onPickDay={openDay}
			/>
		{/if}
		{#if read.windowState === 'ready'}
			<p
				data-testid="doctor-calendar-legend"
				class="mt-2 flex flex-row flex-wrap items-center gap-1.5 text-body-sm text-muted-foreground"
			>
				<i aria-hidden="true" class="size-4 shrink-0 rounded-xs border border-line-2 bg-card"></i>
				{m.doctor_calendar_open_hours({}, options)}
				{#if provider}
					<span aria-hidden="true">·</span>
					<i
						aria-hidden="true"
						class="size-4 shrink-0 rounded-xs border border-line-2 bg-hatch-busy"
					></i>
					{m.doctor_calendar_busy_in({ calendar: busyName }, options)}
				{/if}
			</p>
		{/if}
	{/if}
</main>

{#if read.filterable}
	<FilterDialog
		{locale}
		offices={read.choices}
		chosen={shown.officeId}
		bind:open={filtering}
		onChoose={(officeId) => go({ officeId })}
	/>
{/if}
