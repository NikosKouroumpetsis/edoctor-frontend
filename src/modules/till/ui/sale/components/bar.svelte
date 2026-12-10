<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import type { TillSaleCart } from '$modules/till/api/cart';
	import { tillAmountText } from '$modules/till/lib/items';
	import { tillSaleCountText, tillSaleItemCount } from '$modules/till/lib/sale';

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
</script>

<div
	data-testid="till-sale-bar"
	class="fixed inset-x-0 bottom-0 z-40 flex flex-row items-center justify-between gap-4 border-t border-line bg-card px-gutter-sm pt-3 pb-safe-area-3 tablet:hidden"
>
	<p class="grid min-w-0">
		<b data-testid="till-sale-bar-amount" class="text-title-sm text-foreground tabular-nums"
			>{tillAmountText(cart.totals.totalInCents, locale)}</b
		>
		<small
			data-testid="till-sale-bar-count"
			class="truncate text-label-lg font-normal text-muted-foreground"
			>{reason ?? tillSaleCountText(tillSaleItemCount(cart.lines), locale)}</small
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
			data-testid="till-sale-bar-pay"
		/>
	{:else}
		<Button
			tone="accent"
			radius="full"
			hover={false}
			label={m.payments_payment_title({}, options)}
			disabled
			textClass="text-body-lg"
			data-testid="till-sale-bar-pay"
		/>
	{/if}
</div>
