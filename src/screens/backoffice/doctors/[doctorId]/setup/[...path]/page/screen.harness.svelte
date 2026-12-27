<script lang="ts">
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { Session, setSession, type StaffRole } from '$shared/state/session';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import type { BackofficeSetupScreenData } from '../types';
	import BackofficeSetupScreen from './index.svelte';

	let {
		client,
		data,
		role = 'ADMIN'
	}: { client: QueryClient; data: BackofficeSetupScreenData; role?: StaffRole } = $props();

	setToasts(new ToastState());
	setSession(
		new Session({
			status: () => 'staff',
			member: () => null,
			staff: () => ({
				tenantUserId: '0193f000-0000-7000-8000-0000000000a9',
				role,
				firstName: 'Μαρία',
				lastName: 'Κωστή',
				maskedLoginEmail: 'm***@example.gr'
			}),
			signOut: async () => undefined
		})
	);
</script>

<!-- Tests only: `/backoffice/doctors/<id>/setup/**` under a member's session (the frame lets only the team in). -->
<QueryClientProvider {client}>
	<BackofficeSetupScreen {data} />
</QueryClientProvider>
