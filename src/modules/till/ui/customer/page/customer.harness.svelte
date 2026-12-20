<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import { TillCustomerMemory } from '../hooks';
	import PatientBusiness from '../components/patient-business.svelte';
	import TillCustomer from './index.svelte';
	import type { TillCustomerLinkedPatient, TillCustomerPage, TillCustomerPatients } from '../types';

	let {
		client,
		session,
		standing,
		toasts = new ToastState(),
		locale = 'el',
		page,
		patients = null,
		linked = null,
		prefill = '',
		memory = new TillCustomerMemory(),
		businessOf = null
	}: {
		client: QueryClient;
		session?: Session;
		standing?: DoctorStanding;
		toasts?: ToastState;
		locale?: 'el' | 'en';
		page: TillCustomerPage;
		patients?: TillCustomerPatients | null;
		linked?: TillCustomerLinkedPatient | null;
		prefill?: string;
		memory?: TillCustomerMemory;
		/** 73's card of this patient: the row «Επιχείρηση · …» instead of «Ο πελάτης». */
		businessOf?: string | null;
	} = $props();

	untrack(() => {
		if (session) setSession(session);
		if (standing) setDoctorStanding(standing);
		setToasts(toasts);
	});

	const links = {
		list: '/doctor/patients/businesses',
		card: (traderId: string) => `/doctor/patients/businesses/${traderId}`,
		step: (traderId: string, step: 'contact' | 'edit') =>
			`/doctor/patients/businesses/${traderId}/${step}`,
		patient: (patientId: string) => `/doctor/patients/account/${patientId}`,
		documents: (traderId: string) => `/doctor/till-documents/for/business/${traderId}`,
		document: (traderId: string, documentId: string) =>
			`/doctor/till-documents/for/business/${traderId}/${documentId}`
	};
</script>

<!-- Tests only: «Ο πελάτης» under the page tree's query client, the layout's session, standing and toasts, with the
     screen's addresses (or 73's row of the business a patient is). -->
<QueryClientProvider {client}>
	{#if businessOf}
		<PatientBusiness {locale} patientId={businessOf} href={links.card} />
	{:else}
		<TillCustomer {locale} {page} {links} {patients} {linked} {prefill} {memory} />
	{/if}
</QueryClientProvider>
