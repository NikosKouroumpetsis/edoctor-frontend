<script lang="ts">
	import { untrack } from 'svelte';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { goto } from '$app/navigation';
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { nearEnd } from '$shared/lib/near-end';
	import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
	import { EmptyState } from '$shared/ui/molecules/empty-state';
	import { FilterButton } from '$shared/ui/molecules/filter-button';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { SearchField } from '$shared/ui/molecules/search-field';
	import { StateGlyph } from '$shared/ui/molecules/state-glyph';
	import { Ionicon } from '$shared/ui/icons/ionicon';
	import { Button } from '$shared/ui/primitives/button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { cn } from '$shared/lib/utils';
	import { TILL_DOCUMENTS_SEARCH_MAX_LENGTH } from '$modules/till/config';
	import {
		tillDocumentsBand,
		tillDocumentsChipLabel,
		tillDocumentsDays,
		tillDocumentsFiltersLabel,
		tillDocumentsNoneText
	} from '$modules/till/lib/documents';
	import { tillLicenceNote } from '$modules/till/lib/licence';
	import { tillReportAddressOfDocuments } from '$modules/till/lib/reports';
	import Filters from '../components/filters.svelte';
	import Period from '../components/period.svelte';
	import Row from '../components/row.svelte';
	import { returnToTillDocuments, useTillDocuments } from '../hooks';
	import type { TillDocumentsProps } from '../types';

	let {
		locale,
		offices,
		documentHref,
		selected = null,
		inPlace = false,
		reportsHref,
		onReports
	}: TillDocumentsProps = $props();

	const options = $derived({ locale });
	const standing = getDoctorStandingOptional();
	// 🔴 U-245.7 · D-W61-11: an ended licence of the till reads every document, with the page's notice (no way on).
	const expired = $derived(
		standing?.tillReadOnly
			? tillLicenceNote(standing.till.endsAt ?? null, locale, 'documents')
			: null
	);
	const documents = useTillDocuments();
	const days = $derived(
		tillDocumentsDays(documents.documents, documents.nets, documents.today, offices, locale)
	);
	const span = $derived(documents.span);
	// 🔴 D-W64-14 (`docs.js` `band`): the period's total only with nothing searched or chosen.
	const band = $derived(
		documents.words || documents.choiceCount > 0
			? null
			: tillDocumentsBand(documents.period, span, documents.summary, locale)
	);
	// 🔴 D-W64-86 (`docs.js` `band` `.more`): «Αναφορές» of the period — 137 on the same days (and office), one step on; the
	// list's memory says «back», so 137's «‹» comes back to «Παραστατικά» as it was.
	const client = useQueryClient();
	const reportsAddress = $derived(
		band && reportsHref
			? tillReportAddressOfDocuments(documents.period, span, documents.choices.office)
			: null
	);
	const reportsLink = $derived(reportsAddress && reportsHref ? reportsHref(reportsAddress) : null);
	function openReports(event: MouseEvent) {
		if (!reportsLink || !onReports || !isPlainClick(event)) return;
		event.preventDefault();
		returnToTillDocuments(client);
		onReports(reportsLink);
	}
	const WAIT_ROWS = [0, 1, 2, 3];
	const loadMore = () => documents.loadMore();

	// 🔴 D-W64-2E (the end of D-W64-1C; 73's way, D-W51-73): a row opens its document — from 96's pill one step on (its «‹»
	// comes back here); beside a document (from 1128) in place of the open one, the list keeping its scroll. A new tab, or
	// a press with a modifier, keeps the link.
	const steps = useHistorySteps('tillDocument');
	const OPEN_IN_PLACE = { replaceState: true, noScroll: true, keepFocus: true };
	function open(documentId: string, event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		const href = documentHref(documentId);
		if (!inPlace) {
			steps.open(href, 1);
			return;
		}
		// The screen's address, already resolved (a module knows no route).
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(href, OPEN_IN_PLACE);
	}

	// 🔴 D-W64-2E: the open document's row in sight once the list shows it (the list beside a document starts at its top).
	let box = $state<HTMLElement | null>(null);
	let shown: string | null = null;
	$effect(() => {
		const open = selected;
		void days;
		if (!open || open === shown || !box) return;
		const row = box.querySelector<HTMLElement>(`[data-id="${CSS.escape(open)}"]`);
		if (!row) return;
		shown = open;
		untrack(() => row.scrollIntoView?.({ block: 'nearest' }));
	});
