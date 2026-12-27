<script lang="ts">
	import BackofficeDoctorsScreen from '$screens/backoffice/doctors/[...path]';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<BackofficeDoctorsScreen {data} />
