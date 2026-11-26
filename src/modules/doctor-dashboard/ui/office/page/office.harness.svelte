<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import type { DoctorOfficePage } from '$modules/doctor-dashboard/lib/paths';
	import DoctorOffice from './index.svelte';

	let {
		client,
		session,
		toasts = new ToastState(),
		officeId,
		onDeleted,
		onGone,
		onWrite
	}: {
		client: QueryClient;
		session?: Session;
		toasts?: ToastState;
		officeId: string;
		onDeleted: () => void;
		onGone: () => void;
		onWrite?: () => void;
	} = $props();

	untrack(() => {
		if (session) setSession(session);
		setToasts(toasts);
	});

	const WORDS: Record<DoctorOfficePage['view'], string> = {
		photos: 'photos',
		address: 'address',
		reach: 'reach',
		amenities: 'amenities',
		payments: 'payments'
	};
</script>

<!-- Tests only: «Το ιατρείο» under the page tree's query client, the layout's session and its toast. -->
<QueryClientProvider {client}>
	<DoctorOffice
		locale="el"
		{officeId}
		links={{
			offices: '/doctor/practice-settings/offices',
			page: (page) => `/doctor/practice-settings/offices/${officeId}/${WORDS[page.view]}`,
			// The list's search as the page writes it (`doctorAppointmentsSearch`), here a fixed text of the spec.
			appointments: '/doctor/appointments?office=' + officeId,
			hours: `/doctor/practice-settings/hours/${officeId}`
		}}
		{onDeleted}
		{onGone}
		{onWrite}
	/>
</QueryClientProvider>
