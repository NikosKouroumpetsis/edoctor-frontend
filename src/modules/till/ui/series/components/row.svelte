<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Ionicon } from '$shared/ui/icons/ionicon';

	let {
		code,
		description,
		tags = [],
		line,
		attention = false,
		archived = false,
		action,
		href,
		testId
	}: {
		/** The series' code in its chip («ΑΠΥ-Α»). */
		code: string;
		/** Its words («Απόδειξη παροχής υπηρεσιών»). */
		description: string;
		/** «Ανοίγει πρώτη», «Προεπιλογή»: over its words. */
		tags?: readonly string[];
		/** Its line: the next number, or what an archived one last issued. */
		line: string;
		/** A card payment holds one of its numbers: the line in the strong colour (`.w-miss`). */
		attention?: boolean;
		/** One that issues no more: its code and words muted (`.k-rold`). */
		archived?: boolean;
		/** What stands at its end («Επαναφορά» of an archived one). */
		action?: Snippet;
		/** 🔴 D-W61-6A: the page of an active series (screen 103) — the whole row its link, «›» at its end. */
		href?: string;
		testId: string;
	} = $props();
</script>

{#snippet words()}
	<span
		data-slot="till-series-code"
		class={[
			'min-w-badge-w shrink-0 rounded-sm bg-chip px-2.5 py-1.5 text-center text-body-sm font-semibold break-all tabular-nums',
			archived ? 'text-muted-foreground' : 'text-foreground'
		]}>{code}</span
	>
	<span class="flex min-w-0 flex-1 flex-col">
		{#if tags.length > 0}
			<span data-slot="till-series-tags" class="mb-0.5 flex flex-row flex-wrap gap-x-1.5 gap-y-1">
				{#each tags as tag (tag)}
					<span
						data-slot="till-series-tag"
						class="rounded-full bg-chip px-2.5 text-label-md font-semibold text-foreground"
						>{tag}</span
					>
				{/each}
			</span>
		{/if}
		<span
			data-slot="till-series-words"
			class={['text-body-lg break-words', archived ? 'text-muted-foreground' : 'text-foreground']}
			>{description}</span
		>
		<span
			data-slot="till-series-line"
			class={['text-body-sm', attention ? 'font-medium text-accent' : 'text-muted-foreground']}
			>{line}</span
		>
	</span>
{/snippet}

<!-- 🔴 D-W61-52 · D-W61-6A (`till.js` `srBody` `row`, `till.css` `.k-srow`, `.k-scode`, `.k-stags`, `.k-rold`;
     `102-series/shots/m-multi.png`, `m-two.png`, `m-busy.png`, `m-arch.png`): one series — its code in the chip (14 / 600,
     at least 84, figures of one width), over its words the tags (12 / 600 pills), its words (16) and its line (14, muted;
     the strong colour while a card payment waits). An active one is the link of its page (screen 103) with «›»; an
     archived one reads only, «Επαναφορά» at its end. No colour under the pointer (U-100); every word of the server a text
     node (U-65.6). -->
<li
	data-testid={testId}
	data-attention={attention || undefined}
	data-archived={archived || undefined}
>
	{#if href}
		<!-- The page's address, already resolved by the screen in the page's language. -->
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a
			{href}
			data-slot="till-series-row"
			class="flex min-h-control-xl w-full flex-row items-center gap-3.5 py-2 text-start transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
		>
			{@render words()}
			<Ionicon name="chevron-forward" class="icon-md shrink-0 text-muted-foreground" />
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{:else}
		<div
			data-slot="till-series-row"
			class="flex min-h-control-xl w-full flex-row items-center gap-3.5 py-2 text-start"
		>
			{@render words()}
			{@render action?.()}
		</div>
	{/if}
</li>
