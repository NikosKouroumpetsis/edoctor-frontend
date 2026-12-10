import type { TillSaleDeliveryRefusal } from '$modules/till/api/cart';
import type {
	TillSaleActionBody,
	TillSaleAgain,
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

/** 🔴 D-W62-E7: the body of «Ξανά» on the job of a send that failed — its office and the same way, to the same recipient. */
export function toTillSaleActionBody(
	officeId: string,
	method: 'SMS' | 'EMAIL'
): TillSaleActionBody {
	return { officeId, action: method };
}
