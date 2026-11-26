<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { ChipGroup } from '$shared/ui/molecules/chip-group';
	import { Chip } from '$shared/ui/primitives/chip';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { DOCTOR_SLOT_STEP_DEFAULT, DOCTOR_SLOT_STEPS } from '$modules/doctor-dashboard/config';
	import { doctorStepExample } from '$modules/doctor-dashboard/lib/hours';
	import type { DoctorHours } from '../hooks';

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

	const options = $derived({ locale });
	const saved = $derived(hours.schedule?.slotStepMinutes ?? DOCTOR_SLOT_STEP_DEFAULT);
	let draft = $state<number | null>(null);
	const step = $derived(draft ?? saved);
	const labelId = 'doctor-hours-step-label';
</script>

<!-- 🔴 D-W53-65 · D-W53-67 (`sw.js` `hrStepPage`, `89-hours/shots/m-step.png`): «Κάθε πότε ξεκινά ένα ραντεβού», a PAGE
     with «Άκυρο · Αποθήκευση» (U-102) — its line, the five steps of the server (15 / 20 / 30 / 45 / 60) as one choice of
     pills (the sign-up's durations, `onboarding/steps/page/price.svelte`; 🔴 D-W53-73 the chosen one ringed 2, no fill,
     bold — `ring`), «Π.χ. 09:00, 09:30, 10:00…»; «Αποθήκευση»
     waits for a change. A step of an older schedule outside the five reads as it is, none of the pills chosen. -->
<StepScreen
	backHref={frame.backHref}
	onBack={() => {}}
	backLabel={frame.backLabel}
	backIcon="chevron-back"
	placement="menu"
	besideList
	eyebrow={frame.eyebrow}
	title={m.doctor_hours_step({}, options)}
	subtitle={m.doctor_hours_step_lead({}, options)}
	cancelLabel={m.doctor_photos_cancel({}, options)}
	saveLabel={m.doctor_photos_save({}, options)}
	saveDisabled={step === saved}
	saveLoading={hours.saving}
	{onCancel}
	onSave={() => hours.save({ kind: 'change', change: { slotStepMinutes: step } })}
	testId="doctor-hours-step-page"
	cancelTestId="doctor-hours-step-cancel"
	saveTestId="doctor-hours-step-save"
>
	<span id={labelId} class="sr-only">{m.doctor_hours_step_label({}, options)}</span>
	<ChipGroup type="single" aria-labelledby={labelId} data-testid="doctor-hours-steps">
		{#each DOCTOR_SLOT_STEPS as minutes (minutes)}
			<Chip
				label={m.doctor_hours_step_option({ minutes }, options)}
				variant="ring"
				hover={false}
				selected={step === minutes}
				onclick={() => {
					draft = minutes;
					hours.clearFailure();
				}}
				data-testid={`doctor-hours-step-${minutes}`}
			/>
		{/each}
	</ChipGroup>
	<p data-testid="doctor-hours-step-example" class="mt-2 text-body-sm text-muted-foreground">
		{doctorStepExample(step, locale)}
	</p>
	{#if hours.failure}
		<p
			role="alert"
			data-testid="doctor-hours-step-failure"
			class="mt-3 text-label-lg font-medium text-danger-text"
		>
			{hours.failure}
		</p>
	{/if}
</StepScreen>
