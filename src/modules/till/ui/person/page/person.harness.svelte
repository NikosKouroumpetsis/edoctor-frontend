<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClientProvider, type QueryClient } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, type ToastState } from '$shared/ui/molecules/toast';
	import type { TillDocumentsPerson } from '$modules/till/api/documents';
	import type { TillOfficePlace } from '$modules/till/lib/offices';
	import Receipts from '../components/receipts.svelte';
	import TillPerson from './index.svelte';

	let {
		client,
		session,
		standing,
		toasts,
		part,
		person,
		name = null,
		documentId = null,
		offices
	}: {
		client: QueryClient;
		session: Session;
		standing: DoctorStanding;
		toasts: ToastState;
		/** The list for one (its page) or 73's «Αποδείξεις». */
		part: 'page' | 'receipts';
		person: TillDocumentsPerson;
		name?: string | null;
		documentId?: string | null;
		offices: readonly TillOfficePlace[];
	} = $props();

	untrack(() => {
		setSession(session);
		setDoctorStanding(standing);
		setToasts(toasts);
	});

	const base = $derived(`/doctor/till-documents/for/${person.kind}/${person.id}`);
	const links = $derived({ list: base, document: (id: string) => `${base}/${id}` });
	const card = $derived(
		person.kind === 'business'
			? `/doctor/patients/businesses/${person.id}`
			: `/doctor/patients/${person.kind}/${person.id}`
	);
</script>

<!-- Tests only: screen 139 under the page tree's query client, the layout's session, standing and toasts, with the addresses
     the screen resolves. -->
<QueryClientProvider {client}>
	{#if part === 'receipts'}
		<Receipts locale="el" {person} {links} />
	{:else}
		<TillPerson
			locale="el"
			{person}
			{name}
			{documentId}
			{card}
			{links}
			{offices}
			documentLinks={{
				till: '/doctor/till',
				reportsOf: () => '/doctor/till-reports',
				cart: (cartId) => `/doctor/till-sale/${cartId}`,
				document: (id) => `/doctor/till-documents/${id}`,
				credit: (id) => `/doctor/till-documents/${id}/credit`,
				payment: (cartId, attemptId) => `/doctor/till-sale/${cartId}/payments/${attemptId}`,
				refund: (id, attemptId) => `/doctor/till-documents/${id}/refund/${attemptId}`,
				fix: (id) => `/doctor/till-documents/${id}/fix`,
				customer: (traderId) => `/doctor/patients/businesses/${traderId}`,
				patient: null,
				appointment: null
			}}
		/>
	{/if}
</QueryClientProvider>
