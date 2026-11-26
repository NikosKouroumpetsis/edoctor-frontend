<script lang="ts">
	import DoctorPracticeSettingsScreen from '$screens/doctor/practice-settings/[...path]';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<DoctorPracticeSettingsScreen {data} />
