<script lang="ts">
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { Session, setSession, type StaffRole } from '$shared/state/session';
	import type { RecentActionsProps } from '../types';
	import RecentActions from './index.svelte';

	let { client, role, ...props }: RecentActionsProps & { client: QueryClient; role: StaffRole } =
		$props();

	setSession(
		new Session({
			status: () => 'staff',
			member: () => null,
			staff: () => ({
				tenantUserId: '0193f000-0000-7000-8000-0000000000a1',
				role,
				firstName: 'Μαρία',
				lastName: 'Κωστή',
				maskedLoginEmail: null
			}),
			signOut: async () => undefined
		})
	);
</script>

<!-- Tests only: «Τελευταίες ενέργειες» under a member's session and the page tree's query client. -->
<QueryClientProvider {client}>
	<RecentActions {...props} />
</QueryClientProvider>
