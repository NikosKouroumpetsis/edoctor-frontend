import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';

/** `GET /erp-financial-settings/office/payment-methods?officeId` as the contract writes it; it stays in `api/`. */
export type TillPaymentMethodsReadView = ApiResponseData<'listErpOfficePaymentMethods', 200>;

/** What the `PUT` answers: the menu as stored; it stays in `api/`. */
export type TillPaymentMethodsListView = ApiResponseData<'replaceErpOfficePaymentMethods', 200>;

/** The body of the `PUT`, the contract's own (never a `tenantUserId`). */
export type TillPaymentMethodsBody = ApiRequestBody<'replaceErpOfficePaymentMethods'>;

/**
 * 🔴 D-W62-13: `GET /erp-financial-settings/bundle?officeId` as the contract writes it — screen 120 keeps only the office's
 * menu with `configured` and its WebECR terminals' names; it stays in `api/`.
 */
export type TillOfficeBundleView = ApiResponseData<'getErpFinancialSettingsBundle', 200>;

/**
 * 🔴 D-W61-A2: the till's ways of payment, the contract's enum (`ErpPaymentMethodKind`) — 🔴 U-289 · D-W62-11: nine with
 * «IRIS από απόσταση» (`iris-remote`, no terminal).
 */
export type TillPaymentMethod =
	| 'cash'
	| 'credit'
	| 'deposit'
	| 'web-banking'
	| 'check'
	| 'free'
	| 'pos'
	| 'iris'
	| 'iris-remote';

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
 * the menu (`-1` hidden, else 1 … 19) and whether it is switched on. Nothing else of the answer is kept (no id, no office,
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

/**
 * 🔴 D-W62-13 (screen 120): one row of an office's menu as the checkout computes it (`bundle.office.paymentMethods`) — the
 * stored row or its default, and whether its way is set up for the office (`configured`: a terminal for a card or IRIS,
 * always for a way without one). «Δουλεύει» = `priority > 0 && enabled && configured` (`w62-b1` §2).
 */
export type TillOfficeMenuRow = TillPaymentMethodRow & { configured: boolean };

/** 🔴 D-W62-3C: a WebECR terminal of the office that works — its name (the doctor's own; `null` none) and the bank's TID. */
export type TillOfficeWebEcrTerminal = { name: string | null; tid: string };

/**
 * 🔴 D-W62-13 · U-290 (screen 120): an office's whole menu (19 rows, the server's order: the visible ones by place, then the
 * hidden ones) and the office's WebECR terminals that work (enabled and activated, the server's own rule), each by its
 * name and TID — the line under «Κάρτα» (D-W62-3C: «Τερματικό {TID}» without a name). Nothing else of the bundle is kept
 * (U-169: no key's mask, no ids).
 */
export type TillOfficeMenuFacts = {
	rows: TillOfficeMenuRow[];
	webEcrTerminals: TillOfficeWebEcrTerminal[];
};
