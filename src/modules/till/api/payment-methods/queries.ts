import { queryOptions } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import { getTillPaymentMethodsOfOffices } from './endpoints';

/**
 * 🔴 D-W61-A3 · U-65.6 (screen 97): the menus of payment of the offices of a till, in the browser only (a doctor's read, with
 * the cookies), personal (gone at a sign-out); keyed by the offices; read each time the page opens and never by itself
 * while a step is worked on; one more try, never after a refusal that is an answer (`401`, `403`, `404`).
 */
export function tillPaymentMethodsQuery(officeIds: readonly string[]) {
	return queryOptions({
		queryKey: tillQueryKeys.paymentMethodsOf(officeIds),
		queryFn: ({ signal }) => getTillPaymentMethodsOfOffices(officeIds, signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
