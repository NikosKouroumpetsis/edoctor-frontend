<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { PasswordField } from '$shared/ui/molecules/password-field';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Button } from '$shared/ui/primitives/button';
	import { FieldMessage } from '$shared/ui/primitives/field-message';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { StepProgress } from '$shared/ui/primitives/step-progress';
	import {
		flowButtonClass,
		flowButtonText,
		flowColumnClass,
		flowHeadClass,
		flowSubtitleClass,
		flowTitleClass
	} from '$modules/auth/config/flow-classes';
	import { authFieldLimits } from '$modules/auth/config/sign-in';
	import {
		SecondStepCode,
		SecondStepPhone,
		SecondStepRecoveryCodes
	} from '$modules/auth/ui/second-step';
	import { useStaffInvitation } from '../hooks/use-invitation.svelte';
	import type { StaffInvitationPhase, StaffInvitationProps } from '../types';

	let { locale, homeHref, loginHref }: StaffInvitationProps = $props();

	const STEPS: readonly StaffInvitationPhase[] = ['password', 'setup', 'codes'];
	const options = $derived({ locale });
	const invitation = useStaffInvitation({ locale: () => locale, homeHref: () => homeHref });
	const { secondStep } = invitation;
	const phase = $derived(invitation.phase);
	const step = $derived(STEPS.indexOf(phase) + 1);
	const titleId = 'staff-invitation-title';

	const words = $derived.by<Record<StaffInvitationPhase, { title: string; body: string }>>(() => ({
		opening: { title: m.auth_staff_invitation_title({}, options), body: '' },
		failed: {
			title: m.auth_staff_invitation_failed_title({}, options),
			body: m.auth_staff_invitation_failed_body({}, options)
		},
		'signed-in': {
			title: m.auth_staff_invitation_signed_in_title({}, options),
			body: m.auth_staff_invitation_signed_in_body({}, options)
		},
		invalid: {
			title: m.auth_staff_invitation_invalid_title({}, options),
			body: m.auth_staff_invitation_invalid_body({}, options)
		},
		password: {
			title: m.auth_staff_invitation_title({}, options),
			body: m.auth_staff_invitation_subtitle({}, options)
		},
		setup: {
			title: m.auth_second_step_setup_title({}, options),
			body: m.auth_second_step_setup_subtitle({}, options)
		},
		codes: {
			title: m.auth_second_step_codes_title({}, options),
			body: m.auth_second_step_codes_subtitle({}, options)
		},
		expired: {
			title: m.auth_staff_invitation_expired_title({}, options),
			body: m.auth_staff_invitation_expired_body({}, options)
		},
		locked: {
			title: m.auth_second_step_locked_title({}, options),
			body:
				secondStep.lockedMinutes === 1
					? m.auth_second_step_locked_body_one({ minutes: secondStep.lockedMinutes }, options)
					: m.auth_second_step_locked_body_other({ minutes: secondStep.lockedMinutes }, options)
		}
	}));

	/** A step that comes in place of another takes the focus, since the button that led to it is gone. */
	let shown: StaffInvitationPhase | null = null;
	function focusOnArrival(node: HTMLElement, arrived: StaffInvitationPhase) {
		if (shown !== null && shown !== 'opening') node.focus({ preventScroll: true });
		shown = arrived;
	}

	function submitPassword(event: SubmitEvent) {
		event.preventDefault();
		void invitation.submitPassword();
	}
</script>

