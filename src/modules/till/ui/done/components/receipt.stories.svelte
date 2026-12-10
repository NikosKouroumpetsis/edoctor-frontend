<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { tillSaleReceiptSheet } from '$modules/till/lib/sale-print';
	import { PRINT_SAMPLES, type PrintSample } from '$modules/till/lib/sale-print/print.sample';
	import Receipt from './receipt.svelte';

	/** One sample receipt as the browser prints it — synthetic facts, a QR link of `example.test`. */
	const sheetOf = (sample: PrintSample, locale: 'el' | 'en' = 'el') =>
		tillSaleReceiptSheet(PRINT_SAMPLES[sample], locale);

	// 🔴 D-W62-E9 (card w62-w14p): the receipt the browser prints, drawn on the screen here (no `window.print()`): a retail
	// receipt, one with VAT paid by card (its «ProviderSignature» / «TransactionId», D-W62-EJ), an invoice to a business with
	// a withholding (the seeded `modern` template), a deferred one.
	const { Story } = defineMeta({
		title: 'Till/115 Receipt Print',
		component: Receipt,
		parameters: { layout: 'fullscreen' },
		args: { sheet: sheetOf('retail') }
	});
</script>

<Story name="Retail" exportName="Retail" args={{ sheet: sheetOf('retail') }} />

<Story name="With VAT" exportName="WithVat" args={{ sheet: sheetOf('vat') }} />

<Story
	name="Invoice Withholding"
	exportName="InvoiceWithholding"
	args={{ sheet: sheetOf('invoice') }}
/>

<Story name="Deferred" exportName="Deferred" args={{ sheet: sheetOf('deferred') }} />

<Story
	name="Invoice English"
	exportName="InvoiceEnglish"
	args={{ sheet: sheetOf('invoice', 'en') }}
/>
