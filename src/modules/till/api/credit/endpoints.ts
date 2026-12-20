import { httpSessionGet, httpSessionPost } from '$shared/lib/http';
import { TILL_PAYMENT_ATTEMPTS_PATH } from '$modules/till/api/attempts';
import { TILL_DOCUMENT_PATH } from '$modules/till/api/issued';
import { mapTillCreditIssued, mapTillCreditPreview } from './map';
import type {
	TillCreditBody,
	TillCreditCashBody,
	TillCreditCashView,
	TillCreditIssued,
	TillCreditIssuedView,
	TillCreditPlan,
	TillCreditPreview,
	TillCreditPreviewView
} from './types';

const documentPath = (documentId: string) =>
	`${TILL_DOCUMENT_PATH}/${encodeURIComponent(documentId)}`;

/**
 * 🔴 D-W64-33 (screen 132 «Πιστωτικό»): what a credit note of ONE document of the session's doctor would be now, by the
 * document's id (escaped), with the cookies — a read that reserves nothing; `null` for an answer that is no preview.
 */
export async function getTillCreditPreview(
	documentId: string,
	signal?: AbortSignal
): Promise<TillCreditPreview | null> {
	return mapTillCreditPreview(
		await httpSessionGet<TillCreditPreviewView>(`${documentPath(documentId)}/refund-preview`, {
			signal
		})
	);
}

/**
 * 🔴 D-W64-3A · D-W64-35 · D-W64-32: the refund's body — cash, or 🔴 D-W64-47 · D-W64-41 the card / IRIS with its provider
 * and the station it was paid on (never a terminal: a WebECR goes to the original's), its way to the patient, this
 * browser's station.
 */
function creditBody(plan: TillCreditPlan): TillCreditBody {
	const payment: TillCreditBody['payment'] = !plan.method
		? { method: 'cash' }
		: {
				method: plan.method,
				...(plan.provider && plan.provider !== 'none' ? { provider: plan.provider } : {}),
				...(plan.targetStationId ? { targetStationId: plan.targetStationId } : {})
			};
	return {
		payment,
		delivery: {
			method: plan.delivery,
			...(plan.phone ? { phone: plan.phone } : {}),
			...(plan.email ? { email: plan.email } : {})
		},
		...(plan.printStationId ? { print: { stationId: plan.printStationId } } : {})
	};
}

/**
 * 🔴 D-W64-3A (screen 132 «Έκδοση πιστωτικού»): ONE credit note of the whole document with its `Idempotency-Key` (a replay
 * answers the first answer, never a second credit note) — the series the server's own (D-W64-32); the new credit note's
 * id, `null` an answer of none.
 */
export async function issueTillCredit(
	documentId: string,
	plan: TillCreditPlan,
	idempotencyKey: string
): Promise<TillCreditIssued | null> {
	return mapTillCreditIssued(
		await httpSessionPost<TillCreditIssuedView>(`${documentPath(documentId)}/actions/refund`, {
			body: creditBody(plan),
			idempotencyKey
		})
	);
}

/**
 * 🔴 D-W64-44 (screen 133 «Μετρητά αντί για κάρτα»): the card refund of ONE payment replaced by its credit note in cash,
 * with its `Idempotency-Key` (a replay answers the first answer, never two credit notes) and this browser's station for
 * its print — the new credit note's id; `null` an answer of none. The server refuses it once the device opened it (409).
 */
export async function refundTillCreditInCash(
	attemptId: string,
	printStationId: string | null,
	idempotencyKey: string
): Promise<TillCreditIssued | null> {
	const body: TillCreditCashBody = printStationId ? { print: { stationId: printStationId } } : {};
	const path = `${TILL_PAYMENT_ATTEMPTS_PATH}/${encodeURIComponent(attemptId)}/cash-instead`;
	return mapTillCreditIssued(
		await httpSessionPost<TillCreditCashView>(path, { body, idempotencyKey })
	);
}
