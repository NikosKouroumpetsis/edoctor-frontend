<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { focusFirstInvalid } from '$shared/lib/form';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { AmountField } from '$shared/ui/molecules/amount-field';
	import { DateOfBirthField } from '$shared/ui/molecules/date-of-birth-field';
	import { DiffBox } from '$shared/ui/molecules/diff-box';
	import { NoteField } from '$shared/ui/molecules/note-field';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { STAFF_AMOUNT_MAX_LENGTH, staffLicenseLabel } from '$modules/backoffice/lib/licenses';
	import { STAFF_REASON_MAX_LENGTH } from '$modules/backoffice/lib/team';
	import DoctorPart, { PartMessage, useDoctorName } from '$modules/backoffice/ui/doctor-part';
	import { useLicenseChange } from '../hooks';
	import type { LicenseChangeProps } from '../types';

	let { doctorId, licenseId, locale, links }: LicenseChangeProps = $props();

	const options = $derived({ locale });
	const steps = useHistorySteps('backofficeDoctorPart');
	const leave = () => steps.leave(links.licenses, 1);
	const change = useLicenseChange({
		doctorId: () => doctorId,
		licenseId: () => licenseId,
		locale: () => locale,
		onDone: leave
	});
	const amountId = $props.id();
	let fields = $state<HTMLDivElement | null>(null);

	/** What is missing takes the focus where it is said: the button never looks dead (it may stand a screen below). */
	function save() {
		if (!change.submit()) void focusFirstInvalid(fields);
	}

	const doctor = useDoctorName(() => doctorId);

	function back(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		leave();
	}

	const frame = $derived({
		eyebrow: doctor.name,
		title: change.facts
			? m.backoffice_license_change_title(
					{ license: staffLicenseLabel(change.facts.category, locale) },
					options
				)
			: m.backoffice_licenses_change({}, options),
		backHref: links.licenses,
		onBack: back,
		backLabel: m.backoffice_part_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		onCancel: leave,
		testId: 'backoffice-license-change',
		backTestId: 'backoffice-license-change-back'
	});
</script>

<!-- Wave 7.2 · screen 147 «Αλλαγή λήξης»: the licence in force gets another last day (or amount), with a reason and with what
     it does said before the press. Only for whoever may; a licence that is not in force any more says so and leads back.
     A page, never a window (U-102). Every word a text node (U-65.6). -->
{#if change.state !== 'ready'}
	<StepScreen {...frame} cancelLabel={null} saveLabel={null} bar={false}>
		<DoctorPart
			{locale}
			state={change.state}
			title={frame.title}
			deniedLine={m.backoffice_part_denied_body({}, options)}
			onRetry={() => change.retry()}
			testId="backoffice-license-change"
		/>
	</StepScreen>
{:else if change.entry === 'closed'}
	<StepScreen
		{...frame}
		cancelLabel={null}
		saveLabel={m.backoffice_license_change_to_licenses({}, options)}
		onSave={leave}
		saveTestId="backoffice-license-change-leave"
	>
		<NoticeCard
			tone="warm"
			role="alert"
			title={m.backoffice_license_change_closed_title({}, options)}
			lines={[m.backoffice_license_change_closed_body({}, options)]}
			testId="backoffice-license-change-closed"
		/>
	</StepScreen>
{:else}
	<StepScreen
		{...frame}
		subtitle={m.backoffice_license_change_lead({}, options)}
		cancelLabel={m.backoffice_part_cancel({}, options)}
		saveLabel={m.backoffice_part_save({}, options)}
		saveLoading={change.saving}
		onSave={save}
		cancelTestId="backoffice-license-change-cancel"
		saveTestId="backoffice-license-change-save"
	>
		<div bind:this={fields}>
			<div data-testid="backoffice-license-change-until">
				<DateOfBirthField
					variant="single"
					size="lg"
					allowFuture
					min={change.today}
					label={m.backoffice_license_change_until({}, options)}
					helperText={m.backoffice_part_day_help({}, options)}
					error={change.errors.until ?? undefined}
					bind:value={() => change.values.until, (until: string) => change.setUntil(until)}
				/>
			</div>
			{#if change.effects}
				<div aria-live="polite">
					<DiffBox
						rows={[
							{
								id: 'was',
								label: m.backoffice_license_change_was({}, options),
								value: change.effects.was,
								struck: true
							},
							{
								id: 'will',
								label: m.backoffice_license_change_will({}, options),
								value: change.effects.will
							}
						]}
						note={change.effects.note}
						testId="backoffice-license-change-effects"
					/>
					{#if change.effects.gap}
						<NoticeCard
							tone="warm"
							icon="alert-circle-outline"
							title={change.effects.gap.title}
							lines={[change.effects.gap.line]}
							testId="backoffice-license-change-gap"
							class="mt-3"
						/>
					{/if}
				</div>
			{/if}

			<h3 id={amountId} class="mt-6 mb-3 text-body-lg font-semibold text-foreground">
				{m.backoffice_license_form_amount({}, options)}
			</h3>
			<AmountField
				value={change.values.cost}
				onInput={(typed) => change.setCost(typed)}
				label={change.facts
					? m.backoffice_license_form_amount_label(
							{ license: staffLicenseLabel(change.facts.category, locale) },
							options
						)
					: m.backoffice_license_form_amount({}, options)}
				symbol="€"
				error={change.errors.cost}
				maxLength={STAFF_AMOUNT_MAX_LENGTH}
				testId="backoffice-license-change-amount"
			/>

			<div class="mt-6">
				<NoteField
					label={m.backoffice_part_reason_field({}, options)}
					labelAs="h3"
					placeholder={m.backoffice_part_reason_placeholder({}, options)}
					value={change.values.reason}
					counter={m.backoffice_part_count(
						{ count: change.values.reason.length, limit: STAFF_REASON_MAX_LENGTH },
						options
					)}
					error={change.errors.reason}
					maxLength={STAFF_REASON_MAX_LENGTH}
					height="short"
					onInput={(typed) => change.setReason(typed)}
					testId="backoffice-license-change-reason"
				/>
			</div>
		</div>
		{#if change.failure}
			<PartMessage message={change.failure} testId="backoffice-license-change-failure" />
		{:else if change.moved}
			<PartMessage
				message={m.backoffice_license_change_moved({}, options)}
				tone="warm"
				testId="backoffice-license-change-moved"
			/>
		{/if}
	</StepScreen>
{/if}
