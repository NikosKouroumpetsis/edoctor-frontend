<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import type { TillSaleCart } from '$modules/till/api/cart';
	import { tillAmountText } from '$modules/till/lib/items';
	import {
		tillSaleAmountShown,
		tillSaleCountText,
		tillSaleItemCount
	} from '$modules/till/lib/sale';
	import type { TillSaleAdd } from '../hooks';
	import type { TillSaleAddTab } from '../types';

	let {
		add,
		cart,
		locale,
		tab,
		doneHref
	}: {
		add: TillSaleAdd;
		cart: TillSaleCart;
		locale: SupportedLocale;
		tab: TillSaleAddTab;
		doneHref: string;
	} = $props();

	const options = $derived({ locale });
	const amount = $derived(tab === 'amount' && add.amountView === 'ready' && add.amountItem);
</script>

<div
	data-testid="till-sale-add-bar"
	data-tab={tab}
	class="fixed inset-x-0 bottom-0 z-40 flex flex-row items-center justify-between gap-4 border-t border-line bg-card px-gutter-sm pt-3 pb-safe-area-3 tablet:hidden"
>
	<p class="grid min-w-0">
		<b data-testid="till-sale-add-bar-amount" class="text-title-sm text-foreground tabular-nums"
			>{amount
				? tillSaleAmountShown(add.amountTyped, locale)
				: tillAmountText(cart.totals.totalInCents, locale)}</b
		>
		<small
			data-testid="till-sale-add-bar-count"
			class="truncate text-label-lg font-normal text-muted-foreground"
			>{amount && add.amountItem
				? add.amountItem.description
				: tillSaleCountText(tillSaleItemCount(cart.lines), locale)}</small
		>
	</p>
	{#if amount}
		<Button
			tone="accent"
			radius="full"
			hover={false}
			label={m.booking_summary_add({}, options)}
			loading={add.busy}
			onclick={() => void add.submitAmount()}
			textClass="text-body-lg"
			data-testid="till-sale-add-bar-submit"
		/>
	{:else}
		<Button
			tone="accent"
			radius="full"
			hover={false}
			label={m.till_pay_methods_sort_done({}, options)}
			href={doneHref}
			textClass="text-body-lg"
			data-testid="till-sale-add-bar-done"
		/>
	{/if}
</div>
