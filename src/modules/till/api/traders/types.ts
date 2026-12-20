import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';
import type { TillDocumentsSummary } from '$modules/till/api/documents';
import type { TillPaymentMethod } from '$modules/till/api/payment-methods';

/** `GET /erp-trader/traders` as the contract writes it (a page, its total and the archived count); it stays in `api/`. */
export type TillCustomersPageView = ApiResponseData<'listErpTraders', 200>;

/** What «Επαναφορά» answers (the counterpart active again); only its name is kept, for the toast. */
export type TillCustomerView = ApiResponseData<'restoreErpTrader', 200>;

/** The body of «Επαναφορά», the contract's own (`{}`: never a `tenantUserId`). */
export type TillCustomerRestoreBody = ApiRequestBody<'restoreErpTrader'>;

/**
 * 🔴 D-W62-48 (`118-customers.html` «Γραμμή»): where a business was checked — the ΑΑΔΕ registry (`registry`, no word of
 * its own), VIES (`vies`, «ελέγχθηκε στο VIES»), or typed by hand when the registry did not answer (`none`, «χωρίς έλεγχο
 * στο μητρώο»).
 */
export type TillCustomerCheck = 'registry' | 'vies' | 'none';

/**
 * 🔴 D-W62-40 · D-W62-48 (U-169): one business of the doctor as the page shows it — its id, its name, the LAST FOUR letters
 * or digits of its tax number (never more: the server sends it masked, and the page keeps only what the mask shows), its
 * country (ISO, capitals) and city, whether it is also a patient of the doctor, where it was checked, how many invoices it
 * has and the day of the latest, and when it was archived. Nothing else of the answer is kept.
 */
export type TillCustomerFacts = {
	id: string;
	name: string;
	taxTail: string;
	country: string;
	city: string | null;
	patient: boolean;
	check: TillCustomerCheck;
	invoices: number;
	lastInvoiceAt: string | null;
	archivedAt: string | null;
};

/** One page of the businesses in the server's order, the count of the whole filter and of the archived ones. */
export type TillCustomersPage = {
	items: TillCustomerFacts[];
	total: number;
	archivedTotal: number;
	offset: number;
};

/** 🔴 D-W62-55: `GET /erp-trader/traders/{id}` as the contract writes it (the card, archived too); it stays in `api/`. */
export type TillCustomerCardView = ApiResponseData<'getErpTrader', 200>;

/** What a write of one business answers (`POST`, `PATCH`, `DELETE`, `registry-apply`): only its id and name are kept. */
export type TillCustomerWrittenView = ApiResponseData<'updateErpTrader', 200>;

/** 🔴 D-W62-50 · D-W62-51 · D-W62-53: the body of a change, the contract's own (never a `tenantUserId`). */
export type TillCustomerUpdateBody = ApiRequestBody<'updateErpTrader'>;

/** 🔴 D-W62-54: the body of «Αποθήκευση πελάτη», the contract's own. */
export type TillCustomerCreateBody = ApiRequestBody<'createErpTrader'>;

/** The body of «Αρχειοθέτηση πελάτη» (`{}`). */
export type TillCustomerArchiveBody = ApiRequestBody<'archiveErpTrader'>;

/** 🔴 D-W62-52: the body of the registry's check (`{}`) and its answer. */
export type TillRegistryCheckBody = ApiRequestBody<'checkErpTraderRegistry'>;
export type TillRegistryCheckView = ApiResponseData<'checkErpTraderRegistry', 200>;

/** 🔴 D-W62-52: the body of the update from the registry (`{ receiptId }`: never a value of the registry's). */
export type TillRegistryApplyBody = ApiRequestBody<'applyErpTraderRegistry'>;

/** 🔴 D-W62-53: `GET …/traders/patient-links` as the contract writes it. */
export type TillPatientLinksView = ApiResponseData<'listErpTraderPatientLinks', 200>;

/** The registry's lookup of a new tax number (`POST …/traders/lookup`): its body and its answer, always `200`. */
export type TillLookupBody = ApiRequestBody<'lookupErpTrader'>;
export type TillLookupView = ApiResponseData<'lookupErpTrader', 200>;

/**
 * 🔴 D-W62-55: how one document of a business stands — issued, an invoice a credit note cancelled, the credit note. 🔴
 * D-W64-A5 (screen 139, the card's rows are the list's first): one the AADE refused, a card payment that still runs.
 */
export type TillCustomerDocumentState = 'issued' | 'cancelled' | 'credit' | 'rejected' | 'progress';

/**
 * 🔴 D-W62-55 (`sale.js` `cuCard` `inv`): one of the five latest documents of a business — its series and number («ΤΠΥ-Α 39»),
 * the instant it was issued, its amount as issued (a credit note's too, in its cents), its state, and for a credit note the
 * series and number of the invoice it cancels.
 */
export type TillCustomerDocument = {
	id: string;
	label: string;
	issuedAt: string;
	amountCents: number;
	state: TillCustomerDocumentState;
	creditOf: string | null;
	/** 🔴 D-W64-A5 · D-W64-A7: its way of payment (the first payment's), for «{ποσό} · {τρόπος}»; `null` none. */
	method: TillPaymentMethod | null;
};

