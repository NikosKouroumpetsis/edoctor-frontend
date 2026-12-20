<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		title,
		line = null,
		amount = null,
		warm = false,
		action,
		testId
	}: {
		/** What it is (16/600). */
		title: string;
		/** What it holds, under it (13, muted). */
		line?: string | null;
		/** Its amount at the right, with its two decimals. */
		amount?: string | null;
		/** Something to act on: the warm dot before the title (`.k-card.warn`). */
		warm?: boolean;
		/** 🔴 D-W62-ED (`till.css` `.k-card .a-btn`): its ONE way on, under it at the start («Δείτε την πληρωμή», «Συνέχεια», «Διόρθωση»). */
		action?: Snippet;
		testId: string;
	} = $props();
</script>

<!-- 🔴 D-W61-B6 · D-W62-ED (`till.css` `.k-card`): one card of «Θέλουν προσοχή» or «Ανοιχτή απόδειξη» — the line-2 border, the
     12 corner, 16 inside; its title, its line, its amount at the right and, with 6.2, its ONE way on under them (rewritten
     by w64-w5b, D-W64-5A: a refused receipt's «Διόρθωση» ⇒ 134). No colour or shadow under the pointer (U-100); every word a
     text node (U-65.6). -->
<li data-testid={testId} class="rounded-md border border-line-2 bg-card p-4">
	<div class="flex flex-row items-center gap-3.5">
		<div class="flex min-w-0 flex-1 flex-col gap-0.5">
			<p class="flex flex-row items-baseline gap-2 text-body-lg font-semibold text-foreground">
				{#if warm}
					<span
						aria-hidden="true"
						data-slot="till-home-card-dot"
						class="size-2 shrink-0 self-center rounded-full bg-warning ring-2 ring-warning/20"
					></span>
				{/if}
				<span class="min-w-0">{title}</span>
			</p>
			{#if line}
				<p class="text-label-lg font-normal text-muted-foreground">{line}</p>
			{/if}
		</div>
		{#if amount}
			<span
				class="shrink-0 text-body-lg font-semibold whitespace-nowrap text-foreground tabular-nums"
				>{amount}</span
			>
		{/if}
	</div>
	{#if action}
		<div class="mt-3 flex flex-row">
			{@render action()}
		</div>
	{/if}
</li>
