<script lang="ts">
	import DoctorNewOffice from '$modules/doctor-dashboard/ui/new-office';
	import { DoctorOfficeCardView } from '$modules/doctor-dashboard/ui/offices';
	import type { TillOfficeCardSlot } from '$modules/till/ui/offices';
	import TillSettings from '$modules/till/ui/settings';
	import { useDoctorTillSettingsScreen } from '../hooks';
	import type { DoctorTillSettingsScreenProps } from '../types';

	let { data }: DoctorTillSettingsScreenProps = $props();

	const screen = useDoctorTillSettingsScreen(() => data);
</script>

<!-- 🔴 D-W61-39 (screen 100): «Έδρα και ιατρεία» draws screen 86's OWN card — «Έδρα» in «Κύριο»'s place, the till's line in
     the week's (the doctor's module draws it, the till's hands in what it says). -->
{#snippet officeCard(slot: TillOfficeCardSlot)}
	{@const card = screen.cardOf(slot.officeId)}
	{#if card}
		<DoctorOfficeCardView
			locale={screen.locale}
			{card}
			href={slot.href}
			badge={slot.badge}
			detail={slot.detail}
			testId={slot.testId}
		/>
	{/if}
{/snippet}

<!-- 🔴 D-W61-3E (U-248.3): the till's licence alone makes his offices and changes their addresses from «Έδρα και ιατρεία» —
     screen 86's ONE flow of an address (D-W53-03), under the till's addresses, back to screen 100 at its end. -->
{#snippet officeFlow()}
	{#if screen.flow?.kind === 'new'}
		<DoctorNewOffice
			locale={screen.locale}
			step={screen.flow.step}
			links={screen.newOfficeLinks()}
			onAdded={(id) => screen.onOfficeAdded(id)}
		/>
	{:else if screen.flow?.kind === 'address'}
		{@const officeId = screen.flow.officeId}
		{#key officeId}
			<DoctorNewOffice
				locale={screen.locale}
				step={screen.flow.step}
				links={screen.addressLinks(officeId)}
				onAdded={() => {}}
				edit={{
					officeId,
					onSaved: () => screen.onAddressSaved(officeId),
					onWrite: () => screen.onOfficeWrite()
				}}
			/>
		{/key}
	{/if}
{/snippet}

<!-- 🔴 Wave 6.1 · «Ρυθμίσεις ταμείου» (screens 98 … 103, D-W61-2G … 2K, 38 … 3F, 4D … 4M, 59 … 5F, 69 … 6H) inside the doctor's frame («Μενού» the
     current tab): the till's module, with what only the screen may compose from the doctor's (a module never imports
     another, D-W61-03) — its addresses, the profile's values of the first time (the name, the specialty, the main office's
     phone, U-250.2), the offices of «Έδρα και ιατρεία» with screen 86's card and the open office's phone, the steps of an
     address for the till's licence alone, 🔴 (screen 102) the office «Σειρές παραστατικών» shows (its search) with the
     same offices, 🔴 (screen 103) the page under it, 🔴 (screen 105) the page under «Είδη και τιμές», 🔴 (screen 120,
     D-W62-14) the office «Τρόποι πληρωμής» shows (its search) with the same offices, 🔴 (screen 121, D-W62-2D) the office
     «Τερματικά καρτών» shows the same way, 🔴 (screen 122, D-W62-38) the WebECR page under it, 🔴 (screen 124, D-W63-11) the
     office «Συσκευές και εκτυπωτές» shows the same way, 🔴 (screen 125, D-W63-25) the device's page under it, 🔴 (screen
     127, D-W63-40) the office «Εμφάνιση απόδειξης» shows the same way, 🔴 (screen 128, D-W63-58) the offices of «Αποστολή με
     email και SMS» with 93's address (D-W63-57) and the account's email (D-W63-55), and the
     doctor's readiness made old by a write. -->
<TillSettings
	locale={screen.locale}
	section={screen.section}
	links={screen.links}
	prefill={screen.prefill}
	specialty={screen.specialty}
	offices={{
		officeId: screen.officeId,
		places: screen.places,
		placesFailed: screen.placesFailed,
		onRetryPlaces: () => screen.retryPlaces(),
		phone: screen.officePhone,
		card: officeCard,
		flow: screen.flow ? officeFlow : undefined
	}}
	providerForm={screen.providerForm}
	series={{
		officeId: screen.seriesOffice,
		page: screen.seriesPage,
		places: screen.places,
		placesFailed: screen.placesFailed,
		onRetryPlaces: () => screen.retryPlaces()
	}}
	itemsPage={screen.itemsPage}
	pay={{
		officeId: screen.payOffice,
		places: screen.places,
		placesFailed: screen.placesFailed,
		onRetryPlaces: () => screen.retryPlaces()
	}}
	terminals={{
		officeId: screen.terminalsOffice,
		page: screen.terminalsPage,
		places: screen.places,
		placesFailed: screen.placesFailed,
		onRetryPlaces: () => screen.retryPlaces()
	}}
	devices={{
		officeId: screen.devicesOffice,
		stationId: screen.deviceStation,
		places: screen.places,
		placesFailed: screen.placesFailed,
		onRetryPlaces: () => screen.retryPlaces()
	}}
	look={{
		officeId: screen.lookOffice,
		places: screen.places,
		placesFailed: screen.placesFailed,
		onRetryPlaces: () => screen.retryPlaces()
	}}
	delivery={{
		places: screen.places,
		placesFailed: screen.placesFailed,
		onRetryPlaces: () => screen.retryPlaces()
	}}
	onWrite={() => screen.onWrite()}
/>
