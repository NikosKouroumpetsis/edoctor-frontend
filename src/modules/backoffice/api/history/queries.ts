import { infiniteQueryOptions, queryOptions } from '@tanstack/svelte-query';
import { ApiError } from '$shared/lib/http';
import { staffQueryDefaults } from '$modules/backoffice/api/client';
import { backofficeQueryKeys } from '$modules/backoffice/api/keys';
import { getStaffHistoryEntry, listStaffHistory } from './endpoints';
import type { StaffHistoryEntry, StaffHistoryFilter, StaffHistoryPageFacts } from './types';

/** A page of «Ιστορικό», and the most a page may ask for (the server's own cap). */
export const STAFF_HISTORY_PAGE_LIMIT = 20;
const STAFF_HISTORY_LIMIT_MAX = 50;
/** The longest search the server takes (backend `shared/config/staff-history`); an address may carry a longer one. */
export const STAFF_HISTORY_SEARCH_MAX_LENGTH = 80;

/** An answer that is no page, or no action, is a failed read (never «none»), so the page may ask again. */
const notHistory = (path: string) => new ApiError('Not the history of the team', 0, path);

/**
 * Screen 143: the actions of the team for one choice, page after page by the server's cursor, newest first. Under the
 * history's root with every choice in its key, so a write that invalidates `history()` reads each of them again.
 */
export function staffHistoryQuery(asked: StaffHistoryFilter, limit = STAFF_HISTORY_PAGE_LIMIT) {
	const filter = {
		...asked,
		query: asked.query?.slice(0, STAFF_HISTORY_SEARCH_MAX_LENGTH).trim()
	};
	const size = Math.min(Math.max(Math.trunc(limit), 1), STAFF_HISTORY_LIMIT_MAX);
	return infiniteQueryOptions({
		queryKey: [
			...backofficeQueryKeys.history({
				kind: filter.kind,
				q: filter.query,
				doctorId: filter.doctorId
			}),
			filter.actorId ?? null,
			size
		] as const,
		queryFn: async ({ pageParam, signal }): Promise<StaffHistoryPageFacts> => {
			const page = await listStaffHistory({ ...filter, limit: size, cursor: pageParam }, signal);
			if (!page) throw notHistory('/staff-history');
			return page;
		},
		initialPageParam: undefined as string | undefined,
		getNextPageParam: (page) => page.nextCursor ?? undefined,
		staleTime: 30_000,
		...staffQueryDefaults
	});
}

/** One action (an address opened alone, or a row no list holds): written once by the server, so it is never read again. */
export function staffHistoryEntryQuery(entryId: string) {
	return queryOptions({
		queryKey: backofficeQueryKeys.historyEntry(entryId),
		queryFn: async ({ signal }): Promise<StaffHistoryEntry> => {
			const entry = await getStaffHistoryEntry(entryId, signal);
			if (!entry) throw notHistory('/staff-history/:entryId');
			return entry;
		},
		staleTime: Infinity,
		...staffQueryDefaults
	});
}
