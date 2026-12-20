import { untrack } from 'svelte';
import { createInfiniteQuery, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { useDebouncedValue } from '$shared/lib/debounce';
import { msUntilNextPlatformDay } from '$shared/lib/format-day-time';
import { ApiError } from '$shared/lib/http';
import { readServerNow } from '$shared/lib/server-clock';
import { getSessionOptional } from '$shared/state/session';
import {
	tillDocumentsCountQuery,
	tillDocumentsQuery,
	type TillDocumentFacts,
	type TillDocumentKind,
	type TillDocumentsDay,
	type TillDocumentsState,
	type TillDocumentsSummary
} from '$modules/till/api/documents';
import {
	TILL_DOCUMENTS_COUNT_DEBOUNCE_MS,
	TILL_DOCUMENTS_SEARCH_DEBOUNCE_MS
} from '$modules/till/config';
import {
	tillDocumentsChoiceCount,
	tillDocumentsNoChoices,
	tillDocumentsQueryOf,
	tillDocumentsSameChoices,
	tillDocumentsSearch,
	tillDocumentsSpan,
	tillDocumentsToggle,
	tillDocumentsTyped,
	type TillDocumentsChoices,
	type TillDocumentsPay,
	type TillDocumentsPeriod,
	type TillDocumentsRange
} from '$modules/till/lib/documents';
import { tillHomeDay } from '$modules/till/lib/home';
import type { TillDocumentsView } from '../types';
import { recallTillDocuments, rememberTillDocuments } from './memory';

const copyOf = (choices: TillDocumentsChoices): TillDocumentsChoices => ({
	kinds: [...choices.kinds],
	methods: [...choices.methods],
	states: [...choices.states],
	office: choices.office
});

/**
 * Wave 6.4 · screen 130 «Παραστατικά» (D-W64-11 … 1D; `docs.js` Screen 130): the doctor's documents and what the page does
 * with them — READS ONLY.
 * - ONE read of the list for the words searched (quiet a moment, cleaned, at most 100), the period (its days on the Greek
 *   calendar up to the server's today, the week from Monday) and the filters — every office unless one is chosen —, page
 *   after page by the server's cursor as the end of the list nears the screen; its first page carries the money of the
 *   whole filter, every page each of its days' net.
 * - «Περίοδος»: a ready period applies at once; «Από - έως» waits for its two days and «Εμφάνιση».
 * - «Φίλτρα»: choices on a draft until «Εμφάνιση {ν} παραστατικών» (ν the server's count of the draft, asked once the
 *   choices rest); closing the window forgets the draft.
 * - The words, the period and the choices live in the page's memory alone (no address, no storage, D-W62-48); 🔴
 *   D-W64-2E (screen 131): kept there for the list's other place (96's pill ⇔ the list beside a document), read once.
 */
export function useTillDocuments() {
	const session = getSessionOptional();
	const client = useQueryClient();
	const kept = recallTillDocuments(client);

	let now = $state(readServerNow());
	// S-34.1: the day turns at the platform's midnight, and the periods with it.
	$effect(() => {
		const timer = setTimeout(() => (now = readServerNow()), msUntilNextPlatformDay(now));
		return () => clearTimeout(timer);
	});
	const today = $derived(tillHomeDay(now));
	// «Από - έως» starts on this month (its first day up to today), as the page opened.
	const opened = tillHomeDay(readServerNow());

	let typed = $state(kept?.typed ?? '');
	let period = $state<TillDocumentsPeriod>(kept?.period ?? 'all');
	let range = $state<TillDocumentsRange>(
		kept && kept.range.from && kept.range.to
			? kept.range
			: { from: `${opened.slice(0, 8)}01`, to: opened }
	);
	let choices = $state<TillDocumentsChoices>(
		kept ? copyOf(kept.choices) : tillDocumentsNoChoices()
	);
	// 🔴 D-W64-2E: what the list shows now, for its other place — never `back` (only a document's «‹» says it).
	$effect(() => {
		const memory = { typed, period, range: { ...range }, choices: copyOf(choices), back: false };
		untrack(() => rememberTillDocuments(client, memory));
	});

	let periodOpen = $state(false);
	let periodDraft = $state<TillDocumentsPeriod>('all');
	let rangeDraft = $state<TillDocumentsRange>({ from: '', to: '' });
	let filtersOpen = $state(false);
	let draft = $state<TillDocumentsChoices>(tillDocumentsNoChoices());

	const words = useDebouncedValue(
		() => tillDocumentsSearch(typed),
		TILL_DOCUMENTS_SEARCH_DEBOUNCE_MS
	);
	const query = $derived(tillDocumentsQueryOf(words.current, period, range, choices, today));
	const list = createInfiniteQuery(() => ({ ...tillDocumentsQuery(query), enabled: browser }));
	// 🔴 Every field the page needs is READ every time (the library tells a result only what it saw read, 66's gotcha).
	const read = $derived({
		data: list.data,
		isError: list.isError,
		error: list.error,
		hasMore: list.hasNextPage,
		more: list.isFetchingNextPage
	});

	const pages = $derived(read.data?.pages ?? []);
	const documents = $derived(
		pages.reduce<TillDocumentFacts[]>(
			(all, page) => [
				...all,
				...page.items.filter((row) => !all.some((known) => known.id === row.id))
			],
			[]
		)
	);
	const nets = $derived(
		pages.reduce<TillDocumentsDay[]>(
			(all, page) => [
				...all,
				...page.days.filter((day) => !all.some((known) => known.day === day.day))
			],
			[]
		)
	);
	const summary = $derived(pages[0]?.summary ?? null);
	const choiceCount = $derived(tillDocumentsChoiceCount(choices));
	const narrowed = $derived(period !== 'all' || choiceCount > 0);

	const view = $derived.by((): TillDocumentsView => {
		if (read.data === undefined) return read.isError ? 'failed' : 'loading';
		if (documents.length > 0) return 'list';
		return words.current || narrowed ? 'none' : 'empty';
	});

	// «Εμφάνιση {ν} παραστατικών»: the count of the draft — the list's own while the draft is what applies.
	const unchanged = $derived(tillDocumentsSameChoices(draft, choices));
	const draftQuery = useDebouncedValue(
		() => tillDocumentsQueryOf(words.current, period, range, draft, today),
		TILL_DOCUMENTS_COUNT_DEBOUNCE_MS
	);
	const counted = createQuery(() => ({
		...tillDocumentsCountQuery(draftQuery.current),
		enabled: browser && filtersOpen && !unchanged,
		// The last count stays on the button while the next is on its way (`keepPreviousData`, the search's filters).
		placeholderData: (previous: TillDocumentsSummary | null | undefined) => previous
	}));
	const countRead = $derived({ data: counted.data, fetching: counted.isFetching });
	// The last count known stays on the button while the draft's first is on its way (the list's own, then the draft's).
	const draftCount = $derived(
		unchanged ? (summary?.count ?? null) : (countRead.data?.count ?? summary?.count ?? null)
	);

	// One refusal ends the session once, however often the page draws itself again.
	let ended: unknown = null;
	$effect(() => {
		const error = read.error;
		if (!(error instanceof ApiError && error.status === 401) || error === ended) return;
		ended = error;
		untrack(() => session?.expire({}));
	});

	return {
		get view() {
			return view;
		},
		/** The platform's today (`YYYY-MM-DD`). */
		get today() {
			return today;
		},
		/** The search as typed (at most 100). */
		get typed() {
			return typed;
		},
		/** The words the rows answer (the quiet, cleaned ones), `''` for every document. */
		get words() {
			return words.current;
		},
		search(next: string) {
			typed = tillDocumentsTyped(next);
		},
		get period() {
			return period;
		},
		/** The days the period keeps (`null` every day). */
		get span() {
			return tillDocumentsSpan(period, today, range);
		},
		get choices() {
			return choices;
		},
		get choiceCount() {
			return choiceCount;
		},
		/** A period or a filter narrows the list. */
		get narrowed() {
			return narrowed;
		},
		/** The rows read so far, in the server's order, each once. */
		get documents() {
			return documents;
		},
		/** Each day's net the server told, each day once. */
		get nets() {
			return nets;
		},
		/** The money of the whole filter (the first page's). */
		get summary() {
			return summary;
		},
		get hasMore() {
			return read.hasMore;
		},
		/** How many pages are read (the end of the list is drawn again after each, `$shared/lib/near-end`). */
		get pagesRead() {
			return pages.length;
		},
		loadMore() {
			if (read.hasMore && !read.more) void list.fetchNextPage();
		},
		retry() {
			void list.refetch();
		},
		/** «Καθαρισμός φίλτρων»: no words, every day, no choice. */
		clearAll() {
			typed = '';
			period = 'all';
			choices = tillDocumentsNoChoices();
		},

		get periodOpen() {
			return periodOpen;
		},
		get periodDraft() {
			return periodDraft;
		},
		get rangeDraft() {
			return rangeDraft;
		},
		openPeriod() {
			periodDraft = period;
			rangeDraft = { ...range };
			periodOpen = true;
		},
		closePeriod() {
			periodOpen = false;
		},
		/** A ready period applies at once; «Από - έως» shows its two days first. */
		pickPeriod(next: TillDocumentsPeriod) {
			periodDraft = next;
			if (next === 'range') return;
			period = next;
			periodOpen = false;
		},
		setRange(edge: 'from' | 'to', day: string) {
			rangeDraft = { ...rangeDraft, [edge]: day };
		},
		/** Whether «Από - έως» has its two days. */
		get rangeReady() {
			return tillDocumentsSpan('range', today, rangeDraft) !== null;
		},
		/** «Εμφάνιση» of «Από - έως»: its two days, in their order. */
		showRange() {
			const span = tillDocumentsSpan('range', today, rangeDraft);
			if (!span) return;
			range = span;
			period = 'range';
			periodOpen = false;
		},

		get filtersOpen() {
			return filtersOpen;
		},
		get draft() {
			return draft;
		},
		/** The draft's count (`null` while it is asked for the first time). */
		get draftCount() {
			return draftCount;
		},
		get counting() {
			return !unchanged && countRead.fetching;
		},
		openFilters() {
			draft = copyOf(choices);
			filtersOpen = true;
		},
		closeFilters() {
			filtersOpen = false;
		},
		toggleKind(kind: TillDocumentKind) {
			draft = { ...draft, kinds: tillDocumentsToggle(draft.kinds, kind) };
		},
		toggleMethod(method: TillDocumentsPay) {
			draft = { ...draft, methods: tillDocumentsToggle(draft.methods, method) };
		},
		toggleState(state: TillDocumentsState) {
			draft = { ...draft, states: tillDocumentsToggle(draft.states, state) };
		},
		pickOffice(officeId: string | null) {
			draft = { ...draft, office: officeId };
		},
		clearDraft() {
			draft = tillDocumentsNoChoices();
		},
		applyFilters() {
			choices = copyOf(draft);
			filtersOpen = false;
		}
	};
}

export type TillDocuments = ReturnType<typeof useTillDocuments>;
