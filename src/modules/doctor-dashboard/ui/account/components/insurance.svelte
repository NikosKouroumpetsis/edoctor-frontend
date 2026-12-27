<script lang="ts">
	import ShieldCheckIcon from '~icons/lucide/shield-check';
	import ShieldXIcon from '~icons/lucide/shield-x';
	import UploadIcon from '~icons/lucide/upload';
	import { m } from '$paraglide/messages.js';
	import { readServerNow } from '$shared/lib/server-clock';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { mayDeleteHere } from '$shared/state/on-behalf';
	import { DateOfBirthField } from '$shared/ui/molecules/date-of-birth-field';
	import { SelectableCards } from '$shared/ui/molecules/selectable-cards';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Button } from '$shared/ui/primitives/button';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import type { DoctorAccountFacts } from '$modules/doctor-dashboard/api/account';
	import {
		DOCTOR_LIABILITY_COMPANY_MAX_LENGTH,
		DOCTOR_LIABILITY_CONTRACT_TYPE
	} from '$modules/doctor-dashboard/config';
	import {
		doctorAccountToday,
		doctorContractLine,
		doctorFileSize,
		doctorLiabilityTeamLine
	} from '$modules/doctor-dashboard/lib/account';
	import { useDoctorInsurance } from '../hooks';

	let {
		locale,
		facts,
		hubHref,
		onHub
	}: {
		locale: SupportedLocale;
		facts: DoctorAccountFacts;
		/** «‹» below 950: the hub. */
		hubHref: string;
		onHub: (replace: boolean) => void;
	} = $props();

	const options = $derived({ locale });
	const mayDelete = mayDeleteHere();
	const insurance = useDoctorInsurance({
		locale: () => locale,
		account: () => facts,
		onDone: () => onHub(true)
	});
	const questionId = $props.id();
	const today = $derived(doctorAccountToday(readServerNow()));
	// Whether anything is typed in the end's field: an empty value with it is a day left half (the sign-up's rule, 41).
	let endTyped = $state(false);
	let endHalf = $state(false);
	let input = $state<HTMLInputElement | null>(null);
	const insured = $derived(insurance.insured === true);
	const stored = $derived(
		insurance.contract.kind === 'keep' ? (insurance.saved?.contract ?? null) : null
	);
	const teamLine = $derived(
		insurance.saved ? doctorLiabilityTeamLine(insurance.saved, locale) : null
	);
	const endError = $derived(
		insurance.endProblem === 'past'
			? m.doctor_liability_expiry_past({}, options)
			: insurance.endProblem === 'too-far'
				? m.doctor_liability_expiry_too_far({}, options)
				: endHalf && endTyped && insurance.end === ''
					? m.date_of_birth_field_error_invalid({}, options)
					: undefined
	);

	function onPicked() {
		if (!input) return;
		const file = input.files?.[0];
		// The same file may be picked again after a refusal: the choice is given back at once.
		input.value = '';
		if (file) void insurance.pick(file);
	}

	function save() {
		if (insured && endTyped && insurance.end === '') {
			endHalf = true;
			return;
		}
		void insurance.save();
	}
</script>

