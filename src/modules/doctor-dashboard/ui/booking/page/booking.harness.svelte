<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import type { DoctorBookingRule } from '$modules/doctor-dashboard/lib/paths';
	import DoctorBooking from './index.svelte';

	let {
		client,
		session,
		toasts = new ToastState(),
		locale = 'el',
		rule = null,
		onHub = () => {},
		onWrite = () => {}
	}: {
		client: QueryClient;
		session?: Session;
		toasts?: ToastState;
		locale?: 'el' | 'en';
		rule?: DoctorBookingRule | null;
		onHub?: (replace: boolean) => void;
		onWrite?: () => void;
	} = $props();

	untrack(() => {
		if (session) setSession(session);
		setToasts(toasts);
	});
</script>

<!-- Tests only: «Ρυθμίσεις κρατήσεων» under the page tree's query client, the layout's session and its toast. -->
<QueryClientProvider {client}>
	<DoctorBooking
		{locale}
		{rule}
		links={{
			settings: '/doctor/practice-settings',
			hub: '/doctor/practice-settings/booking',
			rule: (next) => `/doctor/practice-settings/booking/${next}`,
			hours: '/doctor/practice-settings/hours?from=booking',
			phone: '/profile/account-settings/personal?back=doctor-booking'
		}}
		{onHub}
		{onWrite}
	/>
</QueryClientProvider>
