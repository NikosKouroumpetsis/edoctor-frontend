<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { Session, setSession, type StaffRole } from '$shared/state/session';
	import { setToasts, type ToastState } from '$shared/ui/molecules/toast';
	import type { BackofficeTeamScreenData } from '../types';
	import TeamScreen from './index.svelte';

	let {
		client,
		toasts,
		data,
		role = 'ADMIN'
	}: {
		client: QueryClient;
		toasts: ToastState;
		data: BackofficeTeamScreenData;
		role?: StaffRole;
	} = $props();

	untrack(() => setToasts(toasts));
	setSession(
		new Session({
			status: () => 'staff',
			member: () => null,
			staff: () => ({
				tenantUserId: '0193e000-0000-7000-8000-000000000a01',
				role,
				firstName: 'Ελένη',
				lastName: 'Παππά',
				maskedLoginEmail: 'e***i@example.gr'
			}),
			signOut: async () => undefined
		})
	);
</script>

<!-- Tests only: `/backoffice/team/**` under a session of the team (the frame draws it for nobody else). -->
<QueryClientProvider {client}>
	<TeamScreen {data} />
</QueryClientProvider>
