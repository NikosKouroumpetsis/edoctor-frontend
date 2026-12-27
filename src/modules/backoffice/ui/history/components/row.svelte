<script lang="ts">
	import { cn } from '$shared/lib/utils';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import type { StaffHistoryRow } from '$modules/backoffice/lib/history';

	let {
		row,
		href,
		selected,
		onOpen
	}: {
		row: StaffHistoryRow;
		/** The action's page, already resolved by the screen. */
		href: string;
		/** The action open beside the list (from 950): its row filled, `aria-current`. */
		selected: boolean;
		onOpen: (event: MouseEvent) => void;
	} = $props();
</script>

<!-- One action (`prototype/7.1/src/bo.js` `history`, `bo.css` `.side .row`): what was done, about whom, by whom and when,
     each on its line. The row is ONE press, a link a new tab keeps, read whole by a screen reader. Every word a text node
     (U-65.6). -->
<li>
	<!-- The screen's address, already resolved (a module knows no route). -->
	<!-- eslint-disable svelte/no-navigation-without-resolve -->
	<a
		{href}
		data-testid="history-row"
		data-id={row.id}
		data-selected={selected || undefined}
		aria-current={selected ? 'page' : undefined}
		class={cn(
			'group flex min-h-row w-full flex-row items-center gap-3 py-3 outline-none',
			selected && 'split:-mx-3 split:w-auto split:rounded-md split:bg-chip split:px-3'
		)}
		onclick={onOpen}
	>
		<span
			class="flex min-w-0 flex-1 flex-col gap-0.5 rounded-xs group-focus-visible:ring-3 group-focus-visible:ring-ring/50"
		>
			<span class="text-body-md font-medium wrap-anywhere text-foreground">{row.title}</span>
			{#if row.subject}
				<span class="text-label-lg font-normal wrap-anywhere text-muted-foreground"
					>{row.subject}</span
				>
			{/if}
			<span class="text-label-lg font-normal wrap-anywhere text-muted-foreground">{row.line}</span>
		</span>
		<Ionicon
			name="chevron-forward"
			class="icon-md shrink-0 text-muted-foreground"
			aria-hidden="true"
		/>
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
</li>
