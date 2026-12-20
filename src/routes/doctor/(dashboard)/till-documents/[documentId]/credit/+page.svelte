<script lang="ts">
	import DoctorTillCreditScreen from '$screens/doctor/till-documents/[documentId]/credit';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<DoctorTillCreditScreen {data} />
