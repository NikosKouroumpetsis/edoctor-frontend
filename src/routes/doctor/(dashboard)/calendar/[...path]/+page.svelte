<script lang="ts">
	import DoctorCalendarScreen from '$screens/doctor/calendar/[...path]';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<DoctorCalendarScreen {data} />
