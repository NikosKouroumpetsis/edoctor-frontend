<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import type { DoctorHoursPage } from '$modules/doctor-dashboard/lib/paths';
	import DoctorHours from './index.svelte';

	let {
		client,
		session,
		toasts = new ToastState(),
		locale = 'el',
		officeId = null,
		page = null,
		onHub = () => {},
		onPick = () => {},
		onGone = () => {},
		onWrite = () => {}
	}: {
		client: QueryClient;
		session?: Session;
		toasts?: ToastState;
		locale?: 'el' | 'en';
		officeId?: string | null;
		page?: DoctorHoursPage | null;
		onHub?: (officeId: string, replace: boolean) => void;
		onPick?: (officeId: string) => void;
		onGone?: () => void;
		onWrite?: () => void;
	} = $props();

	untrack(() => {
		if (session) setSession(session);
		setToasts(toasts);
	});

	const WORDS = { day: 'day', date: 'date', vacation: 'vacation', step: 'step', period: 'period' };
</script>

<!-- Tests only: «Ώρες διαθεσιμότητας» under the page tree's query client, the layout's session and its toast. -->
<QueryClientProvider {client}>
	<DoctorHours
		{locale}
		{officeId}
		{page}
		links={{
			settings: '/doctor/practice-settings',
			hub: (id) => `/doctor/practice-settings/hours/${id}`,
			page: (id, next) =>
				`/doctor/practice-settings/hours/${id}/${WORDS[next.view]}${
					next.view === 'day'
						? `/${next.weekday}`
						: next.view === 'date' && next.date
							? `/${next.date}`
							: next.view === 'vacation' && next.vacationId
								? `/${next.vacationId}`
								: ''
				}`,
			appointment: (id) => `/doctor/appointments/${id}`,
			officePhone: (id) => `/doctor/practice-settings/offices/${id}/reach`
		}}
		{onHub}
		{onPick}
		{onGone}
		{onWrite}
	/>
</QueryClientProvider>
