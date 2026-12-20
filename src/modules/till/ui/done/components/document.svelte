<script lang="ts">
	import { m } from '$paraglide/messages.js';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { Button } from '$shared/ui/primitives/button';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { QrCode } from '$shared/ui/primitives/qr-code';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { cn } from '$shared/lib/utils';
	import type {
		TillDocumentButton,
		TillDocumentLink,
		TillDocumentPage
	} from '$modules/till/lib/document';
	import type { TillDocumentBack, TillDocumentLinks, TillSaleDoneView } from '../types';
	import RowButtons from './row-buttons.svelte';

	let {
		locale,
		view,
		page,
		links,
		back = null,
		printing = false,
		downloading = false,
		busy = false,
		onSendAgain,
		onPrint,
		onDownload,
		onOpenCredit,
		onOpenFix,
		onRetryDelivery,
		onReprint,
		onPrintHere,
		onRetry
	}: {
		locale: SupportedLocale;
		view: TillSaleDoneView;
		page: TillDocumentPage | null;
		links: TillDocumentLinks;
		/** «‹» below 1128 (none beside the list). */
		back?: TillDocumentBack | null;
		printing?: boolean;
		downloading?: boolean;
		/** 🔴 D-W64-3B: a send or an «Ξανά» of 115's row on its way. */
		busy?: boolean;
		onSendAgain?: () => void;
		onPrint?: () => void;
		onDownload?: () => void;
		/** 🔴 D-W64-38: «Έκδοση πιστωτικού» pressed — the page opens 132 one step on. */
		onOpenCredit?: (event: MouseEvent) => void;
		/** 🔴 D-W64-5A: «Διόρθωση» pressed — the page opens 134 one step on. */
		onOpenFix?: (event: MouseEvent) => void;
		/** 🔴 D-W64-3B: 115's «Ξανά» (a send that failed), «Ξανά στη {συσκευή}», «Εκτύπωση από τον browser». */
		onRetryDelivery?: () => void;
		onReprint?: () => void;
		onPrintHere?: () => void;
		onRetry?: () => void;
	} = $props();

	const options = $derived({ locale });

	/**
	 * 🔴 D-W64-2H · D-W64-K1: a link of the page as the screen resolved it — none when the screen gives none (the patient's
	 * card and the appointment for the till's licence alone).
	 */
	function hrefOf(link: TillDocumentLink): string | null {
		switch (link.to) {
			case 'payment':
				return links.payment(link.cartId, link.attemptId);
			case 'refund':
				return links.refund(link.documentId, link.attemptId);
			case 'document':
				return links.document(link.documentId);
			case 'customer':
				return links.customer(link.traderId);
			case 'patient':
				return links.patient ? links.patient(link.patient) : null;
			case 'appointment':
				return links.appointment ? links.appointment(link.appointmentId) : null;
			case 'credit':
				return links.credit(link.documentId) || null;
			case 'fix':
				return links.fix(link.documentId) || null;
		}
	}

	// 🔴 D-W64-23 · D-W64-34: the note's tone — warm for what must be fixed, the band for how it stands, green for a credit
	// note just issued (as the «Αποθηκεύτηκε» notes).
	const TONES = { warn: 'warm', plain: 'neutral', done: 'done' } as const;

	const LABELS: Record<TillDocumentButton, () => string> = {
		'send-again': () => m.payments_sale_done_again({}, options),
		print: () => m.payments_sale_pay_delivery_print({}, options),
		'download-pdf': () => m.till_document_pdf({}, options)
	};
	const PRESS: Record<TillDocumentButton, () => void> = {
		'send-again': () => onSendAgain?.(),
		print: () => onPrint?.(),
		'download-pdf': () => onDownload?.()
	};
</script>

