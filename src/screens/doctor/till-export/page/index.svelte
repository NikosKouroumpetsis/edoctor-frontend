<script lang="ts">
	import TillExport from '$modules/till/ui/export';
	import { useDoctorTillExportScreen } from '../hooks';

	const screen = useDoctorTillExportScreen();
</script>

<!-- 🔴 Wave 6.4 · screen 138 «Εξαγωγή για τον λογιστή» (D-W64-96), inside the doctor's frame («Ταμείο» the current tab):
     the till's module, with what only the screen may compose from the doctor's (a module never imports another, D-W61-03)
     — the period of its address, its addresses and the doctor's offices. -->
<TillExport
	locale={screen.locale}
	links={screen.links}
	address={screen.address}
	places={screen.places}
/>
