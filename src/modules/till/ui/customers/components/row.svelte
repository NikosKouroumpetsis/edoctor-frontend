<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '$shared/lib/utils';
	import { Ionicon } from '$shared/ui/icons/ionicon';

	let {
		name,
		lines,
		archived = false,
		href,
		selected = false,
		onOpen,
		action,
		testId
	}: {
		/** The business's name, as the server keeps it. */
		name: string;
		/** Its lines under it (one or two; an archived one's single line). */
		lines: readonly string[];
		/** One that is no longer suggested on invoices: its words muted (`.k-rold`), no «›». */
		archived?: boolean;
		/** 🔴 D-W62-58: its card (screen 119), already resolved by the screen. */
		href?: string;
		/** The business open beside the list (from 1128): its row filled, `aria-current`. */
		selected?: boolean;
		/** A press on the row (the list decides where its card opens). */
		onOpen?: (event: MouseEvent) => void;
		/** What stands at its end («Επαναφορά» of an archived one). */
		action?: Snippet;
		testId: string;
	} = $props();
</script>

{#snippet words()}
	<span
		class="flex min-w-0 flex-1 flex-col rounded-xs group-focus-visible:ring-3 group-focus-visible:ring-ring/50"
	>
		<span
			data-slot="till-customer-name"
			class={['text-body-lg break-words', archived ? 'text-muted-foreground' : 'text-foreground']}
			>{name}</span
		>
		{#each lines as line, index (index)}
			<span data-slot="till-customer-line" class="text-body-sm break-words text-muted-foreground"
				>{line}</span
			>
		{/each}
	</span>
{/snippet}

<!-- 🔴 D-W62-48 · D-W62-58 (`sale.js` `cuRows`, `custsBody` `arch`; `till.css` `.k-irow`, `.k-rold`; `118-customers/shots/
     m-list.png`, `119-customer/shots/w-card-1440.png`): one business — its name (16) and under it its lines (14, muted):
     «ΑΦΜ •••••{4} · πόλη» and «{ν} τιμολόγια · τελευταίο {ημερομηνία} · …»; 🔴 D-W62-58 ONE link to its card with «›», the
     open one filled from 1128 (73's row); an archived one muted, its card a link too and «Επαναφορά» at its end. No colour
     under the pointer (U-100); every word of the server a text node (U-65.6). -->
<li
	data-testid={testId}
	data-archived={archived || undefined}
	class={cn(
		selected && 'laptop:-mx-3 laptop:rounded-md laptop:bg-chip laptop:px-3',
		action && 'flex flex-row items-center gap-3'
	)}
>
	{#if href}
		<!-- The screen's address, already resolved in the page's language. -->
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a
			{href}
			data-slot="till-customer-row"
			data-selected={selected || undefined}
			aria-current={selected ? 'page' : undefined}
			class={cn(
				'group flex min-h-control-xl w-full flex-row items-center gap-3 py-2 text-start outline-none',
				action && 'flex-1'
			)}
			onclick={onOpen}
		>
			{@render words()}
			{#if !archived}
				<Ionicon
					name="chevron-forward"
					class="icon-md shrink-0 text-muted-foreground"
					aria-hidden="true"
				/>
			{/if}
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{:else}
		<div
			data-slot="till-customer-row"
			class={cn(
				'flex min-h-control-xl w-full flex-row items-center gap-3 py-2 text-start',
				action && 'min-w-0 flex-1'
			)}
		>
			{@render words()}
		</div>
	{/if}
	{@render action?.()}
</li>
