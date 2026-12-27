<script lang="ts">
	import DoctorWork from '$modules/backoffice/ui/doctor-work';
	import OnboardingDraftHost from '$modules/doctor-onboarding/ui/draft-host';
	import Steps from '../components/steps.svelte';
	import { useBackofficeRegistrationScreen } from '../hooks';
	import type { BackofficeRegistrationScreenProps } from '../types';

	let { data }: BackofficeRegistrationScreenProps = $props();

	const screen = useBackofficeRegistrationScreen(() => data);
</script>

<!-- Wave 7.2 · screen 150: the doctor's own sign-up (`doctor-onboarding/ui/steps`) under the team's bar, for the doctor the
     address names. A draft of its own, inside the visit: what is typed for one doctor never meets another's. -->
{#key screen.doctorId}
	<DoctorWork
		locale={screen.locale}
		doctorId={screen.doctorId}
		cardHref={screen.cardHref}
		pathOf={screen.pathOf}
		isInside={(url) => screen.isInside(url)}
	>
		<OnboardingDraftHost>
			<Steps screen={screen.screen} context={screen.context} />
		</OnboardingDraftHost>
	</DoctorWork>
{/key}
