<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClientProvider, type QueryClient } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, type ToastState } from '$shared/ui/molecules/toast';
	import type { TillAppointmentReceiptFacts } from '../types';
	import TillAppointmentReceipt from './index.svelte';

	let {
		client,
		session,
		standing,
		toasts,
		appointment,
		place = 'detail',
		locale = 'el'
	}: {
		client: QueryClient;
		session: Session;
		standing: DoctorStanding;
		toasts: ToastState;
		appointment: TillAppointmentReceiptFacts;
		place?: 'detail' | 'row';
		locale?: 'el' | 'en';
	} = $props();

	untrack(() => {
		setSession(session);
		setDoctorStanding(standing);
		setToasts(toasts);
	});
</script>

<!-- Tests only: «Απόδειξη» of one appointment as a screen composes it, under the page tree's query client. -->
<QueryClientProvider {client}>
	<TillAppointmentReceipt
		{locale}
		{appointment}
		{place}
		links={{
			cart: (cartId: string) => `/doctor/till-sale/${cartId}`,
			done: (documentId: string) => `/doctor/till-sale/done/${documentId}`
		}}
	/>
</QueryClientProvider>
