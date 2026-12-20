import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';
import type { TillSaleRunPlaceOf } from '$modules/till/api/attempts';
import type { TillPaymentProvider } from '$modules/till/api/payment-methods';

/** `GET /erp-financial-document/documents/{id}/refund-preview` as the contract writes it (D-W64-33); it stays in `api/`. */
export type TillCreditPreviewView = ApiResponseData<'getErpFinancialDocumentRefundPreview', 200>;

/** `POST /erp-financial-document/documents/{id}/actions/refund`: its body and its answer as the contract writes them. */
export type TillCreditBody = ApiRequestBody<'refundErpFinancialDocument'>;
export type TillCreditIssuedView = ApiResponseData<'refundErpFinancialDocument', 201>;

/** 🔴 D-W64-44: `POST …/payment-attempts/{id}/cash-instead` — its body and its answer (the credit note in cash). */
export type TillCreditCashBody = ApiRequestBody<'refundErpPaymentAttemptInCash'>;
export type TillCreditCashView = ApiResponseData<'refundErpPaymentAttemptInCash', 201>;

/**
 * 🔴 D-W64-33 (`w64-b3` §8): why a document takes no credit note NOW, the server's closed list — the till is not active
 * (U-245.7), it is no completed sale, it is a credit note itself, it carries a live one, its office has no default credit
 * series of its kind (D-W64-32).
 */
export type TillCreditRefusal =
	| 'licence-not-active'
	| 'not-completed'
	| 'credit-note'
	| 'already-credited'
	| 'no-credit-series';

/** 🔴 D-W64-33: what the credit note is — of a retail receipt (11.4) or of an invoice (5.2). */
export type TillCreditKind = 'retail' | 'invoice';

/** 🔴 D-W64-33: a way the money may go back, as the refund itself takes it (`payment.method`). */
export type TillCreditMethod = 'cash' | 'pos' | 'iris';

/** 🔴 D-W64-33 (R-2): why a card or an IRIS cannot take the money back — a provider without refunds, IRIS of Viva alone. */
export type TillCreditUnavailable = 'provider-unsupported' | 'iris-viva-only';

/**
 * 🔴 D-W64-33 · D-W64-47: one way back — its method, the provider and the place of the payment (a card, an IRIS, with the
 * server's id of its station or terminal: D-W64-41 sends the refund there), whether it takes the money back and why not.
 */
export type TillCreditWay = {
	method: TillCreditMethod;
	provider: TillPaymentProvider | null;
	place: TillSaleRunPlaceOf | null;
	available: boolean;
	unavailable: TillCreditUnavailable | null;
};

/**
 * 🔴 D-W64-33 (screen 132): FACTS of a credit note of one document before it is issued — whether it may be issued now and
 * why not, its kind, the series and the number it takes (never reserved), the ways back (the server's default first), how
 * it reaches the patient by default (the recipient ONLY masked, U-169), the page's two notices (the document not yet
 * transmitted; the series held by a card refund that did not end).
 */
export type TillCreditPreview = {
	allowed: boolean;
	reason: TillCreditRefusal | null;
	kind: TillCreditKind | null;
	series: { code: string; nextNumber: number } | null;
	ways: TillCreditWay[];
	delivery: { method: 'PRINT' | 'SMS' | 'EMAIL'; recipientMasked: string | null };
	notices: { notTransmitted: boolean; busy: { attemptId: string | null } | null };
};

/**
 * 🔴 D-W64-3A · D-W64-35 (screen 132 «Έκδοση πιστωτικού»): the ONE refund of a press — in cash, or 🔴 D-W64-47 · D-W64-41 to
 * the card / IRIS with its provider and the station it was paid on (`targetStationId`; none: the server finds it, and a
 * WebECR goes to the original's terminal), how it reaches the patient with a mobile / an email typed now (the stored one
 * otherwise), this browser's station; the series the server's own (D-W64-32: no `documentSeries`).
 */
export type TillCreditPlan = {
	/** 🔴 D-W64-47: the card (`pos`) or the IRIS it goes back to; absent: cash (D-W64-35). */
	method?: Exclude<TillCreditMethod, 'cash'>;
	provider?: TillPaymentProvider;
	targetStationId?: string;
	delivery: 'PRINT' | 'SMS' | 'EMAIL';
	phone?: string;
	email?: string;
	printStationId?: string;
};

/**
 * 🔴 D-W64-34 · D-W64-47: what a refund answered — the credit note (its id) and, for one to the card / IRIS, the payment
 * that now runs for it (133); `null` for cash.
 */
export type TillCreditIssued = { documentId: string; attemptId: string | null };
