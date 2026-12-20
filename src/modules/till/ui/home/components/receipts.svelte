<script lang="ts">
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import type { TillReceiptFacts } from '$modules/till/api/documents';
	import { tillHomeCustomer, tillHomeReceiptLine, tillHomeWhen } from '$modules/till/lib/home';
	import { tillAmountText } from '$modules/till/lib/items';

	let {
		receipts,
		day,
		locale,
		documentHref
	}: {
		receipts: readonly TillReceiptFacts[];
		day: string;
		locale: SupportedLocale;
		/** 🔴 D-W64-2E: a receipt's document page (screen 131), already resolved by the screen. */
		documentHref: (documentId: string) => string;
	} = $props();

	// 🔴 D-W64-2E: a receipt opens its document one step on, so its «‹» comes back (a new tab keeps the link).
	const steps = useHistorySteps('tillDocument');
	function open(documentId: string, event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.open(documentHref(documentId), 1);
	}
</script>

<!-- 🔴 D-W61-B6 · D-W61-B9 (`till.js` `rows`, `till.css` `.k-rows`): «Τελευταίες αποδείξεις» — rows between lines, each its
     time (its date on another day, U-245.7), the customer or «Ιδιώτης», its number and way under it, its amount at the right.
     Rewritten by D-W64-2E (card w64-w2, screen 131): a receipt is ONE press now, a link to its document's page; «Όλα τα
     παραστατικά» under them is the page's (D-W64-1D). 🔴 D-W64-11: the customer is the server's `customer` (the business,
     else the patient). Every word a text node (U-65.6). -->
<ul class="mt-3 border-t border-line">
	{#each receipts as receipt (receipt.id)}
		<li data-testid="till-home-receipt" data-id={receipt.id} class="border-b border-line">
			<!-- The screen's address, already resolved (a module knows no route). -->
			<!-- eslint-disable svelte/no-navigation-without-resolve -->
			<a
				href={documentHref(receipt.id)}
				data-slot="till-home-receipt-link"
				class="group flex min-h-row w-full flex-row items-center gap-3 py-2.5 outline-none"
				onclick={(event) => open(receipt.id, event)}
			>
				<span
					data-slot="till-home-receipt-when"
					class="w-control-lg shrink-0 text-body-sm text-muted-foreground tabular-nums"
					>{tillHomeWhen(receipt.issuedAt, day, locale)}</span
				>
				<span
					class="flex min-w-0 flex-1 flex-col gap-0.5 rounded-xs group-focus-visible:ring-3 group-focus-visible:ring-ring/50"
				>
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
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</li>
	{/each}
</ul>
