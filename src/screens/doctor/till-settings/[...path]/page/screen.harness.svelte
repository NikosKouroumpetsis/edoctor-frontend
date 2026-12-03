<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import { Session, setSession } from '$shared/state/session';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import type { DoctorTillSettingsScreenData } from '../types';
	import DoctorTillSettingsScreen from './index.svelte';

	let {
		client,
		standing,
		data
	}: { client: QueryClient; standing: DoctorStanding; data: DoctorTillSettingsScreenData } =
		$props();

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

<!-- Tests only: the `/doctor/till-settings[/business]` screen under the page tree's query client, session and standing. -->
<QueryClientProvider {client}>
	<DoctorTillSettingsScreen {data} />
</QueryClientProvider>
