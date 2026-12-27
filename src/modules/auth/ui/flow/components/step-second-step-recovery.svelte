<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Button } from '$shared/ui/primitives/button';
	import { FieldMessage } from '$shared/ui/primitives/field-message';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import type { AuthFlowState } from '../hooks/flow-state.svelte';
	import {
		flowButtonClass,
		flowButtonText,
		flowColumnClass,
		flowHeadClass,
		flowSubtitleClass
	} from '../lib/classes';
	import FlowTitle from './flow-title.svelte';

	let {
		flow,
		options,
		titleId
	}: { flow: AuthFlowState; options: { locale: 'el' | 'en' }; titleId?: string } = $props();

	// `XXXX-XXXX` with room for the spaces a paste may bring.
	const MAX_TYPED = 20;
	const step = $derived(flow.secondStep);

	function onSubmit(event: SubmitEvent) {
		event.preventDefault();
		void step.submitRecovery();
	}
</script>

<!-- Wave 7.1 · the prototype's `recovery`: one of the eight codes in place of a lost phone. -->
<div class={flowHeadClass}>
	<FlowTitle {flow} id={titleId}>{m.auth_second_step_recovery_title({}, options)}</FlowTitle>
	<p class={flowSubtitleClass}>{m.auth_second_step_recovery_subtitle({}, options)}</p>
</div>
<form class={flowColumnClass} onsubmit={onSubmit} novalidate>
	<TextField
		bind:value={step.recoveryCode}
		label={m.auth_second_step_recovery_label({}, options)}
		size="lg"
		invalid={Boolean(step.error)}
		autocomplete="off"
		autocapitalize="characters"
		spellcheck={false}
		enterkeyhint="go"
		maxlength={MAX_TYPED}
		data-testid="second-step-recovery"
	/>
	{#if step.error}
		<FieldMessage error={step.error} class="mt-0" data-testid="second-step-recovery-error" />
	{/if}
	<Button
		tone="contrast"
		type="submit"
		label={m.auth_second_step_recovery_submit({}, options)}
		size="lg"
		bordered={false}
		loading={step.isBusy}
		data-testid="second-step-recovery-submit"
		class={flowButtonClass}
		textClass={flowButtonText}
	/>
	<div class="flex justify-center">
		<TextButton
			label={m.auth_second_step_recovery_none({}, options)}
			tone="foreground"
			underline
			textClass="text-body-md"
			data-testid="second-step-recovery-none"
			onclick={() => flow.askSecondStepHelp()}
		/>
	</div>
</form>
