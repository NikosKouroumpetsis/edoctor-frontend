<script lang="ts">
	import { getDoctorWork } from '$modules/backoffice/ui/doctor-work';
	import { getOnboardingDraft } from '$modules/doctor-onboarding/ui/draft-host';
	import {
		DoctorOnboardingSteps,
		type DoctorOnboardingContext
	} from '$modules/doctor-onboarding/ui/steps';
	import type { DoctorOnboardingScreen } from '$modules/doctor-onboarding/lib/steps';

	let { screen, context }: { screen: DoctorOnboardingScreen; context: DoctorOnboardingContext } =
		$props();

	// What was typed and not sent with «Επόμενο» lives in this doctor's draft: leaving the sign-up asks about it first.
	const work = getDoctorWork();
	const draft = getOnboardingDraft();
	$effect(() => work.watch(() => draft.dirty));
</script>

<DoctorOnboardingSteps {screen} {...context} />
