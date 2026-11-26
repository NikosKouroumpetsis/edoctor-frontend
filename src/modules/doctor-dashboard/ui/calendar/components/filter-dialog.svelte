<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import type { DoctorOfficeCardFacts } from '$modules/doctor-dashboard/api/offices';
	import { doctorOfficePlaceLine, doctorOfficeTitle } from '$modules/doctor-dashboard/lib/offices';

	let {
		locale,
		offices,
		chosen,
		open = $bindable(false),
		onChoose
	}: {
		locale: SupportedLocale;
		/** The offices with hours (the prototype's sheet). */
		offices: DoctorOfficeCardFacts[];
		/** The office the calendar shows, `null` for every office. */
		chosen: string | null;
		open?: boolean;
		onChoose: (officeId: string | null) => void;
	} = $props();

	const options = $derived({ locale });
	// «Όλα τα ιατρεία»: a word no office id (a UUID) can be.
	const ALL = 'all';
	const title = $derived(m.doctor_practice_settings_offices({}, options));
	const rows = $derived([
		{ value: ALL, label: m.doctor_appointments_offices_all({}, options) },
		...offices.map((card) => ({
			value: card.id,
			label: doctorOfficeTitle(card),
			detail: doctorOfficePlaceLine({ ...card, isPrimary: false }, locale)
		}))
	]);
</script>

<!-- 🔴 D-W53-81 / 84 (`sw.js` `calSheet`, `90-calendar/shots/m-filter.png`): «Ιατρεία» over the page — the shared
     `ActionDialog` (a sheet from below under 744, the window from it, the 89's), «Όλα τα ιατρεία» and each office with
     hours one under the other (U-112), its street over its postal code and town; a press chooses it and closes. -->
<ActionDialog
	bind:open
	{title}
	closeLabel={m.booking_close({}, options)}
	testId="doctor-calendar-offices"
>
	<RadioRows
		label={title}
		value={chosen ?? ALL}
		options={rows}
		frame="always"
		onChange={(value) => {
			open = false;
			const next = value === ALL ? null : value;
			if (next !== chosen) onChoose(next);
		}}
		testId="doctor-calendar-offices-rows"
	/>
</ActionDialog>
