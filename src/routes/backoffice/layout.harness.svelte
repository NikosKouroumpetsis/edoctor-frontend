<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { Session, setSession, type SessionStatus } from '$shared/state/session';
	import Layout from './+layout.svelte';

	let { status }: { status: SessionStatus } = $props();

	untrack(() =>
		setSession(
			new Session({ status: () => status, member: () => null, signOut: async () => undefined })
		)
	);
</script>

<!-- Tests only: the layout of `/backoffice` under a session. -->
<QueryClientProvider client={new QueryClient()}>
	<Layout>
		<main>Η σελίδα της ομάδας</main>
	</Layout>
</QueryClientProvider>
