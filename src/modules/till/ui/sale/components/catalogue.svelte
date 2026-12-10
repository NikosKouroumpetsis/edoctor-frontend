<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { PillTabs } from '$shared/ui/molecules/pill-tabs';
	import { SearchField } from '$shared/ui/molecules/search-field';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import type { TillSaleCart } from '$modules/till/api/cart';
	import type { TillItemFacts } from '$modules/till/api/items';
	import { TILL_ITEMS_SEARCH_MAX_LENGTH } from '$modules/till/config';
	import {
		TILL_ITEMS_FILTERS,
		tillItemsEmptyBody,
		tillItemsFilterLabel,
		tillItemsGroups,
		tillItemsNoneText
	} from '$modules/till/lib/items';
	import { tillSaleCatalogueLine } from '$modules/till/lib/sale';
	import { TillItemRow } from '$modules/till/ui/items';
	import type { TillSaleAdd } from '../hooks';
	import Quantity from './quantity.svelte';

	let { add, cart, locale }: { add: TillSaleAdd; cart: TillSaleCart; locale: SupportedLocale } =
		$props();

	const options = $derived({ locale });
	const searchLabel = $derived(m.till_items_search({}, options));
	const filters = $derived(
		TILL_ITEMS_FILTERS.map((value) => ({ value, label: tillItemsFilterLabel(value, locale) }))
	);
	const groups = $derived(add.grouped ? tillItemsGroups(add.shown, locale) : []);
	const WAIT_ROWS = [0, 1, 2];
	const plusClasses =
		'relative -my-2 -mr-2 inline-flex size-touch shrink-0 items-center justify-center rounded-full text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50';
</script>

{#snippet rows(list: readonly TillItemFacts[], testId: string)}
	<ul data-testid={testId} class="mt-2 flex flex-col divide-y divide-line border-y border-line">
		{#each list as item (item.id)}
			{@const words = tillSaleCatalogueLine(item, cart.series, locale)}
			{@const line = add.lineOf(item.id)}
			<TillItemRow
				description={item.description}
				line={words.rest}
				lead={words.lead}
				leadStrong={words.priced}
				testId={`till-sale-add-row-${item.id}`}
			>
				{#snippet action()}
					{#if line}
						<Quantity
							quantity={line.quantity}
							{locale}
							onPress={(delta) => add.step(line.id, delta)}
							testId="till-sale-add-row"
						/>
					{:else}
						<button
							type="button"
							aria-label={m.payments_sale_add_plus({ item: item.description }, options)}
							onclick={() => void add.plus(item)}
							data-testid="till-sale-add-plus"
							class={plusClasses}
						>
							<span
								aria-hidden="true"
								class="flex size-control-xs items-center justify-center rounded-full border border-line-2"
							>
								<Ionicon name="add" class="icon-sm" />
							</span>
						</button>
					{/if}
				{/snippet}
			</TillItemRow>
		{/each}
	</ul>
{/snippet}

{#snippet newItem()}
	<Button
		tone="contrast"
		bordered={false}
		radius="full"
		hover={false}
		label={m.till_item_new({}, options)}
		onclick={() => add.openNew('items')}
		textClass="text-body-md"
		data-testid="till-sale-add-empty-new"
	/>
{/snippet}

<section data-testid="till-sale-add-items" data-view={add.view}>
	{#if add.view === 'failed'}
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => add.retry()}
			testId="till-sale-add-items-error"
		/>
	{:else if add.view === 'loading'}
		<div data-testid="till-sale-add-items-loading" aria-busy="true" class="grid gap-3">
			{#each WAIT_ROWS as wait (wait)}
				<div aria-hidden="true"><Skeleton class="h-row w-full rounded-md" /></div>
			{/each}
		</div>
	{:else if add.view === 'empty'}
		<NoticeCard
			tone="warm"
			title={m.till_items_empty_title({}, options)}
			lines={[tillItemsEmptyBody(add.tillOnly, locale, false)]}
			action={newItem}
			testId="till-sale-add-empty"
		/>
	{:else}
		<SearchField
			shape="pill"
			value={add.typed}
			onChangeText={(next) => add.search(next)}
			onClear={() => add.search('')}
			placeholder={searchLabel}
			aria-label={searchLabel}
			maxlength={TILL_ITEMS_SEARCH_MAX_LENGTH}
			autocomplete="off"
			autocapitalize="none"
			spellcheck={false}
			testId="till-sale-add-search"
			clearTestId="till-sale-add-search-clear"
		/>
		<PillTabs
			variant="solid"
			tabs={filters}
			value={add.filter}
			onChange={(next) => add.pick(next)}
			aria-label={m.till_items_type({}, options)}
			testId="till-sale-add-filters"
			testIdPrefix="till-sale-add-filter"
			class="mt-3"
		/>
		{#if add.shown.length === 0}
			<p
				role="status"
				data-testid="till-sale-add-none"
				class="mt-6 text-body-md text-muted-foreground"
			>
				{tillItemsNoneText(add.typed, locale)}
			</p>
		{:else if add.grouped}
			{#each groups as group (group.id)}
				<h2
					data-testid={`till-sale-add-group-${group.id}`}
					class="mt-6 text-body-lg font-semibold text-foreground"
				>
					{group.title}
					<span class="ms-1 font-normal text-muted-foreground">{group.items.length}</span>
				</h2>
				{@render rows(group.items, `till-sale-add-list-${group.id}`)}
			{/each}
		{:else}
			<div class="mt-4">{@render rows(add.shown, 'till-sale-add-list')}</div>
		{/if}
		<p
			data-testid="till-sale-add-foot"
			class="mt-4 flex flex-row flex-wrap items-center gap-x-1 text-body-sm text-muted-foreground"
		>
			{m.payments_sale_add_missing({}, options)}
			<TextButton
				label={m.till_item_new({}, options)}
				tone="foreground"
				textClass="text-body-sm"
				onclick={() => add.openNew('items')}
				data-testid="till-sale-add-new"
			/>
		</p>
	{/if}
</section>
