<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import type {
		DoctorCalendarSyncChoice,
		DoctorCalendarSyncOutcome
	} from '$modules/doctor-dashboard/lib/paths';
	import DoctorCalendarSync from './index.svelte';

	let {
		client,
		session,
		toasts = new ToastState(),
		locale = 'el',
		choice = null,
		outcome = null,
		onHub = () => {},
		leave = () => {}
	}: {
		client: QueryClient;
		session?: Session;
		toasts?: ToastState;
		locale?: 'el' | 'en';
		choice?: DoctorCalendarSyncChoice | null;
		outcome?: DoctorCalendarSyncOutcome | null;
		onHub?: (replace: boolean) => void;
		leave?: (url: string) => void;
	} = $props();

	untrack(() => {
		if (session) setSession(session);
		setToasts(toasts);
	});
</script>

<!-- Tests only: «Σύνδεση ημερολογίου» under the page tree's query client, the layout's session and its toast. -->
<QueryClientProvider {client}>
	<DoctorCalendarSync
		{locale}
		{choice}
		{outcome}
		links={{
			settings: '/doctor/practice-settings',
			hub: '/doctor/practice-settings/calendar-sync',
			choice: (next) => `/doctor/practice-settings/calendar-sync/${next.provider}/${next.page}`
		}}
		{onHub}
		{leave}
	/>
</QueryClientProvider>
