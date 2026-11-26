<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import type { DoctorCalendarSync } from '../hooks';

	let {
		locale,
		sync,
		calendar
	}: {
		locale: SupportedLocale;
		sync: DoctorCalendarSync;
		/** The calendar an event is moved in: «Outlook» when Microsoft alone is connected, else «Google». */
		calendar: string;
	} = $props();

	const options = $derived({ locale });
	const lines = $derived([
		m.doctor_calendar_sync_what_event_patient({}, options),
		m.doctor_calendar_sync_what_event_phone({}, options),
		m.doctor_calendar_sync_what_event_service({}, options),
		m.doctor_calendar_sync_what_event_note({}, options),
		m.doctor_calendar_sync_what_event_link({}, options)
	]);
</script>

<!-- 🔴 D-W53-100.7 · U-238.1 «Τι γράφουμε» = D-33 / D-34 (`64-switch/sw.js:818-820` `ckSheet`, `sw.css` `.w-ckev`,
     `92-calsync/shots/m-what.png`, `w-what-1440.png`): the window of «Τι ακριβώς» — an event as the doctor's calendar shows
     it (a made-up visit of the prototype: its title, its time and place, the patient, the phone, the service, the
     patient's note, the link), framed by the theme's band with the blue line on its left (`primary-text`: no hex, U-128),
     then how a request, a refusal and an event moved there are kept; «Εντάξει». Only our words, as text. -->
<ActionDialog
	bind:open={() => sync.whatOpen, (next) => !next && sync.closeWhat()}
	title={m.doctor_calendar_sync_what_title({}, options)}
	wrapTitle
	closeLabel={m.booking_close({}, options)}
	testId="doctor-calendar-sync-what-dialog"
>
	<div
		data-testid="doctor-calendar-sync-what-event"
		class="grid gap-1 rounded-md border-l-4 border-primary-text bg-background px-4 py-3.5"
	>
		<p class="text-body-md font-semibold text-foreground">
			{m.doctor_calendar_sync_what_event_title({}, options)}
		</p>
		<p class="text-label-lg text-muted-foreground">
			{m.doctor_calendar_sync_what_event_when({}, options)}
		</p>
		<ul class="mt-1.5 text-body-sm text-foreground">
			{#each lines as line (line)}
				<li>{line}</li>
			{/each}
		</ul>
	</div>
	<p data-testid="doctor-calendar-sync-what-text" class="mt-3 text-body-md text-muted-foreground">
		{m.doctor_calendar_sync_what_text({ provider: calendar }, options)}
	</p>
	{#snippet footer()}
		<Button
			tone="outline"
			hover={false}
			label={m.doctor_office_active_ok({}, options)}
			textClass="text-body-lg"
			class="w-full"
			onclick={() => sync.closeWhat()}
			data-testid="doctor-calendar-sync-what-ok"
		/>
	{/snippet}
</ActionDialog>
