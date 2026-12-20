import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';
import type { TillPaymentProvider } from '$modules/till/api/payment-methods';

/** `GET /erp-financial-document/payment-attempts/{id}` as the contract writes it (D-W62-C0); it stays in `api/`. */
export type TillSaleRunView = ApiResponseData<'getErpPaymentAttemptById', 200>;

/** `POST …/payment-attempts/{id}/cancel` (D-W62-C1): 113's only write. */
export type TillSaleRunCancelBody = ApiRequestBody<'cancelErpPaymentAttempt'>;

/** `POST …/payment-attempts/{id}/decision` (D-W62-D2 · D7): 114's statement of what the terminal showed. */
export type TillSaleRunDecisionBody = ApiRequestBody<'decideErpPaymentAttempt'>;

/** 🔴 D-W62-D2: what `decision` / `verify` answer — the page's closed fields of the read, beside the old till's. */
export type TillSaleRunAnswerView =
	| ApiResponseData<'decideErpPaymentAttempt', 200>
	| ApiResponseData<'verifyErpPaymentAttempt', 200>;

/** `POST …/payment-attempts/{id}/verify` (D-W62-D2 · D7): «Ρωτήστε ξανά τον πάροχο» — it only asks. */
export type TillSaleRunVerifyBody = ApiRequestBody<'verifyErpPaymentAttempt'>;

/** What the doctor states the terminal showed (D-130: a claim, checked with the provider after). */
export type TillSaleRunDecision = 'approve' | 'decline';

/**
 * 🔴 D-W62-D0 · DD: how a payment that did not end in «Πληρώθηκε» stands, a closed list from the server's ONE point — the
 * bank declined; «Άκυρο» at the terminal, in the provider's app, on the device; the doctor's own cancel before anything
 * opened; out of time by the device's word; closed by the server with no answer; another refusal with no charge; not
 * known (a WebECR waiting for a statement); stated «Δεν πληρώθηκε»; support's; the target device's answer still awaited.
 */
export type TillSaleRunOutcome =
	| 'declined'
	| 'cancelled-at-terminal'
	| 'cancelled-in-provider-app'
	| 'cancelled-on-device'
	| 'cancelled-before-start'
	| 'timed-out'
	| 'closed-without-answer'
	| 'failed'
	| 'uncertain'
	| 'declared-not-paid'
	| 'manual-review'
	| 'awaiting-target-answer';

/** 🔴 D-W62-D0 (U-65.6): the provider's last word about an uncertain payment, one closed word — never its text. */
export type TillSaleRunProviderSays = 'approved' | 'declined' | 'cancelled' | 'no-answer';

/**
 * 🔴 D-W62-C0 · C7: the phase of a running payment, a closed list — the server's four while it runs (started, waiting for
 * the target device, at the provider, asking the provider after the WebECR wait) and the settled ones by their status.
 */
export type TillSaleRunPhase =
	| 'started'
	| 'awaiting-target'
	| 'at-provider'
	| 'asking-provider'
	| 'approved'
	| 'declined'
	| 'cancelled'
	| 'failed'
	| 'expired'
	| 'uncertain'
	| 'manual-review';

/** Where it is paid: the device that asked for it, a WebECR terminal, or another device of the office (by its name). */
export type TillSaleRunPlace = {
	kind: 'this-device' | 'webecr' | 'target-device';
	name: string | null;
	provider: TillPaymentProvider;
};

/**
 * 🔴 D-W62-DE (round B of 115, `w62-b14b`): a running payment's place with the server's id of that place — the target
 * device's station or the WebECR terminal's record (never a TID); none for the device that asked for it.
 */
export type TillSaleRunPlaceOf = TillSaleRunPlace & { id: string | null };

/** `GET /erp-financial-document/payment-attempts` (D-W62-ED): the payments of one document, the newest first. */
export type TillSaleRunListView = ApiResponseData<'listErpPaymentAttempts', 200>;

