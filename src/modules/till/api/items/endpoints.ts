import {
	httpSessionDelete,
	httpSessionGet,
	httpSessionPatch,
	httpSessionPost,
	httpSessionPut
} from '$shared/lib/http';
import { TILL_ITEMS_MAX_PAGES, TILL_ITEMS_PAGE_ROWS } from '$modules/till/config';
import {
	mapTillAmountItem,
	mapTillItem,
	mapTillItemCatalogue,
	mapTillItemDefaults,
	mapTillItemDetail,
	mapTillItemReference,
	mapTillItemsFromServices,
	mapTillItemsPage,
	mapTillItemsSeeded,
	mapTillProfileServices,
	mapTillUnlinkedServices,
	mergeTillItems,
	toTillItemCreateBody,
	toTillItemsFromServicesBody,
	toTillItemsSeedBody,
	toTillItemUpdateBody
} from './map';
import type {
	TillAmountItem,
	TillAmountItemBody,
	TillAmountItemSavedView,
	TillAmountItemView,
	TillItemArchivedView,
	TillItemCatalogueEntry,
	TillItemCatalogueView,
	TillItemChange,
	TillItemDefaults,
	TillItemDefaultsView,
	TillItemDetailFacts,
	TillItemDetailView,
	TillItemFacts,
	TillItemInput,
	TillItemReference,
	TillItemReferenceView,
	TillItemsFromServicesInput,
	TillItemsFromServicesView,
	TillItemsPageView,
	TillItemsSeedChoice,
	TillItemsSeedView,
	TillItemView,
	TillItemWrittenView,
	TillProfileServiceChoice,
	TillProfileServicesView,
	TillUnlinkedService,
	TillUnlinkedServicesView
} from './types';

export const TILL_ITEMS_PATH = '/erp-item/items';

/** One item's own address (its server id, escaped: one segment, whatever it holds). */
const itemPath = (itemId: string) => `${TILL_ITEMS_PATH}/${encodeURIComponent(itemId)}`;

/** One item's action (`restore`), under its own address. */
const actionPath = (itemId: string, action: 'restore') => `${itemPath(itemId)}/${action}`;

/**
 * 🔴 D-W61-72 / 73 · §20.3: EVERY item of the session's own doctor, with the cookies — his active ones, or (`archived`) only
 * his archived ones, the latest archived first — page after page (100 each, the contract's most) until the server's count
 * is read, an empty page comes, or the bound of pages is reached; the page searches them in the browser. Nothing in the
 * request names a doctor (no `tenantUserId`), no word typed in «Αναζήτηση είδους» leaves the page.
 */
export async function getTillItems(
	archived: boolean,
	signal?: AbortSignal
): Promise<TillItemFacts[]> {
	let items: TillItemFacts[] = [];
	let offset = 0;
	for (let read = 0; read < TILL_ITEMS_MAX_PAGES; read += 1) {
		const page = mapTillItemsPage(
			await httpSessionGet<TillItemsPageView>(TILL_ITEMS_PATH, {
				params: {
					...(archived ? { archived: true } : {}),
					limit: TILL_ITEMS_PAGE_ROWS,
					offset
				},
				signal
			})
		);
		items = mergeTillItems(items, page.items);
		offset += TILL_ITEMS_PAGE_ROWS;
		if (page.items.length === 0 || offset >= page.total) break;
	}
	return items;
}

/**
 * 🔴 D-W61-B7 (screen 96, «Είδη και τιμές» of the first set-up): how many active items the session's own doctor has — one
 * row asked, the server's count read (`w61-b11` §4: `GET /erp-item/items?limit=1`).
 */
export async function getTillItemsCount(signal?: AbortSignal): Promise<number> {
	const page = mapTillItemsPage(
		await httpSessionGet<TillItemsPageView>(TILL_ITEMS_PATH, { params: { limit: 1 }, signal })
	);
	return Math.max(page.total, page.items.length);
}

/** 🔴 D-W61-74: the services of the session's own doctor's profile without an active item, the profile's order. */
export async function getTillUnlinkedServices(
	signal?: AbortSignal
): Promise<TillUnlinkedService[]> {
	return mapTillUnlinkedServices(
		await httpSessionGet<TillUnlinkedServicesView>(`${TILL_ITEMS_PATH}/services-without-item`, {
			signal
		})
	);
}

/**
 * 🔴 D-W61-73 · D-W61-79 «Επαναφορά»: `POST …/{id}/restore` with the body `{}` — the item active again (without its service
 * when another item took it meanwhile, §20.13), as the active list shows it.
 */
export async function restoreTillItem(itemId: string): Promise<TillItemFacts | null> {
	return mapTillItem(
		await httpSessionPost<TillItemView>(actionPath(itemId, 'restore'), { body: {} })
	);
}

/**
 * 🔴 D-W61-7A «Έτοιμα είδη»: `POST …/actions/seed-defaults` with the body `{}` — how many it made. 🔴 D-W61-A1 (screen 97):
 * with the starter items chosen and the prices given (`codes`, `prices`); an item the doctor holds is skipped.
 */
export async function seedTillItems(choice: TillItemsSeedChoice = {}): Promise<number> {
	return mapTillItemsSeeded(
		await httpSessionPost<TillItemsSeedView>(`${TILL_ITEMS_PATH}/actions/seed-defaults`, {
			body: toTillItemsSeedBody(choice)
		})
	);
}

