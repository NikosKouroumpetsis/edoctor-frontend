<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import {
		buildDoctorOfficeHoursLine,
		doctorOfficeTitle
	} from '$modules/doctor-dashboard/lib/offices';
	import type { DoctorHours } from '../hooks';

	let {
		locale,
		hours,
		open = $bindable(false),
		onPick
	}: {
		locale: SupportedLocale;
		hours: DoctorHours;
		open?: boolean;
		onPick: (officeId: string) => void;
	} = $props();

	const options = $derived({ locale });
	const title = $derived(m.doctor_hours_office({}, options));
	const rows = $derived(
		hours.offices.map((card) => ({
			value: card.id,
			label: doctorOfficeTitle(card),
			detail:
				buildDoctorOfficeHoursLine(card.weeklyHours, locale) ?? m.doctor_hours_without({}, options)
		}))
	);
</script>

<!-- 🔴 D-W53-67 (`sw.js` `hrSheet` `hrPick`, `89-hours/shots/m-pick.png`): «Ιατρείο» over the page — the shared
     `ActionDialog` (a sheet from below under 744, the window from it): the doctor's offices one under the other (U-112),
     each its street and its usual week (or «Χωρίς ώρες»), the open one chosen; a press opens that office's hours. -->
<ActionDialog
	bind:open
	{title}
	closeLabel={m.booking_close({}, options)}
	testId="doctor-hours-offices"
>
	<RadioRows
		label={title}
		value={hours.office?.id ?? null}
		options={rows}
		frame="always"
		onChange={(officeId) => {
			open = false;
			if (officeId !== hours.office?.id) onPick(officeId);
		}}
		testId="doctor-hours-offices-rows"
	/>
</ActionDialog>
