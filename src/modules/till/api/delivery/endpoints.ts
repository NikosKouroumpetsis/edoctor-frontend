import { httpSessionGet, httpSessionPost } from '$shared/lib/http';
import {
	mapTillSaleBrowserPrint,
	mapTillSaleFollowUp,
	toTillSaleAckBody,
	toTillSaleActionBody,
	toTillSaleReprintBody,
	toTillSaleSendBody
} from './map';
import type {
	TillSaleAgain,
	TillSaleBrowserPrint,
	TillSaleDeliveryRunView,
	TillSaleFollowUp,
	TillSaleFollowUpView
} from './types';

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

/**
 * 🔴 D-W63-65 (screen 129 «Ξανά στη {συσκευή}»): ONE new print of the receipt on that device's station (🔴 D-W63-6F: the job's
 * `delivery.stationId`, no read before it), with the key of the press (the same key again replays the first answer and prints nothing more). The page reads the receipt again after it.
 */
export async function reprintTillSaleOnStation(
	documentId: string,
	officeId: string,
	stationId: string,
	idempotencyKey: string
): Promise<void> {
	await httpSessionPost<unknown>(TILL_DELIVERY_JOBS_PATH, {
		body: toTillSaleReprintBody(documentId, officeId, stationId),
		idempotencyKey
	});
}

/**
 * 🔴 D-W63-6S (R1 · R4, screen 115): ONE print of the receipt in THIS browser — a new job on this browser's station (the server
 * writes a browser's print and decides «Αντίγραφο»: the receipt printed before), with the key of the press (the same key
 * again replays the first answer, never a second job). Its job, or `null` for an answer that is none.
 */
export async function createTillSaleBrowserPrint(
	documentId: string,
	officeId: string,
	stationId: string,
	idempotencyKey: string
): Promise<TillSaleBrowserPrint | null> {
	return mapTillSaleBrowserPrint(
		await httpSessionPost<TillSaleDeliveryRunView>(TILL_DELIVERY_JOBS_PATH, {
			body: toTillSaleReprintBody(documentId, officeId, stationId),
			idempotencyKey
		})
	);
}

/**
 * 🔴 D-W63-6S (R1): the browser's print is over — its job recorded ONCE as printed (the receipt's print date: the next print
 * is «Αντίγραφο»). A second record of the same job is refused by the server (409), never sent by the page.
 */
export async function recordTillSaleBrowserPrint(jobId: string, officeId: string): Promise<void> {
	await httpSessionPost<unknown>(
		`${TILL_DELIVERY_JOBS_PATH}/${encodeURIComponent(jobId)}/actions/ack`,
		{ body: toTillSaleAckBody(officeId) }
	);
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
