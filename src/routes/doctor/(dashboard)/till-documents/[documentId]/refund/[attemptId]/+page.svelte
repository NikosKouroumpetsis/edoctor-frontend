<script lang="ts">
	import DoctorTillRefundScreen from '$screens/doctor/till-documents/[documentId]/refund/[attemptId]';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<DoctorTillRefundScreen {data} />
