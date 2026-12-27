<script lang="ts">
	import { tick } from 'svelte';
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { PasswordField } from '$shared/ui/molecules/password-field';
	import { StepScreen } from '$shared/ui/templates/step-screen';
	import { STAFF_PASSWORD_MAX_LENGTH } from '$modules/backoffice/lib/account';
	import { useStaffPasswordChange } from '../hooks';

	let { locale, backHref }: { locale: SupportedLocale; backHref: string } = $props();

	const options = $derived({ locale });
	const steps = useHistorySteps('backofficeAccount');
	const leave = () => steps.leave(backHref);
	const change = useStaffPasswordChange({ locale: () => locale, onChanged: leave });
	const title = $derived(m.backoffice_account_password_title({}, options));
	const reveal = $derived({
		showLabel: m.backoffice_account_password_show({}, options),
		hideLabel: m.backoffice_account_password_hide({}, options)
	});
	let form = $state<HTMLFormElement | null>(null);

	function back(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		leave();
	}
	async function save() {
		await change.save();
		if (!change.errors.current && !change.errors.next) return;
		await tick();
		form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
	}
	function submit(event: SubmitEvent) {
		event.preventDefault();
		void save();
	}
</script>

<!-- Screen 144 «Αλλαγή κωδικού»: the current password and a new one of 12 or more. 🔴 U-168: neither leaves this page but
     in the one request. A wrong current one is said under its field, and nobody is signed out for it. -->
<StepScreen
	pageTitle={`${title} | ${m.brand_name({}, options)}`}
	{backHref}
	onBack={back}
	backLabel={m.backoffice_team_back({}, options)}
	{title}
	subtitle={m.backoffice_account_password_lead({}, options)}
	cancelLabel={m.backoffice_team_cancel({}, options)}
	onCancel={leave}
	saveLabel={m.backoffice_account_password_save({}, options)}
	saveLoading={change.saving}
	onSave={() => void save()}
	testId="backoffice-password"
	backTestId="backoffice-password-back"
	cancelTestId="backoffice-password-cancel"
	saveTestId="backoffice-password-save"
>
	<form
		bind:this={form}
		id="backoffice-password-form"
		novalidate
		class="flex flex-col gap-3"
		onsubmit={submit}
	>
		<PasswordField
			bind:value={() => change.current, (typed) => (change.current = typed)}
			label={m.backoffice_account_password_current({}, options)}
			{...reveal}
			autocomplete="current-password"
			size="lg"
			error={change.errors.current}
			maxlength={STAFF_PASSWORD_MAX_LENGTH}
			data-testid="backoffice-password-current"
		/>
		<PasswordField
			bind:value={() => change.next, (typed) => (change.next = typed)}
			label={m.backoffice_account_password_next({}, options)}
			{...reveal}
			helperText={m.backoffice_account_password_hint({}, options)}
			autocomplete="new-password"
			size="lg"
			error={change.errors.next}
			maxlength={STAFF_PASSWORD_MAX_LENGTH}
			data-testid="backoffice-password-next"
		/>
		{#if change.failure}
			<InlineNotice
				variant="danger"
				message={change.failure}
				testId="backoffice-password-failure"
			/>
		{/if}
		<!-- The page's own button is outside the form: with two fields Enter sends only a form that has one. -->
		<button type="submit" hidden tabindex="-1" aria-hidden="true"></button>
	</form>
</StepScreen>
