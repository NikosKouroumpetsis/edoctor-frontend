<script lang="ts">
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { Session, setSession, type StaffRole } from '$shared/state/session';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import type { BackofficeDoctorsScreenData } from '../types';
	import BackofficeDoctorsScreen from './index.svelte';

	let {
		client,
		data,
		role = 'ADMIN'
	}: { client: QueryClient; data: BackofficeDoctorsScreenData; role?: StaffRole } = $props();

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

<!-- Tests only: the `/backoffice/doctors/**` screen under a member's session (the frame lets only the team in). -->
<QueryClientProvider {client}>
	<BackofficeDoctorsScreen {data} />
</QueryClientProvider>
