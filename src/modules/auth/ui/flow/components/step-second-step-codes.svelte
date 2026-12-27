<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { SecondStepRecoveryCodes } from '$modules/auth/ui/second-step';
	import type { AuthFlowState } from '../hooks/flow-state.svelte';
	import { flowHeadClass, flowSubtitleClass } from '../lib/classes';
	import FlowTitle from './flow-title.svelte';

	let {
		flow,
		options,
		titleId,
		onDone
	}: {
		flow: AuthFlowState;
		options: { locale: 'el' | 'en' };
		titleId?: string;
		/** «Τέλος»: the member is signed in, the backoffice opens. */
		onDone: () => void;
	} = $props();
</script>

<!-- Wave 7.1 · `d-codes.png`: no «×» and no «‹», the codes are shown this once. -->
<div class={flowHeadClass}>
	<FlowTitle {flow} id={titleId}>{m.auth_second_step_codes_title({}, options)}</FlowTitle>
	<p class={flowSubtitleClass}>{m.auth_second_step_codes_subtitle({}, options)}</p>
</div>
<SecondStepRecoveryCodes codes={flow.secondStep.recoveryCodes} {onDone} locale={options.locale} />
