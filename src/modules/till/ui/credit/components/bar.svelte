<script lang="ts">
	import { Button } from '$shared/ui/primitives/button';
	import type { TillCreditPage } from '$modules/till/lib/credit';
	import type { TillCredit } from '../hooks';

	let { credit, page }: { credit: TillCredit; page: TillCreditPage } = $props();
</script>

<!-- 🔴 D-W64-38 (`132-credit/shots/w-mweb.png`, 112's bar): below 744 the amount, «Μετρητά» (or why it is locked) and
     «Έκδοση»; 🔴 D-W64-47 to the card «Στην κάρτα» / «Με IRIS» and «Επιστροφή». -->
<div
	data-testid="till-credit-bar"
	class="fixed inset-x-0 bottom-0 z-40 flex flex-row items-center justify-between gap-4 border-t border-line bg-card px-gutter-sm pt-3 pb-safe-area-3 tablet:hidden"
>
	<p class="grid min-w-0">
		<b data-testid="till-credit-bar-amount" class="text-title-sm text-foreground tabular-nums"
			>{page.total}</b
		>
		<small
			data-testid="till-credit-bar-way"
			class="truncate text-label-lg font-normal text-muted-foreground"
			>{page.barReason ?? page.barWay}</small
		>
	</p>
	<Button
		tone="accent"
		radius="full"
		hover={false}
		label={page.action.short}
		disabled={page.action.disabled}
		loading={credit.busy}
		onclick={() => void credit.press()}
		textClass="text-body-lg"
		data-testid="till-credit-bar-action"
	/>
</div>
