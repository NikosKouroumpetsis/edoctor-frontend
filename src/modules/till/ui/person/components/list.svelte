<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { m } from '$paraglide/messages.js';
	import { isPlainClick, useHistorySteps } from '$shared/lib/navigation';
	import { nearEnd } from '$shared/lib/near-end';
	import type { SupportedLocale } from '$shared/preferences/i18n/locales';
	import { getDoctorStandingOptional } from '$shared/state/doctor-standing';
	import { InlineNotice } from '$shared/ui/molecules/inline-notice';
	import { NoticeCard } from '$shared/ui/molecules/notice-card';
	import { IconButton } from '$shared/ui/primitives/icon-button';
	import { Skeleton } from '$shared/ui/primitives/skeleton';
	import type { TillDocumentsPerson } from '$modules/till/api/documents';
	import { tillDocumentsDays } from '$modules/till/lib/documents';
	import { tillLicenceNote } from '$modules/till/lib/licence';
	import type { TillOfficePlace } from '$modules/till/lib/offices';
	import {
		tillPersonEyebrow,
		tillPersonSide,
		tillPersonTotalsText
	} from '$modules/till/lib/person';
	import { TillDocumentsRow } from '$modules/till/ui/documents';
	import type { TillPerson } from '../hooks';
	import type { TillPersonLinks } from '../types';

	let {
		locale,
		person,
		name,
		card,
		links,
		offices,
		read,
		selected,
		inPlace
	}: {
		locale: SupportedLocale;
		person: TillDocumentsPerson;
		/** The person's name from its card's read (`null` on its way): never from the address. */
		name: string | null;
		/** The card the documents are of (73 / 119): «‹» «Πίσω στην καρτέλα». */
		card: string;
		links: TillPersonLinks;
		offices: readonly TillOfficePlace[];
		read: TillPerson;
		/** The document open beside the list (from 1128): its row ringed. */
		selected: string | null;
		/** From 1128 a row opens in place of the open one (the list keeps its scroll); below it one step on. */
		inPlace: boolean;
	} = $props();

	const options = $derived({ locale });
	const side = $derived(tillPersonSide(person));
	const standing = getDoctorStandingOptional();
	// 🔴 U-245.7 · D-W61-11 (D-W64-A8: «η σημείωση της 130»): an ended licence reads, with 130's notice (no way on).
	const expired = $derived(
		standing?.tillReadOnly
			? tillLicenceNote(standing.till.endsAt ?? null, locale, 'documents')
			: null
	);
	// 🔴 D-W64-A4 · D-W64-AF: the head's line is the server's `summary` — the card's own words, never the rows'.
	const totals = $derived(tillPersonTotalsText(read.summary, side, locale));
	const days = $derived(tillDocumentsDays(read.documents, read.nets, read.today, offices, locale));
	const loadMore = () => read.loadMore();
	const WAIT_ROWS = [0, 1, 2];

	// 🔴 D-W64-A8 (`docs.js` `whoHead` `z-whox`, `fromDocs`): «‹» goes back every step it came (to the card the list or its
	// document was opened from); opened from a link, to the card in place.
	const steps = useHistorySteps('tillPerson');
	function back(event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		steps.leave(card);
	}
	// 🔴 D-W64-A8: a row opens its document — below 1128 one step on (its «‹» comes back here), from 1128 in place of the open
	// one, the list keeping its scroll and the steps it came with. A new tab, or a press with a modifier, keeps the link.
	function open(documentId: string, event: MouseEvent) {
		if (!isPlainClick(event)) return;
		event.preventDefault();
		const href = links.document(documentId);
		if (!inPlace) {
			steps.open(href, steps.depth + 1);
			return;
		}
		// The screen's address, already resolved (a module knows no route).
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto(href, { replaceState: true, noScroll: true, keepFocus: true, state: page.state });
	}

	// The open document's row in sight once the list shows it.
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

<!-- 🔴 Wave 6.4 · screen 139 (D-W64-A8; `docs.js` `whoHead`, `rowsHtml` with `V.who`; `139-person/shots/w-1440-who-pt.png`,
     `w-1440-who-cu.png`, `m-who-pt.png`, `w-768.png`): the list of 130 for ONE person — «‹» («Πίσω στην καρτέλα»), «Ασθενής» /
     «Πελάτης», the name (its card's), the line of its money (the card's own words), an ended licence's notice, then the days
     with the server's net and their rows (each ONE link to its 131), the older ones as the end nears the screen. No search,
     no filters, no period's pill, no period's total. Every word of the server a text node (U-65.6). -->
