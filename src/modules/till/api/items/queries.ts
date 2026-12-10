import { queryOptions } from '@tanstack/svelte-query';
import { ApiError } from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import { isFinalTillRefusal } from '$modules/till/api/failure';
import { tillQueryKeys } from '$modules/till/api/keys';
import {
	getTillAmountItem,
	getTillItem,
	getTillItemCatalogue,
	getTillItemDefaults,
	getTillItemReference,
	getTillItems,
	getTillItemsCount,
	getTillProfileServices,
	getTillUnlinkedServices,
	TILL_ITEMS_PATH
} from './endpoints';
import type { TillItemDefaults, TillItemReference } from './types';

/**
 * 🔴 D-W61-72 / 73 · U-65.6: the doctor's items — his active ones, or (`archived`) his archived ones, every page — in the
 * browser only (a doctor's read, with the cookies), personal (gone at a sign-out); read each time the page opens, never by
 * itself while the doctor searches in it; one more try, never after a refusal that is an answer (`401`, `403`, `404`).
 */
export function tillItemsQuery(archived: boolean) {
	return queryOptions({
		queryKey: tillQueryKeys.itemsOf(archived),
		queryFn: ({ signal }) => getTillItems(archived, signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W61-B7 (screen 96): how many active items the doctor has — whether «Είδη και τιμές» is set up — the same way, read
 * again when the page comes back to the front (an item made in another tab shows at once).
 */
export function tillItemsCountQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.itemsCount(),
		queryFn: ({ signal }) => getTillItemsCount(signal),
		refetchOnWindowFocus: 'always',
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/** 🔴 D-W61-74: the services of the doctor's profile without an item (the note of screen 104), the same way. */
export function tillUnlinkedServicesQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.itemsUnlinked(),
		queryFn: ({ signal }) => getTillUnlinkedServices(signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W61-89 (screen 105): ONE item of the doctor's, whole, the same way — `null` an answer that is no item (the page
 * leaves for the list, as for one that is not there).
 */
export function tillItemQuery(itemId: string) {
	return queryOptions({
		queryKey: tillQueryKeys.itemOne(itemId),
		queryFn: ({ signal }) => getTillItem(itemId, signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/** 🔴 D-W61-81: the services of the doctor's profile, each with its active item («Υπηρεσία στο προφίλ»), the same way. */
export function tillProfileServicesQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.itemsProfileServices(),
		queryFn: ({ signal }) => getTillProfileServices(signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 U-253 · D-W61-82: the VAT a new item is born with and the issuer's «Ειδικό καθεστώς ΦΠΑ» — under `items()`, so every
 * write of an item reads it again (`servicesOnDefault` moves with them); an answer that is no pair is a failed read.
 */
export function tillItemDefaultsQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.itemsDefaults(),
		queryFn: async ({ signal }): Promise<TillItemDefaults> => {
			const read = await getTillItemDefaults(signal);
			if (!read) throw new ApiError('Not a VAT pair', 0, `${TILL_ITEMS_PATH}/defaults`);
			return read;
		},
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/**
 * The server's catalogues of an item (the 31 reasons of exemption, the reduced rates): the same for every doctor and no
 * write changes them — read once per tab (`staleTime: Infinity`, the 103's tax catalogue's way); a broken answer fails.
 */
export function tillItemReferenceQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.itemReference(),
		queryFn: async ({ signal }): Promise<TillItemReference> => {
			const read = await getTillItemReference(signal);
			if (!read || read.exemptions.length === 0) {
				throw new ApiError('Not a catalogue', 0, `${TILL_ITEMS_PATH}/reference-data`);
			}
			return read;
		},
		staleTime: Infinity,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W61-A1 (screen 97): the starter items as the server would make them for the doctor — under `items()` (a write of an
 * item, or of the issuer's scheme through the screen, reads it again); read each time the step opens, never by itself.
 */
export function tillItemCatalogueQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.itemsCatalogue(),
		queryFn: ({ signal }) => getTillItemCatalogue(signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}

/**
 * 🔴 D-W62-70 · D-W62-75 (screen 108): the item «Ποσό» opens with — under `items()`, so a write of an item (an archive
 * makes it fall back) reads it again; read each time the page opens, never by itself.
 */
export function tillAmountItemQuery() {
	return queryOptions({
		queryKey: tillQueryKeys.itemsAmount(),
		queryFn: ({ signal }) => getTillAmountItem(signal),
		staleTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: (failures, error) => !isFinalTillRefusal(error) && failures < 1,
		meta: personalQueryMeta
	});
}
