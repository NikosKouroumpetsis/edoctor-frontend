<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClientProvider, type QueryClient } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, type ToastState } from '$shared/ui/molecules/toast';
	import type { TillExportAddress } from '$modules/till/lib/export';
	import type { TillOfficePlace } from '$modules/till/lib/offices';
	import TillExport from './index.svelte';

	let {
		client,
		session,
		standing,
		toasts,
		places,
		address = { period: null, from: null, to: null, officeId: null },
		locale = 'el'
	}: {
		client: QueryClient;
		session: Session;
		standing: DoctorStanding;
		toasts: ToastState;
		places: readonly TillOfficePlace[] | null;
		address?: TillExportAddress;
		locale?: SupportedLocale;
	} = $props();

	untrack(() => {
		setSession(session);
		setDoctorStanding(standing);
		setToasts(toasts);
	});
</script>

<!-- Tests only: screen 138 under the page tree's query client, the layout's session, standing and toasts, with the
     addresses the screen resolves. -->
<QueryClientProvider {client}>
	<TillExport
		{locale}
		{places}
		{address}
		links={{ reports: '/doctor/till-reports', attention: '/doctor/till-attention' }}
	/>
</QueryClientProvider>
