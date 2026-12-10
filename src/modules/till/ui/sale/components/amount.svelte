<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { AmountField } from '$shared/ui/molecules/amount-field';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { NumericKeypad } from '$shared/ui/molecules/numeric-keypad';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TILL_SALE_AMOUNT_LENGTH } from '$modules/till/config';
	import { tillItemsEmptyBody } from '$modules/till/lib/items';
	import {
		tillSaleAmountItemLine,
		tillSaleAmountRules,
		tillSaleAmountShown
	} from '$modules/till/lib/sale';
	import type { TillSaleAdd } from '../hooks';

	let { add, locale }: { add: TillSaleAdd; locale: SupportedLocale } = $props();

	const options = $derived({ locale });
	const rules = $derived(tillSaleAmountRules(locale));
	const error = $derived(add.amountInvalid ? m.payments_sale_add_amount_error({}, options) : null);
	const item = $derived(add.amountItem);
</script>

{#snippet newItem()}
	<Button
		tone="contrast"
		bordered={false}
		radius="full"
		hover={false}
		label={m.till_item_new({}, options)}
		onclick={() => add.openNew('amount')}
		textClass="text-body-md"
		data-testid="till-sale-add-empty-new"
	/>
{/snippet}

<section data-testid="till-sale-add-amount-page" data-view={add.amountView}>
	{#if add.amountView === 'failed'}
		<InlineNotice
			variant="danger"
			message={m.doctor_dashboard_load_error({}, options)}
			actionLabel={m.doctor_dashboard_retry({}, options)}
			onAction={() => add.retry()}
			testId="till-sale-add-amount-error-load"
		/>
	{:else if add.amountView === 'loading'}
		<div data-testid="till-sale-add-amount-loading" aria-busy="true" class="grid gap-3">
			<Skeleton class="h-control-xl w-full rounded-lg" />
			<Skeleton class="h-row w-full rounded-md" />
		</div>
	{:else if add.amountView === 'empty' || !item}
		<NoticeCard
			tone="warm"
			title={m.till_items_empty_title({}, options)}
			lines={[tillItemsEmptyBody(add.tillOnly, locale, false)]}
			action={newItem}
			testId="till-sale-add-empty"
		/>
	{:else}
		<p
			aria-live="polite"
			data-testid="till-sale-add-amount-shown"
			data-invalid={error ? '' : undefined}
			class={[
				'mt-2 text-center text-display-xl wrap-anywhere tabular-nums tablet:hidden',
				error ? 'text-danger-text' : 'text-foreground'
			]}
		>
			{tillSaleAmountShown(add.amountTyped, locale)}
		</p>
		{#if error}
			<p
				role="alert"
				data-testid="till-sale-add-amount-error"
				class="mt-1 text-center text-label-lg font-medium text-danger-text tablet:hidden"
			>
				{error}
			</p>
		{/if}
		<div class="hidden tablet:block">
			<AmountField
				size="lg"
				label={m.payments_sale_add_amount_label({}, options)}
				symbol=""
				value={add.amountTyped}
				onInput={(next) => add.typeAmount(next)}
				{error}
				maxLength={TILL_SALE_AMOUNT_LENGTH}
				testId="till-sale-add-amount-field"
			/>
		</div>

		<section
			data-testid="till-sale-add-amount-item"
			data-item={item.id}
			class="mt-5 flex flex-row items-start justify-between gap-3 rounded-md border border-line-2 px-4 py-4 tablet:rounded-lg tablet:px-5"
		>
			<div class="min-w-0 flex-1">
				<p class="text-body-sm font-semibold text-foreground">
					{m.payments_sale_add_amount_writes({}, options)}
				</p>
				<p class="mt-1 text-body-md wrap-anywhere text-foreground">{item.description}</p>
				<p
					data-testid="till-sale-add-amount-item-line"
					class="mt-1 text-label-lg font-normal text-muted-foreground"
				>
					{tillSaleAmountItemLine(item, add.amountIsDefault, locale)}
				</p>
			</div>
			<button
				type="button"
				aria-haspopup="dialog"
				onclick={() => add.openAmountItem()}
				data-testid="till-sale-add-amount-change"
				class="group -my-2 inline-flex min-h-touch min-w-touch shrink-0 items-center justify-end outline-none"
			>
				<span
					class="inline-flex h-control-xs items-center rounded-sm bg-chip px-3 text-label-md font-medium whitespace-nowrap text-foreground group-focus-visible:ring-3 group-focus-visible:ring-ring/50"
					>{m.booking_summary_change({}, options)}</span
				>
			</button>
		</section>

		<div
			data-testid="till-sale-add-keypad-dock"
			class="sticky bottom-page-bar z-30 -mx-gutter-sm mt-5 bg-card px-gutter-sm pt-3 pb-3 tablet:hidden"
		>
			<NumericKeypad
				value={add.amountTyped}
				onChange={(next) => add.setAmount(next)}
				separator={rules.separator}
				maxDigits={rules.maxDigits}
				maxDecimals={rules.maxDecimals}
				deleteLabel={m.payments_sale_add_amount_delete({}, options)}
				aria-label={m.payments_sale_add_amount_keypad({}, options)}
				testId="till-sale-add-keypad"
			/>
		</div>
		<div class="mt-5 hidden tablet:block">
			<Button
				tone="accent"
				radius="full"
				hover={false}
				label={m.payments_sale_add_title({}, options)}
				loading={add.busy}
				onclick={() => void add.submitAmount()}
				textClass="text-body-lg"
				data-testid="till-sale-add-amount-submit"
			/>
		</div>
	{/if}
</section>