<div
	bind:this={box}
	data-testid="till-person-list"
	data-view={read.view}
	data-side={side}
	aria-busy={read.view === 'loading' || undefined}
	class="mx-auto flex w-full flex-col px-gutter-sm pt-5 pb-pane-inset-lg tablet:max-w-document-wide laptop:max-w-none laptop:pl-pane-inset"
>
	<IconButton
		icon="chevron-back"
		appearance="tint"
		surface="soft"
		size="sm"
		iconSize="md"
		aria-label={m.payments_person_head_back({}, options)}
		href={card}
		onclick={back}
		data-testid="till-person-back"
		class="mb-3 flex"
	/>
	<p data-testid="till-person-eyebrow" class="text-label-lg font-semibold text-muted-foreground">
		{tillPersonEyebrow(side, locale)}
	</p>
	{#if name}
		<h1
			data-testid="till-person-name"
			class="mt-1 text-heading-lg font-bold break-words text-foreground"
		>
			{name}
		</h1>
	{:else}
		<div data-testid="till-person-name-loading" aria-hidden="true" class="mt-1">
			<Skeleton class="h-control-xs w-2/3 rounded-sm" />
		</div>
	{/if}
	{#if totals}
		<p data-testid="till-person-totals" class="mt-1 text-body-sm text-muted-foreground">{totals}</p>
	{/if}

	{#if expired}
		<!-- 🔴 U-245.7 (`docs.js` `docsTab` `.z-ro`): «Βλέπετε, τυπώνετε και κατεβάζετε τα παραστατικά σας…». -->
		<NoticeCard
			tone="warm"
			title={expired.title}
			lines={expired.lines}
			testId="till-person-expired"
			class="mt-4"
		/>
	{/if}

	{#if read.view === 'failed'}
		<div class="mt-4">
			<InlineNotice
				variant="danger"
				message={m.doctor_dashboard_load_error({}, options)}
				actionLabel={m.doctor_dashboard_retry({}, options)}
				onAction={() => read.retry()}
				testId="till-person-error"
				actionTestId="till-person-retry"
			/>
		</div>
	{:else if read.view === 'loading'}
		<div
			data-testid="till-person-loading"
			aria-busy="true"
			aria-label={tillPersonEyebrow(side, locale)}
			class="mt-6 grid gap-3"
		>
			{#each WAIT_ROWS as wait (wait)}
				<div aria-hidden="true">
					<Skeleton class="h-row w-full rounded-md" />
				</div>
			{/each}
		</div>
	{:else if read.view === 'empty'}
		<p role="status" data-testid="till-person-none" class="mt-6 text-body-md text-muted-foreground">
			{m.payments_person_none({}, options)}
		</p>
	{:else}
		{#each days as group (group.day)}
			<section data-testid="till-person-day" data-day={group.day} class="mt-6">
				<h2
					class="flex flex-row items-baseline justify-between gap-3 text-body-sm font-semibold text-muted-foreground"
				>
					<span data-slot="till-documents-day-label">{group.label}</span>
					{#if group.net}
						<span data-slot="till-documents-day-net" class="shrink-0 text-foreground tabular-nums"
							>{group.net}</span
						>
					{/if}
				</h2>
				<ul class="mt-2 border-t border-line">
					{#each group.rows as row (row.id)}
						<TillDocumentsRow
							{row}
							href={links.document(row.id)}
							selected={selected === row.id}
							onOpen={(event) => open(row.id, event)}
						/>
					{/each}
				</ul>
			</section>
		{/each}
		{#if read.hasMore}
			<p data-testid="till-person-more" class="mt-4 text-center text-body-sm text-muted-foreground">
				{m.till_documents_more({}, options)}
			</p>
			<!-- Drawn again after each page: a page that left the end on screen asks for the next (`$shared/lib/near-end`). -->
			{#key read.pagesRead}
				<div use:nearEnd={loadMore} aria-hidden="true" class="h-px"></div>
			{/key}
		{/if}
	{/if}
</div>
