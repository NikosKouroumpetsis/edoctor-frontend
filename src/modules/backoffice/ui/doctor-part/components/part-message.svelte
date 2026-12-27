<script lang="ts">
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import type { PartMessageProps } from '../types';

	let { message, tone = 'danger', action, testId }: PartMessageProps = $props();

	let root = $state<HTMLDivElement | null>(null);
	// Where the button is pinned the end of the form may lie under it: each new message comes to the middle of the screen.
	$effect(() => {
		if (message) root?.scrollIntoView?.({ block: 'center' });
	});
</script>

<!-- What a press of «Αποθήκευση» came to, beside the button that was pressed (never at the form's top, out of sight): a
     refusal in the danger colour, or — `warm` — something the member must look at before the next press. A text node. -->
<div bind:this={root} role="alert" class="mt-4">
	{#if tone === 'warm'}
		<NoticeCard tone="warm" title={message} {testId} />
	{:else}
		<p data-testid={testId} class="text-label-lg font-medium text-danger-text">{message}</p>
	{/if}
	{#if action}
		<TextButton
			label={action.label}
			tone="foreground"
			underline
			textClass="text-body-sm underline-offset-3"
			onclick={action.onPress}
			data-testid={`${testId}-action`}
		/>
	{/if}
</div>
