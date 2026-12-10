<script lang="ts">
	let {
		name,
		rows,
		foot,
		testId
	}: {
		/** The business's name as the registry writes it. */
		name: string | null;
		/** Each detail: its name and the registry's value (`ΑΦΜ •••••{4}` first). */
		rows: readonly { id: string; label: string; value: string }[];
		/** «Από το μητρώο της ΑΑΔΕ, σήμερα 12:40.» (none without an hour). */
		foot: string | null;
		testId: string;
	} = $props();
</script>

<!-- 🔴 D-W62-52 · D-W62-5C (`sale.js` `cuNew` `found`, `cuSheet` `check`; `sale.css` `.q-card.q-found`, `.q-flist`;
     `119-customer/shots/w-newfound-1440.png`, `m-check.png`): what the registry found, framed — the name 16/600, each
     detail on its line (its name muted, the value 14/600), the hour of the answer under them. Every word of the server a
     text node (U-65.6). -->
<section
	data-testid={testId}
	class="flex flex-col rounded-lg border border-line-2 px-4 pt-4 pb-3 tablet:px-4"
>
	{#if name}
		<p data-slot="registry-name" class="text-body-lg font-semibold break-words text-foreground">
			{name}
		</p>
	{/if}
	<ul class="mt-2 flex flex-col">
		{#each rows as row (row.id)}
			<li
				data-row={row.id}
				class="flex flex-row gap-4 border-t border-line py-2.5 text-body-sm first:border-t-0 tablet:first:border-t"
			>
				<span class="w-1/3 shrink-0 text-muted-foreground">{row.label}</span>
				<b class="min-w-0 flex-1 font-semibold break-words text-foreground">{row.value}</b>
			</li>
		{/each}
	</ul>
	{#if foot}
		<p data-slot="registry-foot" class="mt-2 text-label-lg font-normal text-muted-foreground">
			{foot}
		</p>
	{/if}
</section>
