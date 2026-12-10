<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import DoctorAppointment from '$modules/doctor-dashboard/ui/appointment';
	import DoctorCalendar from '$modules/doctor-dashboard/ui/calendar';
	import DoctorCharges from '$modules/doctor-dashboard/ui/charges';
	import DoctorCorrection from '$modules/doctor-dashboard/ui/correction';
	import {
		setDoctorAppointmentMemory,
		useDoctorAppointmentMemory
	} from '$modules/doctor-dashboard/ui/memory';
	import DoctorMove from '$modules/doctor-dashboard/ui/move';
	import DoctorNew from '$modules/doctor-dashboard/ui/new';
	import DoctorReason from '$modules/doctor-dashboard/ui/reason';
	import type { DoctorAppointmentReceiptSlot } from '$modules/doctor-dashboard/lib/receipt';
	import TillAppointmentReceipt from '$modules/till/ui/appointment-receipt';
	import { useDoctorCalendarScreen } from '../hooks';
	import type { DoctorCalendarScreenProps } from '../types';

	let { data }: DoctorCalendarScreenProps = $props();

	const screen = useDoctorCalendarScreen(() => data);
	// 🔴 D-W51-51 / 52 · D-W51-70: what 70 or 72 just saved, for the 68 it goes back to (never the address).
	const memory = useDoctorAppointmentMemory();
	setDoctorAppointmentMemory(memory);
	$effect(() => {
		memory.keepOnly(screen.address.view === 'appointment' ? screen.address.appointmentId : null);
	});
	const options = $derived({ locale: screen.locale });
</script>

{#snippet receipt(slot: DoctorAppointmentReceiptSlot)}
	<!-- 🔴 D-W62-G7 (screen 117): the appointment's «Απόδειξη», the till's (a module never imports another, D-W61-03). -->
	<TillAppointmentReceipt
		locale={screen.locale}
		appointment={slot}
		links={screen.receiptLinks}
		place="detail"
	/>
{/snippet}

<svelte:head>
	{#if screen.address.view === 'new'}
		<title>{m.doctor_new_title({}, options)} | {m.brand_name({}, options)}</title>
		<meta name="robots" content="noindex" />
	{/if}
</svelte:head>

<!-- Wave 5.3 · screen 90 «Ημερολόγιο» (D-W53-82 … 84), inside the doctor's frame («Ημερολόγιο» the current tab): the
     calendar, or what it opened INSIDE the tab — one appointment (screen 68) and its steps (69, 70, 71), «Νέο ραντεβού»
     (72) for the day chosen — each a page alone in the middle (the 640 column at every width, U-102), each its own state
     (`#key`). The calendar's view, day and office live in the address, kept for every way back. -->
{#if screen.address.view === 'calendar'}
	<DoctorCalendar
		locale={screen.locale}
		shown={screen.address.state}
		links={screen.links}
		onState={(next) => screen.choose(next)}
	/>
{:else if screen.address.view === 'new'}
	<main data-testid="doctor-calendar-new-page" class="w-full">
		<DoctorNew
			locale={screen.locale}
			from="calendar"
			patient={null}
			date={screen.address.state.date}
			links={screen.newLinks}
		/>
	</main>
{:else}
	<main
		data-testid="doctor-calendar-appointment-page"
		class="mx-auto w-full laptop:max-w-split-solo laptop:px-0 laptop:pt-section laptop:pb-section-lg"
	>
		{#key `${screen.address.appointmentId}/${screen.address.step ?? ''}`}
			{#if screen.address.step === 'time'}
				<DoctorMove
					locale={screen.locale}
					appointmentId={screen.address.appointmentId}
					links={screen.stepLinks}
				/>
			{:else if screen.address.step === 'services'}
				<DoctorCharges
					locale={screen.locale}
					appointmentId={screen.address.appointmentId}
					links={screen.stepLinks}
				/>
			{:else if screen.address.step === 'correction'}
				<DoctorCorrection
					locale={screen.locale}
					appointmentId={screen.address.appointmentId}
					links={screen.stepLinks}
				/>
			{:else if screen.address.step}
				<DoctorReason
					locale={screen.locale}
					appointmentId={screen.address.appointmentId}
					step={screen.address.step}
					links={screen.reasonLinks}
				/>
			{:else}
				<DoctorAppointment
					locale={screen.locale}
					appointmentId={screen.address.appointmentId}
					links={screen.appointmentLinks}
					solo
					{receipt}
				/>
			{/if}
		{/key}
	</main>
{/if}
