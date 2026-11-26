<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import type { DoctorNewOfficeStep } from '$modules/doctor-dashboard/lib/paths';
	import type { DoctorOfficeAddressEdit } from '../types';
	import DoctorNewOffice from './index.svelte';

	let {
		client,
		session,
		toasts = new ToastState(),
		step,
		onAdded,
		edit = null
	}: {
		client: QueryClient;
		session?: Session;
		toasts?: ToastState;
		step: DoctorNewOfficeStep;
		onAdded: (officeId: string | null) => void;
		/** 🔴 D-W53-40: the change of one office's address (its own addresses below). */
		edit?: DoctorOfficeAddressEdit | null;
	} = $props();

	const STEP_WORDS = { confirm: '', find: '/search', pin: '/pin' } as const;

	untrack(() => {
		if (session) setSession(session);
		setToasts(toasts);
	});
</script>

<!-- Tests only: «Νέο ιατρείο» under the page tree's query client, the layout's session and its toast; the step is a prop
     the spec changes, as the address does (the flow keeps its one memory). -->
<QueryClientProvider {client}>
	<DoctorNewOffice
		locale="el"
		{step}
		links={edit
			? {
					offices: `/doctor/practice-settings/offices/${edit.officeId}`,
					step: (next) =>
						`/doctor/practice-settings/offices/${edit.officeId}/address${STEP_WORDS[next]}`
				}
			: {
					offices: '/doctor/practice-settings/offices',
					step: (next) =>
						next === 'find'
							? '/doctor/practice-settings/offices/new'
							: `/doctor/practice-settings/offices/new/${next}`
				}}
		{onAdded}
		{edit}
	/>
</QueryClientProvider>
