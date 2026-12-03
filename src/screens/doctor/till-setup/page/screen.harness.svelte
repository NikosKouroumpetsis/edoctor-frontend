<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import { Session, setSession } from '$shared/state/session';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import DoctorTillSetupScreen from './index.svelte';

	let { client, standing }: { client: QueryClient; standing: DoctorStanding } = $props();

	untrack(() => {
		setDoctorStanding(standing);
		setToasts(new ToastState());
		setSession(
			new Session({
				status: () => 'member',
				member: () => ({ firstName: 'Ελένη' }),
				signOut: async () => undefined
			})
		);
	});
</script>

<!-- Tests only: the `/doctor/till-setup` screen under the page tree's query client, session and standing. -->
<QueryClientProvider {client}>
	<DoctorTillSetupScreen />
</QueryClientProvider>
