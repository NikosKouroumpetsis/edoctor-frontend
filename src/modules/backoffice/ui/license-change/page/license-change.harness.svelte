<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { setSession, type Session } from '$shared/state/session';
	import { setToasts, type ToastState } from '$shared/ui/molecules/toast';
	import type { StaffDoctorPartLinks } from '$modules/backoffice/lib/licenses';
	import LicenseChange from './index.svelte';

	let {
		client,
		session,
		toasts,
		doctorId,
		licenseId,
		links,
		locale = 'el'
	}: {
		client: QueryClient;
		session: Session;
		toasts: ToastState;
		doctorId: string;
		licenseId: string;
		links: StaffDoctorPartLinks;
		locale?: 'el' | 'en';
	} = $props();

	untrack(() => {
		setSession(session);
		setToasts(toasts);
	});
</script>

<!-- Tests only: the part under the page tree's query client, a member of the team and the layout's toast. -->
<QueryClientProvider {client}>
	<LicenseChange {doctorId} {licenseId} {locale} {links} />
</QueryClientProvider>
