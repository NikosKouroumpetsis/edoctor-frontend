<script lang="ts">
	import { untrack } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { goto } from '$app/navigation';
	import { m } from '$paraglide/messages.js';
	import { breakpoints } from '$shared/design/tokens';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { nearEnd } from '$shared/lib/near-end';
	import { cn } from '$shared/lib/utils';
	import { EmptyState } from '$shared/ui/molecules/empty-state';
	import { ErrorState } from '$shared/ui/molecules/error-state';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { PillTabs } from '$shared/ui/molecules/pill-tabs';
	import { SearchField } from '$shared/ui/molecules/search-field';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { SplitView } from '$shared/ui/templates/split-view';
	import { STAFF_HISTORY_SEARCH_MAX_LENGTH } from '$modules/backoffice/api/history';
	import { staffHistoryKindOf, staffHistoryKindTabs } from '$modules/backoffice/lib/history';
	import type { BackofficeHistoryList } from '$modules/backoffice/lib/paths';
	import Entry from '../components/entry.svelte';
	import Row from '../components/row.svelte';
	import { useHistory, useHistorySearch } from '../hooks';
	import type { HistoryProps } from '../types';

	let { locale, address, links }: HistoryProps = $props();

	const options = $derived({ locale });
	const title = $derived(m.backoffice_history_title({}, options));
	const history = useHistory({ address: () => address, locale: () => locale });
	const wide = new MediaQuery(`(min-width: ${breakpoints.split}px)`, false);
	const WAIT_ROWS = [0, 1, 2, 3, 4];

	// What is chosen and searched is the ADDRESS (a reload, «back» and a copied link agree); the open action stays open
	// beside the list, and below 950, where it is not in sight, the list is the page.
	const IN_PLACE = { replace: true, reset: false };
	function show(change: Partial<BackofficeHistoryList>) {
		const href = links.at(history.entryId, { ...address.list, ...change });
		// The screen's address, already resolved (a module knows no route).
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(href, IN_PLACE);
	}
	const search = useHistorySearch({
		asked: () => address.list.q,
		onSearch: (words) => show({ q: words })
	});

	// Below 950 a row opens its action one step on, so its «‹» comes back here (the list keeps its scroll); from 950 it
	// opens beside the list. A new tab keeps the link.
	const steps = useHistorySteps('backofficeHistory');
	function open(id: string, event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		const href = links.at(id, address.list);
		if (!wide.current) {
			steps.open(href, 1);
			return;
		}
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(href, { reset: false });
	}

	// 🔴 U-139.1: with nothing for the right (the first wait, a failure, no action) ⇒ from 950 ONE column in the middle.
	// Once the list was there the two columns stay, so another choice, or words that find nothing, never move the page.
	const paneOpen = $derived(history.entryId !== null);
	let listShown = $state(false);
	$effect(() => {
		if (history.view === 'ready') listShown = true;
	});
	const solo = $derived(!paneOpen && !listShown && history.view !== 'ready');
	const loadMore = () => history.loadMore();

	// What opens on the right starts at its top (from 950 the column scrolls on its own).
	let paneBox = $state<HTMLDivElement | null>(null);
	$effect(() => {
		void history.entryId;
		untrack(() => paneBox?.scrollTo?.({ top: 0 }));
	});
</script>

