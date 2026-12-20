<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import type { TillFixRow } from '$modules/till/lib/fix';

	let {
		locale,
		rows,
		disabled = false,
		onChoose
	}: {
		locale: SupportedLocale;
		rows: readonly TillFixRow[];
		/** A write on its way: every row refused (one press at a time). */
		disabled?: boolean;
		onChoose: (id: string) => void;
	} = $props();

	const options = $derived({ locale });
</script>

<!-- 🔴 D-W64-51 (`docs.js` `fxBody` `row`, `.p-rows.w-pfrows .k-irow`, 124's rows; `134-fix/shots/m-card.png`): «Τι θέλετε να
     κάνετε» — each correction the server takes now a row: its words 16, «Προτείνεται» beside the first when the server
     suggests it, its line 14 muted, «›» at its end; the whole row its press. No colour under the pointer (U-100). -->
<ul data-testid="till-fix-rows" class="mt-1">
	{#each rows as row (row.id)}
		<li>
			<button
				type="button"
				{disabled}
				data-testid="till-fix-row-{row.id}"
				data-suggested={row.suggested || undefined}
				onclick={() => onChoose(row.id)}
				class="flex min-h-row w-full flex-row items-center gap-3.5 py-2.5 text-start transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70 disabled:cursor-default"
			>
				<span class="flex min-w-0 flex-1 flex-col">
					<span class="flex flex-row flex-wrap items-center gap-2 text-body-lg text-foreground">
						<span data-slot="till-fix-row-title">{row.title}</span>
						{#if row.suggested}
							<span
								data-testid="till-fix-suggested"
								class="rounded-full bg-chip px-2.5 py-0.5 text-label-md font-semibold text-foreground"
								>{m.till_fix_suggested({}, options)}</span
							>
						{/if}
					</span>
					<span data-slot="till-fix-row-line" class="text-body-sm break-words text-muted-foreground"
						>{row.line}</span
					>
				</span>
				<Ionicon name="chevron-forward" class="icon-md shrink-0 text-muted-foreground" />
			</button>
		</li>
	{/each}
</ul>
