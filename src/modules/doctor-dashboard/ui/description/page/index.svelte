<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { ExpandableText } from '$shared/ui/molecules/expandable-text';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoteField } from '$shared/ui/molecules/note-field';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { DOCTOR_DESCRIPTION_MAX_LENGTH } from '$modules/doctor-dashboard/config';
	import { useDoctorDescription } from '../hooks';
	import type { DoctorDescriptionProps } from '../types';

	let { locale, readDescription, backHref, onClose, onSaved }: DoctorDescriptionProps = $props();

	const options = $derived({ locale });
	const title = $derived(m.doctor_my_about_description({}, options));
	const description = useDoctorDescription({
		locale: () => locale,
		read: () => readDescription,
		onClose: () => onClose(),
		onSaved: () => onSaved()
	});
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
		testId: 'doctor-description',
		backTestId: 'doctor-description-back'
	});
</script>

<!-- Wave 7.2 · screen 151 (U-207.2), «Περιγραφή» of «Όνομα και περιγραφή» for the eDoctor team, who alone writes it: a PAGE
     in the section's place, as the profile's other forms. Plain words in Greek, a line for each paragraph, and under the
     field the same words as the public page draws them (its own `ExpandableText`, six lines before «Διαβάστε
     περισσότερα»). 🔴 U-65.6: what is typed is a field's value and a text node, never HTML. -->
{#if description.state === 'ready'}
	<StepScreen
		{...frame}
		subtitle={m.backoffice_setup_description_lead({}, options)}
		cancelLabel={m.doctor_photos_cancel({}, options)}
		saveLabel={m.doctor_photos_save({}, options)}
		saveDisabled={!description.complete}
		saveLoading={description.saving}
		onSave={() => void description.save()}
		cancelTestId="doctor-description-cancel"
		saveTestId="doctor-description-save"
	>
		<NoteField
			label={title}
			labelAs="hidden"
			placeholder=""
			value={description.text}
			counter={m.backoffice_setup_description_counter(
				{ count: description.text.length, limit: DOCTOR_DESCRIPTION_MAX_LENGTH },
				options
			)}
			error={description.failure}
			maxLength={DOCTOR_DESCRIPTION_MAX_LENGTH}
			height="review"
			onInput={(next) => description.type(next)}
			testId="doctor-description-field"
		/>
		{#if description.preview}
			<h3 class="mt-5 mb-2 text-title-sm font-semibold text-foreground">
				{m.backoffice_setup_description_preview({}, options)}
			</h3>
			<div lang={locale === 'el' ? undefined : 'el'}>
				<ExpandableText
					text={description.preview}
					moreLabel={m.doctor_expand({}, options)}
					lines={6}
					chevron
					textClass="text-body-sm tablet:text-body-lg"
					buttonClass="mt-1"
					buttonTextClass="tablet:text-body-lg"
					testId="doctor-description-preview"
				/>
			</div>
		{/if}
	</StepScreen>
{:else}
	<StepScreen
		{...frame}
		cancelLabel={null}
		saveLabel={m.doctor_my_profile_back({}, options)}
		onSave={onClose}
		bar={description.state === 'failed'}
	>
		{#if description.state === 'failed'}
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => description.retry()}
				testId="doctor-description-error"
				actionTestId="doctor-description-retry"
			/>
		{:else}
			<div aria-busy="true" aria-label={title} class="grid gap-3">
				<Skeleton class="h-placeholder-lg w-full rounded-md" />
			</div>
		{/if}
	</StepScreen>
{/if}
