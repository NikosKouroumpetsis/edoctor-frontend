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
			run: (cartId, attemptId) => `/doctor/till-sale/${cartId}/payments/${attemptId}`
		}}
		{places}
		{placesFailed}
		{onRetryPlaces}
		{office}
		{onOffice}
		{offline}
	/>
</QueryClientProvider>
