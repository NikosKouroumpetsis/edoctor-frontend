<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { getOnBehalfOptional } from '$shared/state/on-behalf';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { InputOTP, InputOTPSlot } from '$shared/ui/primitives/input-otp';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import type { DoctorAccountFacts } from '$modules/doctor-dashboard/api/account';
	import {
		DOCTOR_CONTACT_EMAIL_CODE_LENGTH,
		DOCTOR_CONTACT_EMAIL_MAX_LENGTH
	} from '$modules/doctor-dashboard/config';
	import {
		doctorContactCodeLead,
		isDoctorContactCode,
		isDoctorContactEmail
	} from '$modules/doctor-dashboard/lib/account';
	import { useDoctorContactEmail } from '../hooks';

	let {
		locale,
		facts,
		hubHref,
		onHub
	}: {
		locale: SupportedLocale;
		/** The account as the server keeps it (the masks, the address that waits). */
		facts: DoctorAccountFacts;
		/** «‹» below 950: the hub. */
		hubHref: string;
		onHub: (replace: boolean) => void;
	} = $props();

	const options = $derived({ locale });
	// Wave 7.2 · screen 151: the team writes the address, the doctor confirms it.
	const behalf = getOnBehalfOptional();
	const email = useDoctorContactEmail({
		locale: () => locale,
		account: () => facts,
		onDone: (replace) => onHub(replace)
	});
	let address = $state('');
	let code = $state('');
	let touched = $state(false);
	const valid = $derived(isDoctorContactEmail(address));
	const lead = $derived(doctorContactCodeLead(facts.contactEmail, locale));
</script>

<!-- 🔴 Wave 5.3 · screen 94 «Email επικοινωνίας» (U-240.1, D-W53-108.5; `64-switch/sw.js:893-903` `acEmailPage`,
     `94-account/shots/m-email.png`, `m-code.png`): a page of its own with «Άκυρο · …» (U-102), over the tabs below 744.
     - The address's step: its line; «Τωρινό» as the server hides it (U-169, only to read); «Νέο email»; «Θα σας στείλουμε
       κωδικό στο νέο email. Αλλάζει μόλις τον γράψετε.»; «Άκυρο · Αποστολή κωδικού».
     - The code's step («Επιβεβαίωση email»): «Στείλαμε κωδικό στο {μάσκα}. Γράψτε τον εδώ. Μέχρι τότε, τα email πάνε στο
       {μάσκα}.» — the server's masks, never the address typed; the six boxes of the sign-up; «Αποστολή ξανά»; «Άκυρο»
       takes the address that waits back; «Επιβεβαίωση».
     🔴 U-65.6: the address stops at 254 and the code at six digits; every word a text node. -->
{#if email.step === 'code'}
	<StepScreen
		backHref={hubHref}
		onBack={() => {}}
		backLabel={m.doctor_my_profile_back({}, options)}
		backIcon="chevron-back"
		placement="menu"
		besideList
		title={m.doctor_account_code_title({}, options)}
		subtitle={lead ?? undefined}
		cancelLabel={m.doctor_photos_cancel({}, options)}
		saveLabel={m.doctor_onboarding_contact_email_confirm({}, options)}
		saveDisabled={!isDoctorContactCode(code)}
		saveLoading={email.busy}
		onCancel={() => void email.cancel()}
		onSave={() => void email.verify(code)}
		testId="doctor-account-code"
		cancelTestId="doctor-account-code-cancel"
		saveTestId="doctor-account-code-save"
	>
		<div class="flex flex-col gap-3">
			<InputOTP
				bind:value={code}
				maxlength={DOCTOR_CONTACT_EMAIL_CODE_LENGTH}
				size="lg"
				label={m.auth_otp_code_label({}, options)}
				invalid={Boolean(email.failure)}
				data-testid="doctor-account-code-input"
			>
				{#each { length: DOCTOR_CONTACT_EMAIL_CODE_LENGTH }, index (index)}
					<InputOTPSlot {index} />
				{/each}
			</InputOTP>
			{#if email.failure}
				<p
					role="alert"
					data-testid="doctor-account-code-error"
					class="text-label-lg font-medium text-danger-text"
				>
					{email.failure}
				</p>
			{/if}
			<button
				type="button"
				onclick={() => {
					code = '';
					void email.resend();
				}}
				disabled={email.busy}
				data-testid="doctor-account-code-resend"
				class="flex min-h-touch min-w-touch items-center self-start text-body-md font-semibold text-foreground transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70 disabled:opacity-50"
			>
				{m.doctor_account_code_resend({}, options)}
			</button>
		</div>
	</StepScreen>
{:else}
	<StepScreen
		backHref={hubHref}
		onBack={() => {}}
		backLabel={m.doctor_my_profile_back({}, options)}
		backIcon="chevron-back"
		placement="menu"
		besideList
		title={m.doctor_application_row_email({}, options)}
		subtitle={m.doctor_account_email_lead({}, options)}
		cancelLabel={m.doctor_photos_cancel({}, options)}
		saveLabel={behalf
			? m.doctor_photos_save({}, options)
			: m.doctor_account_email_send({}, options)}
		saveDisabled={!valid}
		saveLoading={email.busy}
		onCancel={() => onHub(false)}
		onSave={() => void email.send(address)}
		testId="doctor-account-email"
		cancelTestId="doctor-account-email-cancel"
		saveTestId="doctor-account-email-send"
	>
		<div class="flex flex-col gap-3">
			{#if facts.contactEmail.masked}
				<TextField
					label={m.doctor_account_email_current({}, options)}
					value={facts.contactEmail.masked}
					size="lg"
					readonly
					aria-readonly="true"
					tabindex={-1}
					data-testid="doctor-account-email-current"
				/>
			{/if}
			<TextField
				label={m.doctor_account_email_new({}, options)}
				value={address}
				type="email"
				size="lg"
				inputmode="email"
				autocomplete="email"
				maxlength={DOCTOR_CONTACT_EMAIL_MAX_LENGTH}
				error={touched && address.trim() !== '' && !valid
					? m.doctor_onboarding_contact_email_invalid({}, options)
					: undefined}
				helperText={behalf
					? m.backoffice_setup_email_help({}, options)
					: m.doctor_account_email_help({}, options)}
				onChangeText={(next) => {
					address = next;
					email.clearFailure();
				}}
				onblur={() => (touched = true)}
				data-testid="doctor-account-email-new"
			/>
			{#if email.failure}
				<p
					role="alert"
					data-testid="doctor-account-email-error"
					class="text-label-lg font-medium text-danger-text"
				>
					{email.failure}
				</p>
			{/if}
		</div>
	</StepScreen>
{/if}
