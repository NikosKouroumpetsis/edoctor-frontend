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
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import { TextButton } from '$shared/ui/primitives/text-button';
	import { SplitView } from '$shared/ui/templates/split-view';
	import {
		splitStaffDoctorsSearch,
		STAFF_DOCTORS_SEARCH_MAX,
		staffDoctorsEmptyTitle
	} from '$modules/backoffice/lib/doctors';
	import {
		backofficeDoctorsFilters,
		type BackofficeDoctorsList
	} from '$modules/backoffice/lib/paths';
	import Row from '$modules/backoffice/ui/doctor-row';
	import { useDoctors, useDoctorsSearch } from '../hooks';
	import type { BackofficeDoctorsProps } from '../types';

	let { locale, address, links, pane }: BackofficeDoctorsProps = $props();

	const options = $derived({ locale });
	const title = $derived(m.backoffice_doctors_title({}, options));
	const doctors = useDoctors({ list: () => address.list, locale: () => locale });
	const openId = $derived('doctorId' in address ? address.doctorId : null);
	/** What stands beside the list, as one word: another search leaves it the same. */
	const opened = $derived(address.view === 'list' ? null : `${address.view}/${openId}`);
	const wide = new MediaQuery(`(min-width: ${breakpoints.split}px)`, false);
	const hintId = $props.id();
	const WAIT_ROWS = [0, 1, 2, 3, 4];

	// What is chosen and searched is the ADDRESS (a reload, «back» and a copied link agree), but for a mobile, a tax number
	// or an email, which only the page's state keeps; what stands beside the list — a card, a form being filled in — stays.
	const IN_PLACE = { replace: true, reset: false };
	function show(change: Partial<BackofficeDoctorsList>) {
		const list = { ...address.list, ...change };
		const { state } = splitStaffDoctorsSearch(list.q);
		// The screen's address, already resolved (a module knows no route).
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(links.here(list), { ...IN_PLACE, state });
	}
	const search = useDoctorsSearch({
		asked: () => address.list.q,
		onSearch: (words) => show({ q: words })
	});
	const choose = (value: string) =>
		show({ filter: backofficeDoctorsFilters.find((word) => word === value) ?? 'all' });

	// Below 950 a row opens its doctor one step on, so its «‹» comes back here (the list keeps its scroll); from 950 it opens
	// beside the list. A new tab keeps the link.
	const steps = useHistorySteps('backofficeDoctor');
	const open = (id: string, event: MouseEvent) => openAt(links.at(id, address.list), event);
	function openAt(href: string, event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		if (!wide.current) {
			steps.open(href, 1);
			return;
		}
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(href, { reset: false, state: splitStaffDoctorsSearch(address.list.q).state });
	}

	// 🔴 U-139.1: with nothing for the right (the first wait, a failure, nobody) ⇒ from 950 ONE column in the middle. Once the
	// list was there the two columns stay, so another choice, or words that find nobody, never move the page.
	const paneOpen = $derived(address.view !== 'list');
	let listShown = $state(false);
	$effect(() => {
		if (doctors.state === 'ready') listShown = true;
	});
	const solo = $derived(!paneOpen && !listShown && doctors.state !== 'ready');
	const loadMore = () => doctors.loadMore();

	// What opens on the right starts at its top (from 950 the column scrolls on its own).
	let paneBox = $state<HTMLDivElement | null>(null);
	$effect(() => {
		void opened;
		untrack(() => paneBox?.scrollTo?.({ top: 0 }));
	});
</script>

