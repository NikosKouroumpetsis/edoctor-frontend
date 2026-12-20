<script lang="ts">
	import TillDocument from '$modules/till/ui/document';
	import { useDoctorTillDocumentScreen } from '../hooks';
	import type { DoctorTillDocumentScreenProps } from '../types';

	let { data }: DoctorTillDocumentScreenProps = $props();

	const screen = useDoctorTillDocumentScreen(() => data);
</script>

<!-- 🔴 Wave 6.4 · screen 131 «Το παραστατικό» (D-W64-2E): the till's document page, inside the doctor's frame («Ταμείο» the
     current tab), with what only the screen composes from the doctor's module — its addresses and offices. -->
<TillDocument
	locale={screen.locale}
	documentId={screen.documentId}
	links={screen.links}
	offices={screen.places}
/>
