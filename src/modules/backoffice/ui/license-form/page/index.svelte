<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { readServerNow } from '$shared/lib/server-clock';
	import { AmountField } from '$shared/ui/molecules/amount-field';
	import { NoteField } from '$shared/ui/molecules/note-field';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { SwitchCard } from '$shared/ui/molecules/switch-card';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { STAFF_LICENSE_CATEGORIES } from '$modules/backoffice/api/licenses';
	import { staffAmount } from '$modules/backoffice/lib/format';
	import {
		STAFF_AMOUNT_MAX_LENGTH,
		STAFF_NOTE_MAX,
		staffLicenseLabel,
		staffLicenseSummary,
		type StaffLicensePreset
	} from '$modules/backoffice/lib/licenses';
	import DoctorPart, { PartMessage, useDoctorName } from '$modules/backoffice/ui/doctor-part';
	import Result from '../components/result.svelte';
	import Term from '../components/term.svelte';
	import { useLicenseForm } from '../hooks';
	import type { LicenseFormProps } from '../types';

	let { doctorId, preset, cover = false, locale, links }: LicenseFormProps = $props();

	const options = $derived({ locale });
	const steps = useHistorySteps('backofficeDoctorPart');
	const leave = () => steps.leave(links.licenses, 1);
	const form = useLicenseForm({
		doctorId: () => doctorId,
		preset: () => preset,
		cover: () => cover,
		locale: () => locale,
		onDone: leave
	});
	const uid = $props.id();
	const whichId = `${uid}-which`;
	const amountId = `${uid}-amount`;
	const both = $derived(form.values.target === 'both');
	const together = $derived(both && form.values.same);

	const TARGETS = { MARKETPLACE: 'marketplace', PAYMENTS: 'payments' } as const;
	const rows = $derived.by(() => {
		const { licenses } = form;
		if (!licenses) return [];
		return [
			...STAFF_LICENSE_CATEGORIES.map((category) => ({
				value: TARGETS[category] as string,
				label: staffLicenseLabel(category, locale),
				detail: staffLicenseSummary(licenses[category], readServerNow(), locale).line
			})),
			{
				value: 'both',
				label: m.backoffice_license_form_both({}, options),
				detail: m.backoffice_license_form_both_detail({}, options)
			}
		];
	});
	const isTarget = (value: string): value is StaffLicensePreset =>
		value === 'marketplace' || value === 'payments' || value === 'both';

	const doctor = useDoctorName(() => doctorId);

	function back(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		leave();
	}

	const frame = $derived({
		eyebrow: doctor.name,
		title: m.backoffice_license_form_title({}, options),
		subtitle: m.backoffice_license_form_lead({}, options),
		backHref: links.licenses,
		onBack: back,
		backLabel: m.backoffice_part_back({}, options),
		backIcon: 'chevron-back' as const,
		placement: 'menu' as const,
		onCancel: leave,
		testId: 'backoffice-license-form',
		backTestId: 'backoffice-license-form-back'
	});
</script>

