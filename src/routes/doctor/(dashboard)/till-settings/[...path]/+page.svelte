<script lang="ts">
	import DoctorTillSettingsScreen from '$screens/doctor/till-settings/[...path]';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<DoctorTillSettingsScreen {data} />
