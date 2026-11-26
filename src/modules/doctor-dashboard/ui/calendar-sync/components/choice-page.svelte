<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { CheckRows } from '$shared/ui/molecules/check-rows';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import type { DoctorProviderCalendarFacts } from '$modules/doctor-dashboard/api/calendar-sync';
	import {
		buildDoctorCalendarReadSave,
		buildDoctorCalendarWriteSave,
		doctorCalendarName,
		doctorCalendarProductName,
		doctorCalendarSavedReads,
		doctorCalendarSavedWrite,
		sameDoctorCalendars
	} from '$modules/doctor-dashboard/lib/calendar-sync';
	import type { DoctorCalendarSyncChoice } from '$modules/doctor-dashboard/lib/paths';
	import type { DoctorCalendarChoice } from '../hooks';

	let {
		locale,
		choice,
		pick,
		calendars,
		hubHref,
		onCancel
	}: {
		locale: SupportedLocale;
		choice: DoctorCalendarSyncChoice;
		pick: DoctorCalendarChoice;
		/** The calendars the provider offers now, in its order. */
		calendars: readonly DoctorProviderCalendarFacts[];
		/** «‹» below 950: the hub. */
		hubHref: string;
		onCancel: () => void;
	} = $props();

	const options = $derived({ locale });
	const reading = $derived(choice.page === 'read');
	const title = $derived(
		reading ? m.doctor_calendar_sync_read({}, options) : m.doctor_calendar_sync_write({}, options)
	);
	const testId = $derived(`doctor-calendar-sync-${choice.provider}-${choice.page}`);

	// 🔴 D-W53-87 (the pages' way): the page's own choice until «Αποθήκευση» — `null` / `undefined` «as the server keeps it».
	let ticked = $state<string[] | null>(null);
	let picked = $state<string | null | undefined>(undefined);

	// «Ποια ημερολόγια ελέγχουμε»: the calendar written to, ticked and locked (the server keeps it inside, D-34).
	const savedReads = $derived(doctorCalendarSavedReads(calendars));
	const savedWrite = $derived(doctorCalendarSavedWrite(calendars));
	const reads = $derived(ticked ?? savedReads);
	const readRows = $derived(
		calendars.map((calendar) => ({
			value: calendar.ref,
			label: doctorCalendarName(calendar, locale),
			...(calendar.ref === savedWrite
				? { detail: m.doctor_calendar_sync_write_here({}, options), disabled: true }
				: {})
		}))
	);

	// «Πού γράφουμε τα ραντεβού»: ONE calendar we may write to.
	const writable = $derived(calendars.filter((calendar) => calendar.canWrite));
	const write = $derived(picked === undefined ? savedWrite : picked);
	const writeRows = $derived(
		writable.map((calendar) => ({
			value: calendar.ref,
			label: doctorCalendarName(calendar, locale)
		}))
	);

	const save = $derived(
		reading
			? buildDoctorCalendarReadSave(calendars, reads)
			: buildDoctorCalendarWriteSave(calendars, write)
	);
	// Without a calendar written to yet, the reads' save names one: a change even with the same ticks.
	const changed = $derived(
		reading ? !sameDoctorCalendars(reads, savedReads) || savedWrite === null : write !== savedWrite
	);
	const problem = $derived.by(() => {
		if (reading && save.problem === 'none')
			return m.doctor_calendar_sync_read_required({}, options);
		if (save.problem === 'no-writable' && (reading || writable.length === 0)) {
			return m.doctor_calendar_sync_writable_required({}, options);
		}
		return null;
	});

	function toggle(ref: string) {
		if (ref === savedWrite) return;
		ticked = reads.includes(ref) ? reads.filter((value) => value !== ref) : [...reads, ref];
		pick.clearFailure();
	}
</script>

<!-- 🔴 Wave 5.3 · screen 92 (U-238.1, D-W53-100.6; `64-switch/sw.js:794-805` `ckEdit`, `92-calsync/shots/m-read.png`,
     `m-write.png`, `w-read-1440.png`): a page of the choice of ONE connection with «Άκυρο · Αποθήκευση» (U-102) — the
     provider over the title, the title and its line. «Ποια ημερολόγια ελέγχουμε»: every calendar as a row with its tick
     (U-112), the one written to ticked and locked, «Εδώ γράφουμε τα ραντεβού» under it; none — «Διαλέξτε τουλάχιστον ένα
     ημερολόγιο.». «Πού γράφουμε τα ραντεβού»: only those we may write to, one of them. Nothing is written before
     «Αποθήκευση», which waits for a change (the precedent of 89 / 91). Every name of the provider a text node (U-65.6). -->
<StepScreen
	backHref={hubHref}
	onBack={() => {}}
	backLabel={m.doctor_my_profile_back({}, options)}
	backIcon="chevron-back"
	placement="menu"
	besideList
	eyebrow={doctorCalendarProductName(choice.provider)}
	{title}
	subtitle={reading
		? m.doctor_calendar_sync_read_lead({}, options)
		: m.doctor_calendar_sync_write_lead({}, options)}
	cancelLabel={m.doctor_photos_cancel({}, options)}
	saveLabel={m.doctor_photos_save({}, options)}
	saveDisabled={!changed || save.selection === null}
	saveLoading={pick.saving}
	{onCancel}
	onSave={() => {
		if (save.selection) pick.save(save.selection);
	}}
	{testId}
	cancelTestId={`${testId}-cancel`}
	saveTestId={`${testId}-save`}
>
	{#if reading}
		<CheckRows
			label={title}
			values={reads}
			options={readRows}
			onToggle={toggle}
			testId={`${testId}-rows`}
		/>
	{:else if writeRows.length > 0}
		<RadioRows
			label={title}
			value={write}
			options={writeRows}
			frame="always"
			strong
			onChange={(next) => {
				picked = next;
				pick.clearFailure();
			}}
			testId={`${testId}-rows`}
		/>
	{/if}
	{#if problem}
		<p data-testid={`${testId}-problem`} class="mt-3 text-label-lg font-medium text-danger-text">
			{problem}
		</p>
	{/if}
	{#if pick.failure}
		<p
			role="alert"
			data-testid={`${testId}-failure`}
			class="mt-3 text-label-lg font-medium text-danger-text"
		>
			{pick.failure}
		</p>
	{/if}
</StepScreen>
