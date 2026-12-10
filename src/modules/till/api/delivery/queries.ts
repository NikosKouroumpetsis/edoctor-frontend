import { queryOptions } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { getTillSaleFollowUp } from './endpoints';

/**
 * 🔴 D-W62-E8 · U-65.6 (screen 115 «Στείλτε ξανά»): what may be sent again, in the browser only, personal (gone at a
 * sign-out), under the receipt's key — read each time the window opens (nothing kept from the last), never after a refusal
 * that is an answer.
 */
export function tillSaleFollowUpQuery(documentId: string, officeId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.saleDoneFollowUp(documentId),
		queryFn: ({ signal }) => getTillSaleFollowUp(documentId, officeId, signal),
		staleTime: 0,
		gcTime: 0,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
