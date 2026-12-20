import { queryOptions } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { getTillCreditPreview } from './endpoints';

/**
 * 🔴 D-W64-33 · U-65.6 (screen 132): the preview of ONE document's credit note, in the browser only, personal (gone at a
 * sign-out), under the documents' root — read anew each time the page opens (it reserves nothing, a number moves); a
 * refusal that is an answer (the session, the licence, not there) is never asked again.
 */
export function tillCreditPreviewQuery(documentId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.documentsCredit(documentId),
		queryFn: ({ signal }) => getTillCreditPreview(documentId, signal),
		staleTime: 0,
		refetchOnWindowFocus: 'always',
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
