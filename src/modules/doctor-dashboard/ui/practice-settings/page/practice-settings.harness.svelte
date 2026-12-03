<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import type {
		DoctorCalendarReturn,
		DoctorCalendarSyncOutcome,
		DoctorPracticeSettingsAddress
	} from '$modules/doctor-dashboard/lib/paths';
	import DoctorPracticeSettings from './index.svelte';

	let {
		client,
		session,
		standing,
		address,
		calendar = null,
		fromBooking = false,
		accountPhone = null,
		calendarSyncReturn = null,
		leave = () => {}
	}: {
		client: QueryClient;
		session?: Session;
		/** 🔴 D-W61-1B: the account's doctor standing (the till's licence alone reads «Λογαριασμός γιατρού» alone). */
		standing?: DoctorStanding;
		address?: DoctorPracticeSettingsAddress;
		/** 🔴 D-W53-84: the calendar the hours were opened from. */
		calendar?: DoctorCalendarReturn | null;
		/** 🔴 D-W53-90: the hours opened from «Ρυθμίσεις κρατήσεων». */
		fromBooking?: boolean;
		/** 🔴 D-W53-92: the account's mobile flow the screen composes. */
		accountPhone?: string | null;
		/** 🔴 D-W53-100.3: the return from a provider's consent page. */
		calendarSyncReturn?: { outcome: DoctorCalendarSyncOutcome | null } | null;
		/** 🔴 D-W53-100.3: where «Σύνδεση» would take the whole page (never jsdom's own address). */
		leave?: (url: string) => void;
	} = $props();

	untrack(() => {
		if (session) setSession(session);
		if (standing) setDoctorStanding(standing);
		setToasts(new ToastState());
	});
</script>

<!-- Tests only: «Ρυθμίσεις ιατρείου» under the page tree's query client, the layout's session and its toast. -->
<QueryClientProvider {client}>
	<DoctorPracticeSettings
		locale="el"
		{address}
		{calendar}
		{fromBooking}
		{accountPhone}
		{calendarSyncReturn}
		{leave}
	/>
</QueryClientProvider>
