<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { DOCTOR_ONBOARDING_NAME_MAX_LENGTH } from '$modules/doctor-onboarding/config';
	import { isValidDoctorName } from '$modules/doctor-onboarding/lib/validation';
	import type { DoctorCorrection } from '../hooks';

	let { locale, correction }: { locale: SupportedLocale; correction: DoctorCorrection } = $props();

	const options = $derived({ locale });
	const values = $derived(correction.values);
	let touched = $state({ firstName: false, lastName: false });
</script>

<!-- The two names, as 34 «Τα στοιχεία σας» of the sign-up asks for them, one under the other. -->
<div class="flex flex-col gap-3.5">
	<TextField
		label={m.auth_register_first_name_label({}, options)}
		value={values.firstName}
		size="lg"
		autocomplete="off"
		maxlength={DOCTOR_ONBOARDING_NAME_MAX_LENGTH}
		invalid={touched.firstName && !isValidDoctorName(values.firstName)}
		onChangeText={(firstName) => correction.rename({ firstName })}
		onblur={() => (touched.firstName = true)}
		data-testid="doctor-correction-first-name"
	/>
	<TextField
		label={m.auth_register_last_name_label({}, options)}
		value={values.lastName}
		size="lg"
		autocomplete="off"
		maxlength={DOCTOR_ONBOARDING_NAME_MAX_LENGTH}
		invalid={touched.lastName && !isValidDoctorName(values.lastName)}
		onChangeText={(lastName) => correction.rename({ lastName })}
		onblur={() => (touched.lastName = true)}
		data-testid="doctor-correction-last-name"
	/>
</div>
