<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import { doctorCalendarProductName } from '$modules/doctor-dashboard/lib/calendar-sync';
	import type { DoctorCalendarSyncChoice } from '$modules/doctor-dashboard/lib/paths';
	import type { DoctorCalendarSync } from '../hooks';

	let { locale, sync }: { locale: SupportedLocale; sync: DoctorCalendarSync } = $props();

	const options = $derived({ locale });
	const provider = $derived(sync.disconnectAsked);
	const leaving = $derived(sync.pressing?.kind === 'disconnect');
	// The window keeps its name while it closes (the address of the press is gone by then).
	let named = $state<DoctorCalendarSyncChoice['provider']>('google');
	$effect.pre(() => {
		if (provider) named = provider;
	});
</script>

<!-- 🔴 D-W53-100.7 (`64-switch/sw.js:817` `ckSheet`, `92-calsync/shots/m-disc.png`): the one small window of «Αποσύνδεση»
     (the shared `ActionDialog`: from below under 744, in the middle from it; screen 87's deletion's way). «Αποσύνδεση
     Google Calendar;» says what goes — our events leave the doctor's calendar, the busy times stop, the appointments stay
     in eDoctor — with «Αποσύνδεση» · «Άκυρο», the strong one first, one under the other. Every word a text node. -->
<ActionDialog
	bind:open={() => provider !== null, (next) => !next && sync.closeDisconnect()}
	title={m.doctor_calendar_sync_disconnect_title(
		{ name: doctorCalendarProductName(provider ?? named) },
		options
	)}
	wrapTitle
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => sync.closeDisconnect()}
	testId="doctor-calendar-sync-disconnect-dialog"
>
	<p data-testid="doctor-calendar-sync-disconnect-text" class="text-body-md text-muted-foreground">
		{m.doctor_calendar_sync_disconnect_text({}, options)}
	</p>
	{#if sync.disconnectFailure}
		<div class="mt-3">
			<InlineNotice
				variant="danger"
				message={sync.disconnectFailure}
				testId="doctor-calendar-sync-disconnect-failure"
			/>
		</div>
	{/if}
	{#snippet footer()}
		<div class="flex w-full flex-col gap-3">
			<Button
				tone="contrast"
				bordered={false}
				hover={false}
				label={m.doctor_calendar_sync_disconnect({}, options)}
				loading={leaving}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => sync.confirmDisconnect()}
				data-testid="doctor-calendar-sync-disconnect-confirm"
			/>
			<Button
				tone="outline"
				hover={false}
				label={m.doctor_photos_cancel({}, options)}
				disabled={leaving}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => sync.closeDisconnect()}
				data-testid="doctor-calendar-sync-disconnect-cancel"
			/>
		</div>
	{/snippet}
</ActionDialog>
