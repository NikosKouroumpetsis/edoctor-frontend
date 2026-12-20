<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClientProvider, type QueryClient } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import { setSession, type Session } from '$shared/state/session';
	import type { TillOfficePlace } from '$modules/till/lib/offices';
	import TillDocuments from './index.svelte';

	let {
		client,
		session,
		standing,
		locale = 'el',
		offices = [],
		selected = null,
		inPlace = false,
		onReports
	}: {
		client: QueryClient;
		session?: Session;
		standing?: DoctorStanding;
		locale?: 'el' | 'en';
		offices?: readonly TillOfficePlace[];
		selected?: string | null;
		inPlace?: boolean;
		/** 🔴 D-W64-86: how «Αναφορές» opens (none: the list beside a document, no «Αναφορές»). */
		onReports?: (href: string) => void;
	} = $props();

	untrack(() => {
		if (session) setSession(session);
		if (standing) setDoctorStanding(standing);
	});
</script>

<!-- Tests only: «Παραστατικά» under the page tree's query client, the layout's session and standing, with the doctor's
     offices and a document's address (screen 131) as the screen composes them. -->
<QueryClientProvider {client}>
	<TillDocuments
		{locale}
		{offices}
		documentHref={(id) => `/doctor/till-documents/${id}`}
		{selected}
		{inPlace}
		reportsHref={onReports
			? (address) =>
					'/doctor/till-reports?period=' +
					address.period +
					'&from=' +
					address.from +
					'&to=' +
					address.to +
					(address.officeId ? '&officeId=' + address.officeId : '')
			: undefined}
		{onReports}
	/>
</QueryClientProvider>
