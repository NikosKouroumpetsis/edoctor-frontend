<script lang="ts">
	import BackofficeAccountScreen from '$screens/backoffice/account/[...path]';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<BackofficeAccountScreen {data} />