/**
 * 🔴 D-W61-A1 (screen 97): the starter items as they would be born for the session's own doctor — their codes, words, type
 * and VAT (under «Απαλλαγή από ΦΠΑ σε όλα» only what is born at 0 %, maybe none).
 */
export async function getTillItemCatalogue(
	signal?: AbortSignal
): Promise<TillItemCatalogueEntry[]> {
	return mapTillItemCatalogue(
		await httpSessionGet<TillItemCatalogueView>(`${TILL_ITEMS_PATH}/catalogue`, { signal })
	);
}

/** 🔴 D-W61-89 (screen 105): ONE item of the session's own doctor, whole (`null` for an answer that is no item). */
export async function getTillItem(
	itemId: string,
	signal?: AbortSignal
): Promise<TillItemDetailFacts | null> {
	return mapTillItemDetail(await httpSessionGet<TillItemDetailView>(itemPath(itemId), { signal }));
}

/**
 * 🔴 D-W61-80 «Δημιουργία είδους»: `POST /erp-item/items` with every field of the form — the service of the profile when
 * named (a service another item had moves here, the server's one transaction) — the new item as the list shows it.
 */
export async function createTillItem(input: TillItemInput): Promise<TillItemDetailFacts | null> {
	return mapTillItemDetail(
		await httpSessionPost<TillItemWrittenView>(TILL_ITEMS_PATH, {
			body: toTillItemCreateBody(input)
		})
	);
}

/** 🔴 D-W61-80 / 89 «Αποθήκευση»: `PATCH /erp-item/items/{id}` with ONLY what changed — the item after it. */
export async function updateTillItem(
	itemId: string,
	change: TillItemChange
): Promise<TillItemDetailFacts | null> {
	return mapTillItemDetail(
		await httpSessionPatch<TillItemWrittenView>(itemPath(itemId), {
			body: toTillItemUpdateBody(change)
		})
	);
}

/**
 * 🔴 D-W61-84 · U-262 «Αρχειοθέτηση είδους»: `DELETE /erp-item/items/{id}` with the body `{}` (the contract's) — always an
 * archive, never an erase; the item, archived.
 */
export async function archiveTillItem(itemId: string): Promise<TillItemDetailFacts | null> {
	return mapTillItemDetail(
		await httpSessionDelete<TillItemArchivedView>(itemPath(itemId), { body: {} })
	);
}

/** 🔴 D-W61-81: every service of the session's own doctor's profile, its order, each with its active item. */
export async function getTillProfileServices(
	signal?: AbortSignal
): Promise<TillProfileServiceChoice[]> {
	return mapTillProfileServices(
		await httpSessionGet<TillProfileServicesView>(`${TILL_ITEMS_PATH}/profile-services`, {
			signal
		})
	);
}

/** The server's catalogues of an item (the reasons of exemption, the reduced rates); `null` for a broken answer. */
export async function getTillItemReference(
	signal?: AbortSignal
): Promise<TillItemReference | null> {
	return mapTillItemReference(
		await httpSessionGet<TillItemReferenceView>(`${TILL_ITEMS_PATH}/reference-data`, { signal })
	);
}

/** 🔴 U-253 · D-W61-82: the VAT a new item of the doctor's is born with and his issuer's scheme; `null` no answer. */
export async function getTillItemDefaults(signal?: AbortSignal): Promise<TillItemDefaults | null> {
	return mapTillItemDefaults(
		await httpSessionGet<TillItemDefaultsView>(`${TILL_ITEMS_PATH}/defaults`, { signal })
	);
}

/**
 * 🔴 D-W61-90 «Δημιουργία {ν} ειδών» (screen 106): `POST …/actions/from-services` — one item for each chosen service of the
 * session's own doctor, all or none (one transaction at the server), each tied to its service; the new items, in order.
 * The VAT is the server's (U-253): the body names a reason only under «Απαλλαγή από ΦΠΑ σε όλα» with services that carry
 * VAT. Nothing in the request names a doctor (no `tenantUserId`).
 */
export async function createTillItemsFromServices(
	input: TillItemsFromServicesInput
): Promise<TillItemFacts[]> {
	return mapTillItemsFromServices(
		await httpSessionPost<TillItemsFromServicesView>(`${TILL_ITEMS_PATH}/actions/from-services`, {
			body: toTillItemsFromServicesBody(input)
		})
	);
}

/** 🔴 D-W62-70 · U-272: the item «Ποσό» of the session's own doctor opens with (`NONE`: none), with the cookies. */
export async function getTillAmountItem(signal?: AbortSignal): Promise<TillAmountItem> {
	return mapTillAmountItem(
		await httpSessionGet<TillAmountItemView>(`${TILL_ITEMS_PATH}/amount-item`, { signal })
	);
}

/** 🔴 D-W62-78 «Να ανοίγει πάντα με αυτό το είδος»: `PUT …/amount-item` with the item's id alone — what it saves. */
export async function saveTillAmountItem(itemId: string): Promise<TillAmountItem> {
	const body: TillAmountItemBody = { itemId };
	return mapTillAmountItem(
		await httpSessionPut<TillAmountItemSavedView>(`${TILL_ITEMS_PATH}/amount-item`, { body })
	);
}
