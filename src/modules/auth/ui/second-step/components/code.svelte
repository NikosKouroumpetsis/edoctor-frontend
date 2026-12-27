<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { FieldMessage } from '$shared/ui/primitives/field-message';
	import { InputOTP, InputOTPSlot } from '$shared/ui/primitives/input-otp';
	import { authCodeLength } from '$modules/auth/config/sign-in';
	import type { SecondStepCodeProps } from '../types';

	let {
		value = $bindable(''),
		prompt,
		error = null,
		disabled = false,
		onSubmit,
		locale,
		testId = 'second-step-code'
	}: SecondStepCodeProps = $props();

	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (!disabled && value.length === authCodeLength) onSubmit?.();
	}
</script>

<!-- `d-code.png`, `d-setup.png`: the sign-in's own field of six digits; the button under it is the caller's. -->
<form class="flex flex-col gap-3" onsubmit={submit} novalidate>
	{#if prompt}
		<p class="text-center text-body-md font-semibold text-foreground">{prompt}</p>
	{/if}
	<InputOTP
		bind:value
		maxlength={authCodeLength}
		size="lg"
		label={m.auth_second_step_code_label({}, { locale })}
		invalid={Boolean(error)}
		{disabled}
		data-testid={testId}
	>
		{#each { length: authCodeLength }, index (index)}
			<InputOTPSlot {index} />
		{/each}
	</InputOTP>
	{#if error}
		<FieldMessage {error} class="mt-0" data-testid={`${testId}-error`} />
	{/if}
</form>
