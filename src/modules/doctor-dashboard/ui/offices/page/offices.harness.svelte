<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { setSession, type Session } from '$shared/state/session';
	import DoctorOffices from './index.svelte';

	let {
		client,
		session,
		locale = 'el',
		added = null
	}: {
		client: QueryClient;
		session?: Session;
		locale?: 'el' | 'en';
		added?: string | null;
	} = $props();

	untrack(() => {
		if (session) setSession(session);
	});
</script>

<!-- Tests only: «Ιατρεία» under the page tree's query client and the layout's session. -->
<QueryClientProvider {client}>
	<DoctorOffices
		{locale}
		{added}
		links={{
			settings: '/doctor/practice-settings',
			newOffice: '/doctor/practice-settings/offices/new',
			office: (id: string) => `/doctor/practice-settings/offices/${id}`
		}}
	/>
</QueryClientProvider>
