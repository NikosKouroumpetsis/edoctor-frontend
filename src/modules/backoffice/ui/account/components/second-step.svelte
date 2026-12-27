<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { STAFF_RECOVERY_CODE_MAX_LENGTH } from '$modules/backoffice/lib/account';
	import { useStaffSecondStep } from '../hooks';
	import type { StaffCodePart, StaffRecoveryCodesPart, StaffSecondStepParts } from '../types';

	let {
		locale,
		purpose,
		backHref,
		parts
	}: {
		locale: SupportedLocale;
		/** «Νέο κινητό», or «Νέοι κωδικοί»: the same proof first, the codes of need at the end of both. */
		purpose: 'phone' | 'recovery-codes';
		backHref: string;
		/** The QR, the six digits and the eight codes, composed by the screen (the auth module's). */
		parts: StaffSecondStepParts;
	} = $props();

	const options = $derived({ locale });
	const steps = useHistorySteps('backofficeAccount');
	const leave = () => steps.leave(backHref);
	// The page of one purpose never becomes the other's: each address starts its own.
	// svelte-ignore state_referenced_locally
	const flow = useStaffSecondStep({ locale: () => locale, purpose });

	const proveTitle = $derived(
		purpose === 'phone'
			? m.backoffice_account_phone_change({}, options)
			: m.backoffice_account_codes_title({}, options)
	);
	const proveLead = $derived.by(() => {
		if (flow.means === 'recovery') return m.backoffice_account_recovery_lead({}, options);
		return purpose === 'phone'
			? m.backoffice_account_phone_lead({}, options)
			: m.backoffice_account_codes_lead({}, options);
	});
	const title = $derived(
		flow.step === 'codes'
			? m.auth_second_step_codes_title({}, options)
			: flow.step === 'scan'
				? m.backoffice_account_phone_scan_title({}, options)
				: proveTitle
	);
	const subtitle = $derived(
		flow.step === 'codes'
			? m.auth_second_step_codes_subtitle({}, options)
			: flow.step === 'scan'
				? m.auth_second_step_setup_subtitle({}, options)
				: proveLead
	);
	const saveLabel = $derived.by(() => {
		if (flow.step === 'scan') return m.backoffice_account_phone_link({}, options);
		return purpose === 'phone'
			? m.backoffice_account_continue({}, options)
			: m.backoffice_account_codes_create({}, options);
	});

	const code: StaffCodePart = {
		get value() {
			return flow.typed;
		},
		type: (next) => flow.type(next),
		get error() {
			return flow.error;
		},
		get disabled() {
			return flow.busy;
		},
		submit: () => flow.submit(),
		testId: 'backoffice-second-step-code'
	};
	const scanCode: StaffCodePart = {
		get value() {
			return flow.typed;
		},
		type: (next) => flow.type(next),
		get error() {
			return flow.error;
		},
		get disabled() {
			return flow.busy;
		},
		submit: () => flow.submit(),
		get prompt() {
			return m.auth_second_step_setup_code_prompt({}, options);
		},
		testId: 'backoffice-second-step-scan-code'
	};
	const recovery: StaffRecoveryCodesPart = {
		get codes() {
			return flow.codes;
		},
		done: leave
	};

	// The button that was pressed goes with its step: the focus follows to the new one, so a keyboard and a reader of the
	// screen go on from there. Never at the first paint.
	let content = $state<HTMLDivElement | null>(null);
	let shown = 'prove';
	$effect(() => {
		const now = flow.step;
		if (now === shown) return;
		shown = now;
		content?.focus();
	});

	function back(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		leave();
	}
	function sendOnEnter(event: KeyboardEvent) {
		if (event.key !== 'Enter' || event.isComposing) return;
		event.preventDefault();
		flow.submit();
	}
</script>

<!-- Screen 144 «Νέο κινητό» and «Νέοι κωδικοί ανάγκης» (`prototype/7.1/src/bo.js` `me` ⇒ `setup`, `codes`): first the proof
     that it is me, with the phone I have or a code of need; then, for a phone, the QR and the six digits it shows; then
     the eight codes, shown this once — with no «‹» and no «Άκυρο», for they never come back. The old phone keeps working
     until the new one is linked. -->
<StepScreen
	pageTitle={`${proveTitle} | ${m.brand_name({}, options)}`}
	backHref={flow.step === 'codes' ? null : backHref}
	onBack={back}
	backLabel={m.backoffice_team_back({}, options)}
	{title}
	{subtitle}
	bar={flow.step !== 'codes'}
	cancelLabel={m.backoffice_team_cancel({}, options)}
	onCancel={leave}
	{saveLabel}
	saveDisabled={!flow.whole}
	saveLoading={flow.busy}
	onSave={() => flow.submit()}
	testId="backoffice-second-step"
	backTestId="backoffice-second-step-back"
	cancelTestId="backoffice-second-step-cancel"
	saveTestId="backoffice-second-step-save"
>
	<div
		bind:this={content}
		tabindex="-1"
		role="group"
		aria-label={title}
		data-testid="backoffice-second-step-content"
		data-step={flow.step}
		class="flex flex-col gap-4 outline-none"
	>
		{#if flow.step === 'codes'}
			{@render parts.codes(recovery)}
		{:else if flow.step === 'scan' && flow.toScan}
			{@render parts.phone(flow.toScan)}
			{@render parts.code(scanCode)}
			<p class="text-center text-body-sm text-muted-foreground">
				{m.backoffice_account_phone_scan_note({}, options)}
			</p>
		{:else if flow.means === 'phone'}
			{@render parts.code(code)}
			<TextButton
				label={m.auth_second_step_no_phone({}, options)}
				tone="foreground"
				underline
				textClass="text-body-sm underline-offset-3"
				disabled={flow.busy || undefined}
				onclick={() => flow.use('recovery')}
				data-testid="backoffice-second-step-no-phone"
				class="self-start"
			/>
		{:else}
			<TextField
				label={m.auth_second_step_recovery_label({}, options)}
				value={flow.typed}
				onChangeText={(next) => flow.type(next)}
				onkeydown={sendOnEnter}
				error={flow.error ?? undefined}
				size="lg"
				autocomplete="off"
				autocapitalize="characters"
				spellcheck={false}
				maxlength={STAFF_RECOVERY_CODE_MAX_LENGTH}
				disabled={flow.busy}
				data-testid="backoffice-second-step-recovery"
			/>
			<TextButton
				label={m.backoffice_account_use_phone({}, options)}
				tone="foreground"
				underline
				textClass="text-body-sm underline-offset-3"
				disabled={flow.busy || undefined}
				onclick={() => flow.use('phone')}
				data-testid="backoffice-second-step-use-phone"
				class="self-start"
			/>
		{/if}
	</div>
</StepScreen>
