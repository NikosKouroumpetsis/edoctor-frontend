<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClientProvider, type QueryClient } from '@tanstack/svelte-query';
	import { Session, setSession } from '$shared/state/session';
	import BackofficeHome from './index.svelte';

	let {
		client,
		firstName = 'Ελένη',
		locale = 'el'
	}: { client: QueryClient; firstName?: string | null; locale?: 'el' | 'en' } = $props();

	untrack(() =>
		setSession(
			new Session({
				status: () => 'staff',
				member: () => null,
				staff: () => ({
					tenantUserId: '0193d000-0000-7000-8000-0000000000a1',
					role: 'ADMIN',
					firstName,
					lastName: 'Παππά',
					maskedLoginEmail: null
				}),
				signOut: async () => undefined
			})
		)
	);
	const search = (list: { filter?: string; q?: string }) =>
		`?view=${list.filter ?? ''}&q=${list.q ?? ''}`;
</script>

<!-- Tests only: «Αρχική» under the page tree's session and query client. -->
<QueryClientProvider {client}>
	<BackofficeHome
		{locale}
		doctorsHref={(list) => `/list${search(list)}`}
		doctorHref={(id, list) => `/list/${id}${search(list)}`}
	/>
</QueryClientProvider>
