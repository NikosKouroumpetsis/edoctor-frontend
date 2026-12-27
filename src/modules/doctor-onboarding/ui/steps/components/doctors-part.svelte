<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import type { DoctorOnboardingSection } from '$modules/doctor-onboarding/api/progress';
	import { buildDoctorsPart } from '$modules/doctor-onboarding/lib/content';

	let {
		locale,
		missing,
		failure
	}: {
		locale: SupportedLocale;
		/** What the server still waits for (`stillMissing`): of it, only the doctor's own part is said here. */
		missing: readonly DoctorOnboardingSection[];
		/** Why the sign-up did not leave, in words; `null` none. */
		failure: string | null;
	} = $props();

	const lines = $derived(buildDoctorsPart(missing, locale));
</script>

<!-- Wave 7.2 · screen 150, «Ασφάλιση και όροι» for the eDoctor team: in the place of the acceptance, what the doctor does. -->
{#if lines.length > 0}
	<section class="mt-section flex flex-col gap-2" data-testid="doctor-onboarding-doctors-part">
		<h2 class="text-body-lg font-semibold text-foreground">
			{m.backoffice_registration_doctors_part({}, { locale })}
		</h2>
		{#each lines as line (line)}
			<p class="text-body-md text-muted-foreground">{line}</p>
		{/each}
	</section>
{/if}
{#if failure}
	<div class="mt-4">
		<InlineNotice
			variant="danger"
			role="alert"
			message={failure}
			testId="doctor-onboarding-hand-over-error"
		/>
	</div>
{/if}
