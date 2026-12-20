<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClientProvider, type QueryClient } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, type ToastState } from '$shared/ui/molecules/toast';
	import type { TillOfficePlace } from '$modules/till/lib/offices';
	import type { TillFixStep } from '../types';
	import TillFix from './index.svelte';

	let {
		client,
		session,
		standing,
		toasts,
		documentId,
		step,
		offices
	}: {
		client: QueryClient;
		session: Session;
		standing: DoctorStanding;
		toasts: ToastState;
		documentId: string;
		step: TillFixStep;
		offices: readonly TillOfficePlace[];
	} = $props();

	untrack(() => {
		setSession(session);
		setDoctorStanding(standing);
		setToasts(toasts);
	});
</script>

<!-- Tests only: screen 134 under the page tree's query client, the layout's session, standing and toasts, with the addresses
     the screen resolves. -->
<QueryClientProvider {client}>
	<TillFix
		locale="el"
		{documentId}
		{step}
		{offices}
		links={{
			till: '/doctor/till',
			// 🔴 D-W64-8C (card w64-w8b): as the screen resolves it (`doctorTillReportsSearch`).
			reportsOf: (address) =>
				'/doctor/till-reports?period=' +
				address.period +
				'&from=' +
				address.from +
				'&to=' +
				address.to +
				(address.officeId ? '&officeId=' + address.officeId : ''),
			document: (id) => `/doctor/till-documents/${id}`,
			fix: (id, page) =>
				`/doctor/till-documents/${id}/fix${page === 'customer' ? '/customer' : page === 'new' ? '/customer/new' : ''}`
		}}
	/>
</QueryClientProvider>
