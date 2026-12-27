<script lang="ts">
	import BackofficeSetupScreen from '$screens/backoffice/doctors/[doctorId]/setup/[...path]';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<BackofficeSetupScreen {data} />
