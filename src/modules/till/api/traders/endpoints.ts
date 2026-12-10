import {
	httpSessionDelete,
	httpSessionGet,
	httpSessionPatch,
	httpSessionPost
} from '$shared/lib/http';
import {
	TILL_CUSTOMERS_ARCHIVED_MAX_PAGES,
	TILL_CUSTOMERS_ARCHIVED_ROWS,
	TILL_CUSTOMERS_PAGE_ROWS
} from '$modules/till/config';
import {
	mapTillCustomerCard,
	mapTillCustomerRestored,
	mapTillCustomersPage,
	mapTillCustomerWritten,
	mapTillLookup,
	mapTillPatientLinks,
	mapTillRegistryCheck,
	mergeTillCustomers,
	toTillCustomerCreateBody,
	toTillCustomerUpdateBody
} from './map';
import type {
	TillCustomerArchiveBody,
	TillCustomerCard,
	TillCustomerCardView,
	TillCustomerChange,
	TillCustomerFacts,
	TillCustomerNew,
	TillCustomerRestoreBody,
	TillCustomersPage,
	TillCustomersPageView,
	TillCustomerView,
	TillCustomerWrittenView,
	TillLookup,
	TillLookupBody,
	TillLookupView,
	TillPatientLink,
	TillPatientLinksView,
	TillRegistryApplyBody,
	TillRegistryCheck,
	TillRegistryCheckBody,
	TillRegistryCheckView
} from './types';

export const TILL_TRADERS_PATH = '/erp-trader/traders';

/** 🔴 D-W62-42 · D-W62-55: one counterpart's address (its server id, escaped: one segment, whatever it holds). */
const onePath = (traderId: string) => `${TILL_TRADERS_PATH}/${encodeURIComponent(traderId)}`;
const restorePath = (traderId: string) => `${onePath(traderId)}/restore`;

/**
 * 🔴 D-W62-48 · D-W62-49 (screen 118, `w62-b4` §5): ONE page of the session's own doctor's active businesses, with the
 * cookies — only his customers (`type=customer`: never a supplier), for the words searched (`search`, the server finds the
 * name without accents or capitals and the tax number by its digits; none ⇒ every one), 50 from `offset`, the latest used
 * first. Nothing in the request names a doctor (no `tenantUserId`).
 */
export async function getTillCustomers(
	search: string,
	offset: number,
	signal?: AbortSignal
): Promise<TillCustomersPage> {
	return mapTillCustomersPage(
		await httpSessionGet<TillCustomersPageView>(TILL_TRADERS_PATH, {
			params: {
				type: 'customer',
				...(search ? { search } : {}),
				limit: TILL_CUSTOMERS_PAGE_ROWS,
				offset
			},
			signal
		}),
		TILL_CUSTOMERS_PAGE_ROWS
	);
}

/**
 * 🔴 D-W62-42 · D-W62-48: EVERY archived business of the session's own doctor (`archived=true`, `type=customer`), the latest
 * archived first — page after page (200 each, the contract's most) until the server's count is read, an empty page comes,
 * or the bound of pages is reached.
 */
export async function getTillArchivedCustomers(signal?: AbortSignal): Promise<TillCustomerFacts[]> {
	let customers: TillCustomerFacts[] = [];
	let offset = 0;
	for (let read = 0; read < TILL_CUSTOMERS_ARCHIVED_MAX_PAGES; read += 1) {
		const page = mapTillCustomersPage(
			await httpSessionGet<TillCustomersPageView>(TILL_TRADERS_PATH, {
				params: {
					type: 'customer',
					archived: true,
					limit: TILL_CUSTOMERS_ARCHIVED_ROWS,
					offset
				},
				signal
			}),
			TILL_CUSTOMERS_ARCHIVED_ROWS
		);
		customers = mergeTillCustomers(customers, page.items);
		offset += TILL_CUSTOMERS_ARCHIVED_ROWS;
		if (page.items.length === 0 || offset >= page.total) break;
	}
	return customers;
}

/**
 * 🔴 D-W62-5K (α) (screen 119 «Νέος πελάτης», the application's `w62-a5` Κρίσεις 4): the session's own doctor's businesses
 * the server finds for ONE tax number (`search` = its digits), active and archived — one page each (`type=customer`). The
 * caller tells the holder by the mask (U-169: the page never has the whole number of a saved business).
 */
export async function getTillCustomersOfTaxNumber(
	taxNumber: string,
	signal?: AbortSignal
): Promise<{ active: TillCustomerFacts[]; archived: TillCustomerFacts[] }> {
	const read = async (archived: boolean) =>
		mapTillCustomersPage(
			await httpSessionGet<TillCustomersPageView>(TILL_TRADERS_PATH, {
				params: {
					type: 'customer',
					search: taxNumber,
					...(archived ? { archived: true } : {}),
					limit: TILL_CUSTOMERS_PAGE_ROWS,
					offset: 0
				},
				signal
			}),
			TILL_CUSTOMERS_PAGE_ROWS
		).items;
	const [active, archived] = await Promise.all([read(false), read(true)]);
	return { active, archived };
}

