<script lang="ts">
	import { QrCode } from '$shared/ui/primitives/qr-code';
	import type {
		TillSaleReceiptFact,
		TillSaleReceiptPartyWords,
		TillSaleReceiptTable
	} from '$modules/till/lib/sale-print';
	import type { TillReceiptProps } from '../types';

	let { sheet }: TillReceiptProps = $props();

	const modern = $derived(sheet.style === 'modern');
	// 🔴 D-W63-4D: «Μοντέρνα»'s band runs over the paper's room to its edges — at the top when the title leads.
	const topBand = $derived(modern && sheet.parts[0] === 'title');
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

<!-- 🔴 D-W63-40: the office's logo — the paper's ONE picture, the `data:` image of its colour rendition, never a link; in
     «Κλασική» at the top on the right (in the title's row), in «Μοντέρνα» under the band on the left (D-W63-4B). -->
{#snippet logo()}
	{#if sheet.logo}
		<img
			data-testid="till-sale-receipt-logo"
			data-place={modern ? 'left' : 'right'}
			src={sheet.logo.dataUri}
			alt=""
			width={sheet.logo.width}
			height={sheet.logo.height}
			class={[
				'h-auto max-h-receipt-logo w-auto max-w-1/3 shrink-0 object-contain',
				modern && 'self-start'
			]}
		/>
	{/if}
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
     server's, U-65.6); A4 wide with the page's margins (`layout.css` `@page`). Drawn for the printer alone by its page. 🔴
     D-W63-40 · D-W63-41 (wave 6.3, screen 127): the office's logo at the top on the right («Κλασική»; under the band on the
     left in «Μοντέρνα», D-W63-4B) — its ONE picture, a `data:` image the mapper let through — and its message at the end (at the foot of 127's page, which fills the A4 sheet); the same
     paper is 127's A4 preview. 🔴 D-W63-4D: on the screen the paper is the whole sheet (its edge to its words
     `receipt-a4-edge`, the page margin and its own 24); the printer keeps the sheet's 48 (`[data-print-sheet]`, its page
     without a margin, D-W63-6A) and the 24. -->
<article
	data-testid="till-sale-receipt"
	data-style={sheet.style}
	class="flex w-full flex-1 flex-col gap-6 p-receipt-a4-edge text-body-sm print:p-6"
	style:color={sheet.palette.text}
	style:background-color={sheet.palette.background}
>
	{#each sheet.parts as part (part)}
		{#if part === 'title'}
			<!-- 🔴 D-W63-4D (`127-look/shots/w-1440-modern.png`, the server's A4 `a4-modern-logo-message.png`): «Κλασική» the
			     title in the template's colour over its line; «Μοντέρνα» a band in that colour across the paper, at its top,
			     the title, the number and the date white on it — printed in its colour (`print-color-adjust: exact`). -->
			<header
				data-testid="till-sale-receipt-title"
				class={[
					'flex flex-row items-start justify-between gap-6',
					modern
						? [
								'-mx-receipt-a4-edge px-receipt-a4-edge pb-6 text-media-scrim [-webkit-print-color-adjust:exact] [print-color-adjust:exact] print:-mx-6 print:px-6',
								topBand ? '-mt-receipt-a4-edge pt-receipt-a4-edge print:-mt-6 print:pt-6' : 'pt-6'
							]
						: 'border-b-2 pb-3'
				]}
				data-band={modern ? '' : undefined}
				style:border-color={modern ? undefined : sheet.palette.accent}
				style:background-color={modern ? sheet.palette.accent : undefined}
			>
				<div class="min-w-0">
					<h2
						class={modern ? 'text-heading-lg' : 'text-title-sm font-semibold'}
						style:color={modern ? undefined : sheet.palette.accent}
					>
						{sheet.title.name}
					</h2>
					<p class="mt-1 text-body-lg"><b class="font-bold">{sheet.title.number}</b></p>
					{#if sheet.title.date}
						<p>{sheet.title.date}</p>
					{/if}
				</div>
				{#if !modern}
					{@render logo()}
				{/if}
			</header>
			{#if modern}
				<!-- 🔴 D-W63-4B: in «Μοντέρνα» under the band, on the LEFT, above the issuer (the server's PNG / PDF, 127's page). -->
				{@render logo()}
			{/if}
			{#if sheet.copy}
				<!-- 🔴 D-W63-64 · D-W63-6S: a reprint's «Αντίγραφο · {ώρα}» under the title, bold in the template's colour — where
				     the server's A4 PDF writes it. -->
				<p
					data-testid="till-sale-receipt-copy"
					class="text-body-lg font-bold"
					style:color={sheet.palette.accent}
				>
					{sheet.copy}
				</p>
			{/if}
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
	{#if sheet.message}
		<!-- 🔴 D-W63-40: the office's message at the end, in the template's colour; its line breaks kept, a text node. -->
		<p
			data-testid="till-sale-receipt-message"
			class="mt-auto text-center font-semibold wrap-anywhere whitespace-pre-line"
			style:color={sheet.palette.accent}
		>
			{sheet.message}
		</p>
	{/if}
</article>
