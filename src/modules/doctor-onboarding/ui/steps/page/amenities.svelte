<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { officeAmenityWords } from '$shared/lib/office-form';
	import { AmenityPicker } from '$shared/ui/organisms/amenity-picker';
	import {
		DOCTOR_AMENITY_FIELDS,
		toDoctorAmenitiesInput
	} from '$modules/doctor-onboarding/lib/payload';
	import {
		readDoctorAmenitiesValues,
		readDoctorOfficeDetailsValues
	} from '$modules/doctor-onboarding/lib/values';
	import Frame from '../components/frame.svelte';
	import { useDoctorOnboardingStep } from '../hooks/use-step.svelte';
	import type { DoctorOnboardingContext } from '../types';

	let props: DoctorOnboardingContext = $props();

	const controller = useDoctorOnboardingStep(() => props, 'amenities');
	const draft = controller.draft;
	const options = $derived({ locale: props.locale });
	const floor = $derived(readDoctorOfficeDetailsValues(draft.edits, controller.progress).floor);
	const values = $derived(readDoctorAmenitiesValues(draft.edits, controller.progress, floor));

	/** «Επόμενο» (record §6.8): the office's `amenities` group, every detail with its parent (Ε6); then its edits go. */
	async function commit(): Promise<boolean> {
		const answer = await controller.save([
			{ kind: 'office', input: { amenities: toDoctorAmenitiesInput(values, floor) } }
		]);
		if (answer) draft.clear('office', DOCTOR_AMENITY_FIELDS);
		return Boolean(answer);
	}

	async function next() {
		if (await commit()) controller.goNext();
	}
</script>

<!-- 38 · «Τι θα βρουν οι ασθενείς στο ιατρείο;» (record §6.8, U-110.2 / U-112.1): the choices as cards one under the
     other, never tiles; Parking and «Πρόσβαση ΑμεΑ» open their details under them, 24 in, which go when their card is let
     go (Ε6); the elevator only off the ground floor. All optional. Nothing takes a colour under the pointer (U-100).
     🔴 D-W53-39 (card w53-w2): the shared cards — the same ones «Παροχές» of «Το ιατρείο» shows. -->
<Frame
	{controller}
	context={props}
	title={m.doctor_onboarding_amenities_title({}, options)}
	subtitle={m.doctor_onboarding_amenities_subtitle({}, options)}
	next={{ onClick: () => void next() }}
	{commit}
	testId="doctor-onboarding-amenities"
>
	<AmenityPicker
		labels={officeAmenityWords(props.locale, floor)}
		value={values}
		{floor}
		onChange={(next) => draft.update('office', next)}
		testId="doctor-onboarding-amenity"
		parkingTestId="doctor-onboarding-parking-kind"
		accessTestId="doctor-onboarding-access-detail"
	/>
</Frame>
