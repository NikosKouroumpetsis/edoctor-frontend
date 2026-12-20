<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClientProvider, type QueryClient } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { setSession, type Session } from '$shared/state/session';
	import type { TillOfficePlace } from '$modules/till/lib/offices';
	import type { TillReportAddress } from '$modules/till/lib/reports';
	import TillReports from './index.svelte';

	let {
		client,
		session,
		standing,
		places,
		office = null,
		address = { period: null, from: null, to: null, officeId: null },
		locale = 'el'
	}: {
		client: QueryClient;
		session: Session;
		standing: DoctorStanding;
		places: readonly TillOfficePlace[] | null;
		office?: string | null;
		address?: TillReportAddress;
		locale?: SupportedLocale;
	} = $props();

	untrack(() => {
		setSession(session);
		setDoctorStanding(standing);
	});
</script>

<!-- Tests only: screen 137 under the page tree's query client, the layout's session and standing, with the addresses the
     screen resolves. -->
<QueryClientProvider {client}>
	<TillReports
		{locale}
		{places}
		{office}
		{address}
		links={{
			till: '/doctor/till',
			unbilled: '/doctor/till#till-home-unbilled-title',
			// 🔴 D-W64-96 (card w64-w9): as the screen resolves it (`doctorTillExportSearch`).
			export: (address) =>
				'/doctor/till-export?period=' +
				address.period +
				'&from=' +
				address.from +
				'&to=' +
				address.to +
				(address.officeId ? '&officeId=' + address.officeId : '')
		}}
	/>
</QueryClientProvider>