<!-- Wave 7.2 · screen 145 «Γιατροί» (the look of «Ομάδα», `prototype/7.1/shots/{d,m}-team.png`, and of the doctor's
     «Πελατολόγιο»): the search, the five choices with their counts, one row for each doctor with the one thing that matters
     now, the rest as the end of the list nears the screen — and beside it, from 950, what the address opens (below it, in
     its place). -->
{#if doctors.state === 'denied' && !paneOpen}
	<main data-testid="doctors" data-state="denied" class="mx-auto w-full max-w-split-solo">
		<EmptyState
			titleAs="h1"
			title={m.backoffice_doctors_forbidden_title({}, options)}
			description={m.backoffice_doctors_forbidden_body({}, options)}
			class="pt-section-lg"
			testId="doctors-denied"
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
		data-testid="doctors-split"
	>
		{#if paneOpen}
			{@render pane()}
		{:else if doctors.state === 'ready' || doctors.state === 'loading'}
			<EmptyState
				titleAs="h2"
				title={m.backoffice_doctors_choose_title({}, options)}
				description={m.backoffice_doctors_choose_body({}, options)}
				class="pt-section"
				testId="doctors-choose"
			/>
		{/if}
	</SplitView>
{/if}

{#snippet column()}
	<main
		data-testid="doctors"
		data-state={doctors.state}
		class={cn(
			'mx-auto flex w-full max-w-content flex-col px-gutter-sm pt-3 pb-section tablet:pt-section split:max-w-none split:pb-pane-inset-lg',
			!solo && 'laptop:pl-pane-inset'
		)}
	>
		<div class="flex flex-row flex-wrap items-center justify-between gap-x-3">
			<h1 class="text-heading-md font-semibold text-foreground tablet:text-heading-lg">{title}</h1>
			<TextButton
				label={m.backoffice_new_doctor_action({}, options)}
				tone="foreground"
				underline
				textClass="text-body-md underline-offset-3"
				href={links.newDoctor(address.list)}
				aria-current={address.view === 'new-doctor' ? 'page' : undefined}
				onclick={(event: MouseEvent) => openAt(links.newDoctor(address.list), event)}
				data-testid="doctors-new"
			/>
		</div>
		<SearchField
			shape="pill"
			value={search.typed}
			onChangeText={(next) => search.type(next)}
			onClear={() => search.type('')}
			placeholder={m.backoffice_doctors_search_placeholder({}, options)}
			aria-label={m.backoffice_doctors_search_label({}, options)}
			aria-describedby={search.short ? hintId : undefined}
			maxlength={STAFF_DOCTORS_SEARCH_MAX}
			autocomplete="off"
			autocapitalize="off"
			spellcheck={false}
			testId="doctors-search"
			clearTestId="doctors-search-clear"
			class="mt-4"
		/>
		{#if search.short}
			<p
				id={hintId}
				role="status"
				data-testid="doctors-search-short"
				class="mt-2 text-label-lg font-normal text-muted-foreground"
			>
				{m.backoffice_doctors_search_short({}, options)}
			</p>
		{/if}
		<!-- Five choices, more than one line of the column holds: they go on to the next (`bo.css` `.pills`). -->
		<PillTabs
			variant="solid"
			tabs={doctors.tabs}
			value={address.list.filter}
			onChange={choose}
			aria-label={m.backoffice_doctors_filters_label({}, options)}
			testId="doctors-filters"
			testIdPrefix="doctors-filter"
			class="mt-3 mb-3 [&_[data-slot=pill-tabs-list]]:flex-wrap"
		/>

		{#if doctors.state === 'loading'}
			<div
				role="status"
				aria-busy="true"
				aria-label={title}
				data-testid="doctors-loading"
				class="mt-3 grid gap-3"
			>
				{#each WAIT_ROWS as wait (wait)}
					<Skeleton class="h-row-lg w-full rounded-md" />
				{/each}
			</div>
		{:else if doctors.state === 'failed'}
			<ErrorState
				titleAs="h2"
				title={m.backoffice_doctors_failed_title({}, options)}
				description={m.backoffice_doctors_failed_body({}, options)}
				actionLabel={m.backoffice_doctors_retry({}, options)}
				onActionPress={() => doctors.retry()}
				testId="doctors-failed"
			/>
		{:else if doctors.state === 'denied'}
			<p data-testid="doctors-denied" class="mt-3 text-body-sm text-muted-foreground">
				{m.backoffice_doctors_forbidden_title({}, options)}
			</p>
		{:else if doctors.state === 'none'}
			{#if address.list.filter === 'all'}
				<EmptyState
					role="status"
					titleAs="h2"
					title={m.backoffice_doctors_none_text({ text: address.list.q }, options)}
					description={m.backoffice_doctors_none_text_body({}, options)}
					class="pt-section"
					testId="doctors-none"
				/>
			{:else}
				<EmptyState
					role="status"
					titleAs="h2"
					title={m.backoffice_doctors_none_text({ text: address.list.q }, options)}
					actionLabel={m.backoffice_doctors_search_everywhere({}, options)}
					onActionPress={() => choose('all')}
					class="pt-section"
					testId="doctors-none"
					actionTestId="doctors-none-everywhere"
				/>
			{/if}
		{:else if doctors.state === 'empty'}
			<EmptyState
				role="status"
				titleAs="h2"
				title={staffDoctorsEmptyTitle(address.list.filter, locale)}
				description={address.list.filter === 'all'
					? m.backoffice_doctors_empty_all_body({}, options)
					: undefined}
				class="pt-section"
				testId="doctors-empty"
			/>
		{:else}
			<ul aria-label={title} data-testid="doctors-list">
				{#each doctors.rows as row (row.id)}
					<Row
						{row}
						href={links.at(row.id, address.list)}
						selected={openId === row.id}
						onOpen={(event) => open(row.id, event)}
					/>
				{/each}
			</ul>
			{#if doctors.moreFailed}
				<div class="mt-4">
					<InlineNotice
						variant="danger"
						message={m.backoffice_doctors_more_failed({}, options)}
						actionLabel={m.backoffice_doctors_retry({}, options)}
						onAction={loadMore}
						testId="doctors-more-failed"
						actionTestId="doctors-more-retry"
					/>
				</div>
			{:else if doctors.hasMore}
				<p data-testid="doctors-more" class="mt-4 text-center text-body-sm text-muted-foreground">
					{m.backoffice_doctors_more({}, options)}
				</p>
				<!-- Drawn again after each page: a page that left the end on screen asks for the next (`$shared/lib/near-end`). -->
				{#key doctors.pagesRead}
					<div use:nearEnd={loadMore} aria-hidden="true" class="h-px"></div>
				{/key}
			{/if}
		{/if}
	</main>
{/snippet}
