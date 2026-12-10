<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import type { DoctorPatientsAddress } from '$modules/doctor-dashboard/lib/paths';
	import DoctorPatients from './index.svelte';
	import type { DoctorPatientsLinks } from '../types';

	let {
		client,
		address,
		links,
		locale = 'el',
		standing,
		businessesListed = false
	}: {
		client: QueryClient;
		address: DoctorPatientsAddress;
		links: DoctorPatientsLinks;
		locale?: 'el' | 'en';
		standing?: DoctorStanding;
		businessesListed?: boolean;
	} = $props();

	untrack(() => {
		if (standing) setDoctorStanding(standing);
	});
</script>

<!-- Tests only: «Πελατολόγιο» under the page tree's query client (and the layout's standing), a stand-in card as its pane
     and a stand-in list of businesses (the till's, composed by the screen). -->
<QueryClientProvider {client}>
	<DoctorPatients {locale} {address} {links} {businessesListed}>
		{#snippet pane()}
			<p data-testid="pane">
				{address.view === 'card'
					? `${address.key.kind}:${address.key.id}`
					: address.view === 'business'
						? `business:${address.traderId}:${address.step ?? ''}`
						: address.view === 'new-business'
							? 'new-business'
							: ''}
			</p>
		{/snippet}
		{#snippet businesses()}
			<p data-testid="businesses">Οι επιχειρήσεις</p>
		{/snippet}
	</DoctorPatients>
</QueryClientProvider>
