<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { DoctorProfessionList } from '$modules/doctor-onboarding/ui/steps';
	import Licence from '../components/licence.svelte';
	import Name from '../components/name.svelte';
	import { useDoctorCorrection } from '../hooks';
	import type { DoctorCorrectionProps } from '../types';

	let { locale, kind, backHref, onClose, onSaved }: DoctorCorrectionProps = $props();

	const options = $derived({ locale });
	const correction = useDoctorCorrection({
		locale: () => locale,
		kind: () => kind,
		onClose: () => onClose(),
		onSaved: () => onSaved()
	});
	const title = $derived(
		kind === 'name'
			? m.backoffice_setup_name_title({}, options)
			: kind === 'profession'
				? m.doctor_my_specialty_specialty({}, options)
				: m.doctor_my_specialty_licence({}, options)
	);
	const subtitle = $derived(
		kind === 'name'
			? m.backoffice_setup_name_lead({}, options)
			: kind === 'profession'
				? m.backoffice_setup_profession_lead({}, options)
				: m.backoffice_setup_licence_lead({}, options)
	);
	let dayHalf = $state(false);
	let dayUnfinished = $state(false);

	function save() {
		// A day left half is said under its field; written as it is, it would clear the one that stands.
		if (kind === 'licence' && dayHalf) {
			dayUnfinished = true;
			return;
		}
		void correction.save();
	}

	const frame = $derived({
		title,
		backHref,
		// «‹» is a link to the section: a plain press follows it.
		onBack: () => {},
		backLabel: m.doctor_my_profile_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		besideList: true,
		onCancel: onClose,
		testId: `doctor-correction-${kind}`,
		backTestId: 'doctor-correction-back'
	});
</script>

<!-- Wave 7.2 · screen 151 (U-207.1, U-209.2): what the doctor only reads under «Όνομα και περιγραφή» and «Ειδικότητα και
     εξειδικεύσεις», corrected by the eDoctor team — a PAGE in the section's place, as the profile's other forms («Κοινωνικά
     δίκτυα»), with the sign-up's own fields, list and rules. 🔴 U-65.6: what is typed is a field's value, never HTML. -->
{#if correction.state === 'ready'}
	<StepScreen
		{...frame}
		{subtitle}
		cancelLabel={m.doctor_photos_cancel({}, options)}
		saveLabel={m.doctor_photos_save({}, options)}
		saveDisabled={!correction.complete}
		saveLoading={correction.saving}
		barNote={kind !== 'profession'
			? undefined
			: correction.changed
				? m.backoffice_setup_profession_changed({}, options)
				: ''}
		onSave={save}
		cancelTestId="doctor-correction-cancel"
		saveTestId="doctor-correction-save"
	>
		{#if kind === 'profession'}
			<DoctorProfessionList
				{locale}
				signedIn={correction.signedIn}
				chosen={correction.values.professionalId}
				onChoose={(professionalId) => correction.change({ professionalId })}
			/>
		{:else}
			<form
				novalidate
				onsubmit={(event) => {
					event.preventDefault();
					save();
				}}
			>
				{#if kind === 'name'}
					<Name {locale} {correction} />
				{:else}
					<Licence {locale} {correction} bind:half={dayHalf} unfinished={dayUnfinished} />
				{/if}
			</form>
		{/if}
		{#if correction.failure}
			<p
				role="alert"
				class="mt-3 text-label-lg font-medium text-danger-text"
				data-testid="doctor-correction-failure"
			>
				{correction.failure}
			</p>
		{/if}
	</StepScreen>
{:else}
	<StepScreen
		{...frame}
		cancelLabel={null}
		saveLabel={m.doctor_my_profile_back({}, options)}
		onSave={onClose}
		bar={correction.state === 'failed'}
	>
		{#if correction.state === 'failed'}
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => correction.retry()}
				testId="doctor-correction-error"
				actionTestId="doctor-correction-retry"
			/>
		{:else}
			<div aria-busy="true" aria-label={title} class="grid gap-3">
				<Skeleton class="h-row-lg w-full rounded-md" />
				<Skeleton class="h-row-lg w-full rounded-md" />
			</div>
		{/if}
	</StepScreen>
{/if}
