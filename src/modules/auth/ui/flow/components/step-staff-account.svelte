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
		titleId,
		onSignOut
	}: {
		flow: AuthFlowState;
		options: { locale: 'el' | 'en' };
		titleId?: string;
		/** «Αποσύνδεση»: the first step comes in its place, for another email. */
		onSignOut: () => void;
	} = $props();
</script>

<!-- Wave 7.1: a heart, a booking or a message asked by the team's account, which is no patient. -->
<div class={flowHeadClass}>
	<FlowTitle {flow} id={titleId}>{m.auth_staff_account_title({}, options)}</FlowTitle>
	<p class={flowSubtitleClass}>{m.auth_staff_account_body({}, options)}</p>
</div>
<Button
	tone="contrast"
	label={m.auth_staff_account_sign_out({}, options)}
	size="lg"
	bordered={false}
	data-testid="auth-staff-sign-out"
	class={flowButtonClass}
	textClass={flowButtonText}
	onclick={onSignOut}
/>
