<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { PillTabs } from '$shared/ui/molecules/pill-tabs';
	import { SearchField } from '$shared/ui/molecules/search-field';
	import { TILL_ITEMS_SEARCH_MAX_LENGTH } from '$modules/till/config';
	import {
		TILL_ITEMS_FILTERS,
		tillItemLine,
		tillItemPriceText,
		tillItemsFilterLabel,
		tillItemsGroups,
		tillItemsNoneText
	} from '$modules/till/lib/items';
	import type { TillItemFacts } from '$modules/till/api/items';
	import type { TillItems } from '../hooks';
	import Archived from './archived.svelte';
	import Row from './row.svelte';

	let {
		locale,
		items,
		readOnly,
		tillOnly,
		itemHref
	}: {
		locale: SupportedLocale;
		items: TillItems;
		readOnly: boolean;
		tillOnly: boolean;
		/** 🔴 D-W61-88: the page of an item (screen 105), already resolved by the screen. */
		itemHref: (itemId: string) => string;
	} = $props();

	const options = $derived({ locale });
	const searchLabel = $derived(m.till_items_search({}, options));
	const filters = $derived(
		TILL_ITEMS_FILTERS.map((value) => ({ value, label: tillItemsFilterLabel(value, locale) }))
	);
	const groups = $derived(items.grouped ? tillItemsGroups(items.shown, locale) : []);
</script>

{#snippet rows(list: readonly TillItemFacts[], testId: string)}
	<ul data-testid={testId} class="mt-2 flex flex-col">
		{#each list as item (item.id)}
			<Row
				description={item.description}
				line={tillItemLine(item, tillOnly, locale)}
				price={tillItemPriceText(item, locale)}
				priced={item.totalInCents > 0}
				href={itemHref(item.id)}
				testId={`till-items-row-${item.id}`}
			/>
		{/each}
	</ul>
{/snippet}

<!-- 🔴 Wave 6.1 · screen 104, the doctor's items (D-W61-79 · D-W61-7B; `till.js` `itBody`, `itRows`, `till.css` `.k-it`,
     `.k-isearch`, `.k-ipills`, `.k-icnt`, `.k-inone`; `104-items/shots/m-list.png`, `m-search.png`, `m-none.png`, `m-goods.png`,
     `w-1440*.png`): «Αναζήτηση είδους» (it filters as it is typed, neither accents nor case told apart), «Όλα · Υπηρεσίες ·
     Αγαθά» (the solid pills of screen 66), in «Όλα» with nothing typed two groups with their counts, else one list; nothing
     shown — «Κανένα είδος για «…».» or «Δεν έχετε είδη αυτού του τύπου.»; «Αρχειοθετημένα (ν)» closed under them; the
     closing line. 🔴 D-W61-88: every row opens its item (screen 105), with an ended licence too (to read it); «Από τις
     υπηρεσίες μου» comes with screen 106. -->
<SearchField
	shape="pill"
	value={items.typed}
	onChangeText={(typed) => items.search(typed)}
	onClear={() => items.search('')}
	placeholder={searchLabel}
	aria-label={searchLabel}
	maxlength={TILL_ITEMS_SEARCH_MAX_LENGTH}
	autocomplete="off"
	autocapitalize="none"
	spellcheck={false}
	testId="till-items-search"
	clearTestId="till-items-search-clear"
	class="mt-4"
/>
<PillTabs
	variant="solid"
	tabs={filters}
	value={items.filter}
	onChange={(value) => items.pick(value)}
	aria-label={m.till_items_type({}, options)}
	testId="till-items-filters"
	testIdPrefix="till-items-filter"
	class="mt-3"
/>

{#if items.shown.length === 0}
	<p role="status" data-testid="till-items-none" class="mt-6 text-body-md text-muted-foreground">
		{tillItemsNoneText(items.typed, locale)}
	</p>
{:else if items.grouped}
	{#each groups as group (group.id)}
		<h3
			data-testid={`till-items-group-${group.id}`}
			class="mt-6 mb-1 text-body-lg font-semibold text-foreground"
		>
			{group.title}
			<span data-slot="till-items-count" class="ms-1 font-normal text-muted-foreground"
				>{group.items.length}</span
			>
		</h3>
		{@render rows(group.items, `till-items-list-${group.id}`)}
	{/each}
{:else}
	<div class="mt-4">{@render rows(items.shown, 'till-items-list')}</div>
{/if}

<Archived {locale} {items} {readOnly} />

<p
	data-testid="till-items-foot"
	class="mt-4 border-t border-line pt-4 text-body-sm text-muted-foreground"
>
	{m.till_items_foot({}, options)}
</p>
