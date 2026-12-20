<script lang="ts">
	import { doctorPatientKeyOf } from '$modules/doctor-dashboard/lib/new';
	import {
		setDoctorPatientMemory,
		useDoctorPatientMemory
	} from '$modules/doctor-dashboard/ui/memory';
	import DoctorMerge from '$modules/doctor-dashboard/ui/merge';
	import DoctorPatient from '$modules/doctor-dashboard/ui/patient';
	import DoctorPatients from '$modules/doctor-dashboard/ui/patients';
	import DoctorRecord from '$modules/doctor-dashboard/ui/record';
	import TillCustomer, { TillPatientBusiness } from '$modules/till/ui/customer';
	import TillCustomers from '$modules/till/ui/customers';
	import { TillPersonReceipts } from '$modules/till/ui/person';
	import { useDoctorPatientsScreen } from '../hooks';
	import type { DoctorPatientsScreenProps } from '../types';

	let { data }: DoctorPatientsScreenProps = $props();

	const screen = useDoctorPatientsScreen(() => data);
	// 🔴 D-W51-76 · U-198.2: what «Στοιχεία ασθενή» or the join just wrote, for the card it goes back to (never the
	// address); another card opened, or the list alone, forgets it.
	const memory = useDoctorPatientMemory();
	setDoctorPatientMemory(memory);
	const openKey = $derived(
		screen.address.view === 'card' ? doctorPatientKeyOf(screen.address.key) : null
	);
	$effect(() => {
		memory.keepOnly(openKey);
	});
</script>

<!-- Wave 5.1 · screen 73 «Οι ασθενείς μου» (step 9, D-W51-73 … 76): the list inside the doctor's frame («Μενού» the
     current tab), and the card the address names beside it from 1128 (below, in its place) — or what a record's card
     opened: «Στοιχεία ασθενή» or the join, each a screen of its own in the card's place (U-102). The screen composes the
     slices, one per address (`#key`), each starting its own state as a route of its own would. 🔴 Wave 6.2 · screen 118
     «Πελατολόγιο» (D-W62-03, D-W62-44 … 47): at «Επιχειρήσεις» the till's businesses (another module) in the place of the
     patients — the page and its pills are the doctor's, the list the till's. 🔴 Wave 6.2 · screen 119 «Ο πελάτης»
     (D-W62-58 … 5F): a business's card, its pages and «Νέος πελάτης» (the till's) in the place of a patient's card — from 1128
     beside the list, its row filled; nothing chosen beside a list with businesses: «Διαλέξτε μια επιχείρηση από τη λίστα.».
     73's card shows the business the patient is (D-W62-5F); the doctor's patients reach «Σύνδεση με ασθενή» through here. -->
<DoctorPatients
	locale={screen.locale}
	address={screen.address}
	links={screen.listLinks}
	businessesListed={screen.businessesView === 'list' || screen.businessesView === 'none'}
>
	{#snippet pane()}
		{#if screen.address.view === 'businesses' || screen.address.view === 'business' || screen.address.view === 'new-business'}
			{#key `${screen.customerPage.kind}/${'traderId' in screen.customerPage ? screen.customerPage.traderId : ''}`}
				<TillCustomer
					locale={screen.locale}
					page={screen.customerPage}
					links={screen.customerLinks}
					patients={screen.patients}
					linked={screen.linked}
					prefill={screen.prefill}
					memory={screen.memory}
				/>
			{/key}
		{:else if screen.address.view === 'card'}
			{#key `${openKey}/${screen.address.step ?? ''}`}
				{#if screen.address.step === 'edit'}
					<DoctorRecord
						locale={screen.locale}
						recordId={screen.address.key.id}
						links={screen.stepLinks}
					/>
				{:else if screen.address.step === 'merge'}
					<DoctorMerge
						locale={screen.locale}
						recordId={screen.address.key.id}
						links={screen.stepLinks}
					/>
				{:else}
					<DoctorPatient
						locale={screen.locale}
						patientKey={screen.address.key}
						links={screen.cardLinks}
						business={screen.businessOfPatient ? patientBusiness : undefined}
						receipts={screen.receipts ? patientReceipts : undefined}
					/>
				{/if}
			{/key}
		{/if}
	{/snippet}
	{#snippet businesses()}
		<TillCustomers
			locale={screen.locale}
			links={screen.businessLinks}
			selectedId={screen.selectedBusiness}
			onNew={(taxNumber) => screen.newBusiness(taxNumber)}
			onView={(next) => (screen.businessesView = next)}
		/>
	{/snippet}
</DoctorPatients>

<!-- 🔴 D-W64-A6 (screen 139): the patient's «Αποδείξεις» after «Προηγούμενα ραντεβού» — the till's, both licences alone. -->
{#snippet patientReceipts()}
	{#if screen.receipts}
		<TillPersonReceipts
			locale={screen.locale}
			person={screen.receipts.key}
			links={screen.receipts.links}
		/>
	{/if}
{/snippet}

{#snippet patientBusiness()}
	{#if screen.businessOfPatient}
		<TillPatientBusiness
			locale={screen.locale}
			patientId={screen.businessOfPatient}
			href={screen.customerLinks.card}
		/>
	{/if}
{/snippet}
