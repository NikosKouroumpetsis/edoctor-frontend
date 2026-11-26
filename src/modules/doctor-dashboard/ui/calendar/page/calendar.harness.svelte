<script lang="ts">
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import type { DoctorCalendarState } from '$modules/doctor-dashboard/lib/paths';
	import DoctorCalendar from './index.svelte';

	let {
		client,
		shown,
		locale = 'el',
		onState = () => {}
	}: {
		client: QueryClient;
		shown: DoctorCalendarState;
		locale?: 'el' | 'en';
		onState?: (state: DoctorCalendarState) => void;
	} = $props();

	const search = (state: DoctorCalendarState) =>
		[
			state.view !== 'month' ? `view=${state.view}` : '',
			state.date ? `date=${state.date}` : '',
			state.officeId ? `office=${state.officeId}` : ''
		]
			.filter(Boolean)
			.join('&');
</script>

<!-- Tests only: «Ημερολόγιο» under the page tree's query client, its addresses as the screen builds them. -->
<QueryClientProvider {client}>
	<DoctorCalendar
		{locale}
		{shown}
		links={{
			calendar: (state) => `/doctor/calendar?${search(state)}`,
			appointment: (id) => `/doctor/calendar/${id}?${search(shown)}`,
			newAppointment: (date) =>
				`/doctor/calendar/new?${search({ ...shown, date: date ?? shown.date })}`,
			hours: `/doctor/practice-settings/hours?from=calendar&${search(shown)}`,
			day: (officeId, date) =>
				`/doctor/practice-settings/hours/${officeId}/date/${date}?from=calendar&${search({ ...shown, date })}`,
			office: (officeId, date) =>
				`/doctor/practice-settings/hours/${officeId}?from=calendar&${search({ ...shown, date })}`
		}}
		{onState}
	/>
</QueryClientProvider>