/** How the receipt reaches the patient once paid: the way, the recipient ONLY as the server masked it, where it prints. */
export type TillSaleRunDelivery = {
	method: 'PRINT' | 'SMS' | 'EMAIL' | null;
	recipientMasked: string | null;
	printsOnTarget: boolean;
};

/**
 * FACTS of one running payment for screen 113 (D-W62-C0 · C7 · CB, U-65.6, U-169): the closed fields of the page alone —
 * its phase, where and how (card or IRIS), the amount, the receipt's series and number, how many lines, the customer's
 * name as 107 shows it, the receipt's way; how long the wait that runs has left WHEN the server answered (`leftMs`,
 * `expiresAt − serverNow`, never the device's clock) with the page's monotonic time of that answer (`readAt`); the
 * server's pace, whether `…/cancel` would take it, the issued document and the receipt it belongs to. 🔴 D-W62-D0 (114):
 * how it ended (`outcome`), when it began and the server's own now (instants of the server, ms), whether it waits for a
 * statement, when the server closes a target device's wait, the provider's last word and when it was asked. Never the
 * provider's own words, codes or evidence, a whole mobile or email, a tax number.
 */
export type TillSaleRun = {
	id: string;
	phase: TillSaleRunPhase;
	place: TillSaleRunPlaceOf;
	method: 'card' | 'iris';
	amountInCents: number;
	series: { name: string | null; code: string; number: number };
	itemCount: number;
	customerName: string | null;
	delivery: TillSaleRunDelivery;
	leftMs: number | null;
	readAt: number;
	pollMs: number;
	cancellable: boolean;
	documentId: string | null;
	cartId: string | null;
	outcome: TillSaleRunOutcome | null;
	startedAt: number | null;
	serverAt: number | null;
	awaitsDecision: boolean;
	closesAt: number | null;
	providerSays: TillSaleRunProviderSays | null;
	providerCheckedAt: number | null;
};

/** 🔴 D-W64-42 · D-W64-4D: what a payment is, the attempt's own kind (`kind`) — never the kind of its instruction. */
export type TillSaleRunKind = 'sale' | 'refund';

/**
 * 🔴 D-W64-64 (screen 135 «Θέλουν προσοχή»): the latest payment of a card document the pending list names — its server id
 * and whether it is a refund (133) rather than a sale (113 / 114), by the attempt's own kind.
 */
export type TillAttemptRef = { id: string; refund: boolean };

/**
 * 🔴 w64-w7d · D-W64-7D (screen 136): where a card payment that has not closed stands — on the terminal or its device
 * (`running`), nobody knows the end of it and the doctor declares it (`uncertain`), or with support, who alone closes it
 * (`review`, the server's `MANUAL_REVIEW`). ONE state for 131 (by the document's status) and 135 / 96 (by the category).
 */
export type TillCardState = 'running' | 'uncertain' | 'review';

/**
 * 🔴 D-W64-7C (screen 136, w64-w7c): where ONE payment's own page is, by its id alone — a refund (133, by the original it
 * cancels, else its credit note) or a sale: its receipt (`cartId`, 113 / 114) and the document it is of (131). Nothing else
 * of the payment is kept.
 */
export type TillPaymentPlace = {
	refund: boolean;
	cartId: string | null;
	documentId: string | null;
	originalId: string | null;
};

/** 🔴 D-W64-42: a document a card refund names — its server id, its series' code and its number. */
export type TillRefundDocument = { id: string; code: string; number: number };

/**
 * 🔴 D-W64-42 (screen 133 «Επιστροφή σε εξέλιξη»): ONE card refund as FACTS — 113's facts of the attempt (the credit note
 * it waits for is its document: its series, number, amount and way) with the credit note and the original it cancels
 * (`null` once that original is gone).
 */
export type TillRefundRun = TillSaleRun & {
	refund: { creditNote: TillRefundDocument; original: TillRefundDocument | null };
};
