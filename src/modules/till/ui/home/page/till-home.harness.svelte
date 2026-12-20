<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClientProvider, type QueryClient } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import { setSession, type Session } from '$shared/state/session';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import type { TillOfficePlace } from '$modules/till/lib/offices';
	import TillHome from './index.svelte';

	let {
		client,
		session,
		standing,
		toasts = new ToastState(),
		locale = 'el',
		places = null,
		placesFailed = false,
		onRetryPlaces = () => {},
		office = null,
		onOffice = () => {},
		offline = false
	}: {
		client: QueryClient;
		session?: Session;
		standing?: DoctorStanding;
		toasts?: ToastState;
		locale?: SupportedLocale;
		places?: readonly TillOfficePlace[] | null;
		placesFailed?: boolean;
		onRetryPlaces?: () => void;
		office?: string | null;
		onOffice?: (officeId: string) => void;
		offline?: boolean;
	} = $props();

	untrack(() => {
		if (session) setSession(session);
		if (standing) setDoctorStanding(standing);
		setToasts(toasts);
	});
</script>

<!-- Tests only: «Ταμείο» under the page tree's query client, the layout's session and standing, with the addresses the
     screen resolves. -->
<QueryClientProvider {client}>
	<TillHome
		{locale}
		links={{
			setup: '/doctor/till-setup',
			section: (id) => `/doctor/till-settings/${id}`,
			// As the screen resolves it (`doctorTillSeriesOfficeSearch` of the doctor's paths).
			seriesOffice: (id) => '/doctor/till-settings/series?office=' + id,
			// 🔴 D-W62-15 (card w62-w1): «Τρόποι πληρωμής» of screen 120, the same search.
			payOffice: (id) => '/doctor/till-settings/pay?office=' + id,
			account: '/doctor/practice-settings/account',
			// 🔴 D-W62-ED: the sale's addresses, as the screen resolves them.
			cart: (cartId) => `/doctor/till-sale/${cartId}`,
			run: (cartId, attemptId) => `/doctor/till-sale/${cartId}/payments/${attemptId}`,
			// 🔴 D-W64-2E (card w64-w2): a document's page (screen 131), as the screen resolves it.
			document: (documentId) => `/doctor/till-documents/${documentId}`,
			fix: (documentId) => `/doctor/till-documents/${documentId}/fix`,
			// 🔴 D-W64-6A · D-W64-67 (card w64-w6, screen 135): as the screen resolves them.
			attention: '/doctor/till-attention',
			refund: (documentId, attemptId) => `/doctor/till-documents/${documentId}/refund/${attemptId}`,
			devices: (officeId) =>
				officeId
					? '/doctor/till-settings/devices?office=' + officeId
					: '/doctor/till-settings/devices',
			// 🔴 D-W64-86 (card w64-w8, screen 137): as the screen resolves them (`doctorTillReportsSearch`).
			reports: '/doctor/till-reports',
			reportsOf: (address) =>
				'/doctor/till-reports?period=' +
				address.period +
				'&from=' +
				address.from +
				'&to=' +
				address.to +
				(address.officeId ? '&officeId=' + address.officeId : '')
		}}
		{places}
		{placesFailed}
		{onRetryPlaces}
		{office}
		{onOffice}
		{offline}
	/>
</QueryClientProvider>
