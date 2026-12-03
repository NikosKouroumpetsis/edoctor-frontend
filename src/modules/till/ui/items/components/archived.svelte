<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { tillArchivedItemLine } from '$modules/till/lib/items';
	import type { TillItems } from '../hooks';
	import Row from './row.svelte';

	let {
		locale,
		items,
		readOnly
	}: {
		locale: SupportedLocale;
		items: TillItems;
		readOnly: boolean;
	} = $props();

	const options = $derived({ locale });
	const listId = useId(undefined, 'till-items-archived');
	const archived = $derived(items.archived);
</script>

<!-- 🔴 D-W61-79 (`till.js` `.k-rarch`, `.k-rold`; `104-items/shots/m-arch.png`, `w-dark-1440.png`): «Αρχειοθετημένα (ν)»
     closed under the items, underlined, its «⌄» turning as it opens (opening reads them again); each one muted,
     «Δεν μπαίνει πια σε απόδειξη · {ΦΠΑ} · {τιμή}», «Επαναφορά» at its end — 🔴 D-W61-7C never with an ended licence. -->
{#if archived.length > 0}
	<div class="mt-5">
		<button
			type="button"
			aria-expanded={items.archivedOpen}
			aria-controls={listId}
			onclick={() => items.toggleArchived()}
			data-testid="till-items-archived"
			class="inline-flex min-h-touch min-w-touch flex-row items-center gap-1.5 text-body-md font-semibold text-foreground underline underline-offset-3 transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
		>
			{m.till_items_archived({ count: archived.length }, options)}
			<Ionicon
				name="chevron-down"
				class={[
					'icon-md shrink-0 transition-transform duration-standard ease-standard',
					items.archivedOpen && 'rotate-180'
				]}
			/>
		</button>
	</div>
	{#if items.archivedOpen}
		<ul id={listId} data-testid="till-items-archived-list" class="mt-2 flex flex-col">
			{#each archived as entry (entry.id)}
				{#snippet restore()}
					{#if !readOnly}
						<!-- D-W61-79: underlined, no window — it destroys nothing. -->
						<TextButton
							label={m.till_series_restore({}, options)}
							tone="foreground"
							underline
							textClass="text-body-sm underline-offset-3"
							disabled={items.restoring !== null}
							onclick={() => void items.restore(entry.id, entry.description)}
							data-testid={`till-items-restore-${entry.id}`}
							class="shrink-0"
						/>
					{/if}
				{/snippet}
				<Row
					description={entry.description}
					line={tillArchivedItemLine(entry, locale)}
					archived
					action={restore}
					testId={`till-items-archived-${entry.id}`}
				/>
			{/each}
		</ul>
	{/if}
{/if}
