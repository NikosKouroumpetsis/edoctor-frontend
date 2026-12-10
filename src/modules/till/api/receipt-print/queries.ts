import { queryOptions } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { tillQueryKeys } from '$modules/till/api/keys';
import { getTillSaleReceiptPrint } from './endpoints';

/**
 * 🔴 D-W62-E9 · U-65.6 (screen 115, the browser's print): ONE press of «Εκτύπωση» — a NEW read of the receipt's print model
 * under the press's own key, in the browser only, personal (gone at a sign-out), never kept (`gcTime: 0`, the print
 * removes it), read ONCE (no retry, no read again on focus or on a timer).
 */
export function tillSaleReceiptPrintQuery(documentId: string, press: number) {
	return queryOptions({
		queryKey: tillQueryKeys.salePrint(documentId, press),
		queryFn: ({ signal }) => getTillSaleReceiptPrint(documentId, signal),
		staleTime: 0,
		gcTime: 0,
		retry: false,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		refetchInterval: false,
		meta: personalQueryMeta
	});
}
