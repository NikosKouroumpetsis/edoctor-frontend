import { isUuid } from '$shared/lib/ids';
import type { TillSaleDeliveryRefusal } from '$modules/till/api/cart';
import type {
	TillSaleAckBody,
	TillSaleActionBody,
	TillSaleAgain,
	TillSaleBrowserPrint,
	TillSaleDeliveryRunView,
	TillSaleFollowUp,
	TillSaleFollowUpView,
	TillSaleFollowUpWay,
	TillSaleSendBody
} from './types';

const MAX_MASKED = 320;
const REFUSALS: readonly TillSaleDeliveryRefusal[] = [
	'DELIVERY_METHOD_NOT_ENABLED',
	'DELIVERY_METHOD_UNAVAILABLE',
	'DELIVERY_RECIPIENT_MISSING',
	'NO_SMS_UNITS',
	'RECEIPT_NOT_TRANSMITTED',
	'RECEIPT_NOT_DELIVERABLE'
];
const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

/** 🔴 U-169: a recipient ONLY as the server masked it — a value without a mask (`•`, `*`) is never kept. */
function maskedOf(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const masked = value.trim();
	return masked && masked.length <= MAX_MASKED && /[•*]/u.test(masked) ? masked : null;
}

/**
 * One way of the follow-up as the server allows it now (`allowed` only when it says so, its reason from the list); a way
 * it did not answer for is closed, without a reason of its own.
 */
function wayOf(actions: unknown, method: 'SMS' | 'EMAIL'): TillSaleFollowUpWay {
	const row = (Array.isArray(actions) ? actions : [])
		.map(record)
		.find((action) => action?.method === method);
	if (!row) return { allowed: false, refusal: null };
	return {
		allowed: row.allowed === true,
		refusal: REFUSALS.find((refusal) => refusal === row.reason) ?? null
	};
}

/**
 * 🔴 D-W62-E1 · E8 · U-169 · U-65.6 (screen 115 «Στείλτε ξανά»): what may be sent again, as FACTS — SMS and email each as
 * the server allows them, the kept recipient ONLY masked (`phoneMasked`, `emailMasked`); the whole `phone` / `email` the
 * old till still reads are never read here. `null` for an answer that is none.
 */
export function mapTillSaleFollowUp(
	view: TillSaleFollowUpView | null | undefined
): TillSaleFollowUp | null {
	const followUp = record(view);
	if (!followUp) return null;
	const recipient = record(followUp.recipient);
	return {
		sms: wayOf(followUp.actions, 'SMS'),
		email: wayOf(followUp.actions, 'EMAIL'),
		phoneMasked: maskedOf(recipient?.phoneMasked),
		emailMasked: maskedOf(recipient?.emailMasked)
	};
}

/**
 * 🔴 D-W62-E1 · E8: the body of ONE send again — the document, its office, this browser's station and the way; a phone or
 * an email ONLY when one was typed now (without, the server sends to the recipient the receipt kept).
 */
export function toTillSaleSendBody(
	documentId: string,
	officeId: string,
	stationId: string,
	again: TillSaleAgain
): TillSaleSendBody {
	return {
		officeId,
		stationId,
		documentId,
		method: again.method,
		...(again.phone ? { phone: again.phone } : {}),
		...(again.email ? { email: again.email } : {})
	};
}

/**
 * 🔴 D-W63-65 (screen 129 «Ξανά στη {συσκευή}»): the body of ONE new print of the receipt on that device's station — the
 * document, its office, the station and PRINT, nothing else (the server prints on the station's main printer).
 */
export function toTillSaleReprintBody(
	documentId: string,
	officeId: string,
	stationId: string
): TillSaleSendBody {
	return { officeId, stationId, documentId, method: 'PRINT' };
}

/**
 * 🔴 D-W63-6S · D-W63-64 (screen 115, the browser's print): the job the server wrote for ONE print of this browser — its id
 * (a server id) and, only when the server says `isCopy` `true`, its time as «Αντίγραφο · {ώρα}» writes it; `null` for an
 * answer that is none (no job, no id, no time of its own).
 */
export function mapTillSaleBrowserPrint(
	view: TillSaleDeliveryRunView | null | undefined
): TillSaleBrowserPrint | null {
	const job = record(record(view)?.job);
	const jobId = typeof job?.id === 'string' && isUuid(job.id) ? job.id : null;
	const createdAt = typeof job?.createdAt === 'string' ? Date.parse(job.createdAt) : Number.NaN;
	if (!job || !jobId || !Number.isFinite(createdAt)) return null;
	return { jobId, copyAt: job.isCopy === true ? createdAt : null };
}

/**
 * 🔴 D-W63-6S (R1): the body of the ONE record of a browser's print — its office and «printed», nothing else (no printer: a
 * browser's print has none; the browser cannot tell a print from a closed window, so it is never two originals).
 */
export function toTillSaleAckBody(officeId: string): TillSaleAckBody {
	return { officeId, outcome: 'PRINTED' };
}

/** 🔴 D-W62-E7: the body of «Ξανά» on the job of a send that failed — its office and the same way, to the same recipient. */
export function toTillSaleActionBody(
	officeId: string,
	method: 'SMS' | 'EMAIL'
): TillSaleActionBody {
	return { officeId, action: method };
}
