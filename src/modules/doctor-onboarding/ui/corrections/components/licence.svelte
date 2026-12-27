<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { DateOfBirthField } from '$shared/ui/molecules/date-of-birth-field';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { DOCTOR_ONBOARDING_LICENSE_NUMBER_MAX_LENGTH } from '$modules/doctor-onboarding/config';
	import { isValidLicenseNumber } from '$modules/doctor-onboarding/lib/validation';
	import type { DoctorCorrection } from '../hooks';

	let {
		locale,
		correction,
		half = $bindable(false),
		unfinished = false
	}: {
		locale: SupportedLocale;
		correction: DoctorCorrection;
		/** Something is typed in the day's boxes that is no day yet: it is never «no day». */
		half?: boolean;
		/** «Αποθήκευση» was pressed over a half typed day: the field says so. */
		unfinished?: boolean;
	} = $props();

	const options = $derived({ locale });
	const values = $derived(correction.values);
	let typed = $state(false);
	$effect(() => {
		half = typed && values.licenseObtainedDate === '';
	});
</script>

<!-- The number and the day, as 35 «Η ειδικότητά σας» of the sign-up asks for them: both optional, a blank one clears it. -->
<div class="flex flex-col gap-3.5">
	<TextField
		label={m.doctor_onboarding_specialty_license_number({}, options)}
		value={values.licenseNumber}
		size="lg"
		autocomplete="off"
		maxlength={DOCTOR_ONBOARDING_LICENSE_NUMBER_MAX_LENGTH}
		invalid={!isValidLicenseNumber(values.licenseNumber)}
		onChangeText={(licenseNumber) => correction.change({ licenseNumber })}
		data-testid="doctor-correction-licence-number"
	/>
	<DateOfBirthField
		variant="single"
		label={m.doctor_onboarding_specialty_license_date({}, options)}
		size="lg"
		bind:typed
		error={unfinished && half ? m.date_of_birth_field_error_invalid({}, options) : undefined}
		bind:value={
			() => values.licenseObtainedDate,
			(licenseObtainedDate: string) => correction.change({ licenseObtainedDate })
		}
	/>
</div>
