<script lang="ts">
	import BackofficeMenu from '$modules/backoffice/ui/menu';
	import { useBackofficeMenuScreen } from '../hooks';

	const screen = useBackofficeMenuScreen();
</script>

<!-- Wave 7.1 · screen 141: «Μενού» of the eDoctor team, the phone's last tab. -->
<BackofficeMenu locale={screen.locale} hrefOf={screen.hrefOf} />
