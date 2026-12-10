<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import type { TillSaleLine } from '$modules/till/api/cart';
	import { tillAmountText } from '$modules/till/lib/items';
	import { isTillSaleLineOver, tillSaleLineName, tillSaleLineText } from '$modules/till/lib/sale';
	import PlusIcon from '~icons/lucide/plus';
	import Quantity from './quantity.svelte';

	let {
		lines,
		locale,
		addHref,
		amountHref,
		lineHref,
		onPress
	}: {
		lines: readonly TillSaleLine[];
		locale: SupportedLocale;
		addHref: string;
		amountHref: string;
		lineHref: (lineNumber: number) => string;
		onPress: (lineId: string, delta: 1 | -1) => void;
	} = $props();

	const options = $derived({ locale });
	const empty = $derived(lines.length === 0);
</script>

{#snippet plus()}
	<PlusIcon class="icon-sm" />
{/snippet}

<section data-testid="till-sale-items" class="mt-6">
	<h2 class="text-title-sm text-foreground">
		{m.payments_sale_lines_title({}, options)}
		{#if lines.length > 0}
			<span data-testid="till-sale-items-count" class="ml-1 font-normal text-muted-foreground"
				>{lines.length}</span
			>
		{/if}
	</h2>
	{#if lines.length === 0}
		<p data-testid="till-sale-items-none" class="mt-2 text-body-md text-muted-foreground">
			{m.payments_sale_lines_empty({}, options)}
		</p>
	{:else}
		<ul class="mt-3 border-t border-line">
			{#each lines as line (line.id)}
				{@const over = isTillSaleLineOver(line)}
				<li
					data-testid="till-sale-line"
					data-line={line.number}
					data-over={over || undefined}
					class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b border-line py-3.5"
				>
					<!-- eslint-disable svelte/no-navigation-without-resolve -->
					<a
						href={lineHref(line.number)}
						aria-label={tillSaleLineName(line, locale)}
						data-testid="till-sale-line-open"
						class="row-span-2 grid min-h-touch w-full content-center gap-0.5 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:opacity-70"
					>
						<span class="text-body-lg font-medium wrap-anywhere text-foreground"
							>{line.description}</span
						>
						<span
							data-testid="till-sale-line-text"
							class="text-label-lg font-normal text-muted-foreground tabular-nums"
							>{tillSaleLineText(line, locale)}</span
						>
						{#if over}
							<span data-testid="till-sale-line-over" class="text-label-lg text-danger-text"
								>{m.payments_sale_lines_over({}, options)}</span
							>
						{/if}
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
					<span
						data-testid="till-sale-line-amount"
						class={[
							'justify-self-end text-body-lg font-semibold whitespace-nowrap tabular-nums',
							over ? 'text-danger-text' : 'text-foreground'
						]}>{tillAmountText(line.totalInCents, locale)}</span
					>
					<div class="col-start-2 justify-self-end">
						<Quantity
							quantity={line.quantity}
							{locale}
							onPress={(delta) => onPress(line.id, delta)}
						/>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
	<div data-testid="till-sale-adds" class="mt-4 flex flex-row flex-wrap gap-x-2.5 gap-y-3">
		<Button
			tone={empty ? 'contrast' : 'outline'}
			bordered={!empty}
			radius="full"
			hover={false}
			leading={plus}
			label={m.payments_sale_lines_add_item({}, options)}
			href={addHref}
			textClass="text-body-md"
			data-testid="till-sale-add-item"
		/>
		<Button
			tone="outline"
			radius="full"
			hover={false}
			label={m.payments_sale_lines_amount({}, options)}
			href={amountHref}
			textClass="text-body-md"
			data-testid="till-sale-add-amount"
		/>
	</div>
</section>
