<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { officeDetailsWords } from '$shared/lib/office-form';
	import { PlaceDetails } from '$shared/ui/organisms/place-details';
	import { isDoctorOnboardingPhoneRefusal } from '$modules/doctor-onboarding/api/progress';
	import {
		DOCTOR_OFFICE_DETAILS_FIELDS,
		toDoctorOfficeDetailsInput
	} from '$modules/doctor-onboarding/lib/payload';
	import { isValidPhone, readGettingThere } from '$modules/doctor-onboarding/lib/validation';
	import { readDoctorOfficeDetailsValues } from '$modules/doctor-onboarding/lib/values';
	import Frame from '../components/frame.svelte';
	import { useDoctorOnboardingStep } from '../hooks/use-step.svelte';
	import type { DoctorOnboardingContext } from '../types';

	let props: DoctorOnboardingContext = $props();

	const controller = useDoctorOnboardingStep(() => props, 'office');
	const draft = controller.draft;
	const options = $derived({ locale: props.locale });
	const values = $derived(
		readDoctorOfficeDetailsValues(draft.edits, controller.progress, props.showPhoneNumber)
	);
	// 🔴 W8-Σ1: what is sent is the number in the server's form (E.164), never the national digits as typed.
	const phoneNumber = $derived(props.toPhoneNumber(values.phone));
	const complete = $derived(isValidPhone(values.phone) && phoneNumber !== null);
	let phoneLeft = $state(false);
	// The server refused this number (W8-Σ1): its field says so until it changes.
	let phoneRefused = $state(false);

	/** A new floor; the ground floor lets the elevator go, which means nothing there (`doctor.js`, record §6.8). */
	function setFloor(floor: number) {
		draft.update('office', floor === 0 ? { floor, elevator: false } : { floor });
	}

	/**
	 * «Επόμενο» (record §6.8, D-W3-04): the office's `details` group — and `amenities` with the elevator off when the
	 * office comes down to the ground floor with an elevator on the server, in the same write. Then its edits go. A
	 * refused phone is said under its field, not by the frame (W8-Σ1).
	 */
	async function commit(): Promise<boolean> {
		if (!complete || phoneNumber === null) return false;
		const input = toDoctorOfficeDetailsInput(
			{ ...values, phone: phoneNumber },
			controller.progress?.office ?? null
		);
		const answer = await controller.save([{ kind: 'office', input }], (error) => {
			phoneRefused = isDoctorOnboardingPhoneRefusal(error);
			return phoneRefused;
		});
		if (answer) {
			draft.clear(
				'office',
				input.amenities
					? [...DOCTOR_OFFICE_DETAILS_FIELDS, 'elevator']
					: DOCTOR_OFFICE_DETAILS_FIELDS
			);
		}
		return Boolean(answer);
	}

	async function next() {
		if (await commit()) controller.goNext();
	}
</script>

<!-- 38 · «Πώς θα σας βρουν οι ασθενείς;» (record §6.8, U-110.3): the office's phone (required here, said wrong once the
     field is left or the server refused it, W8-Σ1), the floor as Airbnb's counter — one 64 box, «Όροφος» inside, «−»
     and «+» in 36 circles (W8-Δ4) — in the profile's words, the ground floor first (D-W3-26), −1 to 20; and the
     optional directions with their count. 🔴 U-65.6: the phone stops at 16, the directions at 1000; both show back as
     text. Nothing takes a colour under the pointer (U-100, D-W3-27). -->
<Frame
	{controller}
	context={props}
	title={m.doctor_onboarding_office_title({}, options)}
	subtitle={m.doctor_onboarding_office_subtitle({}, options)}
	next={{ disabled: !complete, onClick: () => void next() }}
	commit={complete ? commit : undefined}
	testId="doctor-onboarding-office"
>
	<!-- 🔴 D-W53-39 (card w53-w2): the shared fields of a place — the same ones «Το ιατρείο» of the dashboard writes. -->
	<PlaceDetails
		labels={officeDetailsWords(props.locale)}
		phone={values.phone}
		phoneError={phoneRefused || (phoneLeft && values.phone.trim() !== '' && !complete)
			? m.doctor_onboarding_office_phone_error({}, options)
			: undefined}
		floor={values.floor}
		directions={values.gettingThere}
		onPhone={(phone) => {
			phoneRefused = false;
			draft.update('office', { phone });
		}}
		onPhoneBlur={() => (phoneLeft = true)}
		onFloor={setFloor}
		onDirections={(gettingThere) =>
			draft.update('office', { gettingThere: readGettingThere(gettingThere) })}
		phoneTestId="doctor-onboarding-office-phone"
		directionsTestId="doctor-onboarding-getting-there"
	/>
</Frame>
