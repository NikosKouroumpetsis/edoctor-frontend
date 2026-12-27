<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { readDoctorProfessionalValues } from '$modules/doctor-onboarding/lib/values';
	import ProfessionList from '../components/profession-list.svelte';
	import SubFrame from '../components/sub-frame.svelte';
	import { useDoctorOnboardingStep } from '../hooks/use-step.svelte';
	import type { DoctorOnboardingContext } from '../types';

	let props: DoctorOnboardingContext = $props();

	const controller = useDoctorOnboardingStep(() => props, 'specialty-list');
	const draft = controller.draft;
	const options = $derived({ locale: props.locale });
	const chosen = $derived(
		readDoctorProfessionalValues(draft.edits, controller.progress).professionalId
	);

	/** A row chosen: the specialty is the draft's, and the screen gives the step back (U-102: «πατάς ⇒ γυρίζει πίσω»). */
	function choose(professionalId: string) {
		draft.update('professional', { professionalId });
		controller.goBack();
	}
</script>

<!-- 35 · «Επιλέξτε ειδικότητα» (record §6.2.4): the search (accents and case aside: «καρδ» ⇒ the three cardiologies), then
     every specialty one under the other, the chosen one with its ✓. A choice goes back to the step, filled. Every name
     is the server's data, shown as text (U-65.6); no colour under the pointer (U-100). -->
<SubFrame
	context={props}
	title={m.doctor_onboarding_specialty_pick_title({}, options)}
	backHref={controller.hrefOf('specialty')}
	onBack={controller.goBack}
	testId="doctor-onboarding-specialty-list"
>
	<ProfessionList locale={props.locale} signedIn={controller.signedIn} {chosen} onChoose={choose} />
</SubFrame>
