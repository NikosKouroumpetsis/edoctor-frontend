<script lang="ts">
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import type { TillReceiptFacts } from '$modules/till/api/documents';
	import { tillHomeCustomer, tillHomeReceiptLine, tillHomeWhen } from '$modules/till/lib/home';
	import { tillAmountText } from '$modules/till/lib/items';

	let {
		receipts,
		day,
		locale
	}: { receipts: readonly TillReceiptFacts[]; day: string; locale: SupportedLocale } = $props();
</script>

<!-- 🔴 D-W61-B6 · D-W61-B9 (`till.js` `rows`, `till.css` `.k-rows`): «Τελευταίες αποδείξεις» — rows between lines, each its
     time (its date on another day, U-245.7), the customer or «Ιδιώτης», its number and way under it, its amount at the right.
     On the web a receipt is not pressed (the document is 6.4's) and «Όλα τα παραστατικά» is not here. Every word a text
     node (U-65.6). -->
<ul class="mt-3 border-t border-line">
	{#each receipts as receipt (receipt.id)}
		<li
			data-testid="till-home-receipt"
			data-id={receipt.id}
			class="flex min-h-row flex-row items-center gap-3 border-b border-line py-2.5"
		>
			<span
				data-slot="till-home-receipt-when"
				class="w-control-lg shrink-0 text-body-sm text-muted-foreground tabular-nums"
				>{tillHomeWhen(receipt.issuedAt, day, locale)}</span
			>
			<span class="flex min-w-0 flex-1 flex-col gap-0.5">
				<span class="text-body-md font-medium text-foreground"
					>{tillHomeCustomer(receipt.customer, locale)}</span
				>
				<span class="text-label-lg font-normal text-muted-foreground"
					>{tillHomeReceiptLine(receipt, locale)}</span
				>
			</span>
			<span
				class="shrink-0 text-body-md font-semibold whitespace-nowrap text-foreground tabular-nums"
				>{tillAmountText(receipt.totalInCents, locale)}</span
			>
		</li>
	{/each}
</ul>
