import { untrack } from 'svelte';
import { createInfiniteQuery } from '@tanstack/svelte-query';
import { browser } from '$app/environment';
import { msUntilNextPlatformDay } from '$shared/lib/format-day-time';
import { ApiError } from '$shared/lib/http';
import { readServerNow } from '$shared/lib/server-clock';
import { getSessionOptional } from '$shared/state/session';
import {
	tillPersonDocumentsPagesQuery,
	type TillDocumentFacts,
	type TillDocumentsDay,
	type TillDocumentsPerson
} from '$modules/till/api/documents';
import { tillHomeDay } from '$modules/till/lib/home';
import type { TillPersonView } from '../types';

/**
 * Wave 6.4 · screen 139 «Παραστατικά στον ασθενή και στην επιχείρηση» (D-W64-A8; `docs.js` `shown` with `V.who`): the list
 * of 130 for ONE person — READS ONLY. ONE read of the person's documents (73's key or 119's id), page after page by the
 * server's cursor as the end of the list nears the screen; its first page carries the money of all of them (`summary`), every
 * page each of its days' net — read only while it is `wanted` (below 1128 a document stands alone). No search, no filters,
 * no period: nothing of the person in the page's memory.
 */
export function useTillPerson(
	person: () => TillDocumentsPerson,
	wanted: () => boolean = () => true
) {
	const session = getSessionOptional();
	let now = $state(readServerNow());
	// S-34.1: the day turns at the platform's midnight («Σήμερα · …», «Χθες · …»).
	$effect(() => {
		const timer = setTimeout(() => (now = readServerNow()), msUntilNextPlatformDay(now));
		return () => clearTimeout(timer);
	});
	const today = $derived(tillHomeDay(now));

	const list = createInfiniteQuery(() => ({
		...tillPersonDocumentsPagesQuery(person()),
		enabled: browser && wanted()
	}));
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
	const view = $derived.by((): TillPersonView => {
		if (read.data === undefined) return read.isError ? 'failed' : 'loading';
		return documents.length > 0 ? 'list' : 'empty';
	});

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
		/** The rows read so far, in the server's order, each once. */
		get documents() {
			return documents;
		},
		/** Each day's net the server told, each day once. */
		get nets() {
			return nets;
		},
		/** The money of all the person's documents (the first page's) — the head's line, never summed here. */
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
		}
	};
}

export type TillPerson = ReturnType<typeof useTillPerson>;
