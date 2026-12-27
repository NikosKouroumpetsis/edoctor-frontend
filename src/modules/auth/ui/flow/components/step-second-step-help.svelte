<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { Button } from '$shared/ui/primitives/button';
	import type { AuthFlowState } from '../hooks/flow-state.svelte';
	import {
		flowButtonClass,
		flowButtonText,
		flowHeadClass,
		flowSubtitleClass
	} from '../lib/classes';
	import FlowTitle from './flow-title.svelte';

	let {
		flow,
		options,
		titleId
	}: { flow: AuthFlowState; options: { locale: 'el' | 'en' }; titleId?: string } = $props();
</script>

<!-- Wave 7.1 · the prototype's `norecovery`: neither the phone nor the codes, so only an admin helps. -->
<div class={flowHeadClass}>
	<FlowTitle {flow} id={titleId}>{m.auth_second_step_help_title({}, options)}</FlowTitle>
	<p class={flowSubtitleClass}>{m.auth_second_step_help_body({}, options)}</p>
</div>
<Button
	tone="contrast"
	label={m.auth_second_step_help_back({}, options)}
	size="lg"
	bordered={false}
	data-testid="second-step-help-back"
	class={flowButtonClass}
	textClass={flowButtonText}
	onclick={() => flow.restart()}
/>
