import { infiniteQueryOptions, queryOptions } from '@tanstack/svelte-query';
import { personalQueryMeta } from '$shared/query';
import { TILL_CUSTOMERS_PAGE_ROWS } from '$modules/till/config';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	getTillArchivedCustomers,
	getTillCustomerCard,
	getTillCustomers,
	getTillCustomersOfTaxNumber,
	getTillPatientLinks
} from './endpoints';

/**
 * 🔴 D-W62-48 (screen 118): the doctor's active businesses for the words searched (quiet a moment and cleaned by the
 * caller, `''` every one), page after page as the end of the list nears the screen, each next one 50 further on while the
 * server's count says there are more — under `customers()` («Επαναφορά» reads it again), read each time the page opens,
 * personal (gone at a sign-out); one more try, never after a refusal that is an answer (`401`, `403`, `404`).
 */
export function tillCustomersQuery(search: string) {
	return infiniteQueryOptions({
		queryKey: tillQueryKeys.customersActive(search),
		queryFn: ({ pageParam, signal }) => getTillCustomers(search, pageParam, signal),
		initialPageParam: 0,
		getNextPageParam: (page, pages) => {
			const next = pages.length * TILL_CUSTOMERS_PAGE_ROWS;
			return page.items.length > 0 && next < page.total ? next : undefined;
		},
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/** 🔴 D-W62-42 · D-W62-48: the doctor's archived businesses, every page, the same way, under `customers()`. */
export function tillArchivedCustomersQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.customersArchived(),
		queryFn: ({ signal }) => getTillArchivedCustomers(signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W62-5K (α) (screen 119 «Νέος πελάτης»): the doctor's businesses of one tax number, asked once before the registry
 * (`fetchQuery`) — under `customers()`, personal, never kept (`gcTime 0`), never asked again by itself.
 */
export function tillCustomersOfTaxNumberQuery(taxNumber: string) {
	return queryOptions({
		queryKey: tillQueryKeys.customersOfTaxNumber(taxNumber),
		queryFn: ({ signal }) => getTillCustomersOfTaxNumber(taxNumber, signal),
		staleTime: 0,
		gcTime: 0,
		retry: false,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W62-55 (screen 119): one business's card under `customers()` (every write of a business reads it again) — read each
 * time the card opens, personal; never asked again after a refusal that is an answer (`404` another doctor's or none).
 */
export function tillCustomerCardQuery(traderId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.customerCard(traderId),
		queryFn: ({ signal }) => getTillCustomerCard(traderId, signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/** 🔴 D-W62-53 · D-W62-5F: the doctor's patients linked to a business (every one, or one patient's), the same way. */
export function tillPatientLinksQuery(patientId: string | null) {
	return queryOptions({
		queryKey: tillQueryKeys.patientLinks(patientId),
		queryFn: ({ signal }) => getTillPatientLinks(patientId, signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
