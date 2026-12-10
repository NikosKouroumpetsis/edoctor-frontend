import { queryOptions } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	getTillOfficeMenu,
	getTillOfficeMenusOfOffices,
	getTillPaymentMethodsOfOffices
} from './endpoints';

/**
 * 🔴 D-W62-13 · D-W62-15 (screens 120 and 96): ONE office's menu with `configured`, the same way — under the menus' root
 * (a write of «Τρόποι πληρωμής» or of the first set-up reads it again), read each time the page opens and never by itself
 * while the menu is worked on (a focus does not undo a change not saved).
 */
export function tillOfficeMenuQuery(officeId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.officeMenu(officeId),
		queryFn: ({ signal }) => getTillOfficeMenu(officeId, signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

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

/**
 * 🔴 D-W62-1A (screen 97): the menus of the offices of a till with `configured` — whether each one works, 120's and 96's
 * rule — under the menus' root (a write of the first set-up reads them again), the same way as the menus themselves.
 */
export function tillOfficeMenusQuery(officeIds: readonly string[]) {
	return queryOptions({
		queryKey: tillQueryKeys.officeMenusOf(officeIds),
		queryFn: ({ signal }) => getTillOfficeMenusOfOffices(officeIds, signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
