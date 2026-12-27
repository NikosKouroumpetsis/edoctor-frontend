<script lang="ts">
	import { TextButton } from '$shared/ui/primitives/text-button';
	import type { DetailRowProps } from '../types';

	let { title, lines = [], action = null, testId, children }: DetailRowProps = $props();

	const titleId = $props.id();
	const shown = $derived(lines.filter((line): line is string => Boolean(line)));
</script>

<!-- One fact of a card of the team or of «Ο λογαριασμός μου» (`prototype/7.1/src/bo.css` `.sec.kv`, `shots/d-team.png`,
     `d-me.png`): a line over it, its name 15 / 600, what it holds now 14 muted, and at its end the one thing it does,
     underlined in its 48 box. Every word a text node (U-65.6). -->
<section
	aria-labelledby={titleId}
	data-slot="detail-row"
	data-testid={testId}
	class="border-t border-line py-5"
>
	<div class="flex flex-row items-start justify-between gap-4">
		<div class="min-w-0 flex-1">
			<h2 id={titleId} class="text-body-md font-semibold text-foreground">{title}</h2>
			{#each shown as line, index (index)}
				<p class="mt-0.5 text-body-sm wrap-anywhere text-muted-foreground">{line}</p>
			{/each}
		</div>
		{#if action}
			<TextButton
				label={action.label}
				tone="foreground"
				underline
				href={action.href}
				onclick={action.onclick}
				disabled={action.disabled || undefined}
				aria-describedby={titleId}
				textClass="text-body-sm underline-offset-3"
				data-testid={`${testId}-action`}
				class="-my-3.5 shrink-0"
			/>
		{/if}
	</div>
	{@render children?.()}
</section>
