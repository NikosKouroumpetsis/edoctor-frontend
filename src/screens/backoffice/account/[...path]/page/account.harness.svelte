<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { Session, setSession } from '$shared/state/session';
	import { setToasts, type ToastState } from '$shared/ui/molecules/toast';
	import type { BackofficeAccountScreenData } from '../types';
	import AccountScreen from './index.svelte';

	let {
		client,
		toasts,
		data,
		signOut = async () => undefined
	}: {
		client: QueryClient;
		toasts: ToastState;
		data: BackofficeAccountScreenData;
		signOut?: () => Promise<void>;
	} = $props();

	untrack(() => {
		setToasts(toasts);
		setSession(
			new Session({
				status: () => 'staff',
				member: () => null,
				staff: () => ({
					tenantUserId: '0193e000-0000-7000-8000-000000000a01',
					role: 'ADMIN',
					firstName: 'Ελένη',
					lastName: 'Παππά',
					maskedLoginEmail: 'e***i@example.gr'
				}),
				signOut
			})
		);
	});
</script>

<!-- Tests only: `/backoffice/account/**` under a session of the team (the frame draws it for nobody else). -->
<QueryClientProvider {client}>
	<AccountScreen {data} />
</QueryClientProvider>
