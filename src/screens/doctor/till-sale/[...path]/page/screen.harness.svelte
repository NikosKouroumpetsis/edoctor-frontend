<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClientProvider, type QueryClient } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import DoctorTillSaleScreen from './index.svelte';

	let {
		client,
		standing,
		cartId,
		page = 'cart',
		lineNumber = 1,
		attemptId = '',
		documentId = ''
	}: {
		client: QueryClient;
		standing: DoctorStanding;
		cartId: string;
		page?: 'cart' | 'add' | 'line' | 'customer' | 'customer-new' | 'pay' | 'run' | 'done';
		lineNumber?: number;
		attemptId?: string;
		documentId?: string;
	} = $props();

	untrack(() => {
		setDoctorStanding(standing);
	});
</script>

<QueryClientProvider {client}>
	<DoctorTillSaleScreen
		data={{
			address:
				page === 'line'
					? { page, cartId, lineNumber }
					: page === 'run'
						? { page, cartId, attemptId }
						: page === 'done'
							? { page, documentId }
							: { page, cartId }
		}}
	/>
</QueryClientProvider>
