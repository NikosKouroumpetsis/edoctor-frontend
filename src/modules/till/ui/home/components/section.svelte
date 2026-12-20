<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		id,
		title,
		count = null,
		hint = null,
		children
	}: {
		/** The section's own name (its heading's id, its test id: `till-home-<id>`). */
		id: string;
		title: string;
		/** «Θέλουν προσοχή · 2»: the number beside the title. */
		count?: number | null;
		/** A line under the title (`.t-hint`). */
		hint?: string | null;
		children: Snippet;
	} = $props();

	const headingId = $derived(`till-home-${id}-title`);
</script>

<!-- 🔴 D-W61-B6 (`till.js` `sec`, `till.css` `.t-sec`; «Σήμερα»'s group, `sw.css:101-105`): a section of the day — its title
     18/600, the count in a chip, its line under it (13 muted), what it holds under it. Every word a text node (U-65.6). -->
<section aria-labelledby={headingId} data-testid={`till-home-${id}`} class="mt-6">
	<div class="flex flex-row items-center gap-2">
		<!-- w64-w8e Ε7: a way to the section (137's «Ραντεβού χωρίς απόδειξη») stops with its title under the held pills. -->
		<h2
			id={headingId}
			class="scroll-mt-till-top text-title-sm font-semibold text-foreground tablet:scroll-mt-till-top-bar"
		>
			{title}
		</h2>
		{#if count !== null}
			<span
				data-testid={`till-home-${id}-count`}
				class="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-chip px-2 text-label-lg text-foreground"
				>{count}</span
			>
		{/if}
	</div>
	{#if hint}
		<p class="mt-0.5 text-label-lg font-normal text-muted-foreground">{hint}</p>
	{/if}
	{@render children()}
</section>
