<script lang="ts">
	import { untrack } from 'svelte';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import { Session, setSession, type SessionStatus } from '$shared/state/session';
	import type { DoctorNotificationsScreenData } from '../types';
	import DoctorNotificationsScreen from './index.svelte';

	let {
		start = 'member',
		standing,
		data
	}: {
		start?: SessionStatus;
		/** 🔴 D-W61-1A: the account's doctor standing (the till's licence alone has no gear). */
		standing?: DoctorStanding;
		data: DoctorNotificationsScreenData;
	} = $props();

	untrack(() => {
		if (standing) setDoctorStanding(standing);
	});

	let status = $state<SessionStatus>(untrack(() => start));
	setSession(
		new Session({
			status: () => status,
			member: () => (status === 'member' ? { firstName: 'Ελένη', hasPatientProfile: true } : null),
			signOut: async () => {
				status = 'guest';
			}
		})
	);
</script>

<!-- Tests only: the `/doctor/notifications` screen under a session (the doctor's frame lets only a doctor in). -->
<DoctorNotificationsScreen {data} />
