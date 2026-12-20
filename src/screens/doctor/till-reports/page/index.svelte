<script lang="ts">
	import TillReports from '$modules/till/ui/reports';
	import { useDoctorTillReportsScreen } from '../hooks';

	const screen = useDoctorTillReportsScreen();
</script>

<!-- 🔴 Wave 6.4 · screen 137 «Αναφορές» (D-W64-86), inside the doctor's frame («Ταμείο» the current tab): the till's module,
     with what only the screen may compose from the doctor's (a module never imports another, D-W61-03) — the period of its
     address, its addresses, the doctor's offices and the office this device remembers. -->
<TillReports
	locale={screen.locale}
	links={screen.links}
	address={screen.address}
	places={screen.places}
	office={screen.office}
/>
