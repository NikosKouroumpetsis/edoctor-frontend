<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { Button } from '$shared/ui/primitives/button';
	import type { TillSaleDoneRow, TillSaleDoneRowAction } from '$modules/till/lib/sale-done';

	let {
		locale,
		row,
		printing = false,
		busy = false,
		onPrint,
		onRetryDelivery,
		onReprint,
		onPrintHere,
		fixHref = null,
		onOpenFix
	}: {
		locale: SupportedLocale;
		row: TillSaleDoneRow;
		/** 🔴 D-W62-E9: the browser's print on its way: «Εκτύπωση» busy, presses refused. */
		printing?: boolean;
		/** A send or an «Ξανά» on its way: «Ξανά» busy, presses refused. */
		busy?: boolean;
		onPrint?: () => void;
		onRetryDelivery?: () => void;
		/** 🔴 D-W63-65: «Ξανά στη {συσκευή}» — a new print on the device whose print failed. */
		onReprint?: () => void;
		/** 🔴 D-W63-6A: «Εκτύπωση από τον browser» on a device's print that did not come out. */
		onPrintHere?: () => void;
		/** 🔴 w64-w5b (D-W64-5A): 134 of a refused receipt (the screen's address), and its press (one step on). */
		fixHref?: string | null;
		onOpenFix?: (event: MouseEvent) => void;
	} = $props();

	const options = $derived({ locale });
</script>

{#snippet rowButton(action: TillSaleDoneRowAction, first: boolean)}
	{#if action === 'print'}
		<Button
			label={m.payments_sale_pay_delivery_print({}, options)}
			tone="outline"
			hover={false}
			radius="lg"
			loading={printing}
			onclick={() => onPrint?.()}
			data-testid="till-sale-done-print"
		/>
	{:else if action === 'again'}
		<Button
			label={m.payments_sale_done_patient_again({}, options)}
			tone="outline"
			hover={false}
			radius="lg"
			loading={busy}
			onclick={() => onRetryDelivery?.()}
			data-testid="till-sale-done-retry"
		/>
	{:else if action === 'device'}
		<Button
			label={m.payments_sale_done_patient_device_again({ device: row.device ?? '' }, options)}
			tone={first ? 'contrast' : 'outline'}
			hover={false}
			radius="lg"
			loading={busy}
			onclick={() => onReprint?.()}
			data-testid="till-sale-done-print-device"
		/>
	{:else if action === 'browser'}
		<Button
			label={m.payments_sale_done_patient_browser({}, options)}
			tone={first ? 'contrast' : 'outline'}
			hover={false}
			radius="lg"
			loading={printing}
			onclick={() => onPrintHere?.()}
			data-testid="till-sale-done-print-browser"
		/>
	{:else if action === 'fix' && fixHref}
		<!-- 🔴 w64-w5b (D-W64-5A, `sale.js:519` `fix`): «Διόρθωση» ⇒ 134 of the refused receipt. -->
		<Button
			label={m.till_document_fix_open({}, options)}
			tone="outline"
			hover={false}
			radius="lg"
			href={fixHref}
			onclick={(event: MouseEvent) => onOpenFix?.(event)}
			data-testid="till-sale-done-fix"
		/>
	{/if}
{/snippet}

<!-- The row's buttons under its words (`sale.js` `.q-dbtns`), one under the other: a device's first one stands out
     (D-W63-6A), the others as the 6.2's «Εκτύπωση» / «Ξανά». 115's and, 🔴 D-W64-3B, 131's right after 132. -->
{#if row.action}
	<div
		data-testid="till-sale-done-row-{row.id}-buttons"
		class="mt-2.5 flex flex-col items-start gap-2"
	>
		{@render rowButton(row.action, true)}
		{#if row.alternative}
			{@render rowButton(row.alternative, false)}
		{/if}
	</div>
{/if}
