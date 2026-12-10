<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import { Button } from '$shared/ui/primitives/button';
	import { ActionDialog } from '$shared/ui/templates/action-dialog';
	import { tillHomeOpenFacts } from '$modules/till/lib/home';
	import type { TillNewReceiptAskProps } from '../types';

	let { receipt, locale }: TillNewReceiptAskProps = $props();

	const options = $derived({ locale });
	const question = $derived(receipt.question);
</script>

<!-- 🔴 D-W62-ED (`sale.js` `askSheet`): «Υπάρχει ανοιχτή απόδειξη» — a sheet below 744, a window from 744 (the till's
     `ActionDialog`, as 107's «Ακύρωση απόδειξης»): what the open receipt holds and that it is not paid yet, «Συνέχεια
     αυτής» (dark) and «Ακύρωση και νέα απόδειξη» (outlined: the window itself is the confirmation, U-255). Words only. -->
<ActionDialog
	bind:open={() => question !== null, (next) => !next && receipt.close()}
	title={m.payments_sale_open_ask_title({}, options)}
	closeLabel={m.booking_close({}, options)}
	onDismiss={() => receipt.close()}
	testId="till-new-receipt-ask"
>
	{#if question}
		<p data-testid="till-new-receipt-ask-body" class="text-body-md text-muted-foreground">
			{tillHomeOpenFacts(question, locale)}. {m.payments_sale_open_ask_body({}, options)}
		</p>
	{/if}
	{#snippet footer()}
		<div class="flex w-full flex-col gap-3">
			<Button
				tone="contrast"
				bordered={false}
				hover={false}
				label={m.payments_sale_open_ask_keep({}, options)}
				textClass="text-body-lg"
				class="w-full"
				disabled={receipt.replacing}
				onclick={() => receipt.keep()}
				data-testid="till-new-receipt-ask-keep"
			/>
			<Button
				tone="outline"
				hover={false}
				label={m.payments_sale_open_ask_replace({}, options)}
				loading={receipt.replacing}
				textClass="text-body-lg"
				class="w-full"
				onclick={() => void receipt.replace()}
				data-testid="till-new-receipt-ask-replace"
			/>
		</div>
	{/snippet}
</ActionDialog>
