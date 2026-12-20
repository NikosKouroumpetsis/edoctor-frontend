<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClientProvider, type QueryClient } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import { setSession, type Session } from '$shared/state/session';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import TillSaleDone from './index.svelte';

	let {
		client,
		session,
		standing,
		toasts = new ToastState(),
		locale = 'el',
		documentId
	}: {
		client: QueryClient;
		session?: Session;
		standing?: DoctorStanding;
		toasts?: ToastState;
		locale?: SupportedLocale;
		documentId: string;
	} = $props();

	untrack(() => {
		if (session) setSession(session);
		if (standing) setDoctorStanding(standing);
		setToasts(toasts);
	});
</script>

<QueryClientProvider {client}>
	<TillSaleDone
		{locale}
		{documentId}
		links={{
			till: '/doctor/till',
			cart: (cartId: string) => `/doctor/till-sale/${cartId}`,
			fix: (documentId: string) => `/doctor/till-documents/${documentId}/fix`
		}}
	/>
</QueryClientProvider>
