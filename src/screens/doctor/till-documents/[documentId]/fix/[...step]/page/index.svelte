<script lang="ts">
	import TillFix from '$modules/till/ui/fix';
	import { useDoctorTillFixScreen } from '../hooks';
	import type { DoctorTillFixScreenProps } from '../types';

	let { data }: DoctorTillFixScreenProps = $props();

	const screen = useDoctorTillFixScreen(() => data);
</script>

<!-- 🔴 Wave 6.4 · screen 134 «Διόρθωση απορριφθέντος» (D-W64-5A): the till's correction of one refused document, inside the
     doctor's frame («Ταμείο» the current tab, the capsule kept below 744), with what only the screen composes from the
     doctor's module — its addresses and offices. -->
<TillFix
	locale={screen.locale}
	documentId={screen.documentId}
	step={screen.step}
	links={screen.links}
	offices={screen.places}
/>
