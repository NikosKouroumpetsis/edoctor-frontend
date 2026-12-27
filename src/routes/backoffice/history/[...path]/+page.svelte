<script lang="ts">
	import BackofficeHistoryScreen from '$screens/backoffice/history/[...path]';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<BackofficeHistoryScreen {data} />
