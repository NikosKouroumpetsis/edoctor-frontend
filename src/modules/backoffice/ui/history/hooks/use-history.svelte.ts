import { createInfiniteQuery, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { browser } from '$app/env';
import { readServerNow } from '$shared/lib/server-clock';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getSessionOptional } from '$shared/state/session';
import {
	readStaffHistoryFailure,
	staffHistoryEntryQuery,
	staffHistoryQuery
} from '$modules/backoffice/api/history';
import { staffHistoryDays } from '$modules/backoffice/lib/history';
import type { BackofficeHistoryAddress } from '$modules/backoffice/lib/paths';
import { canReadAllHistory } from '$modules/backoffice/lib/rights';
import type { HistoryEntryState, HistoryListView } from '../types';

const CLOCK_TICK_MS = 60_000;

/**
 * Screen 143 «Ιστορικό»: the list the address asks for (its kind and its words), page after page, and the action it names
 * — the list's own line when it holds it (written once, so nothing is read twice), else a read by its id. Whoever may not
 * read the whole history asks nothing. «Σήμερα» follows the server's clock, a minute at a time.
 */
export function useHistory(input: {
	address: () => BackofficeHistoryAddress;
	locale: () => SupportedLocale;
}) {
	const client = useQueryClient();
	const session = getSessionOptional();
	const allowed = $derived(canReadAllHistory(session?.staff?.role));
	const chosen = $derived(input.address().list);
	const entryId = $derived.by(() => {
		const address = input.address();
		return address.view === 'entry' ? address.entryId : null;
	});
	let now = $state(readServerNow());
	$effect(() => {
		const tick = setInterval(() => (now = readServerNow()), CLOCK_TICK_MS);
		return () => clearInterval(tick);
	});

	const list = createInfiniteQuery(() => ({
		...staffHistoryQuery({ kind: chosen.kind, query: chosen.q }),
		enabled: browser && allowed
	}));
	// Every field the page needs is READ every time (the library tells a result only what it saw read).
	const read = $derived({
		data: list.data,
		error: list.error,
		hasNextPage: list.hasNextPage,
		isFetchingNextPage: list.isFetchingNextPage,
		isFetchNextPageError: list.isFetchNextPageError
	});
	const entries = $derived(read.data?.pages.flatMap((page) => page.items) ?? []);
	const failure = $derived(read.error ? readStaffHistoryFailure(read.error) : null);
	const view = $derived.by((): HistoryListView => {
		if (!allowed || failure === 'denied') return 'denied';
		if (read.data === undefined) return failure && failure !== 'session' ? 'failed' : 'loading';
		if (entries.length > 0 || read.hasNextPage) return 'ready';
		return chosen.kind || chosen.q ? 'none' : 'empty';
	});

	const listed = $derived(entries.find((entry) => entry.id === entryId) ?? null);
	const single = createQuery(() => ({
		...staffHistoryEntryQuery(entryId ?? ''),
		enabled: browser && allowed && entryId !== null && listed === null
	}));
	// The open action stays when another choice takes its line out of the list: it is kept as the read above, personal too.
	$effect(() => {
		if (listed) client.setQueryData(staffHistoryEntryQuery(listed.id).queryKey, listed);
	});
	const alone = $derived({ data: single.data, error: single.error });
	const entry = $derived(listed ?? alone.data ?? null);
	const entryState = $derived.by((): HistoryEntryState => {
		if (entry) return 'ready';
		const refused = alone.error ? readStaffHistoryFailure(alone.error) : null;
		if (refused === null || refused === 'session') return 'loading';
		return refused === 'unknown' ? 'failed' : 'missing';
	});

	return {
		get view() {
			return view;
		},
		get days() {
			return staffHistoryDays(entries, now, input.locale());
		},
		get now() {
			return now;
		},
		get entryId() {
			return entryId;
		},
		get entry() {
			return entry;
		},
		get entryState() {
			return entryState;
		},
		get hasMore() {
			return read.hasNextPage;
		},
		get moreFailed() {
			return read.isFetchNextPageError;
		},
		/** Grows with each page read: a page that left the list's end on screen asks for the next. */
		get pagesRead() {
			return read.data?.pages.length ?? 0;
		},
		loadMore() {
			if (read.hasNextPage && !read.isFetchingNextPage) void list.fetchNextPage();
		},
		retry() {
			void list.refetch();
		},
		retryEntry() {
			void single.refetch();
		}
	};
}
