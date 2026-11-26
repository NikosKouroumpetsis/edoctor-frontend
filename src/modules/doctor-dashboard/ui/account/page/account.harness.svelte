<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import type { DoctorAccountPage } from '$modules/doctor-dashboard/lib/paths';
	import DoctorAccount from './index.svelte';

	let {
		client,
		session,
		toasts = new ToastState(),
		locale = 'el',
		page = null,
		onHub = () => {}
	}: {
		client: QueryClient;
		session?: Session;
		toasts?: ToastState;
		locale?: 'el' | 'en';
		page?: DoctorAccountPage | null;
		onHub?: (replace: boolean) => void;
	} = $props();

	untrack(() => {
		if (session) setSession(session);
		setToasts(toasts);
	});
</script>

<!-- Tests only: «Λογαριασμός γιατρού» under the page tree's query client, the layout's session and its toast. -->
<QueryClientProvider {client}>
	<DoctorAccount
		{locale}
		{page}
		links={{
			settings: '/doctor/practice-settings',
			hub: '/doctor/practice-settings/account',
			page: (next) => `/doctor/practice-settings/account/${next}`,
			help: '/help#help-contact',
			terms: '/legal/doctor-marketplace-terms',
			termsUpcoming: '/legal/doctor-marketplace-terms?edition=upcoming'
		}}
		{onHub}
	/>
</QueryClientProvider>
