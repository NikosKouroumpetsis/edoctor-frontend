<script lang="ts">
	import { untrack } from 'svelte';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { Session, setSession, type StaffRole } from '$shared/state/session';
	import { setToasts, type ToastState } from '$shared/ui/molecules/toast';
	import Doctor from './index.svelte';

	let {
		client,
		doctorId,
		role = 'ADMIN',
		toasts,
		locale = 'el'
	}: {
		client: QueryClient;
		doctorId: string;
		role?: StaffRole;
		toasts: ToastState;
		locale?: 'el' | 'en';
	} = $props();

	const links = {
		back: '/backoffice/doctors?view=waiting',
		publicProfile: (slug: string) => `/doctors/${slug}`,
		registration: '/registration',
		setup: '/setup'
	};
	untrack(() => setToasts(toasts));
	setSession(
		new Session({
			status: () => 'staff',
			member: () => null,
			staff: () => ({
				tenantUserId: '0193f000-0000-7000-8000-0000000000a9',
				role,
				firstName: 'Μαρία',
				lastName: 'Κωστή',
				maskedLoginEmail: 'm***@example.gr'
			}),
			signOut: async () => undefined
		})
	);
</script>

<!-- Tests only: a doctor's card under a member's session, a stand-in for each part the screen composes. -->
<QueryClientProvider {client}>
	<Doctor {locale} {doctorId} {links}>
		{#snippet licenses()}<p data-testid="part">Άδειες</p>{/snippet}
		{#snippet packages()}<p data-testid="part">SMS</p>{/snippet}
		{#snippet history()}<p data-testid="part">Τελευταίες ενέργειες</p>{/snippet}
	</Doctor>
</QueryClientProvider>
