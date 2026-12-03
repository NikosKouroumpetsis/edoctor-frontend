<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import type { TillBusinessPrefill } from '$modules/till/lib/business';
	import type { TillOfficePlace } from '$modules/till/lib/offices';
	import TillSetup from './index.svelte';

	let {
		client,
		session,
		standing,
		toasts = new ToastState(),
		places = null,
		placesFailed = false,
		prefill = null,
		specialty = null,
		newReceipt = null,
		onLeave = () => {},
		onWrite = () => {}
	}: {
		client: QueryClient;
		session?: Session;
		standing?: DoctorStanding;
		toasts?: ToastState;
		places?: readonly TillOfficePlace[] | null;
		placesFailed?: boolean;
		prefill?: TillBusinessPrefill | null;
		specialty?: string | null;
		newReceipt?: string | null;
		onLeave?: () => void;
		onWrite?: () => void;
	} = $props();

	untrack(() => {
		if (session) setSession(session);
		if (standing) setDoctorStanding(standing);
		setToasts(toasts);
	});
</script>

<!-- Tests only: «Οδηγός πρώτης ρύθμισης» under the page tree's query client, the layout's session, standing and toast, with
     the addresses and the offices the screen hands in. -->
<QueryClientProvider {client}>
	<TillSetup
		locale="el"
		links={{ help: '/help', till: '/doctor/till', newReceipt }}
		{places}
		{placesFailed}
		onRetryPlaces={() => {}}
		{prefill}
		{specialty}
		{onLeave}
		{onWrite}
	/>
</QueryClientProvider>
