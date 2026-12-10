<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import type { TillSaleCart } from '$modules/till/api/cart';
	import { tillAmountText } from '$modules/till/lib/items';
	import { tillSaleVatRows } from '$modules/till/lib/sale';
	import { tillSaleTaxRows } from '$modules/till/lib/sale-taxes';

	let {
		cart,
		locale,
		payHref,
		reason
	}: {
		cart: TillSaleCart;
		locale: SupportedLocale;
		payHref: string | null;
		reason: string | null;
	} = $props();

	const options = $derived({ locale });
	const vatRows = $derived(tillSaleVatRows(cart, locale));
	const taxRows = $derived(tillSaleTaxRows(cart, locale));
	const row = 'grid grid-cols-[1fr_auto] gap-3 text-body-md';
	const payClass = 'mt-5 hidden w-full tablet:inline-flex';
</script>

<section
	data-testid="till-sale-total"
	class="tablet:rounded-xl tablet:border tablet:border-line tablet:p-6 tablet:shadow-overlay"
>
	<h2 class="text-title-sm text-foreground">{m.till_sale_total({}, options)}</h2>
	<ul class="mt-3 grid gap-2">
		<li data-testid="till-sale-total-net" class={row}>
			<span class="text-muted-foreground">{m.payments_sale_total_net({}, options)}</span>
			<b class="font-medium text-foreground tabular-nums"
				>{tillAmountText(cart.totals.netInCents, locale)}</b
			>
		</li>
		{#each vatRows as vat (vat.key)}
			<li data-testid="till-sale-total-vat" class={row}>
				<span class="text-muted-foreground">{vat.label}</span>
				<b class="font-medium text-foreground tabular-nums">{vat.amount}</b>
			</li>
		{/each}
		{#each taxRows as tax (tax.key)}
			<li data-testid="till-sale-total-tax" class={row}>
				<span class="text-muted-foreground">{tax.label}</span>
				<b class="font-medium text-foreground tabular-nums">{tax.amount}</b>
			</li>
		{/each}
	</ul>
	<p
		data-testid="till-sale-total-payable"
		class="mt-3 grid grid-cols-[1fr_auto] items-baseline gap-3 border-t border-line pt-3"
	>
		<span class="text-body-lg font-semibold text-foreground"
			>{m.payments_sale_total_payable({}, options)}</span
		>
		<b class="text-heading-sm text-foreground tabular-nums"
			>{tillAmountText(cart.totals.totalInCents, locale)}</b
		>
	</p>
	{#if payHref}
		<Button
			tone="accent"
			radius="full"
			hover={false}
			label={m.payments_payment_title({}, options)}
			href={payHref}
			textClass="text-body-lg"
			class={payClass}
			data-testid="till-sale-total-pay"
		/>
	{:else}
		<Button
			tone="accent"
			radius="full"
			hover={false}
			label={m.payments_payment_title({}, options)}
			disabled
			textClass="text-body-lg"
			class={payClass}
			data-testid="till-sale-total-pay"
		/>
	{/if}
	{#if reason}
		<p
			data-testid="till-sale-total-why"
			class="mt-2 hidden text-label-lg font-normal text-muted-foreground tablet:block"
		>
			{reason}
		</p>
	{/if}
</section>
