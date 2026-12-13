<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClientProvider, type QueryClient } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import { setSession, type Session } from '$shared/state/session';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import type { TillOfficePlace } from '$modules/till/lib/offices';
	import type { TillSaleCustomerTab } from '$modules/till/lib/sale-customer';
	import { tillSaleHeldAddress } from '$modules/till/lib/sale-fail';
	import type { TillSalePage, TillSalePatients } from '../types';
	import TillSale from './index.svelte';

	let {
		client,
		session,
		standing,
		toasts = new ToastState(),
		locale = 'el',
		cartId,
		places = null,
		offline = false,
		page = 'cart',
		tab = 'items',
		lineNumber = null,
		customerTab = 'private',
		patients = null
	}: {
		client: QueryClient;
		session?: Session;
		standing?: DoctorStanding;
		toasts?: ToastState;
		locale?: SupportedLocale;
		cartId: string;
		places?: readonly TillOfficePlace[] | null;
		offline?: boolean;
		page?: TillSalePage;
		tab?: 'items' | 'amount';
		lineNumber?: number | null;
		customerTab?: TillSaleCustomerTab;
		patients?: TillSalePatients | null;
	} = $props();

	untrack(() => {
		if (session) setSession(session);
		if (standing) setDoctorStanding(standing);
		setToasts(toasts);
	});
</script>

<QueryClientProvider {client}>
	<TillSale
		{locale}
		{cartId}
		links={{
			till: '/doctor/till',
			provider: '/doctor/till-settings/provider',
			delivery: '/doctor/till-settings/delivery',
			cart: `/doctor/till-sale/${cartId}`,
			add: `/doctor/till-sale/${cartId}/add`,
			amount: `/doctor/till-sale/${cartId}/add?tab=amount`,
			series: '/doctor/till-settings/series',
			line: (n: number) => `/doctor/till-sale/${cartId}/line/${n}`,
			customer: `/doctor/till-sale/${cartId}/customer`,
			customerBusiness: `/doctor/till-sale/${cartId}/customer?tab=business`,
			customerNew: `/doctor/till-sale/${cartId}/customer/new`,
			pay: `/doctor/till-sale/${cartId}/pay`,
			run: (attemptId: string) => `/doctor/till-sale/${cartId}/payments/${attemptId}`,
			done: (documentId: string) => `/doctor/till-sale/done/${documentId}`,
			held: (heldCartId: string, attemptId: string) =>
				tillSaleHeldAddress(`/doctor/till-sale/${heldCartId}/payments/${attemptId}`, cartId)
		}}
		{places}
		{offline}
		{page}
		{tab}
		{lineNumber}
		{customerTab}
		{patients}
	/>
</QueryClientProvider>
