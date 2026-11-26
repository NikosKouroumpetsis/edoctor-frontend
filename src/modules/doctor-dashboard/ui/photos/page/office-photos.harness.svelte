<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import { doctorOfficePhotoSource } from '$modules/doctor-dashboard/api/offices';
	import DoctorPhotos from './index.svelte';

	let {
		client,
		session,
		officeId,
		onWrite
	}: {
		client: QueryClient;
		session?: Session;
		officeId: string;
		onWrite?: () => void;
	} = $props();

	untrack(() => {
		if (session) setSession(session);
		setToasts(new ToastState());
	});

	const office = `/doctor/practice-settings/offices/${untrack(() => officeId)}`;
</script>

<!-- Tests only: an office's «Φωτογραφίες» (screen 87) — screen 78's page with the office's source and words. -->
<QueryClientProvider {client}>
	<DoctorPhotos
		locale="el"
		source={doctorOfficePhotoSource(officeId)}
		kind="office"
		eyebrow="Λεωφ. Κηφισίας 120"
		links={{
			profile: office,
			crop: (imageId) => `${office}/photos/${imageId}/crop`,
			practiceSettings: null
		}}
		{onWrite}
	/>
</QueryClientProvider>
