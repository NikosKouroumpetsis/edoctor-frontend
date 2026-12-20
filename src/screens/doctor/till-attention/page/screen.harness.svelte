<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClientProvider, type QueryClient } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import DoctorTillAttentionScreen from './index.svelte';

	let { client, standing }: { client: QueryClient; standing: DoctorStanding } = $props();

	untrack(() => {
		setDoctorStanding(standing);
	});
</script>

<!-- Tests only: the `/doctor/till-attention` screen under the page tree's query client and standing. -->
<QueryClientProvider {client}>
	<DoctorTillAttentionScreen />
</QueryClientProvider>
