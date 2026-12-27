import { createInfiniteQuery } from '@tanstack/svelte-query';
import { browser } from '$app/env';
import { readServerNow } from '$shared/lib/server-clock';
import { getSessionOptional } from '$shared/state/session';
import { readStaffHistoryFailure, staffHistoryQuery } from '$modules/backoffice/api/history';
import { canReadAllHistory } from '$modules/backoffice/lib/rights';
import type { RecentActionsView } from '../types';

const RECENT_ACTIONS_LIMIT = 5;
const CLOCK_TICK_MS = 60_000;

/**
 * «Τελευταίες ενέργειες» (screens 142 and 146): the latest actions about one doctor, or of one member, and the older ones
 * a page at a time. The support is asked for only with a doctor named (the server's own rule), and for it a line has no
 * page of its own to open (`opensPage` false): it opens in its place.
 */
export function useRecentActions(input: {
	doctorId: () => string | undefined;
	actorId: () => string | undefined;
	limit: () => number | undefined;
}) {
	const session = getSessionOptional();
	const opensPage = $derived(canReadAllHistory(session?.staff?.role));
	const allowed = $derived(opensPage || Boolean(input.doctorId()));
	let now = $state(readServerNow());
	$effect(() => {
		const tick = setInterval(() => (now = readServerNow()), CLOCK_TICK_MS);
		return () => clearInterval(tick);
	});

	const list = createInfiniteQuery(() => ({
		...staffHistoryQuery(
			{ doctorId: input.doctorId(), actorId: input.actorId() },
			input.limit() ?? RECENT_ACTIONS_LIMIT
		),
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
	const view = $derived.by((): RecentActionsView => {
		if (read.data === undefined) {
			if (failure === null || failure === 'session') return 'loading';
			return failure === 'denied' ? 'denied' : 'failed';
		}
		return entries.length === 0 && !read.hasNextPage ? 'empty' : 'ready';
	});

	return {
		get allowed() {
			return allowed;
		},
		get opensPage() {
			return opensPage;
		},
		get now() {
			return now;
		},
		get entries() {
			return entries;
		},
		get view() {
			return view;
		},
		get hasMore() {
			return read.hasNextPage;
		},
		get loadingMore() {
			return read.isFetchingNextPage;
		},
		get moreFailed() {
			return read.isFetchNextPageError;
		},
		loadMore() {
			if (read.hasNextPage && !read.isFetchingNextPage) void list.fetchNextPage();
		},
		retry() {
			void list.refetch();
		}
	};
}
