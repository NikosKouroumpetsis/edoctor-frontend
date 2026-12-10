<script lang="ts">
	import { Button } from '$shared/ui/primitives/button';
	import type { TillSalePayView } from '$modules/till/lib/sale-pay';
	import type { TillSalePay } from '../hooks';

	let { pay, view }: { pay: TillSalePay; view: TillSalePayView } = $props();
</script>

<div
	data-testid="till-sale-pay-bar"
	class="fixed inset-x-0 bottom-0 z-40 flex flex-row items-center justify-between gap-4 border-t border-line bg-card px-gutter-sm pt-3 pb-safe-area-3 tablet:hidden"
>
	<p class="grid min-w-0">
		<b data-testid="till-sale-pay-bar-amount" class="text-title-sm text-foreground tabular-nums"
			>{view.amount}</b
		>
		<small
			data-testid="till-sale-pay-bar-count"
			class="truncate text-label-lg font-normal text-muted-foreground"
			>{view.barReason ?? view.who}</small
		>
	</p>
	<Button
		tone="accent"
		radius="full"
		hover={false}
		label={view.action.short}
		disabled={view.action.disabled}
		loading={pay.busy}
		onclick={() => void pay.press()}
		textClass="text-body-lg"
		data-testid="till-sale-pay-bar-action"
	/>
</div>
