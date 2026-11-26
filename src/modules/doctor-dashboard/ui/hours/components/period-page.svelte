<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { addCalendarDays } from '$shared/lib/calendar-day';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { DateOfBirthField } from '$shared/ui/molecules/date-of-birth-field';
	import { SwitchCard } from '$shared/ui/molecules/switch-card';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { doctorHoursDayStart } from '$modules/doctor-dashboard/lib/hours';
	import type { DoctorHours } from '../hooks';
	import type { DoctorHoursPeriodDraft } from '../types';

	let {
		locale,
		hours,
		frame,
		onCancel
	}: {
		locale: SupportedLocale;
		hours: DoctorHours;
		frame: { backHref: string; backLabel: string; eyebrow: string | undefined };
		onCancel: () => void;
	} = $props();

	// `sw.js` `hr-perend`: an end switched on first lies 90 days after the start.
	const FIRST_END_DAYS = 90;
	const options = $derived({ locale });
	// 🔴 D-W53-70.2: the period as it is saved — its start (today when it began earlier), and an end only when the server
	// does not say `openEnded` (the far constant of «χωρίς λήξη» is never a date of the page's).
	const saved = $derived<DoctorHoursPeriodDraft>({
		from: hours.schedule && hours.schedule.from > hours.today ? hours.schedule.from : hours.today,
		end: hours.schedule ? !hours.schedule.openEnded : false,
		to: hours.schedule?.until ?? ''
	});
	let draft = $state<DoctorHoursPeriodDraft | null>(null);
	const period = $derived(draft ?? saved);
	let refused = $state(false);

	function change(next: Partial<DoctorHoursPeriodDraft>) {
		draft = { ...period, ...next };
		refused = false;
		hours.clearFailure();
	}

	/**
	 * 🔴 D-W53-65 / 70.2 (`sw.js` `hr-save` of `hrPer`): an end before the start says so; then only what changed — the
	 * start as Athens' midnight of its day, the end the same or `null` «Από σήμερα, χωρίς λήξη». Nothing changed ⇒ back.
	 */
	function save() {
		if (period.end && !(period.to && period.from && period.to >= period.from)) {
			refused = true;
			return;
		}
		const change: { from?: string; until?: string | null } = {};
		if (period.from && period.from !== saved.from) change.from = doctorHoursDayStart(period.from);
		if (period.end !== saved.end || (period.end && period.to !== saved.to)) {
			change.until = period.end ? doctorHoursDayStart(period.to) : null;
		}
		if (change.from === undefined && change.until === undefined) {
			onCancel();
			return;
		}
		hours.save({ kind: 'change', change });
	}
</script>

<!-- 🔴 D-W53-65 · D-W53-70.2 (`sw.js` `hrPerPage`, `89-hours/shots/m-period.png`, `m-season.png`): «Περίοδος», a PAGE with
     «Άκυρο · Αποθήκευση» (U-102) — its line, «Από» (from today on), «Με ημερομηνία λήξης» and with it «Έως» beside «Από».
     Off is «Από σήμερα, χωρίς λήξη»: the server keeps it with no end of its own (never «+1 χρόνος»). -->
<StepScreen
	backHref={frame.backHref}
	onBack={() => {}}
	backLabel={frame.backLabel}
	backIcon="chevron-back"
	placement="menu"
	besideList
	eyebrow={frame.eyebrow}
	title={m.doctor_hours_period({}, options)}
	subtitle={m.doctor_hours_period_lead({}, options)}
	cancelLabel={m.doctor_photos_cancel({}, options)}
	saveLabel={m.doctor_photos_save({}, options)}
	saveLoading={hours.saving}
	{onCancel}
	onSave={save}
	testId="doctor-hours-period-page"
	cancelTestId="doctor-hours-period-cancel"
	saveTestId="doctor-hours-period-save"
>
	<div class="grid grid-cols-2 gap-2.5">
		<DateOfBirthField
			variant="single"
			size="lg"
			allowFuture
			min={hours.today}
			label={m.doctor_hours_from({}, options)}
			bind:value={() => period.from, (next: string) => change({ from: next })}
		/>
		{#if period.end}
			<DateOfBirthField
				variant="single"
				size="lg"
				allowFuture
				min={period.from || hours.today}
				label={m.doctor_hours_to({}, options)}
				bind:value={() => period.to, (next: string) => change({ to: next })}
			/>
		{/if}
	</div>
	<SwitchCard
		title={m.doctor_hours_period_end({}, options)}
		line={period.end
			? m.doctor_hours_period_end_on({}, options)
			: m.doctor_hours_period_end_off({}, options)}
		checked={period.end}
		onChange={(end) =>
			change({
				end,
				to: end && !period.to ? (addCalendarDays(period.from, FIRST_END_DAYS) ?? '') : period.to
			})}
		testId="doctor-hours-period-end"
	/>
	{#if refused}
		<p
			role="alert"
			data-testid="doctor-hours-period-error"
			class="mt-2.5 text-label-lg font-medium text-danger-text"
		>
			{m.doctor_hours_period_order({}, options)}
		</p>
	{/if}
	{#if hours.failure}
		<p
			role="alert"
			data-testid="doctor-hours-period-failure"
			class="mt-3 text-label-lg font-medium text-danger-text"
		>
			{hours.failure}
		</p>
	{/if}
</StepScreen>
