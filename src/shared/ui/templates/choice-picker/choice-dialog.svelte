<script lang="ts" module>
	/** One choice: its value, its label, and a muted line under the label (`sw.css:255-257` `.w-rb` / `.w-rs`). */
	export type ChoicePickerOption = { value: string; label: string; detail?: string };
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';

	let {
		open = $bindable(false),
		title,
		wrapTitle = false,
		lead,
		note,
		label,
		value,
		options,
		closeLabel,
		closeOnPick = true,
		disabled = false,
		onPick,
		after,
		footer,
		testId
	}: {
		open?: boolean;
		/** The window's small title, in the middle of its bar. */
		title: string;
		/** A question that takes its lines, never cut (the `ActionDialog`'s own). */
		wrapTitle?: boolean;
		/** What the choice means, over the rows (muted); none by default. */
		lead?: string;
		/** What a choice would cost, under the rows (muted, e.g. what is lost); none by default. */
		note?: string;
		/** The rows' name for assistive tech; the title by default. */
		label?: string;
		/** The chosen one, `null` for none. */
		value: string | null;
		/** The choices one under the other (U-112): a label, and a muted detail under it. */
		options: readonly ChoicePickerOption[];
		closeLabel: string;
		/** A press closes the window first (the default); `false`: the caller closes it once its write is done. */
		closeOnPick?: boolean;
		/** The choice shown and taken by no press (a write on its way). */
		disabled?: boolean;
		/** Another choice was pressed (the chosen one again changes nothing). */
		onPick: (value: string) => void;
		/** What stands under the rows and their line (a box that goes with the choice, `sale.js` `.q-ikeep`). */
		after?: Snippet;
		/** The window's buttons, under its scroll (`ActionDialog`'s own): a choice made with them, not with a press. */
		footer?: Snippet;
		testId?: string;
	} = $props();
</script>

<!-- 🔴 D-W61-5A (screen 89's «Ιατρείο», D-W53-67; `sw.js` `hrSheet`, `till.js` `srSheet`): a choice over the page — the
     shared `ActionDialog` (a sheet from below under 744, the window from 744), an optional line of what it means, and the
     choices one under the other as framed rows with the chosen one checked, and an optional line under them of what a
     choice would cost (`sale.js` `pmSheet` `.w-php`). A press of another closes it (or leaves that to the caller) and hands
     the choice on. Every word a text node (U-65.6). -->
<ActionDialog bind:open {title} {wrapTitle} {closeLabel} {footer} {testId}>
	{#if lead}
		<p
			data-testid={testId ? `${testId}-lead` : undefined}
			class="mb-3 text-body-md text-muted-foreground"
		>
			{lead}
		</p>
	{/if}
	<RadioRows
		label={label ?? title}
		{value}
		options={[...options]}
		frame="always"
		{disabled}
		onChange={(next) => {
			if (closeOnPick) open = false;
			if (next !== value) onPick(next);
		}}
		testId={testId ? `${testId}-rows` : undefined}
	/>
	{#if note}
		<p
			data-testid={testId ? `${testId}-note` : undefined}
			class="mt-3 text-body-md text-muted-foreground"
		>
			{note}
		</p>
	{/if}
	{#if after}
		<div class="mt-3">{@render after()}</div>
	{/if}
</ActionDialog>
