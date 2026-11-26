<script lang="ts">
	import { online } from 'svelte/reactivity/window';
	import DoctorPracticeSettings from '$modules/doctor-dashboard/ui/practice-settings';
	import NotificationSettings from '$modules/notifications/ui/settings';
	import { useDoctorPracticeSettingsScreen } from '../hooks';
	import type { DoctorPracticeSettingsScreenProps } from '../types';

	let { data }: DoctorPracticeSettingsScreenProps = $props();

	const screen = useDoctorPracticeSettingsScreen(() => data);
	const offline = $derived(online.current === false);
</script>

<!-- 🔴 D-W53-104.2 (screen 93): «Οι ειδοποιήσεις σας» — the doctor's OWN side of the centre as screen 59's rows (the
     notifications module's settings, `side="doctor"`), composed here into «Ειδοποιήσεις και SMS». -->
{#snippet ownNotifications()}
	<NotificationSettings side="doctor" locale={screen.locale} {offline} />
{/snippet}

<!-- Wave 5.3 · «Ρυθμίσεις ιατρείου» (D-W53-02, D-W53-21) inside the doctor's frame («Μενού» the current tab): the list of
     its sections and the section its address names — beside the list from 950, in its place below it. Since screen 86:
     «Ιατρεία» and the three steps of «Νέο ιατρείο»; since screen 87 one office and its pages, with the phone's rule
     and the public page's reads composed by the screen (D-W53-39 / 40); since screen 91 the account's mobile flow of
     «Κινητό» (screen 57's, with its way back, D-W53-92); since screen 92 the return from a provider's consent page
     (D-W53-100.3); since screen 93 the doctor's own notifications (D-W53-104.2). -->
<DoctorPracticeSettings
	locale={screen.locale}
	address={screen.address}
	calendar={screen.calendar}
	fromBooking={screen.fromBooking}
	accountPhone={screen.accountPhone}
	calendarSyncReturn={screen.calendarSyncReturn}
	phone={screen.phone}
	notifications={ownNotifications}
	onOfficeWrite={() => screen.onOfficeWrite()}
/>
