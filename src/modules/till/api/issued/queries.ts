import { queryOptions } from '@tanstack/svelte-query';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { TILL_SALE_RUN_SLOW_POLL_MS } from '$modules/till/config';
import { getTillSaleIssued } from './endpoints';
import { isTillSaleIssuedSettled } from './map';
import type { TillSaleIssued } from './types';

/**
 * 🔴 D-W62-E5: when the receipt is read again — at the server's pace while the transmission or a send still moves; never
 * once everything settled, for an answer that is no receipt of the page, or after a refusal that is an answer (the
 * session, the licence, not there); every 10″ after a 429 (slower, never broken).
 */
export function tillSaleIssuedPace(
	issued: TillSaleIssued | null | undefined,
	error: unknown
): number | false {
	if (issued === null || (issued && isTillSaleIssuedSettled(issued))) return false;
	if (isFinalTillRefusal(error)) return false;
	if (error instanceof ApiError && error.status === 429) return TILL_SALE_RUN_SLOW_POLL_MS;
	return issued?.pollMs ?? false;
}

/**
 * 🔴 D-W62-E4 · E5 · U-65.6 (screen 115): ONE issued receipt, in the browser only, personal (gone at a sign-out), under the
 * sale's root — read again at the server's pace while something moves and the page is in front; a refusal that is an
 * answer is never asked again.
 */
export function tillSaleIssuedQuery(documentId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.saleDone(documentId),
		queryFn: ({ signal }) => getTillSaleIssued(documentId, signal),
		refetchInterval: (query) => tillSaleIssuedPace(query.state.data, query.state.error),
		refetchIntervalInBackground: false,
		refetchOnWindowFocus: 'always',
		staleTime: 0,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
