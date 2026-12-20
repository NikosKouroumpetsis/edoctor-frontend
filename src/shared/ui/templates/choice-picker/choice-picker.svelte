<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '$shared/lib/utils';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import ChoiceDialog, { type ChoicePickerOption } from './choice-dialog.svelte';

	let {
		open = $bindable(false),
		label,
		value,
		options,
		closeLabel,
		icon,
		note,
		onPick,
		testId,
		dialogTestId,
		class: className
	}: {
		/** The window over the page, open or not. */
		open?: boolean;
		/** What is chosen («Ιατρείο»): the box's small word over the choice, and its window's title. */
		label: string;
		/** The chosen one, `null` for none. */
		value: string | null;
		options: readonly ChoicePickerOption[];
		closeLabel: string;
		/**
		 * The glyph in the box's 40 tile (the caller's, at its `icon-md` size); none: no tile, the words from the box's edge (a
		 * labelled field, the prototype's `.r-fld`).
		 */
		icon?: Snippet;
		/** A line under the window's choices (what another choice would cost); none by default. */
		note?: string;
		/** Another choice was pressed: the window is closed already. */
		onPick: (value: string) => void;
		/** The box's test id. */
		testId?: string;
		/** The window's test id; its rows are `<id>-rows`. */
		dialogTestId?: string;
		class?: string;
	} = $props();

	const chosen = $derived(options.find((option) => option.value === value) ?? null);
</script>

<!-- 🔴 D-W61-5A (screen 89's «Ιατρείο» box, D-W53-67; `sw.css` `.w-hrpick`, `89-hours/shots/m-hub.png`, `m-pick.png`;
     `102-series/shots/m-multi.png`, `m-pick.png`): the box of a choice — the 40 tile with its glyph, the small word (12,
     muted) over the choice (16 / 600, cut on one line), «⌄» — that opens the choice over the page (`ChoiceDialog`: a sheet
     below 744, the window from 744). No colour under the pointer (U-100); every word a text node (U-65.6). Without a glyph
     (w64-w8b Ε5, screen 137's «Ιατρείο», `137-reports/shots/m-office-o2.png`) the box is a labelled field: no tile. -->
<button
	type="button"
	aria-haspopup="dialog"
	onclick={() => (open = true)}
	data-testid={testId}
	data-slot="choice-picker"
	class={cn(
		'flex min-h-touch w-full min-w-touch flex-row items-center gap-3 rounded-md border border-input py-2.5 pr-4 pl-3 text-start text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
		className
	)}
>
	{#if icon}
		<span
			class="grid size-control-sm shrink-0 place-items-center rounded-sm bg-chip text-muted-foreground"
		>
			{@render icon()}
		</span>
	{/if}
	<span class="grid min-w-0 flex-1">
		<span class="text-label-md text-muted-foreground">{label}</span>
		<span data-slot="choice-picker-value" class="truncate text-body-lg font-semibold"
			>{chosen?.label ?? ''}</span
		>
	</span>
	<Ionicon name="chevron-down" class="icon-md shrink-0" />
</button>

<ChoiceDialog
	bind:open
	title={label}
	{value}
	{options}
	{closeLabel}
	{note}
	{onPick}
	testId={dialogTestId}
/>
