<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { useId } from '$shared/lib/headless';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { tillCustomerArchivedLine } from '$modules/till/lib/customers';
	import type { TillCustomers } from '../hooks';
	import Row from './row.svelte';

	let {
		locale,
		customers,
		readOnly,
		selectedId = null,
		cardOf,
		onOpen
	}: {
		locale: SupportedLocale;
		customers: TillCustomers;
		readOnly: boolean;
		/** The business open beside the list (from 1128). */
		selectedId?: string | null;
		/** 🔴 D-W62-5H: an archived business's card opens too (read only, «Επαναφορά»). */
		cardOf: (traderId: string) => string;
		onOpen: (href: string, event: MouseEvent) => void;
	} = $props();

	const options = $derived({ locale });
	const listId = useId(undefined, 'till-customers-archived');
</script>

<!-- 🔴 D-W62-42 · D-W62-48 (`sale.js` `custsBody` `arch`, `till.css` `.k-rarch`, `.k-rold`; `118-customers/shots/m-arch.png`;
     104's «Αρχειοθετημένα» way, D-W61-79): «Αρχειοθετημένοι (ν)» closed under the list, underlined, its «⌄» turning as it
     opens (opening reads them again); each one muted, «ΑΦΜ •••••{4} · πόλη · δεν προτείνεται πια στα τιμολόγια · τελευταίο
     {ημερομηνία}», «Επαναφορά» at its end — never with an ended licence of the till (U-245.7). -->
{#if customers.archivedTotal > 0}
	<div class="mt-5">
		<button
			type="button"
			aria-expanded={customers.archivedOpen}
			aria-controls={listId}
			onclick={() => customers.toggleArchived()}
			data-testid="till-customers-archived"
			class="inline-flex min-h-touch min-w-touch flex-row items-center gap-1.5 text-body-md font-semibold text-foreground underline underline-offset-3 transition-opacity duration-standard ease-standard outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
		>
			{m.till_setup_businesses_archived({ count: customers.archivedTotal }, options)}
			<Ionicon
				name="chevron-down"
				class={[
					'icon-md shrink-0 transition-transform duration-standard ease-standard',
					customers.archivedOpen && 'rotate-180'
				]}
			/>
		</button>
	</div>
	{#if customers.archivedOpen}
		<ul id={listId} data-testid="till-customers-archived-list" class="mt-2 flex flex-col">
			{#each customers.archived as entry (entry.id)}
				{#snippet restore()}
					{#if !readOnly}
						<!-- D-W62-42: underlined, no window — it destroys nothing. -->
						<TextButton
							label={m.till_series_restore({}, options)}
							tone="foreground"
							underline
							textClass="text-body-sm underline-offset-3"
							disabled={customers.restoring !== null}
							onclick={() => void customers.restore(entry.id, entry.name)}
							data-testid={`till-customers-restore-${entry.id}`}
							class="shrink-0"
						/>
					{/if}
				{/snippet}
				{@const href = cardOf(entry.id)}
				<Row
					name={entry.name}
					lines={[tillCustomerArchivedLine(entry, customers.now, locale)]}
					archived
					{href}
					selected={selectedId === entry.id}
					onOpen={(event) => onOpen(href, event)}
					action={restore}
					testId={`till-customers-archived-${entry.id}`}
				/>
			{/each}
		</ul>
	{/if}
{/if}
