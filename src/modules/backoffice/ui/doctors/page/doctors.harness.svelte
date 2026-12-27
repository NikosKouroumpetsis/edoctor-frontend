<script lang="ts">
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import type { BackofficeDoctorsAddress } from '$modules/backoffice/lib/paths';
	import Doctors from './index.svelte';
	import type { BackofficeDoctorsLinks } from '../types';

	let {
		client,
		address,
		links,
		locale = 'el'
	}: {
		client: QueryClient;
		address: BackofficeDoctorsAddress;
		links: BackofficeDoctorsLinks;
		locale?: 'el' | 'en';
	} = $props();
</script>

<!-- Tests only: the doctors' list under the page tree's query client, a stand-in of what the address opens beside it. -->
<QueryClientProvider {client}>
	<Doctors {locale} {address} {links}>
		{#snippet pane()}
			<p data-testid="pane">{address.view}</p>
		{/snippet}
	</Doctors>
</QueryClientProvider>
