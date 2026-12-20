<script lang="ts">
	import DoctorTillFixScreen from '$screens/doctor/till-documents/[documentId]/fix/[...step]';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<DoctorTillFixScreen {data} />
