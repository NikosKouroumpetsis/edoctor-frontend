<script lang="ts">
	import TillRefund from '$modules/till/ui/refund';
	import { useDoctorTillRefundScreen } from '../hooks';
	import type { DoctorTillRefundScreenProps } from '../types';

	let { data }: DoctorTillRefundScreenProps = $props();

	const screen = useDoctorTillRefundScreen(() => data);
</script>

<!-- 🔴 Wave 6.4 · screen 133 «Επιστροφή σε εξέλιξη» (D-W64-4C): the till's card refund of one document, inside the
     doctor's frame («Ταμείο» the current tab, the capsule kept below 744), with what only the screen composes from the
     doctor's module — its addresses and offices. -->
<TillRefund
	locale={screen.locale}
	documentId={screen.documentId}
	attemptId={screen.attemptId}
	links={screen.links}
	offices={screen.places}
/>