{#snippet yesIcon()}<ShieldCheckIcon aria-hidden="true" class="icon-xl shrink-0" />{/snippet}
{#snippet noIcon()}<ShieldXIcon aria-hidden="true" class="icon-xl shrink-0" />{/snippet}

<!-- 🔴 Wave 5.3 · screen 94 «Ασφάλιση αστικής ευθύνης» (U-240.1 / 240.3, D-W53-108.6; `64-switch/sw.js:904-915` `acInsPage`,
     `sw.css:991-996`, `94-account/shots/m-ins.png`, `m-ins-end.png`, `m-insno.png`, `m-insnofile.png`, `m-insteam.png`,
     `w-ins-1440.png`): a page of its own with «Άκυρο · Αποθήκευση» (U-102), over the tabs below 744.
     - The registration's cards «Ναι / Όχι» (41, one under the other); with «Ναι» the company (≤ 120) and the end (not before
       today: the calendar opens there), «Σας θυμίζουμε τη λήξη 30 ημέρες πριν και την ημέρα που λήγει.»; «Συμβόλαιο (PDF)» —
       the card of the contract (its name, its weight, «ανέβηκε στις …», « από την ομάδα του eDoctor») with «Αλλαγή» and
       «Αφαίρεση», or «Ανέβασμα PDF»; «Μόνο PDF, έως 10 MB. …» (in the tone of a refusal when the file was refused).
     - With «Όχι»: «Η εταιρεία, η λήξη και το συμβόλαιο σβήνονται.».
     - Written by the team last: «Τα στοιχεία της ασφάλισης τα ενημέρωσε η ομάδα του eDoctor στις …».
     The doctor does not open the PDF here (the prototype has no opening; the download stays the backoffice's). 🔴 U-65.6:
     every word a text node, the file never read before its type and weight pass. -->
<StepScreen
	backHref={hubHref}
	onBack={() => {}}
	backLabel={m.doctor_my_profile_back({}, options)}
	backIcon="chevron-back"
	placement="menu"
	besideList
	title={m.doctor_account_insurance({}, options)}
	cancelLabel={m.doctor_photos_cancel({}, options)}
	saveLabel={m.doctor_photos_save({}, options)}
	saveDisabled={!insurance.changed || Boolean(insurance.endProblem) || insurance.reading}
	saveLoading={insurance.saving}
	onCancel={() => onHub(false)}
	onSave={save}
	testId="doctor-account-insurance"
	cancelTestId="doctor-account-insurance-cancel"
	saveTestId="doctor-account-insurance-save"
>
	<section class="flex flex-col gap-3">
		<h3 id={questionId} class="text-body-md text-muted-foreground">
			{m.doctor_onboarding_terms_insurance_question({}, options)}
		</h3>
		<SelectableCards
			labelledBy={questionId}
			hover={false}
			value={insurance.insured === null ? undefined : insured ? 'yes' : 'no'}
			onChange={(answer) => insurance.answer(answer === 'yes')}
			options={[
				{
					value: 'yes',
					title: m.common_yes({}, options),
					description: m.doctor_onboarding_terms_insurance_yes_hint({}, options),
					icon: yesIcon
				},
				{
					value: 'no',
					title: m.common_no({}, options),
					description: m.doctor_onboarding_terms_insurance_no_hint({}, options),
					icon: noIcon
				}
			]}
			testId="doctor-account-insurance-answer"
		/>
		{#if insured}
			<div class="mt-1 flex flex-col gap-4" data-testid="doctor-account-insurance-details">
				<TextField
					label={m.doctor_onboarding_terms_insurer({}, options)}
					value={insurance.company}
					size="lg"
					autocomplete="organization"
					maxlength={DOCTOR_LIABILITY_COMPANY_MAX_LENGTH}
					onChangeText={(next) => insurance.type(next)}
					data-testid="doctor-account-insurance-company"
				/>
				<DateOfBirthField
					variant="single"
					label={m.doctor_onboarding_terms_policy_expiry({}, options)}
					size="lg"
					allowFuture
					min={today}
					bind:typed={endTyped}
					error={endError}
					helperText={m.doctor_account_insurance_reminder({}, options)}
					bind:value={() => insurance.end, (next: string) => insurance.pickEnd(next)}
				/>
			</div>

			<h3 class="mt-3 text-body-md font-semibold text-muted-foreground">
				{m.doctor_account_contract({}, options)}
			</h3>
			{#if stored || insurance.picked}
				<div
					data-testid="doctor-account-contract"
					data-by={stored?.uploadedBy ?? undefined}
					class="flex flex-row items-center gap-3 rounded-md border border-line-2 px-3.5 py-3"
				>
					<span
						aria-hidden="true"
						class="grid h-control-md w-control-sm shrink-0 place-items-center rounded-sm bg-chip text-label-md font-bold text-accent"
						>PDF</span
					>
					<span class="grid min-w-0 flex-1 gap-0.5">
						<span
							data-slot="contract-name"
							class="truncate text-body-md font-semibold text-foreground"
							>{stored?.fileName ?? insurance.picked?.name}</span
						>
						<span data-slot="contract-line" class="text-label-lg text-muted-foreground"
							>{stored
								? doctorContractLine(stored, locale)
								: doctorFileSize(insurance.picked?.sizeInBytes ?? 0, locale)}</span
						>
					</span>
				</div>
				<div class="flex flex-row items-center justify-between gap-3">
					<Button
						tone="outline"
						hover={false}
						label={m.doctor_insurers_change({}, options)}
						loading={insurance.reading}
						onclick={() => input?.click()}
						data-testid="doctor-account-contract-change"
					/>
					{#if mayDelete}
						<button
							type="button"
							onclick={() => insurance.remove()}
							data-testid="doctor-account-contract-remove"
							class="flex min-h-touch min-w-touch items-center text-body-md font-semibold text-accent transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
						>
							{m.doctor_photos_remove({}, options)}
						</button>
					{/if}
				</div>
			{:else}
				<Button
					tone="outline"
					hover={false}
					label={m.doctor_account_contract_upload({}, options)}
					loading={insurance.reading}
					onclick={() => input?.click()}
					data-testid="doctor-account-contract-upload"
					class="self-start"
				>
					{#snippet leading()}<UploadIcon aria-hidden="true" class="icon-md" />{/snippet}
				</Button>
			{/if}
			<p
				data-testid="doctor-account-contract-help"
				role={insurance.fileIssue ? 'alert' : undefined}
				class={[
					'text-label-lg',
					insurance.fileIssue ? 'font-medium text-danger-text' : 'text-muted-foreground'
				]}
			>
				{insurance.fileIssue
					? m.doctor_account_contract_help_short({}, options)
					: m.doctor_account_contract_help({}, options)}
			</p>
			<input
				bind:this={input}
				type="file"
				accept={DOCTOR_LIABILITY_CONTRACT_TYPE}
				tabindex={-1}
				aria-hidden="true"
				onchange={onPicked}
				data-testid="doctor-account-contract-input"
				class="hidden"
			/>
		{:else if insurance.insured === false}
			<p data-testid="doctor-account-insurance-cleared" class="text-label-lg text-muted-foreground">
				{m.doctor_account_insurance_cleared({}, options)}
			</p>
		{/if}
		{#if teamLine}
			<p
				data-testid="doctor-account-insurance-team"
				class="mt-2 border-t border-line pt-4 text-body-sm text-muted-foreground"
			>
				{teamLine}
			</p>
		{/if}
		{#if insurance.failure}
			<p
				role="alert"
				data-testid="doctor-account-insurance-failure"
				class="text-label-lg font-medium text-danger-text"
			>
				{insurance.failure}
			</p>
		{/if}
	</section>
</StepScreen>
