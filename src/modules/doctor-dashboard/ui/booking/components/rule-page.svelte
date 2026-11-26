<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { Select } from '$shared/ui/molecules/select';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import type { DoctorBookingRulesFacts } from '$modules/doctor-dashboard/api/booking';
	import {
		buildDoctorBookingSave,
		DOCTOR_BOOKING_SAME,
		doctorBookingChoices,
		doctorBookingHasOffices,
		doctorBookingKey,
		doctorBookingRuleLead,
		doctorBookingRuleNote,
		doctorBookingRuleTitle,
		doctorBookingRuleValue,
		doctorOfficeRuleValue,
		type DoctorBookingOffice
	} from '$modules/doctor-dashboard/lib/booking';
	import type { DoctorBookingRule } from '$modules/doctor-dashboard/lib/paths';
	import type { DoctorBooking } from '../hooks';

	let {
		locale,
		booking,
		rules,
		rule,
		hubHref,
		onCancel
	}: {
		locale: SupportedLocale;
		booking: DoctorBooking;
		/** The doctor's own rules as the server keeps them now. */
		rules: DoctorBookingRulesFacts;
		rule: DoctorBookingRule;
		/** «‹» below 950: the hub. */
		hubHref: string;
		onCancel: () => void;
	} = $props();

	const options = $derived({ locale });
	const title = $derived(doctorBookingRuleTitle(rule, locale));
	const note = $derived(doctorBookingRuleNote(rule, locale));
	const officesId = useId(undefined, 'doctor-booking-offices');

	// 🔴 D-W53-87: the page's own choices until «Αποθήκευση» — `null` / absent is «as the server keeps it» (nothing copied).
	let picked = $state<string | null>(null);
	let officePicked = $state<Record<string, string>>({});

	const saved = $derived(doctorBookingRuleValue(rules, rule));
	const value = $derived(picked ?? doctorBookingKey(saved));
	const choices = $derived(doctorBookingChoices(rule, locale, [saved]));
	const withOffices = $derived(doctorBookingHasOffices(rule, booking.offices));

	/** An office's own value as the server keeps it (`null` «Όπως παραπάνω»); the horizon has none. */
	const officeSaved = (office: DoctorBookingOffice) =>
		rule === 'horizon' ? null : doctorOfficeRuleValue(office, rule);
	const officeKey = (office: DoctorBookingOffice) => {
		const own = officeSaved(office);
		return (
			officePicked[office.officeId] ?? (own === null ? DOCTOR_BOOKING_SAME : doctorBookingKey(own))
		);
	};
	const officeChoices = (office: DoctorBookingOffice) => [
		{ value: DOCTOR_BOOKING_SAME, label: m.doctor_booking_same({}, options) },
		...doctorBookingChoices(rule, locale, [officeSaved(office)]).map((choice) => ({
			value: choice.value,
			label: choice.label
		}))
	];

	const save = $derived(
		buildDoctorBookingSave({
			rule,
			rules,
			offices: booking.offices,
			draft: {
				value,
				offices: Object.fromEntries(
					booking.offices.map((office) => [office.officeId, officeKey(office)])
				)
			}
		})
	);
	const changed = $derived(save.doctor !== null || save.offices.length > 0);
</script>

<!-- 🔴 Wave 5.3 · screen 91 (U-237.1, D-W53-90 / 91; `sw.js` `bkPage`, `91-booking/shots/m-mode.png`, `m-cancel.png`,
     `m-cancel-end.png`, `m-notice.png`, `m-horizon.png`, `m-one.png`, `w-mode-1440.png`): the page of ONE rule with «Άκυρο ·
     Αποθήκευση» (U-102) — its title and line, its choices in words one under the other (U-112; a value of the server
     outside the list its own row, chosen: D-W53-88.2); with 2+ offices with a schedule (never the horizon) «Σε κάποιο
     ιατρείο διαφορετικά», a field for each office, «Όπως παραπάνω» or a value of its own; the note of the mode and of the
     cancellation (D-W53-88.4). Nothing is written before «Αποθήκευση», and then only what changed. -->
<StepScreen
	backHref={hubHref}
	onBack={() => {}}
	backLabel={m.doctor_my_profile_back({}, options)}
	backIcon="chevron-back"
	placement="menu"
	besideList
	{title}
	subtitle={doctorBookingRuleLead(rule, locale)}
	cancelLabel={m.doctor_photos_cancel({}, options)}
	saveLabel={m.doctor_photos_save({}, options)}
	saveDisabled={!changed}
	saveLoading={booking.saving}
	{onCancel}
	onSave={() => booking.save(save)}
	testId={`doctor-booking-${rule}`}
	cancelTestId={`doctor-booking-${rule}-cancel`}
	saveTestId={`doctor-booking-${rule}-save`}
>
	<RadioRows
		label={title}
		{value}
		options={choices}
		frame="always"
		strong
		onChange={(next) => {
			picked = next;
			booking.clearFailure();
		}}
		testId={`doctor-booking-${rule}-choices`}
	/>
	{#if withOffices}
		<h3 id={officesId} class="mt-5 mb-2 text-body-md font-semibold text-muted-foreground">
			{m.doctor_booking_per_office({}, options)}
		</h3>
		<div
			role="group"
			aria-labelledby={officesId}
			data-testid={`doctor-booking-${rule}-offices`}
			class="grid gap-3"
		>
			{#each booking.offices as office (office.officeId)}
				<Select
					options={officeChoices(office)}
					value={officeKey(office)}
					onChange={(next) => {
						officePicked = { ...officePicked, [office.officeId]: next };
						booking.clearFailure();
					}}
					placeholder={m.doctor_booking_same({}, options)}
					label={office.title}
					indicator={false}
					size="lg"
					data-testid={`doctor-booking-${rule}-office-${office.officeId}`}
				/>
			{/each}
		</div>
	{/if}
	{#if note}
		<p
			data-testid={`doctor-booking-${rule}-note`}
			class="mt-4 border-t border-line pt-4 text-body-sm text-muted-foreground"
		>
			{note}
		</p>
	{/if}
	{#if booking.failure}
		<p
			role="alert"
			data-testid={`doctor-booking-${rule}-failure`}
			class="mt-3 text-label-lg font-medium text-danger-text"
		>
			{booking.failure}
		</p>
	{/if}
</StepScreen>
