<script lang="ts">
	import { DoctorBrandLink } from '$modules/doctor-dashboard/ui/frame';
	import TillSetup from '$modules/till/ui/setup';
	import { useDoctorTillSetupScreen } from '../hooks';

	const screen = useDoctorTillSetupScreen();
</script>

{#snippet brand()}
	<DoctorBrandLink href={screen.homeHref} locale={screen.locale} />
{/snippet}

<!-- 🔴 Wave 6.1 · screen 97 «Οδηγός πρώτης ρύθμισης» (D-W61-A6 … AG) inside the doctor's gate, in the steps' own frame (the
     doctor's frame draws no bar here): the till's module, with what only the screen may compose from the doctor's (a
     module never imports another, D-W61-03) — the mark, the offices, the profile's first values, the way back, the
     doctor's readiness made old by a write. An ended licence draws nothing while «Ρυθμίσεις ταμείου» opens. -->
{#if !screen.readOnly}
	<TillSetup
		locale={screen.locale}
		links={screen.links}
		places={screen.places}
		placesFailed={screen.placesFailed}
		onRetryPlaces={() => screen.retryPlaces()}
		prefill={screen.prefill}
		specialty={screen.specialty}
		{brand}
		onLeave={() => screen.leave()}
		onWrite={() => screen.onWrite()}
	/>
{/if}
