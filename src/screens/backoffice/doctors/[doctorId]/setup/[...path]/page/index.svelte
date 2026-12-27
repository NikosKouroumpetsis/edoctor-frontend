<script lang="ts">
	import DoctorWork from '$modules/backoffice/ui/doctor-work';
	import DoctorPracticeSettings from '$modules/doctor-dashboard/ui/practice-settings';
	import DoctorProfile from '$modules/doctor-dashboard/ui/profile';
	import Correction from '../components/correction.svelte';
	import { useBackofficeSetupScreen } from '../hooks';
	import type { BackofficeSetupScreenProps } from '../types';

	let { data }: BackofficeSetupScreenProps = $props();

	const screen = useBackofficeSetupScreen(() => data);
	const setup = $derived(screen.setup);
</script>

<!-- Wave 7.2 · screen 151: the doctor's own «Το προφίλ μου» and «Ρυθμίσεις ιατρείου» (`doctor-dashboard`) under the team's bar,
     for the doctor the address names. One route, so the visit and what was read stay while a section opens another. -->
{#key screen.doctorId}
	<DoctorWork
		locale={screen.locale}
		doctorId={screen.doctorId}
		cardHref={screen.cardHref}
		areas={screen.areas}
		pathOf={screen.pathOf}
		isInside={(url) => screen.isInside(url)}
	>
		{#if setup.area === 'profile'}
			{@const kind = setup.correction}
			{#snippet correction()}
				{#if kind}
					<Correction
						locale={screen.locale}
						{kind}
						backHref={screen.sectionHref}
						readDescription={screen.readDescription}
					/>
				{/if}
			{/snippet}
			<DoctorProfile
				locale={screen.locale}
				address={setup.address}
				readDescription={screen.readDescription}
				correction={kind ? correction : undefined}
			/>
		{:else}
			<DoctorPracticeSettings
				locale={screen.locale}
				address={setup.address}
				fromBooking={screen.fromBooking}
				phone={screen.phone}
			/>
		{/if}
	</DoctorWork>
{/key}
