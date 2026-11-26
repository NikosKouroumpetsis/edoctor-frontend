<script lang="ts">
	import CopyIcon from '~icons/lucide/copy';
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { CheckRows } from '$shared/ui/molecules/check-rows';
	import { SwitchCard } from '$shared/ui/molecules/switch-card';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { DOCTOR_WEEKDAYS } from '$modules/doctor-dashboard/api/availability';
	import {
		doctorDayStartRanges,
		doctorRangesError,
		doctorRangesErrorText,
		doctorRangesText,
		doctorWeekdayName,
		doctorWeekWith,
		emptyDoctorWeek,
		type DoctorRangesError
	} from '$modules/doctor-dashboard/lib/hours';
	import type { DoctorHoursWeekday } from '$modules/doctor-dashboard/lib/paths';
	import type { DoctorHours } from '../hooks';
	import type { DoctorHoursDayDraft } from '../types';
	import Ranges from './ranges.svelte';

	let {
		locale,
		hours,
		weekday,
		frame,
		onCancel
	}: {
		locale: SupportedLocale;
		hours: DoctorHours;
		weekday: DoctorHoursWeekday;
		/** «‹», the office over the title and the menu's placement — the same for every page of the hours. */
		frame: {
			backHref: string;
			backLabel: string;
			eyebrow: string | undefined;
		};
		onCancel: () => void;
	} = $props();

	const options = $derived({ locale });
	const week = $derived(hours.schedule?.week ?? emptyDoctorWeek());
	const name = $derived(doctorWeekdayName(weekday, locale));
	// What the doctor pressed since the page opened; until then the day as it is saved.
	let draft = $state<DoctorHoursDayDraft | null>(null);
	const day = $derived<DoctorHoursDayDraft>(
		draft ?? {
			open: week[weekday].length > 0,
			ranges: doctorDayStartRanges(week[weekday]),
			copy: [],
			showCopy: false
		}
	);
	let refused = $state<DoctorRangesError | null>(null);
	const others = $derived(
		DOCTOR_WEEKDAYS.filter((other) => other !== weekday).map((other) => ({
			value: other,
			label: doctorWeekdayName(other, locale),
			detail: day.copy.includes(other)
				? m.doctor_hours_same({}, options)
				: doctorRangesText(week[other]) || m.doctor_hours_closed({}, options)
		}))
	);

	function change(next: Partial<DoctorHoursDayDraft>) {
		draft = { ...day, ...next };
		refused = null;
		hours.clearFailure();
	}

	/** 🔴 U-235.1 (`sw.js` `hr-save` of `hrDay`): the ranges checked first, then the whole week with the day's copies. */
	function save() {
		if (day.open) {
			refused = doctorRangesError(day.ranges);
			if (refused) return;
		}
		hours.save({
			kind: 'week',
			week: doctorWeekWith(week, [weekday, ...day.copy], day.open ? day.ranges : null)
		});
	}
</script>

{#snippet copyButton()}
	<!-- `sw.css` `.w-hrcopybtn`: 16 under what is over it; beside «Προσθήκη διαστήματος» from 744, no gap above. -->
	<button
		type="button"
		aria-expanded={day.showCopy}
		onclick={() => change({ showCopy: !day.showCopy })}
		data-testid="doctor-hours-day-copy"
		class={[
			'mt-4 flex min-h-touch min-w-touch flex-row items-center gap-2 self-start text-body-md font-semibold text-foreground transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70',
			day.open && 'tablet:mt-0'
		]}
	>
		<CopyIcon aria-hidden="true" class="icon-md" />
		{m.doctor_hours_copy({}, options)}
	</button>
{/snippet}

<!-- 🔴 U-235.1 · D-W53-67 (`sw.js` `hrDayPage`, `89-hours/shots/m-day.png`, `m-copy.png`, `m-dayerr.png`, `w-day-1440.png`):
     one day of the week, a PAGE with «Άκυρο · Αποθήκευση» (U-102) — the street over the title with two offices or more,
     the day's name, «Ανοιχτά» with its line («Κλειστά κάθε …» when off), the ranges (every 5 minutes, up to six), and
     «Ίδιες ώρες σε άλλες ημέρες» opening the other days as rows with ticks (U-112) in the page itself. A range that
     ends before it starts, or two that overlap, say so on «Αποθήκευση». Every word a text node (U-65.6). -->
<StepScreen
	backHref={frame.backHref}
	onBack={() => {}}
	backLabel={frame.backLabel}
	backIcon="chevron-back"
	placement="menu"
	besideList
	eyebrow={frame.eyebrow}
	title={name}
	cancelLabel={m.doctor_photos_cancel({}, options)}
	saveLabel={m.doctor_photos_save({}, options)}
	saveLoading={hours.saving}
	{onCancel}
	onSave={save}
	testId="doctor-hours-day"
	cancelTestId="doctor-hours-day-cancel"
	saveTestId="doctor-hours-day-save"
>
	<SwitchCard
		title={m.doctor_hours_open({}, options)}
		line={day.open
			? m.doctor_hours_open_on({}, options)
			: m.doctor_hours_open_off({ day: name.toLocaleLowerCase(locale) }, options)}
		checked={day.open}
		onChange={(open) => change({ open })}
		testId="doctor-hours-day-open"
	/>
	{#if day.open}
		<!-- 🔴 D-W53-73 (`w-day-1440.png`): from 744 «Ίδιες ώρες σε άλλες ημέρες» beside «Προσθήκη διαστήματος». -->
		<Ranges
			{locale}
			ranges={day.ranges}
			onChange={(ranges) => change({ ranges })}
			after={copyButton}
			testId="doctor-hours-day-ranges"
		/>
	{/if}
	{#if refused}
		<p
			role="alert"
			data-testid="doctor-hours-day-error"
			class="mt-2.5 text-label-lg font-medium text-danger-text"
		>
			{doctorRangesErrorText(refused, locale)}
		</p>
	{/if}
	{#if !day.open}
		{@render copyButton()}
	{/if}
	{#if day.showCopy}
		<div class="mt-2">
			<CheckRows
				label={m.doctor_hours_copy({}, options)}
				options={others}
				values={day.copy}
				onToggle={(value) => {
					const other = DOCTOR_WEEKDAYS.find((entry) => entry === value);
					if (!other) return;
					change({
						copy: day.copy.includes(other)
							? day.copy.filter((entry) => entry !== other)
							: [...day.copy, other]
					});
				}}
				testId="doctor-hours-day-copy-rows"
			/>
		</div>
	{/if}
	{#if hours.failure}
		<p
			role="alert"
			data-testid="doctor-hours-day-failure"
			class="mt-3 text-label-lg font-medium text-danger-text"
		>
			{hours.failure}
		</p>
	{/if}
</StepScreen>
