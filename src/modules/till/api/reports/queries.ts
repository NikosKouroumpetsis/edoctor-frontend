import { queryOptions } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { getTillReport } from './endpoints';
import type { TillReportQuery } from './types';

/** 🔴 D-W64-81: a period's own words — the key of its read (the same period, the same answer). */
export function tillReportKey(query: TillReportQuery): string {
	return JSON.stringify([
		query.from,
		query.to,
		query.unit,
		query.officeId,
		query.compare?.from ?? null,
		query.compare?.to ?? null
	]);
}

/**
 * 🔴 D-W64-81 (screen 137 «Αναφορές»): one period in the browser only (a doctor's read, with the cookies), personal (gone at
 * a sign-out), under `documents()` — so the issue of any document makes every report old with the lists; read each time
 * the page asks it, never again in the background or on focus; one more try, never after a refusal that is an answer
 * (`401`, `403`, `404`).
 */
export function tillReportQuery(query: TillReportQuery) {
	return queryOptions({
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures: number, error: unknown) => !isFinalTillRefusal(error) && failures < 1,
		queryKey: tillQueryKeys.documentsReport(tillReportKey(query)),
		queryFn: ({ signal }) => getTillReport(query, signal),
		meta: personalQueryMeta
	});
}
