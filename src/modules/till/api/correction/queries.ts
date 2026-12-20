import { queryOptions } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { getTillNextSeriesNumber } from './endpoints';

/**
 * 🔴 D-W64-51 (screen 134): the next free number of ONE refused document's series, under `documents()` — read each time
 * the page opens (another document may take it meanwhile), personal (gone at a sign-out); one more try, never after a
 * refusal that is an answer.
 */
export function tillNextSeriesNumberQuery(documentId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.documentsNextNumber(documentId),
		queryFn: ({ signal }) => getTillNextSeriesNumber(documentId, signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
