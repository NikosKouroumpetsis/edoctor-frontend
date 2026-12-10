<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import TillCustomers from './index.svelte';

	let {
		client,
		session,
		standing,
		toasts = new ToastState(),
		locale = 'el',
		selectedId = null,
		onNew = () => undefined
	}: {
		client: QueryClient;
		session?: Session;
		standing?: DoctorStanding;
		toasts?: ToastState;
		locale?: 'el' | 'en';
		selectedId?: string | null;
		onNew?: (taxNumber: string) => void;
	} = $props();

	const links = {
		card: (traderId: string) => `/doctor/patients/businesses/${traderId}`,
		newCustomer: '/doctor/patients/businesses/new'
	};
	let view = $state<'loading' | 'failed' | 'empty' | 'none' | 'list'>('loading');

	untrack(() => {
		if (session) setSession(session);
		if (standing) setDoctorStanding(standing);
		setToasts(toasts);
	});
</script>

<!-- Tests only: the businesses of «Πελατολόγιο» under the page tree's query client, the layout's session, standing and
     toast. -->
<QueryClientProvider {client}>
	<TillCustomers {locale} {links} {selectedId} {onNew} onView={(next) => (view = next)} />
	<output data-testid="harness-view">{view}</output>
</QueryClientProvider>