</script>

{#snippet receiptGlyph()}
	<StateGlyph name="receipt-outline" />
{/snippet}

<!-- 🔴 Wave 6.4 · screen 130 «Παραστατικά» (D-W64-11 … 1D; `review/wave6/docs.js` Screen 130, `docs.css` `.z-`;
     `130-docs/shots/m-list.png`, `w-768.png`): the second pill of 96, under its pills — an ended licence's notice, the
     search («Αριθμός, πελάτης, ΑΦΜ ή MARK»: the server searches the number, «ΑΠΥ-Α 128», the MARK, the tax number's digits
     and the names; the words never in the address, D-W62-48), «Περίοδος» and «Φίλτρα», the period's total, then the days —
     each with the server's net — and their rows, the older ones as the list's end nears the screen. Rewritten by D-W64-2E
     (card w64-w2, screen 131 — the end of D-W64-1C): each row opens its document; on 96 the list stays alone in its middle
     column (U-215), beside a document (from 1128) it is the left column with the open row ringed. Rewritten by D-W64-86
     (screen 137): the period's total has «Αναφορές» on 96's pill. Reads only. -->
<section
	bind:this={box}
	data-testid="till-documents"
	data-view={documents.view}
	aria-busy={documents.view === 'loading' || undefined}
	class="mt-2"
>
	<h2 class="sr-only">{m.till_documents_pill({}, options)}</h2>
	{#if expired}
		<!-- 🔴 U-245.7 (`docs.js` `docsTab` `.z-ro`): «Βλέπετε, τυπώνετε και κατεβάζετε τα παραστατικά σας…». -->
		<NoticeCard
			tone="warm"
			title={expired.title}
			lines={expired.lines}
			testId="till-documents-expired"
			class="mb-4"
		/>
	{/if}

	<SearchField
		shape="pill"
		value={documents.typed}
		onChangeText={(next) => documents.search(next)}
		onClear={() => documents.search('')}
		placeholder={m.till_documents_search({}, options)}
		aria-label={m.till_documents_search_label({}, options)}
		maxlength={TILL_DOCUMENTS_SEARCH_MAX_LENGTH}
		autocomplete="off"
		autocapitalize="off"
		spellcheck={false}
		testId="till-documents-search"
		clearTestId="till-documents-search-clear"
	/>

	<!-- 🔴 D-W64-1D (`docs.js` `head` `.z-chips`): the period's chip (its name, or the days of «Από - έως»; ringed dark once a
	     period is chosen, 67's «Όλα τα ιατρεία ▾») and «⚙ Φίλτρα [ν]». -->
	<div class="mt-2 flex flex-row flex-wrap items-center gap-2">
		<button
			type="button"
			aria-haspopup="dialog"
			data-testid="till-documents-period-open"
			data-chosen={documents.period}
			class="inline-flex min-h-touch min-w-touch shrink-0 items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
			onclick={() => documents.openPeriod()}
		>
			<span
				class={cn(
					'inline-flex min-h-control-sm flex-row items-center gap-1.5 rounded-full border bg-card px-4 text-body-sm font-semibold text-foreground transition-colors duration-standard ease-standard can-hover:hover:border-foreground',
					documents.period === 'all'
						? 'border-border'
						: 'border-foreground ring-1 ring-foreground ring-inset'
				)}
			>
				<span class="truncate">{tillDocumentsChipLabel(documents.period, span, locale)}</span>
				<Ionicon name="chevron-down" class="icon-sm shrink-0" />
			</span>
		</button>
		<FilterButton
			shape="pill"
			label={m.till_documents_filters({}, options)}
			count={documents.choiceCount}
			aria-label={tillDocumentsFiltersLabel(documents.choiceCount, locale)}
			onclick={() => documents.openFilters()}
			testId="till-documents-filters-open"
		/>
	</div>

	{#if band}
		<!-- 🔴 D-W64-14 (`docs.css` `.z-band`, 96's «Εισπράξεις σήμερα» smaller): the period, what it took in, how many and
		     its credit notes apart. Rewritten by D-W64-86 (card w64-w8; before, D-W64-1C: «Αναφορές» with 137): «Αναφορές». -->
		<div
			data-testid="till-documents-band"
			class="mt-3 rounded-lg border border-line-2 bg-card px-5 py-4"
		>
			<p class="text-body-sm text-muted-foreground">{band.label}</p>
			<p
				data-testid="till-documents-band-amount"
				class="mt-0.5 text-heading-lg font-semibold text-foreground tabular-nums"
			>
				{band.amount}
			</p>
			<p data-testid="till-documents-band-count" class="text-body-sm text-muted-foreground">
				{band.count}
			</p>
			{#if reportsLink}
				<!-- The screen's address, already resolved (a module knows no route). -->
				<!-- eslint-disable svelte/no-navigation-without-resolve -->
				<a
					href={reportsLink}
					onclick={openReports}
					data-testid="till-documents-band-reports"
					class="mt-2 -mb-2 inline-flex min-h-touch min-w-touch items-center rounded-md text-body-sm font-semibold text-foreground underline underline-offset-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
					>{m.till_reports_title({}, options)}</a
				>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			{/if}
		</div>
	{/if}

	{#if documents.view === 'failed'}
		<div class="mt-4">
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => documents.retry()}
				testId="till-documents-error"
				actionTestId="till-documents-retry"
			/>
		</div>
	{:else if documents.view === 'loading'}
		<div
			data-testid="till-documents-loading"
			aria-busy="true"
			aria-label={m.till_documents_pill({}, options)}
			class="mt-6 grid gap-3"
		>
			{#each WAIT_ROWS as wait (wait)}
				<div aria-hidden="true">
					<Skeleton class="h-row w-full rounded-md" />
				</div>
			{/each}
		</div>
	{:else if documents.view === 'empty'}
		<EmptyState
			titleAs="h3"
			title={m.till_documents_empty_title({}, options)}
			description={m.till_documents_empty_body({}, options)}
			icon={receiptGlyph}
			class="pt-section"
			testId="till-documents-empty"
		/>
	{:else if documents.view === 'none'}
		<p
			role="status"
			data-testid="till-documents-none"
			class="mt-6 text-body-md text-muted-foreground"
		>
			{tillDocumentsNoneText(documents.words, documents.narrowed, locale)}
		</p>
		{#if documents.narrowed}
			<Button
				tone="outline"
				radius="full"
				hover={false}
				label={m.till_documents_clear_all({}, options)}
				textClass="text-body-md"
				class="mt-3"
				onclick={() => documents.clearAll()}
				data-testid="till-documents-clear-all"
			/>
		{/if}
	{:else}
		{#each days as group (group.day)}
			<section data-testid="till-documents-day" data-day={group.day} class="mt-6">
				<h3
					class="flex flex-row items-baseline justify-between gap-3 text-body-sm font-semibold text-muted-foreground"
				>
					<span data-slot="till-documents-day-label">{group.label}</span>
					{#if group.net}
						<span data-slot="till-documents-day-net" class="shrink-0 text-foreground tabular-nums"
							>{group.net}</span
						>
					{/if}
				</h3>
				<ul class="mt-2 border-t border-line">
					{#each group.rows as row (row.id)}
						<Row
							{row}
							href={documentHref(row.id)}
							selected={selected === row.id}
							onOpen={(event) => open(row.id, event)}
						/>
					{/each}
				</ul>
			</section>
		{/each}
		{#if documents.hasMore}
			<p
				data-testid="till-documents-more"
				class="mt-4 text-center text-body-sm text-muted-foreground"
			>
				{m.till_documents_more({}, options)}
			</p>
			<!-- Drawn again after each page: a page that left the end on screen asks for the next (`$shared/lib/near-end`). -->
			{#key documents.pagesRead}
				<div use:nearEnd={loadMore} aria-hidden="true" class="h-px"></div>
			{/key}
		{/if}
	{/if}
</section>

<Period {documents} {locale} />
<Filters {documents} {offices} {locale} />
