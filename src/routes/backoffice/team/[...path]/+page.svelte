<script lang="ts">
	import BackofficeTeamScreen from '$screens/backoffice/team/[...path]';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<BackofficeTeamScreen {data} />