<!-- Wave 7.1 · screen 143 «Ιστορικό» (`prototype/7.1/src/bo.js` `history`, `shots/{d,m,w}-history.png`): what the team
     changed, by day, narrowed by kind and by name, the older lines as the list's end nears the screen — and beside it, from
     950, the action the address names (below it, in its place). The support has none of it: it reads a doctor's own actions
     in the doctor's card. -->
{#if history.view === 'denied'}
	<main data-testid="history" data-view="denied" class="mx-auto w-full max-w-split-solo">
		<EmptyState
			titleAs="h1"
			title={m.backoffice_history_denied_title({}, options)}
			description={m.backoffice_history_denied_body({}, options)}
			actionLabel={m.backoffice_history_kind_doctor({}, options)}
			actionHref={links.doctors}
			class="pt-section-lg"
			testId="history-denied"
		/>
	</main>
{:else}
	<SplitView
		list={column}
		widths="wide"
		centred
		open={paneOpen}
		{solo}
		bind:paneRef={paneBox}
		data-testid="history-split"
	>
		{#if history.entryId}
			{#key history.entryId}
				<Entry
					entry={history.entry}
					view={history.entryState}
					now={history.now}
					{locale}
					{links}
					listHref={links.at(null, address.list)}
					onRetry={() => history.retryEntry()}
				/>
			{/key}
		{:else if !solo && (history.view === 'ready' || history.view === 'loading')}
			<EmptyState
				titleAs="h2"
				title={m.backoffice_history_choose_title({}, options)}
				description={m.backoffice_history_choose_body({}, options)}
				class="pt-section"
				testId="history-choose"
			/>
		{/if}
	</SplitView>
{/if}

{#snippet column()}
	<main
		data-testid="history"
		data-view={history.view}
		class={cn(
			'mx-auto flex w-full max-w-content flex-col px-gutter-sm pt-3 pb-section tablet:pt-section split:max-w-none split:pb-pane-inset-lg',
			!solo && 'laptop:pl-pane-inset'
		)}
	>
		<IconButton
			icon="chevron-back"
			appearance="tint"
			surface="soft"
			size="sm"
			iconSize="md"
			aria-label={m.backoffice_history_back({}, options)}
			href={links.menu}
			data-testid="history-back"
			class="mb-2 tablet:hidden"
		/>
		<h1 class="text-heading-md font-semibold text-foreground tablet:text-heading-lg">{title}</h1>
		<p class="mt-1 mb-4 text-body-sm text-muted-foreground">
			{m.backoffice_history_lead({}, options)}
		</p>
		{#if history.view !== 'empty'}
			<SearchField
				shape="pill"
				value={search.typed}
				onChangeText={(next) => search.type(next)}
				onClear={() => search.type('')}
				placeholder={m.backoffice_history_search({}, options)}
				aria-label={m.backoffice_history_search_label({}, options)}
				maxlength={STAFF_HISTORY_SEARCH_MAX_LENGTH}
				autocomplete="off"
				autocapitalize="off"
				spellcheck={false}
				testId="history-search"
				clearTestId="history-search-clear"
			/>
			<!-- Six choices, more than one line of the column holds: they go on to the next (`bo.css` `.pills`). -->
			<PillTabs
				variant="solid"
				tabs={staffHistoryKindTabs(locale)}
				value={address.list.kind ?? 'all'}
				onChange={(value) => show({ kind: staffHistoryKindOf(value) })}
				aria-label={m.backoffice_history_filters({}, options)}
				testId="history-kinds"
				testIdPrefix="history-kind"
				class="mt-3 [&_[data-slot=pill-tabs-list]]:flex-wrap"
			/>
		{/if}

		{#if history.view === 'loading'}
			<div
				role="status"
				aria-busy="true"
				aria-label={title}
				data-testid="history-loading"
				class="mt-6 grid gap-3"
			>
				{#each WAIT_ROWS as wait (wait)}
					<Skeleton class="h-row-lg w-full rounded-md" />
				{/each}
			</div>
		{:else if history.view === 'failed'}
			<ErrorState
				titleAs="h2"
				title={m.backoffice_history_failed_title({}, options)}
				description={m.backoffice_history_failed_body({}, options)}
				actionLabel={m.backoffice_history_retry({}, options)}
				onActionPress={() => history.retry()}
				testId="history-failed"
			/>
		{:else if history.view === 'empty'}
			<EmptyState
				titleAs="h2"
				title={m.backoffice_history_empty_title({}, options)}
				description={m.backoffice_history_empty_body({}, options)}
				class="pt-section"
				testId="history-empty"
			/>
		{:else if history.view === 'none'}
			<EmptyState
				role="status"
				titleAs="h2"
				title={m.backoffice_history_none_title({}, options)}
				description={m.backoffice_history_none_body({}, options)}
				actionLabel={m.backoffice_history_none_clear({}, options)}
				onActionPress={() => show({ kind: null, q: '' })}
				class="pt-section"
				testId="history-none"
				actionTestId="history-none-clear"
			/>
		{:else}
			{#each history.days as group (group.day)}
				<section data-testid="history-day" data-day={group.day} class="mt-6">
					<h2 class="mb-1 text-body-md font-semibold text-foreground">{group.label}</h2>
					<ul>
						{#each group.rows as row (row.id)}
							<Row
								{row}
								href={links.at(row.id, address.list)}
								selected={history.entryId === row.id}
								onOpen={(event) => open(row.id, event)}
							/>
						{/each}
					</ul>
				</section>
			{/each}
			{#if history.moreFailed}
				<div class="mt-4">
					<InlineNotice
						variant="danger"
						message={m.backoffice_history_more_failed({}, options)}
						actionLabel={m.backoffice_history_retry({}, options)}
						onAction={loadMore}
						testId="history-more-failed"
						actionTestId="history-more-retry"
					/>
				</div>
			{:else if history.hasMore}
				<p data-testid="history-more" class="mt-4 text-center text-body-sm text-muted-foreground">
					{m.backoffice_history_more({}, options)}
				</p>
				<!-- Drawn again after each page: a page that left the end on screen asks for the next (`$shared/lib/near-end`). -->
				{#key history.pagesRead}
					<div use:nearEnd={loadMore} aria-hidden="true" class="h-px"></div>
				{/key}
			{/if}
		{/if}
	</main>
{/snippet}
