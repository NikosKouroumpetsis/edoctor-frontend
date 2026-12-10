<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { cn } from '$shared/lib/utils';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { tillSaleQuantityText } from '$modules/till/lib/sale';

	let {
		quantity,
		locale,
		onPress,
		testId = 'till-sale-line',
		size = 'sm',
		floor = false,
		canDecrease = true,
		canIncrease = true,
		unit = null
	}: {
		quantity: number;
		locale: SupportedLocale;
		onPress: (delta: 1 | -1) => void;
		testId?: string;
		size?: 'sm' | 'lg';
		floor?: boolean;
		canDecrease?: boolean;
		canIncrease?: boolean;
		unit?: string | null;
	} = $props();

	const options = $derived({ locale });
	const large = $derived(size === 'lg');
	const decrease = $derived(
		floor || quantity > 1
			? m.payments_sale_lines_fewer({}, options)
			: m.payments_sale_lines_remove({}, options)
	);
	const button = $derived(
		cn(
			'relative inline-flex size-touch shrink-0 items-center justify-center rounded-full text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50',
			!large && '-mx-2 -my-2'
		)
	);
</script>

<span
	role="group"
	aria-label={m.till_sale_quantity({}, options)}
	data-testid={`${testId}-quantity`}
	data-size={size}
	class={cn(
		'inline-flex flex-row items-center rounded-full border border-line-2',
		large ? 'h-control-md' : 'h-control-xs'
	)}
>
	<button
		type="button"
		aria-label={decrease}
		disabled={!canDecrease}
		onclick={() => onPress(-1)}
		data-testid={`${testId}-minus`}
		class={button}
	>
		<Ionicon name="remove" class={large ? 'icon-md' : 'icon-sm'} />
	</button>
	<b
		data-testid={`${testId}-count`}
		class={cn(
			'text-center font-semibold text-foreground tabular-nums',
			large ? 'flex min-w-control-sm flex-col items-center text-body-lg' : 'min-w-5.5 text-body-sm'
		)}
		>{tillSaleQuantityText(quantity, locale)}{#if unit}<small
				data-testid={`${testId}-unit`}
				class="text-label-md font-medium text-muted-foreground">{unit}</small
			>{/if}</b
	>
	<button
		type="button"
		aria-label={m.payments_sale_lines_more({}, options)}
		disabled={!canIncrease}
		onclick={() => onPress(1)}
		data-testid={`${testId}-plus`}
		class={button}
	>
		<Ionicon name="add" class={large ? 'icon-md' : 'icon-sm'} />
	</button>
</span>
