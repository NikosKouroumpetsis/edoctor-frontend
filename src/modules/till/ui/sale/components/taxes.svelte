<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { RadioRows } from '$shared/ui/molecules/radio-rows';
	import type { TillSaleSeriesSheet } from '../hooks';

	let { sheet, locale }: { sheet: TillSaleSeriesSheet; locale: SupportedLocale } = $props();

	const options = $derived({ locale });
</script>

{#if sheet.cards.length > 0}
	<section data-testid="till-sale-taxes" class="mt-6">
		<h2 class="text-title-sm text-foreground">{m.till_series_taxes({}, options)}</h2>
		<div class="mt-3 rounded-md border border-line-2 px-4 tablet:rounded-lg tablet:px-5">
			{#each sheet.cards as card, index (card.key)}
				<div
					data-testid={`till-sale-tax-${card.kind}`}
					data-answer={card.answer ?? undefined}
					class={index > 0 ? 'border-t border-line' : undefined}
				>
					<div class={card.asks ? 'border-b border-line py-4' : 'py-4'}>
						<p
							data-testid={`till-sale-tax-${card.kind}-title`}
							class="text-body-sm font-semibold text-foreground"
						>
							{card.title}
						</p>
						{#if card.value}
							<p
								data-testid={`till-sale-tax-${card.kind}-value`}
								class="mt-1 text-body-md text-foreground tabular-nums"
							>
								{card.value}
							</p>
						{/if}
						<p
							data-testid={`till-sale-tax-${card.kind}-line`}
							class="mt-1 text-label-lg font-normal text-muted-foreground"
						>
							{card.line}
						</p>
						{#if card.required}
							<p
								data-testid={`till-sale-tax-${card.kind}-required`}
								class="mt-1 text-label-lg font-medium text-danger-text"
							>
								{m.payments_sale_taxes_required({}, options)}
							</p>
						{/if}
					</div>
					{#if card.asks}
						<div class="pb-1">
							<RadioRows
								label={card.title}
								value={card.answer}
								options={[
									{ value: 'yes', label: card.yes },
									{ value: 'no', label: m.common_no({}, options) }
								]}
								onChange={(next) => sheet.answer(card.key, next === 'yes' ? 'yes' : 'no')}
								frame="none"
								testId={`till-sale-tax-${card.kind}-answer`}
							/>
						</div>
					{/if}
				</div>
			{/each}
		</div>
	</section>
{/if}
