<script lang="ts">
	import type { DoctorAppointmentReceiptSlot } from '$modules/doctor-dashboard/lib/receipt';
	import DoctorToday from '$modules/doctor-dashboard/ui/today';
	import TillAppointmentReceipt from '$modules/till/ui/appointment-receipt';
	import { useDoctorTodayScreen } from '../hooks';

	const screen = useDoctorTodayScreen();
</script>

{#snippet receipt(slot: DoctorAppointmentReceiptSlot)}
	<!-- 🔴 D-W62-G7 (screen 117): «Απόδειξη» on a card of «Ολοκληρώθηκαν σήμερα», the till's (D-W61-03). -->
	<TillAppointmentReceipt
		locale={screen.locale}
		appointment={slot}
		links={screen.receiptLinks}
		place="row"
	/>
{/snippet}

<!-- Wave 5.1 · screen 66 (step 2, D-W51-21 … 27): «Σήμερα» of the doctor, inside the doctor's frame (the group's layout);
     the module's slice owns its reads, clocks and answers, the toast is the site frame's (`ToastState`). 🔴 D-W62-G7: a
     completed card's «Απόδειξη» is the till's, composed here. -->
<DoctorToday
	locale={screen.locale}
	appointmentsHref={screen.appointmentsHref}
	newAppointmentHref={screen.newAppointmentHref}
	hoursHref={screen.hoursHref}
	accountHref={screen.accountHref}
	appointmentHref={screen.appointmentHref}
	appointmentStepHref={screen.appointmentStepHref}
	{receipt}
/>
