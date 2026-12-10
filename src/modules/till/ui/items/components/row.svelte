<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Ionicon } from '$shared/ui/icons/ionicon';

	let {
		description,
		line,
		lead,
		leadStrong = true,
		price,
		priced = true,
		archived = false,
		action,
		href,
		testId
	}: {
		/** What the receipt writes («Ιατρική επίσκεψη», U-260). */
		description: string;
		/** Its line: the VAT and what the profile says of it, or what an archived one is. */
		line: string;
		/** 🔴 D-W62-76 (`sale.js:731`): what leads the line — the price, or «Τιμή στην απόδειξη». */
		lead?: string;
		/** The lead in the foreground's strong figures (a price); `false` muted as the line (words in its place). */
		leadStrong?: boolean;
		/** Its final price, or «Τιμή στην απόδειξη» (none for an archived one: its line says it). */
		price?: string;
		/** `false`: no price, the words «Τιμή στην απόδειξη» in their place (`.k-iamt.none`). */
		priced?: boolean;
		/** One that goes on no receipt any more: its words muted (`.k-rold`). */
		archived?: boolean;
		/** What stands at its end («Επαναφορά» of an archived one). */
		action?: Snippet;
		/** 🔴 D-W61-88: the page of an active item (screen 105) — the whole row its link, «›» at its end. */
		href?: string;
		testId: string;
	} = $props();

	const leadClass = $derived(
		leadStrong ? 'font-semibold text-foreground tabular-nums' : 'font-normal text-muted-foreground'
	);
</script>

{#snippet words()}
	<span class="flex min-w-0 flex-1 flex-col">
		<span
			data-slot="till-item-words"
			class={['text-body-lg break-words', archived ? 'text-muted-foreground' : 'text-foreground']}
			>{description}</span
		>
		<span data-slot="till-item-line" class="text-body-sm break-words text-muted-foreground"
			>{#if lead}<b data-slot="till-item-lead" class={leadClass}>{lead}</b> · {line}{:else}{line}{/if}</span
		>
	</span>
	{#if price}
		<span
			data-slot="till-item-price"
			data-none={priced ? undefined : ''}
			class={priced
				? 'shrink-0 text-body-md font-semibold whitespace-nowrap text-foreground tabular-nums'
				: 'max-w-price-min-w shrink-0 text-end text-label-lg font-medium text-muted-foreground'}
			>{price}</span
		>
	{/if}
{/snippet}

<!-- 🔴 D-W61-79 · D-W61-88 (`till.js` `itRows` `row`, `till.css` `.k-irow`, `.k-iamt`, `.k-rold`; `104-items/shots/m-list.png`,
     `m-arch.png`, `w-1440.png`): one item — its description (16) and under it its line (14, muted), on the right its final
     price (15 / 600, figures of one width) or «Τιμή στην απόδειξη» (13 / 500, muted, in two lines at most 92 wide). An
     active one is the link of its page (screen 105) with «›» (the 103's rows' way); an archived one reads only, muted,
     «Επαναφορά» at its end. No colour under the pointer (U-100); every word of the server a text node (U-65.6). -->
<li data-testid={testId} data-archived={archived || undefined}>
	{#if href}
		<!-- The item's address, already resolved by the screen in the page's language. -->
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a
			{href}
			data-slot="till-item-row"
			class="flex min-h-control-xl w-full flex-row items-center gap-3 py-2 text-start transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
		>
			{@render words()}
			<Ionicon name="chevron-forward" class="icon-md shrink-0 text-muted-foreground" />
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{:else}
		<div
			data-slot="till-item-row"
			class="flex min-h-control-xl w-full flex-row items-center gap-3 py-2 text-start"
		>
			{@render words()}
			{@render action?.()}
		</div>
	{/if}
</li>