<!-- Wave 7.2 · screen 147 «Νέα άδεια ή ανανέωση» (owner 26/12: «6, 12, 24 μήνες, και μέχρι συγκεκριμένη ημερομηνία», «κάθε
     άδεια χωριστά», «και οι δύο μαζί»): which licence, how long, what was charged, «Θα ισχύει από … έως …» as the server
     counts it, a note — «Άκυρο · Αποθήκευση», and what a press came to beside it. A licence that is already there is said
     as the success it is, with nothing new to press. A page, never a window (U-102). Every word a text node (U-65.6). -->
{#if form.saved}
	<StepScreen
		{...frame}
		subtitle={undefined}
		cancelLabel={null}
		saveLabel={m.backoffice_license_change_to_licenses({}, options)}
		onSave={leave}
		saveTestId="backoffice-license-form-leave"
	>
		<NoticeCard
			tone="done"
			icon="checkmark-circle-outline"
			role="status"
			title={form.saved.title}
			lines={form.saved.lines}
			testId="backoffice-license-form-saved"
		/>
	</StepScreen>
{:else if form.state === 'ready'}
	<StepScreen
		{...frame}
		cancelLabel={m.backoffice_part_cancel({}, options)}
		saveLabel={m.backoffice_part_save({}, options)}
		saveDisabled={!form.ready}
		saveLoading={form.saving}
		onSave={() => void form.submit()}
		cancelTestId="backoffice-license-form-cancel"
		saveTestId="backoffice-license-form-save"
	>
		<h3 id={whichId} class="mb-3 text-body-lg font-semibold text-foreground">
			{m.backoffice_license_form_which({}, options)}
		</h3>
		<RadioRows
			labelledby={whichId}
			value={form.values.target}
			options={rows}
			onChange={(value) => isTarget(value) && form.setTarget(value)}
			frame="always"
			testId="backoffice-license-form-which"
		/>

		{#if both}
			<SwitchCard
				title={m.backoffice_license_form_same({}, options)}
				line={form.values.same
					? m.backoffice_license_form_same_on({}, options)
					: m.backoffice_license_form_same_off({}, options)}
				checked={form.values.same}
				onChange={(next) => form.setSame(next)}
				testId="backoffice-license-form-same"
			/>
		{/if}
		{#each together ? form.categories.slice(0, 1) : form.categories as category (category)}
			<Term
				{locale}
				title={both && !together
					? m.backoffice_license_form_term_of(
							{ license: staffLicenseLabel(category, locale) },
							options
						)
					: m.backoffice_license_form_term({}, options)}
				draft={form.values.drafts[category]}
				today={form.today}
				past={form.untilPast(category)}
				onChange={(change) => form.setTerm(category, change)}
				testId={`backoffice-license-form-term-${TARGETS[category]}`}
			/>
		{/each}

		{#if form.categories.length > 0}
			<h3 id={amountId} class="mt-6 mb-3 text-body-lg font-semibold text-foreground">
				{m.backoffice_license_form_amount({}, options)}
			</h3>
			<div class="grid gap-3">
				{#each form.categories as category (category)}
					<div>
						{#if both}
							<p aria-hidden="true" class="mb-1.5 text-label-lg text-muted-foreground">
								{staffLicenseLabel(category, locale)}
							</p>
						{/if}
						<AmountField
							value={form.values.drafts[category].cost}
							onInput={(typed) => form.setCost(category, typed)}
							label={m.backoffice_license_form_amount_label(
								{ license: staffLicenseLabel(category, locale) },
								options
							)}
							symbol="€"
							error={form.amountError(category)
								? m.backoffice_license_form_amount_error({}, options)
								: null}
							maxLength={STAFF_AMOUNT_MAX_LENGTH}
							testId={`backoffice-license-form-amount-${TARGETS[category]}`}
						/>
					</div>
				{/each}
			</div>
			{#if both}
				<p
					aria-live="polite"
					data-testid="backoffice-license-form-total"
					class="mt-4 flex flex-row justify-between gap-4 border-t border-line pt-3 text-body-lg font-semibold text-foreground"
				>
					<span>{m.backoffice_license_form_total({}, options)}</span>
					<span>{form.total === null ? '–' : staffAmount(form.total, locale)}</span>
				</p>
			{/if}
		{/if}

		<Result
			{locale}
			state={form.quoteState}
			quote={form.quote}
			failure={form.quoteFailure}
			onRetry={form.quoteRetryable ? () => void form.retryQuote() : null}
		/>

		<div class="mt-6">
			<NoteField
				label={m.backoffice_license_form_note({}, options)}
				labelAs="h3"
				placeholder={m.backoffice_license_form_note_placeholder({}, options)}
				value={form.values.comment}
				counter={m.backoffice_part_count(
					{ count: form.values.comment.length, limit: STAFF_NOTE_MAX },
					options
				)}
				error={null}
				maxLength={STAFF_NOTE_MAX}
				height="short"
				onInput={(typed) => form.setComment(typed)}
				testId="backoffice-license-form-note"
			/>
		</div>
		{#if form.conflict}
			<PartMessage message={form.conflict} tone="warm" testId="backoffice-license-form-conflict" />
		{:else if form.failure}
			<PartMessage message={form.failure} testId="backoffice-license-form-failure" />
		{/if}
	</StepScreen>
{:else}
	<StepScreen {...frame} cancelLabel={null} saveLabel={null} bar={false}>
		<DoctorPart
			{locale}
			state={form.state}
			title={frame.title}
			onRetry={() => form.retry()}
			testId="backoffice-license-form"
		/>
	</StepScreen>
{/if}
