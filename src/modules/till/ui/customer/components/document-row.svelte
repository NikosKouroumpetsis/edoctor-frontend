<script lang="ts">
	import { StatusPill } from '$shared/ui/molecules/status-pill';
	import type { TillCustomerDocumentRow } from '$modules/till/lib/customer';

	let { row, testId }: { row: TillCustomerDocumentRow; testId: string } = $props();
</script>

<!-- 🔴 D-W62-55 · D-W62-5A (`sale.js` `cuCard` `row`; `sw.css` `.w-aprow`, screen 73's rows of appointments): one document —
     «ΤΠΥ-Α 39 · Δευτέρα 2 Νοεμβρίου» 15/600, its amount (or «Πιστωτικό του … · −60,00 €») 13 muted, its state's pill at the
     end; a line under it. NOT a link and no «›»: its page is 6.4's (D-W61-08). Every word of the server a text node. -->
<li data-testid={testId} data-slot="till-customer-document" class="@container border-b border-line">
	<span
		class="flex min-h-row w-full flex-row flex-wrap items-center gap-x-3 gap-y-1.5 py-3 row-wide:flex-nowrap"
	>
		<span class="flex min-w-0 flex-1 flex-col gap-0.5">
			<span data-slot="document-title" class="text-body-md font-semibold text-foreground"
				>{row.title}</span
			>
			<span data-slot="document-amount" class="text-label-lg font-normal text-muted-foreground"
				>{row.subtitle}</span
			>
		</span>
		<StatusPill pill={row.pill} class="self-center" testId={`${testId}-status`} />
	</span>
</li>