{#snippet go(
	label: string,
	link: TillDocumentLink,
	kind: 'note' | 'row',
	testId: string,
	strong = false
)}
	{@const href = hrefOf(link)}
	{#if href}
		{#if kind === 'note' && strong}
			<!-- 🔴 D-W64-5A (`docs.js` `notes` `rej`, `a-btn dark q-dbtn`): «Διόρθωση» — the strong way on, 134 one step on. -->
			<Button
				{label}
				{href}
				tone="contrast"
				bordered={false}
				radius="full"
				hover={false}
				onclick={(event: MouseEvent) => onOpenFix?.(event)}
				data-testid={testId}
			/>
		{:else if kind === 'note'}
			<Button {label} {href} tone="outline" radius="full" hover={false} data-testid={testId} />
		{:else}
			<!-- The screen's address, already resolved (a module knows no route). -->
			<!-- eslint-disable svelte/no-navigation-without-resolve -->
			<a
				{href}
				data-testid={testId}
				class="mt-1.5 inline-flex min-h-touch min-w-touch items-center rounded-xs text-body-sm font-semibold text-foreground underline underline-offset-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
				>{label}</a
			>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		{/if}
	{/if}
{/snippet}

<!-- 🔴 Wave 6.4 · screen 131 «Το παραστατικό» (D-W64-21 … 2L; `review/wave6/docs.js` `docBody`, `docs.css` `.z-d*`;
     `131-doc/shots/w-1440-full.png`, `w-768.png`, `w-mweb.png`): 115's page for any document, later — «‹» below 1128, the
     kind, the number, when; ONE note when something is not done (its one way on); 115's card (the amount, struck when not
     issued; the way; «{ν} είδη · {πελάτης}»; «Δόθηκαν · Ρέστα»; the QR once transmitted); the rows (each send of «Στον
     ασθενή» with its time; «Πιστωτικό της»; the customer; «Ραντεβού»; «Εκδόθηκε»); «Τι γράφει» with its sums;
     «Ιστορικό»; the server's buttons (D-W64-22: «Διόρθωση» comes with 134, D-W64-2F); 🔴 D-W64-38 «Έκδοση πιστωτικού»
     last and quiet (132); an ended licence's sentence. One column of 560; every word a text node (U-65.6), no colour on
     hover. -->
<main
	data-testid="till-document"
	data-view={view}
	data-note={page?.note?.id}
	class="px-gutter-sm pt-5 pb-section tablet:pt-section tablet:pb-section-lg laptop:px-0 laptop:pt-0"
>
	<div class="mx-auto w-full max-w-form">
		{#if back}
			<!-- The screen's address, already resolved; the press goes back one step when it came from the list. -->
			<IconButton
				icon="chevron-back"
				appearance="tint"
				surface="soft"
				size="sm"
				iconSize="md"
				aria-label={m.doctor_appointment_back({}, options)}
				href={back.href}
				onclick={(event: MouseEvent) => back?.onPress(event)}
				data-testid="till-document-back"
				class="mb-2 laptop:hidden"
			/>
		{/if}
		{#if view === 'failed'}
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => onRetry?.()}
				testId="till-document-error"
			/>
		{:else if view === 'loading' || !page}
			<div data-testid="till-document-loading" aria-busy="true" class="mt-5 grid gap-4">
				<Skeleton class="h-placeholder-xl w-full rounded-lg" />
				<Skeleton class="h-control-md w-1/2 rounded-md" />
			</div>
		{:else}
			<p
				data-testid="till-document-eyebrow"
				class="text-label-lg font-semibold text-muted-foreground"
			>
				{page.eyebrow}
			</p>
			<h1
				data-testid="till-document-title"
				class="mt-1 text-heading-lg text-foreground tabular-nums"
			>
				{page.title}
			</h1>
			{#if page.lead}
				<p data-testid="till-document-lead" class="mt-1 text-body-md text-muted-foreground">
					{page.lead}
				</p>
			{/if}

			{#if page.note}
				{@const note = page.note}
				{#snippet noteAction()}
					{#if note.action}
						{@render go(
							note.action.label,
							note.action.link,
							'note',
							`till-document-note-${note.id}-open`,
							note.action.strong ?? false
						)}
					{/if}
				{/snippet}
				<NoticeCard
					tone={TONES[note.tone]}
					role={note.tone === 'done' ? 'status' : undefined}
					title={note.title}
					lines={[note.body]}
					action={note.action && hrefOf(note.action.link) ? noteAction : undefined}
					testId="till-document-note"
					class="mt-4"
				/>
			{/if}

			<section
				data-testid="till-document-card"
				aria-busy={page.moving}
				class="mt-6 overflow-hidden rounded-xl border border-line"
			>
				<div class="grid gap-0.5 px-5 pt-5 pb-4">
					<b
						data-testid="till-document-amount"
						data-struck={page.struck || undefined}
						class={cn(
							'text-display-xs font-semibold tabular-nums',
							page.struck ? 'text-muted-foreground line-through' : 'text-foreground'
						)}>{page.amount}</b
					>
					{#if page.way}
						<span data-testid="till-document-way" class="text-body-md text-foreground"
							>{page.way}</span
						>
					{/if}
					<span data-testid="till-document-summary" class="text-body-sm text-muted-foreground"
						>{page.summary}</span
					>
					{#if page.change}
						<p data-testid="till-document-change" class="mt-2.5 text-body-md text-muted-foreground">
							<span data-testid="till-document-given">{page.change.given}</span> ·
							<b
								data-testid="till-document-change-amount"
								class="text-body-lg font-semibold text-foreground tabular-nums"
								>{page.change.change}</b
							>
						</p>
					{/if}
				</div>
				{#if page.qr}
					<div
						data-testid="till-document-qr"
						class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 border-t border-line px-5 pt-4 pb-5"
					>
						<QrCode
							value={page.qr.value}
							label={m.payments_sale_done_qr_label({}, options)}
							class="size-qr-code"
							testId="till-document-qr-code"
						/>
						<div>
							<p class="text-body-md font-semibold text-foreground">{page.qr.title}</p>
							<p class="mt-0.5 text-body-sm text-muted-foreground">{page.qr.body}</p>
						</div>
					</div>
				{/if}
			</section>

			<ul
				data-testid="till-document-rows"
				class="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 border-b border-line text-body-md"
			>
				{#each page.rows as row (row.id)}
					<li
						data-testid="till-document-row-{row.id}"
						class="col-span-2 grid grid-cols-subgrid border-t border-line py-3"
					>
						<span class="text-muted-foreground">{row.label}</span>
						<div class="min-w-0">
							{#if row.title}
								<b
									data-testid="till-document-row-{row.id}-title"
									class="block font-medium wrap-anywhere text-foreground">{row.title}</b
								>
							{/if}
							{#if row.line}
								<small
									data-testid="till-document-row-{row.id}-line"
									class="mt-0.5 block text-body-sm text-muted-foreground">{row.line}</small
								>
							{/if}
							{#each row.sends as send, index (index)}
								<span data-testid="till-document-send" class={cn('block', index > 0 && 'mt-2')}>
									<b class="block font-medium wrap-anywhere text-foreground">{send.title}</b>
									<small class="mt-0.5 block text-body-sm text-muted-foreground">{send.line}</small>
								</span>
							{/each}
							{#if row.link}
								{@render go(
									row.link.label,
									row.link.link,
									'row',
									`till-document-row-${row.id}-open`
								)}
							{/if}
							{#if row.id === 'patient' && page.issuedSend}
								<!-- 🔴 D-W64-3B: right after 132, «Στον ασθενή» is 115's row «μόλις εκδόθηκε» — its buttons too. -->
								<RowButtons
									{locale}
									row={page.issuedSend}
									{printing}
									{busy}
									{onPrint}
									{onRetryDelivery}
									{onReprint}
									{onPrintHere}
								/>
							{/if}
						</div>
					</li>
				{/each}
			</ul>

			<section data-testid="till-document-lines" class="mt-section">
				<h2 class="text-heading-sm font-semibold text-foreground">
					{m.till_document_lines({}, options)}
				</h2>
				<ul class="mt-3 border-t border-line">
					{#each page.lines as line, index (index)}
						<li
							data-testid="till-document-line"
							class="flex flex-row items-start justify-between gap-3 border-b border-line py-3"
						>
							<span class="flex min-w-0 flex-col gap-0.5">
								<span class="text-body-md wrap-anywhere text-foreground">{line.description}</span>
								<span class="text-body-sm text-muted-foreground">{line.line}</span>
							</span>
							<span class="shrink-0 text-body-md font-semibold text-foreground tabular-nums"
								>{line.amount}</span
							>
						</li>
					{/each}
				</ul>
				<div data-testid="till-document-sums" class="mt-3 rounded-xl border border-line px-5 py-4">
					<p class="flex flex-row justify-between gap-3 text-body-md text-muted-foreground">
						<span>{m.payments_sale_total_net({}, options)}</span>
						<span class="text-foreground tabular-nums">{page.sums.net}</span>
					</p>
					<p class="mt-1.5 flex flex-row justify-between gap-3 text-body-md text-muted-foreground">
						<span>{m.till_item_vat({}, options)}</span>
						<span class="text-foreground tabular-nums">{page.sums.vat}</span>
					</p>
					<p
						data-testid="till-document-total"
						class="mt-3 flex flex-row items-baseline justify-between gap-3 border-t border-line pt-3 text-body-lg font-semibold text-foreground"
					>
						<span>{page.sums.totalLabel}</span>
						<span class="text-heading-md tabular-nums">{page.sums.total}</span>
					</p>
				</div>
			</section>

			{#if page.history.length > 0}
				<section data-testid="till-document-history" class="mt-section">
					<h2 class="text-heading-sm font-semibold text-foreground">
						{m.till_document_history({}, options)}
					</h2>
					<ul class="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 border-t border-line">
						{#each page.history as entry, index (index)}
							<li
								data-testid="till-document-history-line"
								class="col-span-2 grid grid-cols-subgrid border-b border-line py-2.5 text-body-sm"
							>
								<span class="text-muted-foreground tabular-nums">{entry.time}</span>
								<b class="font-medium text-foreground">{entry.text}</b>
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			{#if page.buttons.length > 0}
				<div data-testid="till-document-actions" class="mt-section grid grid-cols-1 gap-3">
					{#each page.buttons as button (button)}
						<Button
							label={LABELS[button]()}
							tone="outline"
							radius="full"
							hover={false}
							textClass="text-body-lg"
							loading={(button === 'print' && printing) ||
								(button === 'download-pdf' && downloading)}
							onclick={() => PRESS[button]()}
							data-testid="till-document-{button}"
							class="w-full"
						/>
					{/each}
				</div>
			{/if}
			{#if page.credit}
				{@const credit = page.credit}
				{@const creditHref = hrefOf(credit.link)}
				{#if creditHref}
					<!-- 🔴 D-W64-38 · U-255.1 (`docs.js` `credit`, `131-doc/shots/w-1440-full.png`): «Έκδοση πιστωτικού» — the last,
					     quiet, underlined in the colour of a destructive link, with its line; it opens 132 (the page there is the
					     confirmation, D-W64-39), one step on. -->
					<div data-testid="till-document-credit" class="mt-section">
						<TextButton
							label={credit.label}
							href={creditHref}
							tone="accent"
							underline
							textClass="text-body-md underline-offset-3"
							onclick={(event: MouseEvent) => onOpenCredit?.(event)}
							data-testid="till-document-credit-open"
						/>
						<p
							data-testid="till-document-credit-line"
							class="mt-1 text-body-sm text-muted-foreground"
						>
							{credit.line}
						</p>
					</div>
				{/if}
			{/if}
			{#if page.licenceNote}
				<p data-testid="till-document-licence-note" class="mt-3 text-body-sm text-muted-foreground">
					{page.licenceNote}
				</p>
			{/if}
		{/if}
	</div>
</main>
