<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { Button } from '$shared/ui/primitives/button';
	import { QrCode } from '$shared/ui/primitives/qr-code';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import type {
		TillSaleDonePage,
		TillSaleDoneRow,
		TillSaleDoneRowAction
	} from '$modules/till/lib/sale-done';
	import type { TillSaleDoneLinks, TillSaleDoneView } from '../types';

	let {
		locale,
		view,
		page,
		links,
		printing = false,
		busy = false,
		creating = false,
		onPrint,
		onRetryDelivery,
		onReprint,
		onPrintHere,
		onSendAgain,
		onNewReceipt,
		onRetry
	}: {
		locale: SupportedLocale;
		view: TillSaleDoneView;
		page: TillSaleDonePage | null;
		links: TillSaleDoneLinks;
		/** 🔴 D-W62-E9: the browser's print on its way (its read, its window): «Εκτύπωση» busy, presses refused. */
		printing?: boolean;
		/** A send or an «Ξανά» on its way: «Ξανά» busy, presses refused. */
		busy?: boolean;
		/** «Νέα απόδειξη» on its way. */
		creating?: boolean;
		onPrint?: () => void;
		onRetryDelivery?: () => void;
		/** 🔴 D-W63-65: «Ξανά στη {συσκευή}» — a new print on the device whose print failed. */
		onReprint?: () => void;
		/** 🔴 D-W63-6A: «Εκτύπωση από τον browser» on a device's print that did not come out. */
		onPrintHere?: () => void;
		onSendAgain?: () => void;
		onNewReceipt?: () => void;
		onRetry?: () => void;
	} = $props();

	const options = $derived({ locale });
	// The words a screen reader hears when a row changes by itself (the AADE's, the send's) — never the page's numbers.
	const announced = $derived(page ? page.rows.map((row) => row.title).join(' · ') : '');
</script>

