<script lang="ts">
	import { online } from 'svelte/reactivity/window';
	import TillHome from '$modules/till/ui/home';
	import { useDoctorTillScreen } from '../hooks';

	const screen = useDoctorTillScreen();
	const offline = $derived(online.current === false);
</script>

<!-- 🔴 Wave 6.1 · screen 96 «Ταμείο», the tab's home (D-W61-B5 … B9), inside the doctor's frame («Ταμείο» the current tab):
     the till's module, with what only the screen may compose from the doctor's (a module never imports another, D-W61-03) —
     its addresses, the doctor's offices, the office this device remembers (U-251.3) and whether the browser is offline. -->
<TillHome
	locale={screen.locale}
	links={screen.links}
	places={screen.places}
	placesFailed={screen.placesFailed}
	onRetryPlaces={() => screen.retryPlaces()}
	office={screen.office}
	onOffice={(officeId) => screen.pickOffice(officeId)}
	{offline}
/>
