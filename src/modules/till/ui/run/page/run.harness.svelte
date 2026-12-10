<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClientProvider, type QueryClient } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import { setSession, type Session } from '$shared/state/session';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import { tillSaleHeldAddress } from '$modules/till/lib/sale-fail';
	import TillSaleRun from './index.svelte';

	let {
		client,
		session,
		standing,
		toasts = new ToastState(),
		locale = 'el',
		cartId,
		attemptId,
		from = null
	}: {
		client: QueryClient;
		session?: Session;
		standing?: DoctorStanding;
		toasts?: ToastState;
		locale?: SupportedLocale;
		cartId: string;
		attemptId: string;
		from?: string | null;
	} = $props();

	untrack(() => {
		if (session) setSession(session);
		if (standing) setDoctorStanding(standing);
		setToasts(toasts);
	});
</script>

<QueryClientProvider {client}>
	<TillSaleRun
		{locale}
		{cartId}
		{attemptId}
		{from}
		links={{
			till: '/doctor/till',
			cart: `/doctor/till-sale/${cartId}`,
			pay: `/doctor/till-sale/${cartId}/pay`,
			run: (id: string) => `/doctor/till-sale/${cartId}/payments/${id}`,
			done: (id: string) => `/doctor/till-sale/done/${id}`,
			held: (heldCartId: string, id: string) =>
				tillSaleHeldAddress(`/doctor/till-sale/${heldCartId}/payments/${id}`, cartId),
			fromPay: from ? `/doctor/till-sale/${from}/pay` : null
		}}
	/>
</QueryClientProvider>
