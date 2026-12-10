<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import type { TillSaleCart } from '$modules/till/api/cart';
	import { tillAmountText } from '$modules/till/lib/items';
	import { tillSaleReceiptRows, tillSaleSeriesLine } from '$modules/till/lib/sale';

	let {
		cart,
		locale,
		doneHref
	}: { cart: TillSaleCart; locale: SupportedLocale; doneHref: string } = $props();

	const options = $derived({ locale });
	const rows = $derived(tillSaleReceiptRows(cart.lines, locale));
	const seriesLine = $derived(tillSaleSeriesLine(cart.series, locale));
</script>

<section
	data-testid="till-sale-add-receipt"
	class="rounded-xl border border-line p-6 shadow-overlay"
>
	<h2 class="text-title-sm text-foreground">{m.payments_sale_add_receipt({}, options)}</h2>
	{#if seriesLine}
		<p class="mt-0.5 text-label-lg font-normal text-muted-foreground">{seriesLine}</p>
	{/if}
	{#if rows.length === 0}
		<p data-testid="till-sale-add-receipt-empty" class="mt-2 text-body-md text-muted-foreground">
			{m.payments_sale_add_receipt_empty({}, options)}
		</p>
	{:else}
		<ul class="mt-3 grid gap-2">
			{#each rows as row (row.id)}
				<li
					data-testid="till-sale-add-receipt-line"
					class="grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-body-sm"
				>
					<span data-slot="till-sale-add-receipt-words" class="wrap-anywhere text-foreground"
						>{#if row.times}{row.description}
							<small class="text-muted-foreground">{row.times}</small
							>{:else}{row.description}{/if}</span
					>
					<b class="font-medium text-foreground tabular-nums">{row.amount}</b>
				</li>
			{/each}
		</ul>
	{/if}
	<p
		data-testid="till-sale-add-receipt-payable"
		class="mt-3 grid grid-cols-[1fr_auto] items-baseline gap-3 border-t border-line pt-3"
	>
		<span class="text-body-lg font-semibold text-foreground"
			>{m.payments_sale_total_payable({}, options)}</span
		>
		<b class="text-heading-sm text-foreground tabular-nums"
			>{tillAmountText(cart.totals.totalInCents, locale)}</b
		>
	</p>
	<Button
		tone="accent"
		radius="full"
		hover={false}
		label={m.till_pay_methods_sort_done({}, options)}
		href={doneHref}
		textClass="text-body-lg"
		class="mt-5 w-full"
		data-testid="till-sale-add-done"
	/>
</section>
