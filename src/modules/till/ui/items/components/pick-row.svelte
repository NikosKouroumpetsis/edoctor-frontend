<script lang="ts">
	import { Ionicon } from '$shared/ui/icons/ionicon';

	let {
		label,
		value,
		readOnly = false,
		onOpen,
		testId
	}: {
		/** What the row chooses («Τύπος», «Αιτία απαλλαγής»). */
		label: string;
		/** What is chosen now, under it («Υπηρεσία», «Δεν έχετε διαλέξει»). */
		value: string;
		/** 🔴 D-W61-8B: shown, never opened — no press, no «›» (`till.css` `.k-ie .p-row[disabled] .go`). */
		readOnly?: boolean;
		onOpen: () => void;
		testId: string;
	} = $props();
</script>

{#snippet words()}
	<span class="flex min-w-0 flex-1 flex-col">
		<span class="text-body-lg text-foreground">{label}</span>
		<span data-slot="till-item-pick-value" class="text-body-sm break-words text-muted-foreground"
			>{value}</span
		>
	</span>
{/snippet}

<!-- 🔴 D-W61-89 (`till.js` `ieBody` `more`, `causeRow`; `till.css` `.p-row`, `.go`; `105-item/shots/m-open.png`, `m-good.png`):
     one row of «Περισσότερα» (and «Αιτία απαλλαγής») — its name (16), what is chosen under it (14, muted), «›» at its end:
     a press opens its list over the page (U-102: a list's choice, never a change in a window). 🔴 D-W61-8B: with an ended
     licence it reads only. No colour under the pointer (U-100); every word a text node (U-65.6). -->
<li data-testid={testId} data-readonly={readOnly || undefined}>
	{#if readOnly}
		<div class="flex min-h-row w-full flex-row items-center gap-3.5 py-2 text-start">
			{@render words()}
		</div>
	{:else}
		<button
			type="button"
			aria-haspopup="dialog"
			onclick={() => onOpen()}
			data-slot="till-item-pick"
			class="flex min-h-row w-full flex-row items-center gap-3.5 py-2 text-start transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
		>
			{@render words()}
			<Ionicon name="chevron-forward" class="icon-md shrink-0 text-muted-foreground" />
		</button>
	{/if}
</li>