/**
 * 🔴 D-W62-42 «Επαναφορά»: `POST …/{id}/restore` with the body `{}` — the business active again, its name for the toast
 * (nothing else of the answer is kept: the page reads its lists again).
 */
export async function restoreTillCustomer(traderId: string): Promise<string | null> {
	const body: TillCustomerRestoreBody = {};
	return mapTillCustomerRestored(
		await httpSessionPost<TillCustomerView>(restorePath(traderId), { body })
	);
}

/** What a write of one business answered: its id and its name, or a write that named nothing (an answer of nobody's). */
function written(view: TillCustomerWrittenView | null | undefined): { id: string; name: string } {
	const facts = mapTillCustomerWritten(view);
	if (!facts) throw new Error('ERP trader write answered nothing the page can name');
	return facts;
}

/**
 * 🔴 D-W62-55 (screen 119): one business's card (archived too), with its invoices — `null` an answer that names none; another
 * doctor's or an unknown id is the server's `404`.
 */
export async function getTillCustomerCard(
	traderId: string,
	signal?: AbortSignal
): Promise<TillCustomerCard | null> {
	return mapTillCustomerCard(
		await httpSessionGet<TillCustomerCardView>(onePath(traderId), { signal })
	);
}

/**
 * 🔴 D-W62-50 · D-W62-51 · D-W62-52 · D-W62-53: `PATCH` of one business — only what changed (never the tax number nor the
 * country, never a `tenantUserId`); its id and name.
 */
export async function updateTillCustomer(
	traderId: string,
	change: TillCustomerChange
): Promise<{ id: string; name: string }> {
	return written(
		await httpSessionPatch<TillCustomerWrittenView>(onePath(traderId), {
			body: toTillCustomerUpdateBody(change)
		})
	);
}

/** 🔴 D-W62-5B «Αρχειοθέτηση πελάτη»: `DELETE` (the server archives) with the body `{}`; its name, for the toast. */
export async function archiveTillCustomer(traderId: string): Promise<{ id: string; name: string }> {
	const body: TillCustomerArchiveBody = {};
	return written(await httpSessionDelete<TillCustomerWrittenView>(onePath(traderId), { body }));
}

/**
 * 🔴 D-W62-52 «Ενημέρωση από το μητρώο / VIES» and «Έλεγχος στο μητρώο»: the server asks the registry of the business's own
 * country for its own number (`{}`: nothing of the page) and answers what it found. 🔴 D-W62-5G: VIES is the real one on
 * the test server — a press here reaches the European Commission for a business of the EU.
 */
export async function checkTillCustomerRegistry(
	traderId: string
): Promise<TillRegistryCheck | null> {
	const body: TillRegistryCheckBody = {};
	return mapTillRegistryCheck(
		await httpSessionPost<TillRegistryCheckView>(`${onePath(traderId)}/registry-check`, { body })
	);
}

/** 🔴 D-W62-52 «Ενημέρωση στοιχείων» / «Χρήση στοιχείων μητρώου»: only the receipt goes back — the server writes its details. */
export async function applyTillCustomerRegistry(
	traderId: string,
	receiptId: string
): Promise<{ id: string; name: string }> {
	const body: TillRegistryApplyBody = { receiptId };
	return written(
		await httpSessionPost<TillCustomerWrittenView>(`${onePath(traderId)}/registry-apply`, { body })
	);
}

/** 🔴 D-W62-53 · D-W62-5F: the doctor's patients linked to a business — every one, or one patient's (`patientId`). */
export async function getTillPatientLinks(
	patientId: string | null,
	signal?: AbortSignal
): Promise<TillPatientLink[]> {
	return mapTillPatientLinks(
		await httpSessionGet<TillPatientLinksView>(`${TILL_TRADERS_PATH}/patient-links`, {
			params: patientId ? { patientId } : {},
			signal
		})
	);
}

/**
 * 🔴 D-W62-5C (111's flow): the registry asked for a new tax number — the ΑΑΔΕ's for Greece, VIES for another state of the
 * EU — always answered `200`. 🔴 D-W62-5G: VIES is the real one on the test server.
 */
export async function lookupTillTaxNumber(country: string, taxNumber: string): Promise<TillLookup> {
	const body: TillLookupBody = { country, taxNumber };
	return mapTillLookup(
		await httpSessionPost<TillLookupView>(`${TILL_TRADERS_PATH}/lookup`, { body })
	);
}

/**
 * 🔴 D-W62-54 · D-W62-5C «Αποθήκευση πελάτη»: `POST` of a new business; its id and name. A tax number the doctor already has
 * is the server's `409` with the holder in its `details` (`failure`'s `readTillCustomerHolder`).
 */
export async function createTillCustomer(
	customer: TillCustomerNew
): Promise<{ id: string; name: string }> {
	return written(
		await httpSessionPost<TillCustomerWrittenView>(TILL_TRADERS_PATH, {
			body: toTillCustomerCreateBody(customer)
		})
	);
}
