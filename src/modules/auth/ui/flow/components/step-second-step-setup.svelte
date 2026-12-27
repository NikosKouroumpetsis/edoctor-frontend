<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { SecondStepCode, SecondStepPhone } from '$modules/auth/ui/second-step';
	import type { AuthFlowState } from '../hooks/flow-state.svelte';
	import { flowHeadClass, flowSubtitleClass } from '../lib/classes';
	import FlowTitle from './flow-title.svelte';

	let {
		flow,
		options,
		titleId
	}: { flow: AuthFlowState; options: { locale: 'el' | 'en' }; titleId?: string } = $props();

	const step = $derived(flow.secondStep);
</script>

<!-- Wave 7.1 · `d-setup.png`: a member with no phone yet connects one (the first sign-in, or after an admin reset it). -->
<div class={flowHeadClass}>
	<FlowTitle {flow} id={titleId}>{m.auth_second_step_setup_title({}, options)}</FlowTitle>
	<p class={flowSubtitleClass}>{m.auth_second_step_setup_subtitle({}, options)}</p>
</div>
<SecondStepPhone
	setup={step.setup}
	failed={step.setupFailed}
	onRetry={() => step.loadSetup()}
	locale={options.locale}
/>
{#if step.setup}
	<SecondStepCode
		bind:value={step.code}
		prompt={m.auth_second_step_setup_code_prompt({}, options)}
		error={step.error}
		onSubmit={() => step.submitCode()}
		locale={options.locale}
	/>
{/if}
