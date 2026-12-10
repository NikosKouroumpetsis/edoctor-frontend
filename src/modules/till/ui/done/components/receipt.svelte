<script lang="ts">
	import { QrCode } from '$shared/ui/primitives/qr-code';
	import type {
		TillSaleReceiptFact,
		TillSaleReceiptPartyWords,
		TillSaleReceiptSheet,
		TillSaleReceiptTable
	} from '$modules/till/lib/sale-print';

	let { sheet }: { sheet: TillSaleReceiptSheet } = $props();

	const modern = $derived(sheet.style === 'modern');
	const cell = 'border-b px-2 py-1.5 text-right align-top tabular-nums';
</script>

{#snippet fact(entry: TillSaleReceiptFact)}
	<p><span class="font-semibold">{entry.label}</span> {entry.value}</p>
{/snippet}

{#snippet party(words: TillSaleReceiptPartyWords)}
	<p class="text-body-lg font-semibold">{words.name}</p>
	{#each words.lines as line, index (index)}
		<p>{line}</p>
	{/each}
	{#each words.facts as entry (entry.label)}
		{@render fact(entry)}
	{/each}
{/snippet}

{#snippet table(words: TillSaleReceiptTable, testId: string)}
	{@const described = words.rows.some((row) => row.description !== null)}
	<section data-testid={testId}>
		<h3 class="text-label-lg font-semibold" style:color={sheet.palette.accent}>{words.heading}</h3>
		<table class="mt-2 w-full border-collapse">
			<thead>
				<tr>
					{#each words.columns as column, index (index)}
						<th
							scope="col"
							class="border-b-2 px-2 py-1.5 font-semibold {index === 0 && described
								? 'text-left'
								: 'text-right'}"
							style:border-color={sheet.palette.accent}>{column}</th
						>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each words.rows as row (row.key)}
					<tr>
						{#if row.description !== null}
							<td class="border-b px-2 py-1.5 text-left align-top wrap-anywhere"
								>{row.description}</td
							>
						{/if}
						{#each row.cells as value, index (index)}
							<td class={cell}>{value}</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</section>
{/snippet}

<!-- 🔴 D-W62-E9 (screen 115, the browser's print): ONE receipt as the paper writes it — the template's parts in its order, its
     colours (each a `#rrggbb` the mapper let through, else the server's default), every word a text node (never HTML of the
     server's, U-65.6); A4 wide with the page's margins (`layout.css` `@page`). Drawn for the printer alone by its page. -->
<article
	data-testid="till-sale-receipt"
	data-style={sheet.style}
	class="grid w-full gap-6 p-6 text-body-sm"
	style:color={sheet.palette.text}
	style:background-color={sheet.palette.background}
>
	{#each sheet.parts as part (part)}
		{#if part === 'title'}
			<header
				data-testid="till-sale-receipt-title"
				class={modern ? 'border-b-4 pb-4' : 'border-b-2 pb-3'}
				style:border-color={sheet.palette.accent}
			>
				<h2
					class={modern ? 'text-heading-lg' : 'text-title-sm font-semibold'}
					style:color={sheet.palette.accent}
				>
					{sheet.title.name}
				</h2>
				<p class="mt-1 text-body-lg"><b class="font-bold">{sheet.title.number}</b></p>
				{#if sheet.title.date}
					<p>{sheet.title.date}</p>
				{/if}
			</header>
		{:else if part === 'issuer'}
			<section data-testid="till-sale-receipt-issuer">
				{@render party(sheet.issuer)}
			</section>
		{:else if part === 'customer'}
			<section data-testid="till-sale-receipt-customer" class="grid gap-3">
				{#if sheet.customer}
					<div>
						<h3 class="text-label-lg font-semibold" style:color={sheet.palette.accent}>
							{sheet.customer.heading}
						</h3>
						{@render party(sheet.customer)}
					</div>
				{/if}
				{#if sheet.note}
					<div data-testid="till-sale-receipt-note">
						<h3 class="text-label-lg font-semibold" style:color={sheet.palette.accent}>
							{sheet.note.label}
						</h3>
						<p class="wrap-anywhere whitespace-pre-line">{sheet.note.value}</p>
					</div>
				{/if}
			</section>
		{:else if part === 'lines'}
			{@render table(sheet.lines, 'till-sale-receipt-lines')}
		{:else if part === 'totals'}
			<section data-testid="till-sale-receipt-totals" class="grid gap-4">
				{#if sheet.vat}
					{@render table(sheet.vat, 'till-sale-receipt-vat')}
				{/if}
				<dl class="ml-auto grid w-full max-w-form grid-cols-[1fr_auto] gap-x-6 gap-y-1">
					{#each sheet.totals as row (row.key)}
						<dt>{row.label}</dt>
						<dd class="text-right tabular-nums">{row.value}</dd>
					{/each}
					<dt
						data-testid="till-sale-receipt-payable"
						class="mt-1 border-t-2 pt-1.5 text-body-lg font-semibold"
						style:border-color={sheet.palette.accent}
					>
						{sheet.payable.label}
					</dt>
					<dd
						class="mt-1 border-t-2 pt-1.5 text-right text-body-lg font-bold tabular-nums"
						style:border-color={sheet.palette.accent}
					>
						{sheet.payable.value}
					</dd>
				</dl>
				<div data-testid="till-sale-receipt-payment">{@render fact(sheet.payment)}</div>
			</section>
		{:else if part === 'signing'}
			<section
				data-testid="till-sale-receipt-signing"
				class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-6 border-t pt-4"
				style:border-color={sheet.palette.accent}
			>
				{#if sheet.signing.deferred}
					<div
						data-testid="till-sale-receipt-deferred"
						class="col-span-2 text-center font-semibold"
					>
						{#each sheet.signing.deferred as line, index (index)}
							<p>{line}</p>
						{/each}
					</div>
				{:else}
					<div class="grid gap-1 wrap-anywhere">
						{#each sheet.signing.lines as line, index (index)}
							<p>{line}</p>
						{/each}
					</div>
					{#if sheet.signing.qr}
						<QrCode
							value={sheet.signing.qr}
							label={sheet.signing.qrLabel}
							class="size-qr-code"
							testId="till-sale-receipt-qr"
						/>
					{/if}
				{/if}
			</section>
		{/if}
	{/each}
</article>
