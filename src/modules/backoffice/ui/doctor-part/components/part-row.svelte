<script lang="ts">
	import { StatusPill } from '$shared/ui/molecules/status-pill';
	import type { PartRowProps } from '../types';

	let { id, title, lines, pill, aside, actions, testId }: PartRowProps = $props();

	const shown = $derived(lines.filter(Boolean));
</script>

<!-- One row of a doctor's licences, packages or SMS, as the doctor reads his own (screens 93 and 94): its title 15 / 600
     over its lines 13 muted, its state's pill at the end — and under them what the team may do with it. Every word a text
     node (U-65.6). -->
<div data-slot="part-row" data-testid={testId} data-id={id} class="py-3">
	<div class="flex flex-row items-start justify-between gap-3">
		<div class="grid min-w-0 gap-0.5">
			<p data-slot="part-row-title" class="text-body-md font-semibold text-foreground">{title}</p>
			{#each shown as line, index (index)}
				<p
					data-slot="part-row-line"
					class="text-label-lg font-normal wrap-anywhere whitespace-pre-line text-muted-foreground"
				>
					{line}
				</p>
			{/each}
		</div>
		<div class="grid shrink-0 justify-items-end gap-1">
			{#if pill}
				<StatusPill {pill} class="self-auto" />
			{/if}
			{#if aside}
				<p data-slot="part-row-aside" class="text-label-md text-muted-foreground">{aside}</p>
			{/if}
		</div>
	</div>
	{#if actions}
		<div class="-mb-2 flex flex-row flex-wrap gap-x-6">{@render actions()}</div>
	{/if}
</div>
