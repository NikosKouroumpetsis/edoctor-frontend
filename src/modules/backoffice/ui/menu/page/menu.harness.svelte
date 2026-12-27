<script lang="ts">
	import { untrack } from 'svelte';
	import { Session, setSession, type StaffRole } from '$shared/state/session';
	import BackofficeMenu from './index.svelte';

	let { role, signOut }: { role: StaffRole; signOut: () => Promise<boolean> } = $props();

	untrack(() =>
		setSession(
			new Session({
				status: () => 'staff',
				member: () => null,
				staff: () => ({
					tenantUserId: '0193d000-0000-7000-8000-0000000000a1',
					role,
					firstName: 'Ελένη',
					lastName: 'Παππά',
					maskedLoginEmail: null
				}),
				signOut
			})
		)
	);
</script>

<!-- Tests only: «Μενού» of the team under the page tree's session. -->
<BackofficeMenu locale="el" hrefOf={(row) => `/backoffice/${row}`} />
