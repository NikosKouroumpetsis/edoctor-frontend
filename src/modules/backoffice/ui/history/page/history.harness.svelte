<script lang="ts">
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { Session, setSession, type StaffRole } from '$shared/state/session';
	import {
		historyEntryPath,
		historySearch,
		type BackofficeHistoryAddress
	} from '$modules/backoffice/lib/paths';
	import History from './index.svelte';

	let {
		client,
		address,
		role = 'ADMIN',
		locale = 'el'
	}: {
		client: QueryClient;
		address: BackofficeHistoryAddress;
		role?: StaffRole;
		locale?: 'el' | 'en';
	} = $props();

	setSession(
		new Session({
			status: () => 'staff',
			member: () => null,
			staff: () => ({
				tenantUserId: '0193f000-0000-7000-8000-0000000000a1',
				role,
				firstName: 'Ελένη',
				lastName: 'Παππά',
				maskedLoginEmail: null
			}),
			signOut: async () => undefined
		})
	);
</script>

<!-- Tests only: «Ιστορικό» under a member's session and the page tree's query client, its links as the screen writes them. -->
<QueryClientProvider {client}>
	<History
		{locale}
		{address}
		links={{
			menu: '/backoffice/menu',
			doctors: '/backoffice/doctors',
			at: (entryId, list) =>
				`${entryId ? historyEntryPath(entryId) : '/backoffice/history'}${historySearch(list)}`,
			doctor: (doctorId) => `/backoffice/doctors/${doctorId}`,
			team: role === 'ADMIN' ? '/backoffice/team' : null
		}}
	/>
</QueryClientProvider>
