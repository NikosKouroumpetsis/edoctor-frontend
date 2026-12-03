<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClientProvider, type QueryClient } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import { setSession, type Session } from '$shared/state/session';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import type { TillOfficePlace } from '$modules/till/lib/offices';
	import TillHome from './index.svelte';

	let {
		client,
		session,
		standing,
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
			account: '/doctor/practice-settings/account'
		}}
		{places}
		{placesFailed}
		{onRetryPlaces}
		{office}
		{onOffice}
		{offline}
	/>
</QueryClientProvider>