{#snippet way(label: string, testId: string, press: { onclick?: () => void; href?: string })}
	<Button
		tone="contrast"
		{label}
		size="lg"
		bordered={false}
		data-testid={testId}
		class={flowButtonClass}
		textClass={flowButtonText}
		{...press}
	/>
{/snippet}

<!-- Wave 7.1 · screen 140 (`d-invite.png`, `d-setup.png`, `d-codes.png`): the sign-in page's card, with the progress of
     its three steps and no «×»: an invitation leads one way. -->
<main
	data-testid="staff-invitation"
	data-phase={phase}
	class="flex min-h-page items-center justify-center bg-background tablet:px-6 tablet:py-section"
>
	<div aria-hidden="true" class="fixed inset-0 z-40 bg-overlay tablet:hidden"></div>
	<section
		aria-labelledby={titleId}
		class="fixed inset-x-0 top-3 bottom-0 z-50 flex flex-col overflow-hidden rounded-t-xl bg-card tablet:static tablet:z-auto tablet:w-full tablet:max-w-text tablet:rounded-panel tablet:shadow-overlay"
	>
		<div
			class="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-gutter-sm pt-section pb-6 tablet:pb-section"
		>
			{#key phase}
				<div
					tabindex="-1"
					use:focusOnArrival={phase}
					class="mx-auto flex w-full max-w-form flex-col gap-section outline-none tablet:max-w-none"
				>
					<div class={flowHeadClass}>
						{#if step > 0}
							<StepProgress
								steps={STEPS.length}
								currentStep={step}
								aria-label={m.auth_staff_invitation_progress(
									{ step, total: STEPS.length },
									options
								)}
								class="mb-1 w-avatar-2xl"
							/>
						{/if}
						<h1 id={titleId} class={flowTitleClass}>{words[phase].title}</h1>
						{#if words[phase].body}
							<p class={flowSubtitleClass} data-testid="staff-invitation-body">
								{words[phase].body}
							</p>
						{/if}
					</div>
					{#if phase === 'opening'}
						<div
							role="status"
							aria-busy="true"
							aria-label={m.auth_staff_invitation_loading({}, options)}
							class="flex flex-col gap-3"
						>
							<Skeleton class="h-control-lg" />
							<Skeleton class="h-control-lg" />
							<Skeleton class="h-control-md" />
						</div>
					{:else if phase === 'password'}
						<form class={flowColumnClass} onsubmit={submitPassword} novalidate>
							{#if invitation.email}
								<TextField
									value={invitation.email}
									label={m.auth_staff_invitation_email_label({}, options)}
									size="lg"
									type="email"
									autocomplete="username"
									readonly
									data-testid="staff-invitation-email"
								/>
							{/if}
							<PasswordField
								bind:value={invitation.password}
								label={m.auth_staff_invitation_password_label({}, options)}
								showLabel={m.auth_register_password_show({}, options)}
								hideLabel={m.auth_register_password_hide({}, options)}
								helperText={m.auth_staff_invitation_password_hint({}, options)}
								error={invitation.passwordError ?? undefined}
								autocomplete="new-password"
								size="lg"
								maxlength={authFieldLimits.password}
								data-testid="staff-invitation-password"
							/>
							{#if invitation.formError}
								<FieldMessage
									error={invitation.formError}
									class="mt-0"
									data-testid="staff-invitation-error"
								/>
							{/if}
							<Button
								tone="contrast"
								type="submit"
								label={m.auth_staff_invitation_submit({}, options)}
								size="lg"
								bordered={false}
								loading={invitation.isAccepting}
								data-testid="staff-invitation-submit"
								class={flowButtonClass}
								textClass={flowButtonText}
							/>
						</form>
					{:else if phase === 'setup'}
						<SecondStepPhone
							setup={secondStep.setup}
							failed={secondStep.setupFailed}
							onRetry={() => secondStep.loadSetup()}
							{locale}
						/>
						{#if secondStep.setup}
							<SecondStepCode
								bind:value={secondStep.code}
								prompt={m.auth_second_step_setup_code_prompt({}, options)}
								error={secondStep.error}
								onSubmit={() => secondStep.submitCode()}
								{locale}
							/>
						{/if}
					{:else if phase === 'codes'}
						<SecondStepRecoveryCodes
							codes={secondStep.recoveryCodes}
							onDone={() => invitation.finish()}
							{locale}
						/>
					{:else if phase === 'failed'}
						{@render way(
							m.auth_staff_invitation_failed_retry({}, options),
							'staff-invitation-retry',
							{ onclick: () => invitation.retry() }
						)}
					{:else if phase === 'signed-in'}
						{@render way(
							m.auth_staff_invitation_sign_out({}, options),
							'staff-invitation-sign-out',
							{
								onclick: () => void invitation.signOut()
							}
						)}
					{:else}
						{@render way(m.auth_staff_invitation_sign_in({}, options), 'staff-invitation-sign-in', {
							href: loginHref
						})}
					{/if}
				</div>
			{/key}
		</div>
		{#if phase === 'setup' && secondStep.setup}
			<div class="shrink-0 border-t border-border/60 bg-card">
				<div
					class="mx-auto flex w-full max-w-form flex-col px-6 pt-3 pb-safe-area-3 tablet:max-w-none tablet:py-4"
				>
					<Button
						tone="contrast"
						label={m.auth_otp_continue({}, options)}
						size="lg"
						bordered={false}
						disabled={!secondStep.canSubmitCode}
						loading={secondStep.isBusy}
						data-testid="second-step-submit"
						class={flowButtonClass}
						textClass={flowButtonText}
						onclick={() => secondStep.submitCode()}
					/>
				</div>
			</div>
		{/if}
	</section>
</main>
