import { httpSessionGet, httpSessionPost } from '$shared/lib/http';
import { mapTillSaleFollowUp, toTillSaleActionBody, toTillSaleSendBody } from './map';
import type { TillSaleAgain, TillSaleFollowUp, TillSaleFollowUpView } from './types';

export const TILL_DELIVERY_JOBS_PATH = '/erp-print-station/delivery/jobs';
export const TILL_DELIVERY_DOCUMENTS_PATH = '/erp-print-station/delivery/documents';

/**
 * 🔴 D-W62-E1 · E8 (screen 115 «Στείλτε ξανά»): what may be sent again for ONE receipt of its office, with the cookies — read
 * when the window opens, never written.
 */
export async function getTillSaleFollowUp(
	documentId: string,
	officeId: string,
	signal?: AbortSignal
): Promise<TillSaleFollowUp | null> {
	const path = `${TILL_DELIVERY_DOCUMENTS_PATH}/${encodeURIComponent(documentId)}/follow-up`;
	return mapTillSaleFollowUp(
		await httpSessionGet<TillSaleFollowUpView>(path, { params: { officeId }, signal })
	);
}

/**
 * 🔴 D-W62-E1 · E8: ONE send again by SMS or email, from this browser's station, with the key of the press (the same key again
 * replays the first answer and sends nothing — an SMS costs, an email leaves the platform). The page reads the receipt again
 * after it; the answer's job is not kept.
 */
export async function sendTillSaleAgain(
	documentId: string,
	officeId: string,
	stationId: string,
	again: TillSaleAgain,
	idempotencyKey: string
): Promise<void> {
	await httpSessionPost<unknown>(TILL_DELIVERY_JOBS_PATH, {
		body: toTillSaleSendBody(documentId, officeId, stationId, again),
		idempotencyKey
	});
}

/** 🔴 D-W62-E7: «Ξανά» — ONE action on the job of a send that failed (the same way, the same recipient), with its key. */
export async function retryTillSaleDelivery(
	jobId: string,
	officeId: string,
	method: 'SMS' | 'EMAIL',
	idempotencyKey: string
): Promise<void> {
	await httpSessionPost<unknown>(
		`${TILL_DELIVERY_JOBS_PATH}/${encodeURIComponent(jobId)}/actions`,
		{
			body: toTillSaleActionBody(officeId, method),
			idempotencyKey
		}
	);
}
