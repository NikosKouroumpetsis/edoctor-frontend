<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import type { DoctorNotificationSettingsPage } from '$modules/doctor-dashboard/lib/paths';
	import DoctorNotifications from './index.svelte';

	let {
		client,
		session,
		toasts = new ToastState(),
		locale = 'el',
		page = null,
		withYours = true
	}: {
		client: QueryClient;
		session?: Session;
		toasts?: ToastState;
		locale?: 'el' | 'en';
		page?: DoctorNotificationSettingsPage;
		/** A stand-in for the rows the screen composes (the notifications module's own, tested there). */
		withYours?: boolean;
	} = $props();

	untrack(() => {
		if (session) setSession(session);
		setToasts(toasts);
	});
</script>

{#snippet yours()}
	<p data-testid="composed-own-rows">rows of the centre</p>
{/snippet}

<!-- Tests only: «Ειδοποιήσεις και SMS» under the page tree's query client, the layout's session and its toast. -->
<QueryClientProvider {client}>
	<DoctorNotifications
		{locale}
		{page}
		links={{
			settings: '/doctor/practice-settings',
			hub: '/doctor/practice-settings/notifications',
			history: '/doctor/practice-settings/notifications/history',
			help: '/help#help-contact'
		}}
		yours={withYours ? yours : undefined}
	/>
</QueryClientProvider>
