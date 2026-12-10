<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import { tillSaleCancelBody } from '$modules/till/lib/sale';
	import type { TillSale } from '../hooks';

	let { sale, locale }: { sale: TillSale; locale: SupportedLocale } = $props();

	const options = $derived({ locale });
	const lines = $derived(sale.cart?.lines.length ?? 0);
</script>

<ActionDialog
	bind:open={() => sale.asking, (next) => !next && sale.closeCancel()}
	title={m.payments_sale_cancel_title({}, options)}
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => sale.closeCancel()}
	testId="till-sale-cancel-dialog"
>
	<p data-testid="till-sale-cancel-body" class="text-body-md text-muted-foreground">
		{tillSaleCancelBody(lines, locale)}
	</p>
	{#snippet footer()}
		<div class="flex w-full flex-col gap-3">
			<Button
				tone="contrast"
				bordered={false}
				hover={false}
				label={m.payments_sale_cancel_action({}, options)}
				loading={sale.cancelling}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => void sale.cancel()}
				data-testid="till-sale-cancel-confirm"
			/>
			<Button
				tone="outline"
				hover={false}
				label={m.payments_sale_cancel_back({}, options)}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => sale.closeCancel()}
				data-testid="till-sale-cancel-back"
			/>
		</div>
	{/snippet}
</ActionDialog>
