<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { CheckRows } from '$shared/ui/molecules/check-rows';
	import { TextField } from '$shared/ui/molecules/text-field';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import { ChoiceDialog } from '$shared/ui/templates/choice-picker';
	import type { TillSaleCart } from '$modules/till/api/cart';
	import { TILL_SALE_AMOUNT_LENGTH } from '$modules/till/config';
	import {
		tillSaleAmountChoices,
		tillSaleAmountTyped,
		tillSaleGoodsAsk,
		tillSalePriceBody
	} from '$modules/till/lib/sale';
	import type { TillSaleAdd } from '../hooks';

	let {
		add,
		cart,
		locale,
		seriesHref
	}: { add: TillSaleAdd; cart: TillSaleCart; locale: SupportedLocale; seriesHref: string } =
		$props();

	const options = $derived({ locale });
	const sheet = $derived(add.sheet);
	const price = $derived(sheet?.kind === 'price' ? sheet : null);
	const goods = $derived(sheet?.kind === 'goods' ? sheet : null);
	const ask = $derived(
		goods && cart.series ? tillSaleGoodsAsk(cart.series, goods.pick.description, locale) : null
	);
	const KEEP = 'keep';
	const close = () => add.closeSheet();

	/** The price field keeps only what the rules take (a letter typed or pasted leaves nothing behind). */
	function keepTyped(event: Event & { currentTarget: HTMLInputElement }) {
		const kept = tillSaleAmountTyped(event.currentTarget.value, locale);
		if (kept !== event.currentTarget.value) event.currentTarget.value = kept;
	}
</script>

{#snippet buttons(go: string, onGo: () => void, testId: string, href: string | null)}
	<div class="flex w-full flex-col gap-3">
		<Button
			tone="contrast"
			bordered={false}
			hover={false}
			label={go}
			href={href ?? undefined}
			loading={add.busy || add.saving}
			onclick={href ? undefined : onGo}
			textClass="text-body-lg"
			class="w-full"
			data-testid={testId}
		/>
		<Button
			tone="outline"
			hover={false}
			label={m.doctor_photos_cancel({}, options)}
			textClass="text-body-lg"
			class="w-full"
			onclick={close}
			data-testid="till-sale-add-sheet-cancel"
		/>
	</div>
{/snippet}

{#snippet priceButtons()}
	{@render buttons(
		m.booking_summary_add({}, options),
		() => void add.confirmPrice(),
		'till-sale-add-price-go',
		null
	)}
{/snippet}

{#snippet goodsButtons()}
	{#if ask?.ready}
		{@render buttons(
			m.payments_sale_add_goods_confirm({}, options),
			() => void add.confirmGoods(),
			'till-sale-add-goods-go',
			null
		)}
	{:else}
		{@render buttons(
			m.payments_sale_add_goods_documents({}, options),
			() => {},
			'till-sale-add-goods-series',
			seriesHref
		)}
	{/if}
{/snippet}

{#snippet itemButtons()}
	{@render buttons(
		m.payments_sale_add_item_select({}, options),
		() => void add.confirmAmountItem(),
		'till-sale-add-amount-item-go',
		null
	)}
{/snippet}

{#snippet keepBox()}
	<CheckRows
		label={m.payments_sale_add_item_keep({}, options)}
		values={add.keep ? [KEEP] : []}
		options={[
			{
				value: KEEP,
				label: m.payments_sale_add_item_keep({}, options),
				detail: m.payments_sale_add_item_keep_line({}, options)
			}
		]}
		onToggle={() => add.toggleKeep()}
		testId="till-sale-add-amount-item-keep"
	/>
{/snippet}

<ActionDialog
	bind:open={() => price !== null, (next) => !next && close()}
	title={price?.pick.description ?? ''}
	wrapTitle
	closeLabel={m.booking_close({}, options)}
	onDismiss={close}
	footer={priceButtons}
	testId="till-sale-add-price"
>
	{#if price}
		<p data-testid="till-sale-add-price-body" class="text-body-md text-muted-foreground">
			{tillSalePriceBody(price.pick.vatRate, locale)}
		</p>
		<div class="mt-4">
			<TextField
				label={m.till_item_price({}, options)}
				size="lg"
				inputmode="decimal"
				autocomplete="off"
				maxlength={TILL_SALE_AMOUNT_LENGTH}
				error={add.priceInvalid ? m.payments_sale_add_price_error({}, options) : undefined}
				bind:value={() => add.priceTyped, (next: string) => add.typePrice(next)}
				oninput={keepTyped}
				data-testid="till-sale-add-price-field"
			/>
		</div>
	{/if}
</ActionDialog>

<ActionDialog
	bind:open={() => goods !== null, (next) => !next && close()}
	title={ask?.title ?? ''}
	wrapTitle
	closeLabel={m.booking_close({}, options)}
	onDismiss={close}
	footer={goodsButtons}
	testId="till-sale-add-goods"
>
	{#if ask}
		<p data-testid="till-sale-add-goods-body" class="text-body-md text-muted-foreground">
			{ask.body}
		</p>
	{/if}
</ActionDialog>

<ChoiceDialog
	bind:open={() => sheet?.kind === 'amount-item', (next) => !next && close()}
	title={m.payments_sale_add_item_title({}, options)}
	wrapTitle
	lead={m.payments_sale_add_item_body({}, options)}
	label={m.payments_sale_add_item_group({}, options)}
	value={add.dialogPick}
	options={tillSaleAmountChoices(add.items, add.savedId, locale)}
	closeLabel={m.booking_close({}, options)}
	closeOnPick={false}
	disabled={add.saving}
	onPick={(next) => add.pickAmountItem(next)}
	after={keepBox}
	footer={itemButtons}
	testId="till-sale-add-amount-item-dialog"
/>
