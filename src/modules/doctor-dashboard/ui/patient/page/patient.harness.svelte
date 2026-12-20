<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import type { DoctorPatientAddressKey } from '$modules/doctor-dashboard/lib/paths';
	import {
		setDoctorPatientMemory,
		type DoctorPatientMemory
	} from '$modules/doctor-dashboard/ui/memory';
	import DoctorPatient from './index.svelte';
	import type { DoctorPatientLinks } from '../types';

	let {
		client,
		patientKey,
		links,
		memory = null,
		locale = 'el',
		withBusiness = false,
		withReceipts = false
	}: {
		client: QueryClient;
		patientKey: DoctorPatientAddressKey;
		links: DoctorPatientLinks;
		/** The screen's memory of what «Στοιχεία ασθενή» or the join just wrote (D-W51-76). */
		memory?: DoctorPatientMemory | null;
		locale?: 'el' | 'en';
		/** 🔴 D-W62-5F: a stand-in of the business the screen composes (the till's row). */
		withBusiness?: boolean;
		/** 🔴 D-W64-A6: a stand-in of the patient's «Αποδείξεις» the screen composes (the till's section). */
		withReceipts?: boolean;
	} = $props();

	untrack(() => {
		if (memory) setDoctorPatientMemory(memory);
	});
</script>

{#snippet receipts()}
	<section data-testid="receipts-slot">Αποδείξεις</section>
{/snippet}

{#snippet business()}
	<p data-testid="business-slot">Επιχείρηση · Αθανάσιος Δήμου</p>
{/snippet}

<!-- Tests only: a patient's card under the page tree's query client. -->
<QueryClientProvider {client}>
	<DoctorPatient
		{locale}
		{patientKey}
		{links}
		business={withBusiness ? business : undefined}
		receipts={withReceipts ? receipts : undefined}
	/>
</QueryClientProvider>
