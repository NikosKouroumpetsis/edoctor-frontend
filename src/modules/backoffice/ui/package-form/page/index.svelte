<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { focusFirstInvalid } from '$shared/lib/form';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { DateOfBirthField } from '$shared/ui/molecules/date-of-birth-field';
	import { NoteField } from '$shared/ui/molecules/note-field';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { STAFF_NOTE_MAX } from '$modules/backoffice/lib/licenses';
	import { STAFF_PACKAGE_UNITS_DIGITS } from '$modules/backoffice/lib/packages';
	import { PartMessage, useDoctorName } from '$modules/backoffice/ui/doctor-part';
	import { usePackageForm } from '../hooks';
	import type { PackageFormProps } from '../types';

	let { doctorId, locale, links }: PackageFormProps = $props();

	const options = $derived({ locale });
	const steps = useHistorySteps('backofficeDoctorPart');
	const leave = () => steps.leave(links.packages, 1);
	const form = usePackageForm({
		doctorId: () => doctorId,
		locale: () => locale,
		onDone: leave
	});
	const doctor = useDoctorName(() => doctorId);
	const endId = $props.id();
	let fields = $state<HTMLFormElement | null>(null);

	/** What is missing takes the focus where it is said: the button never looks dead (it may stand a screen below). */
	function save() {
		if (!form.submit()) void focusFirstInvalid(fields);
	}

	function back(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		leave();
	}

	/** The field shows only what it keeps: a letter typed or pasted leaves nothing. */
	function showKept(event: Event & { currentTarget: HTMLInputElement }) {
		if (event.currentTarget.value !== form.values.units)
			event.currentTarget.value = form.values.units;
	}
</script>

<!-- Wave 7.2 · screen 148 «Νέο πακέτο SMS»: the units, «Χωρίς λήξη» or the last day, a note of the team's — «Άκυρο ·
     Αποθήκευση». A page, never a window (U-102). Every word a text node (U-65.6). -->
<StepScreen
	eyebrow={doctor.name}
	title={m.backoffice_package_form_title({}, options)}
	subtitle={m.backoffice_package_form_lead({}, options)}
	backHref={links.packages}
	onBack={back}
	backLabel={m.backoffice_part_back({}, options)}
	backIcon="chevron-back"
	placement="menu"
	cancelLabel={m.backoffice_part_cancel({}, options)}
	saveLabel={m.backoffice_part_save({}, options)}
	saveLoading={form.saving}
	onCancel={leave}
	onSave={save}
	testId="backoffice-package-form"
	backTestId="backoffice-package-form-back"
	cancelTestId="backoffice-package-form-cancel"
	saveTestId="backoffice-package-form-save"
>
	<form
		bind:this={fields}
		novalidate
		onsubmit={(event) => {
			event.preventDefault();
			save();
		}}
	>
		<TextField
			bind:value={() => form.values.units, (typed) => form.setUnits(typed)}
			label={m.backoffice_package_form_units({}, options)}
			helperText={m.backoffice_package_form_units_help({}, options)}
			error={form.errors.units}
			size="lg"
			inputmode="numeric"
			autocomplete="off"
			maxlength={STAFF_PACKAGE_UNITS_DIGITS}
			oninput={showKept}
			data-testid="backoffice-package-form-units"
		/>
		<h3 id={endId} class="mt-6 mb-3 text-body-lg font-semibold text-foreground">
			{m.backoffice_package_form_end({}, options)}
		</h3>
		<RadioRows
			labelledby={endId}
			value={form.values.endless ? 'endless' : 'until'}
			options={[
				{ value: 'endless', label: m.backoffice_package_form_endless({}, options) },
				{ value: 'until', label: m.backoffice_package_form_until({}, options) }
			]}
			onChange={(value) => form.setEndless(value === 'endless')}
			frame="always"
			testId="backoffice-package-form-end"
		/>
		{#if !form.values.endless}
			<div class="mt-3" data-testid="backoffice-package-form-until">
				<DateOfBirthField
					variant="single"
					size="lg"
					allowFuture
					min={form.today}
					label={m.backoffice_license_form_until_label({}, options)}
					helperText={m.backoffice_part_day_help({}, options)}
					error={form.errors.until}
					bind:value={() => form.values.until, (until: string) => form.setUntil(until)}
				/>
			</div>
		{/if}
		<div class="mt-6">
			<NoteField
				label={m.backoffice_license_form_note({}, options)}
				labelAs="h3"
				placeholder={m.backoffice_license_form_note_placeholder({}, options)}
				value={form.values.note}
				counter={m.backoffice_part_count(
					{ count: form.values.note.length, limit: STAFF_NOTE_MAX },
					options
				)}
				error={null}
				maxLength={STAFF_NOTE_MAX}
				height="short"
				onInput={(typed) => form.setNote(typed)}
				testId="backoffice-package-form-note"
			/>
		</div>
		<!-- The page's own button is outside the form: with two fields Enter sends only a form that has one. -->
		<button type="submit" hidden tabindex="-1" aria-hidden="true"></button>
	</form>
	{#if form.failure}
		<PartMessage message={form.failure} testId="backoffice-package-form-failure" />
	{:else if form.unsure}
		<PartMessage
			message={m.backoffice_package_form_unsure({}, options)}
			tone="warm"
			action={{ label: m.backoffice_packages_to_list({}, options), onPress: leave }}
			testId="backoffice-package-form-unsure"
		/>
	{/if}
</StepScreen>
