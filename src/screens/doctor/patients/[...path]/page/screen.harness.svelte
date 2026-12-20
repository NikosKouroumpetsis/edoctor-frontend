<script lang="ts">
	import { untrack } from 'svelte';
	import { setDoctorStanding, type DoctorStanding } from '$shared/state/doctor-standing';
	import { Session, setSession } from '$shared/state/session';
	import { setToasts, ToastState } from '$shared/ui/molecules/toast';
	import type { DoctorPatientsScreenData } from '../types';
	import DoctorPatientsScreen from './index.svelte';

	let { standing, data }: { standing: DoctorStanding; data: DoctorPatientsScreenData } = $props();

	untrack(() => setDoctorStanding(standing));
	setToasts(new ToastState());
	setSession(
		new Session({
			status: () => 'member',
			member: () => ({ firstName: 'Ελένη', hasPatientProfile: true }),
			signOut: async () => undefined
		})
	);
</script>

<!-- Tests only: the `/doctor/patients/**` screen under a member's session and the account's doctor standing (the doctor's
     frame lets only a doctor in, and only to the addresses of his kind). -->
<DoctorPatientsScreen {data} />
