import { queryOptions } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { TILL_HOME_POLL_MS } from '$modules/till/config';
import { getTillOpenCart, getTillSaleCart } from './endpoints';

/**
 * 🔴 D-W61-B6 · U-65.6 (screen 96): the office's open receipt, in the browser only, personal (gone at a sign-out), under the
 * day's root; again every 60″ while the page shows and when it comes back to the front (a receipt begun on the phone shows
 * here), never after a refusal that is an answer.
 */
export function tillOpenCartQuery(officeId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.dayCart(officeId),
		queryFn: ({ signal }) => getTillOpenCart(officeId, signal),
		refetchInterval: (query) => (isFinalTillRefusal(query.state.error) ? false : TILL_HOME_POLL_MS),
		refetchIntervalInBackground: false,
		refetchOnWindowFocus: 'always',
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W62-6B · D-W62-69 (screen 107): ONE receipt, in the browser only, personal, under the sale's root — every write puts
 * its answer here (`setQueryData`); again when the page comes back to the front (another device of the office may have
 * changed it), never after a refusal that is an answer.
 */
export function tillSaleCartQuery(cartId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.saleCart(cartId),
		queryFn: ({ signal }) => getTillSaleCart(cartId, signal),
		refetchOnWindowFocus: 'always',
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