{#snippet rowButton(row: TillSaleDoneRow, action: TillSaleDoneRowAction, first: boolean)}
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
	{/if}
{/snippet}

<!-- The row's buttons under its words (`sale.js` `.q-dbtns`), one under the other: a device's first one stands out
     (D-W63-6A), the others as the 6.2's «Εκτύπωση» / «Ξανά». -->
{#snippet rowButtons(row: TillSaleDoneRow)}
	{#if row.action}
		<div
			data-testid="till-sale-done-row-{row.id}-buttons"
			class="mt-2.5 flex flex-col items-start gap-2"
		>
			{@render rowButton(row, row.action, true)}
			{#if row.alternative}
				{@render rowButton(row, row.alternative, false)}
			{/if}
		</div>
	{/if}
{/snippet}

<!-- Screen 115 «Εκδόθηκε» (D-W62-E4 … E8, `sale.js` `donePage`, `sale.css` `.q-done`): ONE column of 560 in the middle at
     every width, no «‹» and no «×» — the series, the title and its line of time and way, the card of 113 / 114 (the amount,
     the number bold, «{ν} είδη · {πελάτης}», «Δόθηκαν · Ρέστα», the QR once transmitted), the rows «ΑΑΔΕ» and «Στον ασθενή»,
     then «Νέα απόδειξη», «Στείλτε ξανά» (none for a refused receipt) and «Πίσω στο ταμείο» with its frame (U-282). Every
     word a text node; no colour on hover. -->
<main
	data-testid="till-sale-done"
	data-view={view}
	data-rejected={page?.rejected ? 'true' : undefined}
	class="px-gutter-sm pt-5 pb-section tablet:pt-section tablet:pb-section-lg"
>
	<div class="mx-auto w-full max-w-form">
		{#if view === 'failed'}
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => onRetry?.()}
				testId="till-sale-done-error"
			/>
		{:else if view === 'loading' || !page}
			<div data-testid="till-sale-done-loading" aria-busy="true" class="mt-5 grid gap-4">
				<Skeleton class="h-placeholder-xl w-full rounded-lg" />
				<Skeleton class="h-control-md w-1/2 rounded-md" />
			</div>
		{:else}
			<p
				data-testid="till-sale-done-eyebrow"
				class="text-label-lg font-semibold text-muted-foreground"
			>
				{page.eyebrow}
			</p>
			<h1 data-testid="till-sale-done-title" class="mt-1 text-heading-lg text-foreground">
				{page.title}
			</h1>
			{#if page.lead}
				<p data-testid="till-sale-done-lead" class="mt-1 text-body-md text-muted-foreground">
					{page.lead}
				</p>
			{/if}
			<p data-testid="till-sale-done-announce" aria-live="polite" class="sr-only">{announced}</p>

			<section
				data-testid="till-sale-done-card"
				aria-busy={page.moving}
				class="mt-6 overflow-hidden rounded-xl border border-line"
			>
				<div class="grid gap-0.5 px-5 pt-5 pb-4">
					<b
						data-testid="till-sale-done-amount"
						class="text-display-xs font-semibold text-foreground tabular-nums">{page.amount}</b
					>
					<b
						data-testid="till-sale-done-number"
						class="text-body-md font-bold text-foreground tabular-nums">{page.number}</b
					>
					<span data-testid="till-sale-done-summary" class="text-body-sm text-muted-foreground"
						>{page.summary}</span
					>
					{#if page.change}
						<p
							data-testid="till-sale-done-change"
							class="mt-2.5 text-body-md text-muted-foreground"
						>
							<span data-testid="till-sale-done-given">{page.change.given}</span> ·
							<b
								data-testid="till-sale-done-change-amount"
								class="text-body-lg font-semibold text-foreground tabular-nums"
								>{page.change.change}</b
							>
						</p>
					{/if}
				</div>
				{#if page.qr}
					<div
						data-testid="till-sale-done-qr"
						class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 border-t border-line px-5 pt-4 pb-5"
					>
						<QrCode
							value={page.qr}
							label={m.payments_sale_done_qr_label({}, options)}
							class="size-qr-code"
							testId="till-sale-done-qr-code"
						/>
						<div>
							<p class="text-body-md font-semibold text-foreground">
								{m.payments_sale_done_qr_title({}, options)}
							</p>
							<p class="mt-0.5 text-body-sm text-muted-foreground">
								{m.payments_sale_done_qr_body({}, options)}
							</p>
						</div>
					</div>
				{/if}
			</section>

			<!-- `sale.css:284-290` `.q-drows`: the key on the left (one column for both rows), the title, a
			     muted line, a button. -->
			<ul
				data-testid="till-sale-done-rows"
				class="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 border-b border-line text-body-md"
			>
				{#each page.rows as row (row.id)}
					<li
						data-testid="till-sale-done-row-{row.id}"
						class="col-span-2 grid grid-cols-subgrid border-t border-line py-3"
					>
						<span class="text-muted-foreground">{row.label}</span>
						<div class="min-w-0">
							<b
								data-testid="till-sale-done-row-{row.id}-title"
								class="block font-medium wrap-anywhere text-foreground">{row.title}</b
							>
							{#if row.line}
								<small
									data-testid="till-sale-done-row-{row.id}-line"
									class="mt-0.5 block text-body-sm text-muted-foreground">{row.line}</small
								>
							{/if}
							{@render rowButtons(row)}
						</div>
					</li>
				{/each}
			</ul>

			<div data-testid="till-sale-done-actions" class="mt-6 grid grid-cols-1 gap-3">
				<Button
					label={m.payments_sale_run_back_to_till({}, options)}
					tone="outline"
					radius="full"
					hover={false}
					textClass="text-body-lg"
					href={links.till}
					data-testid="till-sale-done-to-till"
					class="w-full"
				/>
				<Button
					label={m.till_setup_new_receipt({}, options)}
					tone="contrast"
					radius="full"
					hover={false}
					textClass="text-body-lg"
					loading={creating}
					onclick={() => onNewReceipt?.()}
					data-testid="till-sale-done-new"
					class="w-full"
				/>
				{#if page.sendAgain}
					<Button
						label={m.payments_sale_done_again({}, options)}
						tone="outline"
						radius="full"
						hover={false}
						textClass="text-body-lg"
						onclick={() => onSendAgain?.()}
						data-testid="till-sale-done-again"
						class="w-full"
					/>
				{/if}
			</div>
		{/if}
	</div>
</main>
