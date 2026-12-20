<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClientProvider, type QueryClient } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, type ToastState } from '$shared/ui/molecules/toast';
	import type { TillOfficePlace } from '$modules/till/lib/offices';
	import TillAttention from './index.svelte';

	let {
		client,
		session,
		standing,
		toasts,
		places,
		locale = 'el'
	}: {
		client: QueryClient;
		session: Session;
		standing: DoctorStanding;
		toasts: ToastState;
		places: readonly TillOfficePlace[] | null;
		locale?: SupportedLocale;
	} = $props();

	untrack(() => {
		setSession(session);
		setDoctorStanding(standing);
		setToasts(toasts);
	});
</script>

<!-- Tests only: screen 135 under the page tree's query client, the layout's session, standing and toasts, with the addresses
     the screen resolves. -->
<QueryClientProvider {client}>
	<TillAttention
		{locale}
		{places}
		links={{
			till: '/doctor/till',
			attention: '/doctor/till-attention',
			provider: '/doctor/till-settings/provider',
			devices: (officeId) =>
				officeId
					? '/doctor/till-settings/devices?office=' + officeId
					: '/doctor/till-settings/devices',
			document: (id) => `/doctor/till-documents/${id}`,
			fix: (id) => `/doctor/till-documents/${id}/fix`,
			run: (cartId, attemptId) => `/doctor/till-sale/${cartId}/payments/${attemptId}`,
			refund: (id, attemptId) => `/doctor/till-documents/${id}/refund/${attemptId}`
		}}
	/>
</QueryClientProvider>
