<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { formatPostalCode } from '$shared/lib/address-search';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { mayDeleteHere } from '$shared/state/on-behalf';
	import { CheckRows } from '$shared/ui/molecules/check-rows';
	import { DateOfBirthField } from '$shared/ui/molecules/date-of-birth-field';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import {
		doctorVacationError,
		doctorVacationErrorText,
		doctorVacationSpanText,
		type DoctorVacationError
	} from '$modules/doctor-dashboard/lib/hours';
	import { doctorOfficeTitle } from '$modules/doctor-dashboard/lib/offices';
	import type { DoctorHours } from '../hooks';
	import type { DoctorHoursVacationDraft } from '../types';

	let {
		locale,
		hours,
		vacationId,
		frame,
		onCancel
	}: {
		locale: SupportedLocale;
		hours: DoctorHours;
		/** The vacation the address names (with «Διαγραφή»), `null` a new one. */
		vacationId: string | null;
		frame: { backHref: string; backLabel: string; eyebrow: string | undefined };
		onCancel: () => void;
	} = $props();

	const options = $derived({ locale });
	const mayDelete = mayDeleteHere();
	const existing = $derived(
		vacationId ? (hours.vacations.find((vacation) => vacation.id === vacationId) ?? null) : null
	);
	const offered = $derived(hours.vacationOffices);
	let draft = $state<DoctorHoursVacationDraft | null>(null);
	const vacation = $derived<DoctorHoursVacationDraft>(
		draft ??
			(existing
				? {
						firstDay: existing.firstDay,
						lastDay: existing.lastDay,
						officeIds: offered
							.filter((card) => existing.officeIds.includes(card.id))
							.map((card) => card.id)
					}
				: {
						firstDay: hours.today,
						lastDay: hours.today,
						officeIds: offered.map((card) => card.id)
					})
	);
	let refused = $state<DoctorVacationError | null>(null);
	// A changed vacation takes the old one's place, which deletes it: not for whoever may not delete.
	const held = $derived(!mayDelete && existing !== null && draft !== null);
	const whereId = 'doctor-hours-vacation-where';
	const rows = $derived(
		offered.map((card) => ({
			value: card.id,
			label: doctorOfficeTitle(card),
			detail: [formatPostalCode(card.postalCode), card.city].filter(Boolean).join(' ')
		}))
	);

	function change(next: Partial<DoctorHoursVacationDraft>) {
		draft = { ...vacation, ...next };
		refused = null;
		hours.clearFailure();
	}

	/** 🔴 D-W53-60 (`sw.js` `hr-save` of `hrVac`): turned round, over 60 days, no office — said here; then ONE call. */
	function save() {
		refused = doctorVacationError(vacation);
		if (refused) return;
		const same =
			existing &&
			existing.firstDay === vacation.firstDay &&
			existing.lastDay === vacation.lastDay &&
			existing.officeIds.length === vacation.officeIds.length &&
			existing.officeIds.every((id) => vacation.officeIds.includes(id));
		if (same) {
			onCancel();
			return;
		}
		hours.save({
			kind: 'vacation',
			proposal: { ...vacation, officeIds: [...vacation.officeIds] },
			previous: existing?.id ?? null
		});
	}
</script>

<!-- 🔴 D-W53-60 / 67 (`sw.js` `hrVacPage`, `89-hours/shots/m-vac.png`, `m-vacerr.png`, `w-vac-1440.png`): «Διακοπές», a
     PAGE with «Άκυρο · Αποθήκευση» (U-102) — «Πρώτη ημέρα» and «Τελευταία ημέρα» side by side (from today on), the span
     and its days under them, and with two offices or more «Σε ποια ιατρεία» as rows with ticks (U-112, all by default).
     A vacation that is open again has «Διαγραφή». Every word a text node (U-65.6). -->
<StepScreen
	backHref={frame.backHref}
	onBack={() => {}}
	backLabel={frame.backLabel}
	backIcon="chevron-back"
	placement="menu"
	besideList
	eyebrow={frame.eyebrow}
	title={m.doctor_hours_vacation({}, options)}
	subtitle={m.doctor_hours_vacation_lead({}, options)}
	cancelLabel={m.doctor_photos_cancel({}, options)}
	saveLabel={m.doctor_photos_save({}, options)}
	saveLoading={hours.saving}
	saveDisabled={held}
	{onCancel}
	onSave={save}
	testId="doctor-hours-vacation"
	cancelTestId="doctor-hours-vacation-cancel"
	saveTestId="doctor-hours-vacation-save"
>
	<div class="grid grid-cols-2 gap-2.5">
		<DateOfBirthField
			variant="single"
			size="lg"
			allowFuture
			min={hours.today}
			label={m.doctor_hours_first_day({}, options)}
			bind:value={() => vacation.firstDay, (next: string) => change({ firstDay: next })}
		/>
		<DateOfBirthField
			variant="single"
			size="lg"
			allowFuture
			min={vacation.firstDay || hours.today}
			label={m.doctor_hours_last_day({}, options)}
			bind:value={() => vacation.lastDay, (next: string) => change({ lastDay: next })}
		/>
	</div>
	<p data-testid="doctor-hours-vacation-span" class="mt-1 text-body-sm text-muted-foreground">
		{doctorVacationSpanText(vacation.firstDay, vacation.lastDay, locale)}
	</p>
	{#if refused}
		<p
			role="alert"
			data-testid="doctor-hours-vacation-error"
			class="mt-2.5 text-label-lg font-medium text-danger-text"
		>
			{doctorVacationErrorText(refused, locale)}
		</p>
	{/if}
	{#if offered.length > 1}
		<h3 id={whereId} class="mt-5 mb-2 text-body-md font-semibold text-muted-foreground">
			{m.doctor_hours_vacation_where({}, options)}
		</h3>
		<CheckRows
			labelledby={whereId}
			options={rows}
			values={vacation.officeIds}
			onToggle={(officeId) =>
				change({
					officeIds: vacation.officeIds.includes(officeId)
						? vacation.officeIds.filter((id) => id !== officeId)
						: offered
								.filter((card) => card.id === officeId || vacation.officeIds.includes(card.id))
								.map((card) => card.id)
				})}
			testId="doctor-hours-vacation-offices"
		/>
	{/if}
	{#if hours.failure}
		<p
			role="alert"
			data-testid="doctor-hours-vacation-failure"
			class="mt-3 text-label-lg font-medium text-danger-text"
		>
			{hours.failure}
		</p>
	{/if}
	{#if held}
		<p data-testid="doctor-hours-vacation-held" class="mt-3 text-body-sm text-muted-foreground">
			{m.backoffice_setup_days_held({}, options)}
		</p>
	{/if}
	{#if existing && mayDelete}
		<button
			type="button"
			disabled={hours.saving}
			onclick={() => hours.save({ kind: 'delete-vacation', id: existing.id })}
			data-testid="doctor-hours-vacation-delete"
			class="mt-5 flex min-h-touch min-w-touch items-center self-start text-body-md font-semibold text-accent transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
		>
			{m.doctor_hours_delete({}, options)}
		</button>
	{/if}
</StepScreen>
