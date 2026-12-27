<script lang="ts">
	import BackofficeRegistrationScreen from '$screens/backoffice/doctors/[doctorId]/registration/[...step]';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<BackofficeRegistrationScreen {data} />
