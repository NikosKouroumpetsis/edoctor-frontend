<script lang="ts">
	import BackofficeHome from '$modules/backoffice/ui/home';
	import { useBackofficeHomeScreen } from '../hooks';

	const screen = useBackofficeHomeScreen();
</script>

<!-- Wave 7.1 · screen 141: «Αρχική» of the eDoctor team, inside the team's frame (the layout of `/backoffice`). -->
<BackofficeHome
	locale={screen.locale}
	doctorsHref={screen.doctorsHref}
	doctorHref={screen.doctorHref}
/>
