<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClientProvider, type QueryClient } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import DoctorTillDocumentScreen from './index.svelte';

	let {
		client,
		standing,
		documentId
	}: { client: QueryClient; standing: DoctorStanding; documentId: string } = $props();

	untrack(() => {
		setDoctorStanding(standing);
	});
</script>

<!-- Tests only: the `/doctor/till-documents/<id>` screen under the page tree's query client and standing. -->
<QueryClientProvider {client}>
	<DoctorTillDocumentScreen data={{ documentId }} />
</QueryClientProvider>
