<script lang="ts">
	import type { Snippet } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { Select } from '$shared/ui/molecules/select';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import type { DoctorHoursRange } from '$modules/doctor-dashboard/api/availability';
	import { DOCTOR_HOURS_RANGE_LIMIT } from '$modules/doctor-dashboard/config';
	import {
		addDoctorRange,
		doctorHoursClock,
		doctorHoursTimeOptions
	} from '$modules/doctor-dashboard/lib/hours';

	let {
		locale,
		ranges,
		onChange,
		after,
		testId
	}: {
		locale: SupportedLocale;
		ranges: readonly DoctorHoursRange[];
		/** The ranges after a pick, a removal or an addition (the caller keeps them). */
		onChange: (next: DoctorHoursRange[]) => void;
		/** What stands beside «Προσθήκη διαστήματος» from 744 (under it below): the day's «Ίδιες ώρες σε άλλες ημέρες». */
		after?: Snippet;
		testId: string;
	} = $props();

	const options = $derived({ locale });
	const times = doctorHoursTimeOptions();

	function pick(index: number, edge: 'start' | 'end', value: string) {
		const minute = Number(value);
		if (!Number.isInteger(minute)) return;
		onChange(ranges.map((range, i) => (i === index ? { ...range, [edge]: minute } : { ...range })));
	}
</script>

<!-- 🔴 U-235.1 · D-W53-00 (`sw.js` `hrRangesEd`, `89-hours/shots/m-day.png`, `w-day-1440.png`): the ranges of a day one
     under the other — «Από» – «Έως» from the list of hours every 5 minutes on the 24-hour clock (🔴 D-W53-73: the kit's
     select, 56 tall, the hour in the MIDDLE of its box and no chevron, as `sw.css` `.w-hrrange select`), «×» to take one
     away when there are two or more; under them «Προσθήκη διαστήματος», or at six «Έως 6 διαστήματα την ημέρα.», and the
     caller's `after` — beside it from 744 (`w-day-1440.png`), under it below (`m-day.png`). No colour under the pointer
     (U-100). -->
<div data-testid={testId} class="mt-4 grid gap-2.5">
	{#each ranges as range, index (index)}
		<div data-slot="doctor-hours-range" class="flex flex-row items-center gap-2">
			<Select
				options={times}
				value={String(range.start)}
				onChange={(value) => pick(index, 'start', value)}
				placeholder={m.doctor_hours_from({}, options)}
				aria-label={m.doctor_hours_from({}, options)}
				size="lg"
				align="center"
				indicator={false}
				data-testid={`${testId}-start-${index}`}
				class="min-w-0 flex-1"
			/>
			<span aria-hidden="true" class="text-muted-foreground">–</span>
			<Select
				options={times}
				value={String(range.end)}
				onChange={(value) => pick(index, 'end', value)}
				placeholder={m.doctor_hours_to({}, options)}
				aria-label={m.doctor_hours_to({}, options)}
				size="lg"
				align="center"
				indicator={false}
				data-testid={`${testId}-end-${index}`}
				class="min-w-0 flex-1"
			/>
			{#if ranges.length > 1}
				<IconButton
					icon="close"
					appearance="bare"
					size="touch"
					iconSize="md"
					iconTone="muted"
					aria-label={m.doctor_hours_remove_range(
						{ range: `${doctorHoursClock(range.start)}–${doctorHoursClock(range.end)}` },
						options
					)}
					onclick={() => onChange(ranges.filter((_, i) => i !== index).map((r) => ({ ...r })))}
					data-testid={`${testId}-remove-${index}`}
				/>
			{/if}
		</div>
	{/each}
</div>
<div
	data-testid={`${testId}-actions`}
	class="mt-2 flex flex-col items-start tablet:flex-row tablet:flex-wrap tablet:items-center tablet:gap-x-2"
>
	{#if ranges.length < DOCTOR_HOURS_RANGE_LIMIT}
		<button
			type="button"
			onclick={() => onChange(addDoctorRange(ranges))}
			data-testid={`${testId}-add`}
			class="flex min-h-touch min-w-touch flex-row items-center gap-2 text-body-md font-semibold text-foreground transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
		>
			<Ionicon name="add" class="icon-md" />
			{m.doctor_hours_add_range({}, options)}
		</button>
	{:else}
		<!-- A line of its own (`sw.css` `.w-phhint`): what follows stands under it at every width. -->
		<p data-testid={`${testId}-limit`} class="text-body-sm text-muted-foreground tablet:w-full">
			{m.doctor_hours_range_limit({ count: DOCTOR_HOURS_RANGE_LIMIT }, options)}
		</p>
	{/if}
	{@render after?.()}
</div>
