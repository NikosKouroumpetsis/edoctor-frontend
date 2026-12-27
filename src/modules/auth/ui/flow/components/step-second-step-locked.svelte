<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { AuthFlowState } from '../hooks/flow-state.svelte';
	import { flowHeadClass, flowSubtitleClass } from '../lib/classes';
	import FlowTitle from './flow-title.svelte';

	let {
		flow,
		options,
		titleId
	}: { flow: AuthFlowState; options: { locale: 'el' | 'en' }; titleId?: string } = $props();

	const minutes = $derived(flow.secondStep.lockedMinutes);
</script>

<!-- Wave 7.1 · the prototype's `code/locked`: five wrong answers close the second step for a while. -->
<div class={flowHeadClass} role="alert">
	<FlowTitle {flow} id={titleId}>{m.auth_second_step_locked_title({}, options)}</FlowTitle>
	<p class={flowSubtitleClass} data-testid="second-step-locked">
		{minutes === 1
			? m.auth_second_step_locked_body_one({ minutes }, options)
			: m.auth_second_step_locked_body_other({ minutes }, options)}
	</p>
</div>
