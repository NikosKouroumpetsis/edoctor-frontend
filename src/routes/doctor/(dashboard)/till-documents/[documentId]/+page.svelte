<script lang="ts">
	import DoctorTillDocumentScreen from '$screens/doctor/till-documents/[documentId]';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<DoctorTillDocumentScreen {data} />
