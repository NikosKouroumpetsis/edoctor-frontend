import { infiniteQueryOptions, queryOptions } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	TILL_DOCUMENTS_PAGE_ROWS,
	TILL_HOME_POLL_MS,
	TILL_PERSON_CARD_ROWS
} from '$modules/till/config';
import {
	getTillAttention,
	getTillDayTakings,
	getTillDocuments,
	getTillPersonDocuments,
	getTillReceipts,
	getTillUnbilled
} from './endpoints';
import type { TillDocumentsPerson, TillDocumentsQuery } from './types';

/**
 * 🔴 D-W61-B6 · U-65.6 (screen 96): every read of the day of one office in the browser only (a doctor's read, with the
 * cookies), personal (gone at a sign-out), under the day's root; again every 60″ while the page shows (never in the
 * background, «Σήμερα»'s D-W51-24) and at once when it comes back to the front; one more try, never after a refusal that
 * is an answer (`401`, `403`, `404`) — nor a clock that keeps asking it.
 */
const day = {
	refetchInterval: (query: { state: { error: unknown } }) =>
		isFinalTillRefusal(query.state.error) ? false : TILL_HOME_POLL_MS,
	refetchIntervalInBackground: false,
	refetchOnWindowFocus: 'always' as const,
	retry: (failures: number, error: unknown) => !isFinalTillRefusal(error) && failures < 1
};

/** «Εισπράξεις σήμερα»: the daily report of `date` (`YYYY-MM-DD`). */
export function tillDayTakingsQuery(officeId: string, date: string) {
	return queryOptions({
		...day,
		queryKey: tillQueryKeys.dayTakings(officeId, date),
		queryFn: ({ signal }) => getTillDayTakings(officeId, date, signal),
		meta: personalQueryMeta
	});
}

/**
 * «Θέλουν προσοχή» — rewritten by D-W64-62 (before: of one office): of every office, ONE read for 96 and 135 (the same key:
 * 135 opens on what 96 read, a send now reads it again for both).
 */
export function tillAttentionQuery() {
	return queryOptions({
		...day,
		queryKey: tillQueryKeys.dayAttention(),
		queryFn: ({ signal }) => getTillAttention(signal),
		meta: personalQueryMeta
	});
}

/** «Τελευταίες αποδείξεις»: of `date`, or (`null`, an ended licence) of any day. */
export function tillReceiptsQuery(officeId: string, date: string | null) {
	return queryOptions({
		...day,
		queryKey: tillQueryKeys.dayReceipts(officeId, date),
		queryFn: ({ signal }) => getTillReceipts(officeId, date, signal),
		meta: personalQueryMeta
	});
}

/** «Ραντεβού χωρίς απόδειξη» (both licences): the completed appointments of `date` that have no receipt. */
export function tillUnbilledQuery(officeId: string, date: string) {
	return queryOptions({
		...day,
		queryKey: tillQueryKeys.dayUnbilled(officeId, date),
		queryFn: ({ signal }) => getTillUnbilled(officeId, date, signal),
		meta: personalQueryMeta
	});
}

/** 🔴 D-W64-12 (screen 130): a filter's own words — the key of its reads (the same filter, the same answer). */
export function tillDocumentsKey(query: TillDocumentsQuery): string {
	return JSON.stringify([
		query.search,
		query.from,
		query.to,
		[...query.kinds].sort(),
		[...query.methods].sort(),
		[...query.states].sort(),
		[...query.officeIds].sort()
	]);
}

const list = {
	staleTime: 0,
	refetchOnWindowFocus: false,
	refetchOnReconnect: false,
	retry: (failures: number, error: unknown) => !isFinalTillRefusal(error) && failures < 1
};

/**
 * 🔴 D-W64-14 · D-W64-15 (screen 130 «Παραστατικά»): the documents of a filter page by page — 25 a page, each next one by the
 * cursor the page before named, while it names one — under `documents()`, read each time the page opens, personal (gone
 * at a sign-out); one more try, never after a refusal that is an answer (`401`, `403`, `404`).
 */
export function tillDocumentsQuery(query: TillDocumentsQuery) {
	return infiniteQueryOptions({
		...list,
		queryKey: tillQueryKeys.documentsList(tillDocumentsKey(query)),
		queryFn: ({ pageParam, signal }) =>
			getTillDocuments(query, pageParam, TILL_DOCUMENTS_PAGE_ROWS, signal),
		initialPageParam: null as string | null,
		getNextPageParam: (page) => page.nextCursor ?? undefined,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W64-14 (screen 130, «Εμφάνιση {ν} παραστατικών»): how many documents the filters' choices keep before they apply —
 * the server's `summary.count` of ONE row's page; under `documents()`, personal, the same tries.
 */
export function tillDocumentsCountQuery(query: TillDocumentsQuery) {
	return queryOptions({
		...list,
		queryKey: tillQueryKeys.documentsCount(tillDocumentsKey(query)),
		queryFn: async ({ signal }) => (await getTillDocuments(query, null, 1, signal)).summary,
		meta: personalQueryMeta
	});
}

/** 🔴 D-W64-A6 · D-W64-A8: a person's own words — the key of its reads (the same kind and id, the same answer). */
export function tillDocumentsPersonKey(person: TillDocumentsPerson): string {
	return `${person.kind}:${person.id}`;
}

/**
 * 🔴 D-W64-A6 (screen 139, 73's «Αποδείξεις»): ONE read — the person's three latest documents with the money of all of them
 * (`summary`), under `documents()`, personal (gone at a sign-out); one more try, never after a refusal that is an answer.
 */
export function tillPersonDocumentsQuery(person: TillDocumentsPerson) {
	return queryOptions({
		...list,
		queryKey: tillQueryKeys.documentsPerson(tillDocumentsPersonKey(person), TILL_PERSON_CARD_ROWS),
		queryFn: ({ signal }) => getTillPersonDocuments(person, null, TILL_PERSON_CARD_ROWS, signal),
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W64-A8 (screen 139, the list for one): the person's documents page by page — 25 a page, each next one by the cursor
 * the page before named — under `documents()`, personal, the same tries.
 */
export function tillPersonDocumentsPagesQuery(person: TillDocumentsPerson) {
	return infiniteQueryOptions({
		...list,
		queryKey: tillQueryKeys.documentsPerson(tillDocumentsPersonKey(person), 'pages'),
		queryFn: ({ pageParam, signal }) =>
			getTillPersonDocuments(person, pageParam, TILL_DOCUMENTS_PAGE_ROWS, signal),
		initialPageParam: null as string | null,
		getNextPageParam: (page) => page.nextCursor ?? undefined,
		meta: personalQueryMeta
	});
}
