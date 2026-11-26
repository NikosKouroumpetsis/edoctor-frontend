<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import type { DoctorOfficeEditPage, DoctorOfficePhoneRule } from '../types';
	import DoctorOfficeEdit from './index.svelte';

	let {
		client,
		session,
		toasts = new ToastState(),
		officeId,
		page,
		phone,
		onClose,
		onGone,
		onWrite
	}: {
		client: QueryClient;
		session?: Session;
		toasts?: ToastState;
		officeId: string;
		page: DoctorOfficeEditPage;
		phone: DoctorOfficePhoneRule;
		onClose: () => void;
		onGone: () => void;
		onWrite?: () => void;
	} = $props();

	untrack(() => {
		if (session) setSession(session);
		setToasts(toasts);
	});
</script>

<!-- Tests only: a page of «Το ιατρείο» under the page tree's query client, the layout's session and its toast. -->
<QueryClientProvider {client}>
	<DoctorOfficeEdit
		locale="el"
		{officeId}
		{page}
		officeHref={`/doctor/practice-settings/offices/${officeId}`}
		{phone}
		{onClose}
		{onGone}
		{onWrite}
	/>
</QueryClientProvider>
