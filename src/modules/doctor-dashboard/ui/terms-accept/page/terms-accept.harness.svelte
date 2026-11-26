<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import DoctorTermsAccept from './index.svelte';

	let {
		client,
		standing,
		session,
		toasts = new ToastState(),
		shownVersion
	}: {
		client: QueryClient;
		standing?: DoctorStanding;
		session?: Session;
		toasts?: ToastState;
		shownVersion: string | null;
	} = $props();

	untrack(() => {
		if (standing) setDoctorStanding(standing);
		if (session) setSession(session);
		setToasts(toasts);
	});
</script>

<!-- Tests only: «Αποδέχομαι» at the end of the doctors' terms, under the layout's standing, session and toast. -->
<QueryClientProvider {client}>
	<DoctorTermsAccept locale="el" {shownVersion} accountHref="/doctor/practice-settings/account" />
</QueryClientProvider>
