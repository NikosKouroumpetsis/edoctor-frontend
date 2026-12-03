import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';

/** `GET /erp-financial-settings/office/payment-methods?officeId` as the contract writes it; it stays in `api/`. */
export type TillPaymentMethodsReadView = ApiResponseData<'listErpOfficePaymentMethods', 200>;

/** What the `PUT` answers: the menu as stored; it stays in `api/`. */
export type TillPaymentMethodsListView = ApiResponseData<'replaceErpOfficePaymentMethods', 200>;

/** The body of the `PUT`, the contract's own (never a `tenantUserId`). */
export type TillPaymentMethodsBody = ApiRequestBody<'replaceErpOfficePaymentMethods'>;

/** 🔴 D-W61-A2: the till's eight ways of payment, the contract's enum (`ErpPaymentMethodKind`). */
export type TillPaymentMethod =
	| 'cash'
	| 'credit'
	| 'deposit'
	| 'web-banking'
	| 'check'
	| 'free'
	| 'pos'
	| 'iris';

/** 🔴 D-W61-A2: who runs a card's or an IRIS's payment (`ErpPaymentMethodProvider`); `null` a way without a terminal. */
export type TillPaymentProvider =
	| 'none'
	| 'viva'
	| 'epay'
	| 'nbg'
	| 'nexi'
	| 'worldline'
	| 'webecr';

/**
 * FACTS of one row of an office's menu of payment (D-W61-A2, screen 97): its way, who runs it (`null` none), its place in
 * the menu (`-1` hidden, else 1 … 18) and whether it is switched on. Nothing else of the answer is kept (no id, no office,
 * no dates; U-65.6).
 */
export type TillPaymentMethodRow = {
	method: TillPaymentMethod;
	provider: TillPaymentProvider | null;
	priority: number;
	enabled: boolean;
};

/**
 * 🔴 D-W61-A2 · U-248: an office's menu as stored (`rows`, `[]` nobody saved one yet) and the ways its profile declares
 * (`profile`: `cash`, `pos`, `iris` from «Μετρητά · Κάρτα · IRIS»), which a menu nobody saved starts from.
 */
export type TillPaymentMethodsFacts = {
	rows: TillPaymentMethodRow[];
	profile: TillPaymentMethod[];
};
