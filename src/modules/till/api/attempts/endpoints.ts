import { httpSessionGet, httpSessionPost } from '$shared/lib/http';
import { mapTillPaymentPlace, mapTillRefundRun, mapTillSaleRun, mapTillSaleRunIdOf } from './map';
import type {
	TillPaymentPlace,
	TillRefundRun,
	TillSaleRun,
	TillSaleRunAnswerView,
	TillSaleRunCancelBody,
	TillSaleRunDecision,
	TillSaleRunDecisionBody,
	TillSaleRunListView,
	TillSaleRunVerifyBody,
	TillSaleRunView
} from './types';

export const TILL_PAYMENT_ATTEMPTS_PATH = '/erp-financial-document/payment-attempts';

/** `/erp-financial-document/payment-attempts/<id>` — one payment (its server id, escaped). */
const attemptPath = (attemptId: string) =>
	`${TILL_PAYMENT_ATTEMPTS_PATH}/${encodeURIComponent(attemptId)}`;

/**
 * 🔴 D-W62-C0 · C8 (screen 113): ONE running payment of the session's doctor, with the cookies — its page's facts, stamped
 * with the page's monotonic clock at the answer (`performance.now()`, never the device's date); `null` for an answer that
 * is no payment of this page. A read only: opening the page writes nothing.
 */
export async function getTillSaleRun(
	attemptId: string,
	signal?: AbortSignal
): Promise<TillSaleRun | null> {
	const view = await httpSessionGet<TillSaleRunView>(attemptPath(attemptId), { signal });
	return mapTillSaleRun(view, performance.now());
}

/**
 * 🔴 D-W64-42 (screen 133 «Επιστροφή σε εξέλιξη»): ONE card refund of the session's doctor, with the cookies — the same read
 * as 113 (`…/payment-attempts/{id}`), its facts and the credit note with the original it cancels, stamped with the page's
 * monotonic clock; `null` for an answer that is no refund of this page (a sale, a void). A read only.
 */
export async function getTillRefundRun(
	attemptId: string,
	signal?: AbortSignal
): Promise<TillRefundRun | null> {
	const view = await httpSessionGet<TillSaleRunView>(attemptPath(attemptId), { signal });
	return mapTillRefundRun(view, performance.now());
}

/**
 * 🔴 D-W64-7C (screen 136, w64-w7c): where ONE payment's own page is (`…/payment-attempts/{id}`, the same read as 113), with
 * the cookies; `null` for an answer that is no payment. A read only.
 */
export async function getTillPaymentPlace(
	attemptId: string,
	signal?: AbortSignal
): Promise<TillPaymentPlace | null> {
	const view = await httpSessionGet<TillSaleRunView>(attemptPath(attemptId), { signal });
	return mapTillPaymentPlace(view);
}

/**
 * 🔴 D-W62-ED (screen 96 «Θέλουν προσοχή»): the newest payment of ONE document of an office — its id, or `null` when the
 * document has none. A read only, with the cookies (one row: the list is the newest first).
 */
export async function getTillSaleRunOf(
	documentId: string,
	officeId: string,
	signal?: AbortSignal
): Promise<string | null> {
	const view = await httpSessionGet<TillSaleRunListView>(TILL_PAYMENT_ATTEMPTS_PATH, {
		params: { documentId, officeId, limit: 1 },
		signal
	});
	return mapTillSaleRunIdOf(view, documentId);
}

/**
 * 🔴 D-W62-C1 · C9 (screen 113 «Ακύρωση» / «Άλλος τρόπος πληρωμής»): the payment closed before its terminal or device opened
 * it — `user_cancelled_before_launch` with the page's id of this press (`clientResultId`: the same id again replays the
 * first answer, never a second cancel). The server refuses it once it opened (409), as it judges `cancellable`.
 */
export async function cancelTillSaleRun(attemptId: string, clientResultId: string): Promise<void> {
	const body: TillSaleRunCancelBody = { reason: 'user_cancelled_before_launch', clientResultId };
	await httpSessionPost<unknown>(`${attemptPath(attemptId)}/cancel`, { body });
}

/**
 * 🔴 D-W62-D2 · D7 (screen 114 «Δήλωση»): what the terminal showed, ONE statement of a press with its key (the same key
 * again replays the first answer; the same statement again is the same answer) — the payment as the server tells it after
 * (`documentId` once the receipt is issued, else the receipt that opened again); `null` an answer of none.
 */
export async function decideTillSaleRun(
	attemptId: string,
	decision: TillSaleRunDecision,
	idempotencyKey: string
): Promise<TillSaleRun | null> {
	const body: TillSaleRunDecisionBody = { decision };
	const path = `${attemptPath(attemptId)}/decision`;
	const view = await httpSessionPost<TillSaleRunAnswerView>(path, { body, idempotencyKey });
	return mapTillSaleRun(view, performance.now());
}

/**
 * 🔴 D-W62-D2 · D7 (screen 114 «Ρωτήστε ξανά τον πάροχο»): the server asks the provider now and answers the payment with
 * the provider's new word — it closes nothing (D-130).
 */
export async function verifyTillSaleRun(attemptId: string): Promise<TillSaleRun | null> {
	const body: TillSaleRunVerifyBody = {};
	const path = `${attemptPath(attemptId)}/verify`;
	const view = await httpSessionPost<TillSaleRunAnswerView>(path, { body });
	return mapTillSaleRun(view, performance.now());
}
