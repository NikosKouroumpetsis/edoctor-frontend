<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { SecondStepCode } from '$modules/auth/ui/second-step';
	import type { AuthFlowState } from '../hooks/flow-state.svelte';
	import { flowHeadClass, flowSubtitleClass } from '../lib/classes';
	import FlowTitle from './flow-title.svelte';

	let {
		flow,
		options,
		titleId
	}: { flow: AuthFlowState; options: { locale: 'el' | 'en' }; titleId?: string } = $props();
</script>

<!-- Wave 7.1 · `d-code.png`: the six digits of the phone, after the email of a member of the team is proven. -->
<div class={flowHeadClass}>
	<FlowTitle {flow} id={titleId}>{m.auth_second_step_code_title({}, options)}</FlowTitle>
	<p class={flowSubtitleClass}>{m.auth_second_step_code_subtitle({}, options)}</p>
</div>
<SecondStepCode
	bind:value={flow.secondStep.code}
	error={flow.secondStep.error}
	onSubmit={() => flow.secondStep.submitCode()}
	locale={options.locale}
/>
