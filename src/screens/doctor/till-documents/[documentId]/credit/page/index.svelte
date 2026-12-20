<script lang="ts">
	import TillCredit from '$modules/till/ui/credit';
	import { useDoctorTillCreditScreen } from '../hooks';
	import type { DoctorTillCreditScreenProps } from '../types';

	let { data }: DoctorTillCreditScreenProps = $props();

	const screen = useDoctorTillCreditScreen(() => data);
</script>

<!-- 🔴 Wave 6.4 · screen 132 «Πιστωτικό» (D-W64-38): the till's credit note of one document, inside the doctor's frame
     («Ταμείο» the current tab; over the capsule below 744, 112's bar), with what only the screen composes from the doctor's
     module — its addresses and offices. -->
<TillCredit
	locale={screen.locale}
	documentId={screen.documentId}
	links={screen.links}
	offices={screen.places}
/>
