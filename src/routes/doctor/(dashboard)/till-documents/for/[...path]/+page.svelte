<script lang="ts">
	import DoctorTillPersonScreen from '$screens/doctor/till-documents/for/[...path]';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<DoctorTillPersonScreen {data} />
