<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClientProvider, type QueryClient } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, type ToastState } from '$shared/ui/molecules/toast';
	import type { TillOfficePlace } from '$modules/till/lib/offices';
	import TillDocument from './index.svelte';

	let {
		client,
		session,
		standing,
		toasts,
		documentId,
		offices,
		marketplace = true
	}: {
		client: QueryClient;
		session: Session;
		standing: DoctorStanding;
		toasts: ToastState;
		documentId: string;
		offices: readonly TillOfficePlace[];
		/** 🔴 D-W64-K1: the screen gives the patient's card and the appointment only with the marketplace. */
		marketplace?: boolean;
	} = $props();

	untrack(() => {
		setSession(session);
		setDoctorStanding(standing);
		setToasts(toasts);
	});
</script>

<!-- Tests only: screen 131 under the page tree's query client, the layout's session, standing and toasts, with the addresses
     the screen resolves. -->
<QueryClientProvider {client}>
	<TillDocument
		locale="el"
		{documentId}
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
			cart: (cartId) => `/doctor/till-sale/${cartId}`,
			document: (id) => `/doctor/till-documents/${id}`,
			credit: (id) => `/doctor/till-documents/${id}/credit`,
			payment: (cartId, attemptId) => `/doctor/till-sale/${cartId}/payments/${attemptId}`,
			refund: (id, attemptId) => `/doctor/till-documents/${id}/refund/${attemptId}`,
			fix: (id) => `/doctor/till-documents/${id}/fix`,
			customer: (traderId) => `/doctor/patients/businesses/${traderId}`,
			patient: marketplace
				? (patient) =>
						`/doctor/patients/${patient.relativeId ? 'relative' : patient.kind}/${patient.relativeId ?? patient.patientId}`
				: null,
			appointment: marketplace ? (appointmentId) => `/doctor/appointments/${appointmentId}` : null
		}}
	/>
</QueryClientProvider>