/**
 * 🔴 D-W62-55: the invoices of a business — how many (a cancelled one counted), their amount less the issued credit notes,
 * the first and the latest, every issued document with the credit notes (6.4's «Όλα τα τιμολόγια»), and the five latest.
 */
export type TillCustomerInvoices = {
	count: number;
	totalCents: number;
	firstAt: string | null;
	lastAt: string | null;
	documents: number;
	recent: TillCustomerDocument[];
	/**
	 * 🔴 D-W64-A5 · D-W64-A7 (screen 139): the `summary` of the business's list itself — its head «{ν} τιμολόγια · {ποσό} · {κ}
	 * πιστωτικό {ποσό}» like the list's; `null` an answer without it.
	 */
	summary: TillDocumentsSummary | null;
};

/**
 * 🔴 D-W62-50 · D-W62-55 (U-169): one business's card, field by field — its id, the details the invoice prints (name, the
 * LAST FOUR characters of its tax number, country, address, postal code, city, tax office, activity), its phone, its email
 * for the invoices ONLY as the server's mask (a whole one is never kept), where and when it was checked, the patient it is
 * (a server id), when it was archived, and its invoices. Nothing else of the answer is kept.
 */
export type TillCustomerCard = {
	id: string;
	name: string;
	taxTail: string;
	country: string;
	address: string | null;
	postalCode: string | null;
	city: string | null;
	taxOffice: string | null;
	activity: string | null;
	phone: string | null;
	emailMasked: string | null;
	check: TillCustomerCheck;
	checkedAt: string | null;
	patientId: string | null;
	archivedAt: string | null;
	invoices: TillCustomerInvoices;
};

/** 🔴 D-W62-52: a detail of a business that comes from the tax registry and, once it checked it, changes only from it. */
export type TillRegistryField =
	| 'name'
	| 'taxOffice'
	| 'address'
	| 'postalCode'
	| 'city'
	| 'activity';

/** 🔴 D-W62-52: what the registry says of each detail, `null` where it says nothing. */
export type TillRegistryDetails = Record<TillRegistryField, string | null>;

/** 🔴 D-W62-52: a detail the registry writes otherwise — the business's value and the registry's. */
export type TillRegistryChange = { field: TillRegistryField; current: string; registry: string };

/**
 * 🔴 D-W62-52 · D-W62-5B (`w62-b5` §2, §9.5): what «Ενημέρωση από το μητρώο / VIES» and «Έλεγχος στο μητρώο» answered — the
 * same details (the check is today's now), changed ones (each field, the registry's details and the receipt the update
 * brings back), the tax number not found, or a registry that does not answer; which registry, and when. The registry's own
 * code is never kept (U-65.6): the page tells these four apart and nothing else.
 */
export type TillRegistryCheck = {
	outcome: 'same' | 'changed' | 'not-found' | 'unavailable';
	provider: 'registry' | 'vies' | 'none';
	checkedAt: string | null;
	changes: TillRegistryChange[];
	registry: TillRegistryDetails | null;
	receiptId: string | null;
};

/**
 * 🔴 D-W62-5C · D-W62-A3 (the flow of the tax number, 111's): what the registry answered for a new tax number — found (which
 * registry, when, its details and the receipt a write brings back), not found, or it does not answer. The number itself is
 * never read back from the answer: the page keeps what was typed, and shows only its last four.
 */
export type TillLookup =
	| {
			kind: 'found';
			provider: 'registry' | 'vies';
			checkedAt: string | null;
			details: TillRegistryDetails;
			receiptId: string;
	  }
	| { kind: 'not-found' }
	| { kind: 'down' };

/** 🔴 D-W62-53: a patient of the doctor linked to an active business (the patient's id, the business's id and name). */
export type TillPatientLink = { patientId: string; traderId: string; name: string };

/**
 * 🔴 D-W62-50 · D-W62-51 · D-W62-52 · D-W62-53: a change of one business as the page sends it — the details typed by hand of
 * one never checked, its contact (`email: null` removes it, an email left out stays), the patient it is (`null` unlinks).
 * The tax number and the country never travel (they never change after the creation).
 */
export type TillCustomerChange = {
	name?: string;
	address?: string;
	postalCode?: string;
	city?: string;
	taxOffice?: string | null;
	activity?: string | null;
	phone?: string | null;
	email?: string | null;
	patientId?: string | null;
};

/**
 * 🔴 D-W62-54 · D-W62-5C · D-W62-AE: a new business as «Αποθήκευση πελάτη» sends it — the tax number as typed (its digits,
 * or an EU number), its country, and its details typed by hand, or the registry's receipt (never the registry's values).
 */
export type TillCustomerNew =
	| {
			country: string;
			taxNumber: string;
			name: string;
			address: string;
			postalCode: string;
			city: string;
			taxOffice: string | null;
			activity: string | null;
	  }
	| { country: string; taxNumber: string; receiptId: string };
