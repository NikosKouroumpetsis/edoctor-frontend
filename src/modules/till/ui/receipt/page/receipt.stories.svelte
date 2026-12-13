<script module lang="ts">
	import { defineMeta } from '@storybook/addon-svelte-csf';
	import { tillSaleReceiptSheet } from '$modules/till/lib/sale-print';
	import { PRINT_SAMPLES, type PrintSample } from '$modules/till/lib/sale-print/print.sample';
	import Receipt from './index.svelte';

	/** One sample receipt as the browser prints it — synthetic facts, a QR link of `example.test`. */
	const sheetOf = (sample: PrintSample, locale: 'el' | 'en' = 'el') =>
		tillSaleReceiptSheet(PRINT_SAMPLES[sample], locale);

	// 🔴 D-W62-E9 (card w62-w14p): the receipt the browser prints, drawn on the screen here (no `window.print()`): a retail
	// receipt, one with VAT paid by card (its «ProviderSignature» / «TransactionId», D-W62-EJ), an invoice to a business with
	// a withholding (the seeded `modern` template), a deferred one. 🔴 D-W63-40 (card w63-w4, screen 127): the retail one
	// with the office's logo (a synthetic picture) and message, in «Κλασική» and in «Μοντέρνα» (D-W63-4D: its band in the
	// template's colour across the paper's top, the title white on it, the logo under it on the left — D-W63-4B).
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

<Story
	name="With Logo And Message"
	exportName="WithLogoAndMessage"
	args={{ sheet: sheetOf('branded') }}
/>

<Story
	name="With Logo And Message Modern"
	exportName="WithLogoAndMessageModern"
	args={{ sheet: sheetOf('brandedModern') }}
/>
