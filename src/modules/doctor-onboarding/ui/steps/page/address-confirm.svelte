<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { ADDRESS_MAP, isCompleteAddress, townPointQuery } from '$shared/lib/address-search';
	import { AddressFields } from '$shared/ui/molecules/address-fields';
	import { readDoctorAddressValues } from '$modules/doctor-onboarding/lib/values';
	import Frame from '../components/frame.svelte';
	import { useDoctorOnboardingStep } from '../hooks/use-step.svelte';
	import type { DoctorOnboardingContext } from '../types';

	let props: DoctorOnboardingContext = $props();

	const controller = useDoctorOnboardingStep(() => props, 'address-confirm');
	const draft = controller.draft;
	const options = $derived({ locale: props.locale });
	const values = $derived(readDoctorAddressValues(draft.edits, controller.progress));
	const complete = $derived(isCompleteAddress(values));
	let looking = $state(false);

	/**
	 * «Επόμενο» writes nothing yet (the pin writes the address). A typed address, which has no point, first asks our own
	 * catalogue for its town's centre (B-8, D-W3-12: the public location suggestions, no Google) so the pin starts there —
	 * Athens when the catalogue does not know it or does not answer.
	 */
	async function next() {
		if (!complete || looking) return;
		if (values.latitude === null || values.longitude === null) {
			looking = true;
			const town = await controller.client
				.fetchQuery(townPointQuery(values.city, props.locale))
				.catch(() => null);
			looking = false;
			draft.update('office', town ?? ADDRESS_MAP.athens);
		}
		controller.goNext();
	}
</script>

<!-- 37 · «Επιβεβαιώστε τη διεύθυνση» (record §6.7.3, Airbnb's 9.32.11): the joined fields — the country (read only), the
     street and number in one line (D-W3-04: the server splits it), the postal code (digits and a space only, 5 digits:
     «Ο ταχυδρομικός κώδικας έχει 5 ψηφία.»), the town. A chosen suggestion fills them («Τη συμπληρώσαμε για εσάς»);
     otherwise they are typed. 🔴 D-W53-03: the group is the shared one (`AddressFields`), the one a new office types in. -->
<Frame
	{controller}
	context={props}
	title={m.doctor_onboarding_address_confirm_title({}, options)}
	subtitle={values.source === 'google'
		? m.doctor_onboarding_address_confirm_subtitle({}, options)
		: m.doctor_onboarding_address_confirm_subtitle_manual({}, options)}
	next={{ disabled: !complete, loading: looking, onClick: () => void next() }}
	testId="doctor-onboarding-address-confirm"
>
	<AddressFields
		{values}
		labels={{
			country: m.doctor_onboarding_address_confirm_country({}, options),
			countryValue: m.doctor_onboarding_address_confirm_country_greece({}, options),
			street: m.doctor_onboarding_address_confirm_street({}, options),
			postalCode: m.doctor_onboarding_address_confirm_postal_code({}, options),
			city: m.doctor_onboarding_address_confirm_city({}, options),
			postalCodeError: m.doctor_onboarding_address_confirm_postal_code_error({}, options)
		}}
		onChange={(edits) => draft.update('office', edits)}
		testId="doctor-onboarding"
	/>
</Frame>
