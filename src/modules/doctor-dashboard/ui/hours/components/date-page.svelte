<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { mayDeleteHere } from '$shared/state/on-behalf';
	import { DateOfBirthField } from '$shared/ui/molecules/date-of-birth-field';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import {
		doctorHoursDayName,
		doctorOtherStartRanges,
		doctorRangesError,
		doctorRangesErrorText,
		sortDoctorRanges,
		type DoctorRangesError
	} from '$modules/doctor-dashboard/lib/hours';
	import type { DoctorHours } from '../hooks';
	import type { DoctorHoursDateDraft } from '../types';
	import Ranges from './ranges.svelte';

	let {
		locale,
		hours,
		date,
		frame,
		onCancel
	}: {
		locale: SupportedLocale;
		hours: DoctorHours;
		/** The date the address names (one that has a change: «Αλλαγή ημέρας»), `null` a new one. */
		date: string | null;
		frame: { backHref: string; backLabel: string; eyebrow: string | undefined };
		onCancel: () => void;
	} = $props();

	const options = $derived({ locale });
	const mayDelete = mayDeleteHere();
	// The server's own change of that date (D-W53-70.6), if it has one: «Αλλαγή ημέρας» with «Διαγραφή».
	const existing = $derived(
		date ? (hours.schedule?.dateChanges.find((change) => change.date === date) ?? null) : null
	);
	let draft = $state<DoctorHoursDateDraft | null>(null);
	const day = $derived<DoctorHoursDateDraft>(
		draft ?? {
			date: date ?? hours.today,
			open: existing?.kind === 'HOURS',
			ranges:
				existing?.kind === 'HOURS' ? sortDoctorRanges(existing.ranges) : doctorOtherStartRanges()
		}
	);
	let refused = $state<DoctorRangesError | 'past' | 'none' | null>(null);
	// Another date takes the old one's place, which deletes it: not for whoever may not delete.
	const held = $derived(!mayDelete && existing !== null && day.date !== existing.date);
	const kinds = $derived([
		{
			value: 'closed',
			label: m.doctor_hours_closed_all_day({}, options),
			detail: m.doctor_hours_closed_all_day_note({}, options)
		},
		{
			value: 'open',
			label: m.doctor_hours_other({}, options),
			detail: m.doctor_hours_other_note({}, options)
		}
	]);

	function change(next: Partial<DoctorHoursDateDraft>) {
		draft = { ...day, ...next };
		refused = null;
		hours.clearFailure();
	}

	/** 🔴 D-W53-61 (`sw.js` `hr-save` of `hrEx`): a day from today on, the ranges checked, then ONE replacement of it. */
	function save() {
		if (!day.date) {
			refused = 'none';
			return;
		}
		if (day.date < hours.today) {
			refused = 'past';
			return;
		}
		if (day.open) {
			refused = doctorRangesError(day.ranges);
			if (refused) return;
		}
		hours.save({
			kind: 'day',
			date: day.date,
			proposal: day.open
				? { kind: 'HOURS', ranges: sortDoctorRanges(day.ranges) }
				: { kind: 'CLOSED' },
			previous: existing?.date ?? null
		});
	}
</script>

<!-- 🔴 D-W53-61 / 67 (`sw.js` `hrExPage`, `89-hours/shots/m-ex.png`, `m-exopen.png`, `w-ex-1440.png`): «Μία ημέρα» — or
     «Αλλαγή ημέρας» for a date that has one, with «Διαγραφή» — a PAGE with «Άκυρο · Αποθήκευση» (U-102): the date (from
     today on, its whole name under it), «Κλειστά όλη την ημέρα» or «Άλλες ώρες» as two rows (U-112), and for the second
     its ranges. 🔴 D-W53-70.5: a day inside a vacation says «Η ημέρα είναι μέσα στις διακοπές σας.». -->
<StepScreen
	backHref={frame.backHref}
	onBack={() => {}}
	backLabel={frame.backLabel}
	backIcon="chevron-back"
	placement="menu"
	besideList
	eyebrow={frame.eyebrow}
	title={existing ? m.doctor_hours_change_day({}, options) : m.doctor_hours_one_day({}, options)}
	subtitle={m.doctor_hours_one_day_lead({}, options)}
	cancelLabel={m.doctor_photos_cancel({}, options)}
	saveLabel={m.doctor_photos_save({}, options)}
	saveLoading={hours.saving}
	saveDisabled={held}
	{onCancel}
	onSave={save}
	testId="doctor-hours-date"
	cancelTestId="doctor-hours-date-cancel"
	saveTestId="doctor-hours-date-save"
>
	<DateOfBirthField
		variant="single"
		size="lg"
		allowFuture
		min={hours.today}
		label={m.doctor_hours_date({}, options)}
		helperText={day.date ? doctorHoursDayName(day.date, locale) : undefined}
		error={refused === 'past'
			? m.doctor_hours_past({}, options)
			: refused === 'none'
				? m.date_of_birth_field_error_invalid({}, options)
				: undefined}
		bind:value={() => day.date, (next: string) => change({ date: next })}
	/>
	<div class="mt-4">
		<RadioRows
			label={m.doctor_hours_what({}, options)}
			value={day.open ? 'open' : 'closed'}
			options={kinds}
			frame="always"
			onChange={(value) => change({ open: value === 'open' })}
			testId="doctor-hours-date-kind"
		/>
	</div>
	{#if day.open}
		<Ranges
			{locale}
			ranges={day.ranges}
			onChange={(ranges) => change({ ranges })}
			testId="doctor-hours-date-ranges"
		/>
	{/if}
	{#if refused && refused !== 'past' && refused !== 'none'}
		<p
			role="alert"
			data-testid="doctor-hours-date-error"
			class="mt-2.5 text-label-lg font-medium text-danger-text"
		>
			{doctorRangesErrorText(refused, locale)}
		</p>
	{/if}
	{#if hours.failure}
		<p
			role="alert"
			data-testid="doctor-hours-date-failure"
			class="mt-3 text-label-lg font-medium text-danger-text"
		>
			{hours.failure}
		</p>
	{/if}
	{#if held}
		<p data-testid="doctor-hours-date-held" class="mt-3 text-body-sm text-muted-foreground">
			{m.backoffice_setup_days_held({}, options)}
		</p>
	{/if}
	{#if existing && mayDelete}
		<button
			type="button"
			disabled={hours.saving}
			onclick={() => hours.save({ kind: 'delete-day', date: existing.date })}
			data-testid="doctor-hours-date-delete"
			class="mt-5 flex min-h-touch min-w-touch items-center self-start text-body-md font-semibold text-accent transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
		>
			{m.doctor_hours_delete({}, options)}
		</button>
	{/if}
</StepScreen>
