<script lang="ts">
	import { cn } from '$shared/lib/utils';
	import type { TillDocumentsRow } from '$modules/till/lib/documents';

	let {
		row,
		href,
		selected = false,
		onOpen
	}: {
		row: TillDocumentsRow;
		/** 🔴 D-W64-2E: the document's page (screen 131), already resolved by the screen. */
		href: string;
		/** 🔴 D-W64-2E: the document open beside the list (from 1128): its row filled and ringed, `aria-current`. */
		selected?: boolean;
		onOpen?: (event: MouseEvent) => void;
	} = $props();
</script>

<!-- 🔴 D-W64-11 · D-W64-1C (`docs.js` `row`, `docs.css` `.z-row`, 96's `.k-rows`; `130-docs/shots/m-list.png`): one document
     between lines — its time, the customer or «Ιδιώτης», its number and way (a credit note «πιστωτικό της …»; the card's
     device while it runs, D-W64-1F; with several offices the office) and, only when something is not done, a third line (red: the AADE
     refused it; a cancelled one by the server's reason, D-W64-1E); its amount at the right, struck through when cancelled
     or not issued, muted while a card runs. Rewritten by D-W64-2E (card w64-w2, screen 131 — the end of D-W64-1C): the row
     is ONE press now, a link to the document's page (a new tab keeps it); from 1128 the open one is ringed (`docs.js`
     `.z-row.on`). Every word a text node (U-65.6). -->
<li
	data-testid="till-documents-row"
	data-id={row.id}
	data-look={row.look}
	class="border-b border-line"
>
	<!-- The screen's address, already resolved (a module knows no route). -->
	<!-- eslint-disable svelte/no-navigation-without-resolve -->
	<a
		{href}
		data-slot="till-documents-row-link"
		data-selected={selected || undefined}
		aria-current={selected ? 'page' : undefined}
		class={cn(
			'group flex min-h-row w-full flex-row items-start gap-3 py-2.5 outline-none',
			selected &&
				'laptop:-mx-3 laptop:rounded-md laptop:bg-chip laptop:px-3 laptop:ring-1 laptop:ring-foreground'
		)}
		onclick={(event) => onOpen?.(event)}
	>
		<span
			data-slot="till-documents-row-time"
			class="w-control-lg shrink-0 pt-0.5 text-body-sm text-muted-foreground tabular-nums"
			>{row.time}</span
		>
		<span
			class="flex min-w-0 flex-1 flex-col gap-0.5 rounded-xs group-focus-visible:ring-3 group-focus-visible:ring-ring/50"
		>
			<span data-slot="till-documents-row-customer" class="text-body-md font-medium text-foreground"
				>{row.customer}</span
			>
			<span
				data-slot="till-documents-row-line"
				class="text-label-lg font-normal text-muted-foreground">{row.line}</span
			>
			{#if row.note}
				<span
					data-slot="till-documents-row-note"
					data-tone={row.note.tone}
					class={cn(
						'text-label-lg',
						row.note.tone === 'danger'
							? 'font-medium text-danger-text'
							: 'font-normal text-muted-foreground'
					)}>{row.note.text}</span
				>
			{/if}
		</span>
		<span
			data-slot="till-documents-row-amount"
			class={cn(
				'shrink-0 pt-0.5 text-body-md whitespace-nowrap tabular-nums',
				row.look === 'plain' && 'font-semibold text-foreground',
				row.look === 'struck' && 'font-medium text-muted-foreground line-through',
				row.look === 'waiting' && 'font-medium text-muted-foreground'
			)}>{row.amount}</span
		>
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
</li>
