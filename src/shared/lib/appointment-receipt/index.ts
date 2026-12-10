import type { AppointmentStatus } from '$shared/lib/api-client';
import { isUuid } from '$shared/lib/ids';
import { readInstant } from '$shared/lib/instant';

/**
 * 🔴 D-W62-G5 (screen 117): the receipt of ONE appointment as the doctor's side reads it beside the appointment — none yet,
 * open (its receipt's server id and when it was started) or issued (the document's id, its series' code and number, its
 * amount in cents, the word of its way, when). Server ids only; nothing personal travels (U-169).
 */
export type AppointmentReceipt =
	| { state: 'none' }
	| { state: 'open'; cartId: string; startedAt: string | null }
	| {
			state: 'issued';
			documentId: string;
			code: string;
			number: number;
			totalInCents: number;
			method: string | null;
			issuedAt: string | null;
	  };

// A series' code is a handful of letters, a way's word a contract key («cash», «iris-remote»); longer is a broken answer.
const MAX_CODE = 50;
const METHOD = /^[a-z][a-z-]{0,31}$/u;

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;
const serverId = (value: unknown): string | null =>
	typeof value === 'string' && isUuid(value.trim()) ? value.trim() : null;
const whole = (value: unknown, min: number): number | null =>
	typeof value === 'number' && Number.isSafeInteger(value) && value >= min ? value : null;

/** 🔴 D-W62-G5: the issued receipt — only with its document's id, code, number and amount; else none of it. */
function issuedOf(value: unknown): AppointmentReceipt | null {
	const document = record(value);
	const documentId = serverId(document?.id);
	const code = typeof document?.abbreviation === 'string' ? document.abbreviation.trim() : '';
	const number = whole(document?.number, 1);
	const totalInCents = whole(document?.totalAmountInCents, 0);
	if (!documentId || !code || code.length > MAX_CODE || number === null || totalInCents === null) {
		return null;
	}
	const method = typeof document?.paymentMethod === 'string' ? document.paymentMethod : '';
	return {
		state: 'issued',
		documentId,
		code,
		number,
		totalInCents,
		method: METHOD.test(method) ? method : null,
		issuedAt: readInstant(document?.issuedAt)
	};
}

/**
 * 🔴 D-W62-G7 · U-270.1 (screen 117): whether an appointment shows its receipt — only with one read (a doctor with a till),
 * only from «Ήρθε» on and on a completed visit (never a request, a kept visit still ahead, «Δεν ήρθε» or a cancelled one);
 * 🔴 D-W62-01 · U-245.7: with an ended licence what exists is shown, a new one is never offered.
 */
export function isAppointmentReceiptShown(input: {
	status: AppointmentStatus;
	receipt: AppointmentReceipt | null;
	readOnly: boolean;
}): boolean {
	if (!input.receipt) return false;
	if (input.status !== 'checked_in' && input.status !== 'completed') return false;
	return !(input.readOnly && input.receipt.state === 'none');
}

/**
 * 🔴 D-W62-G5 · U-65.6: `receipt` of an appointment's answer as FACTS, a closed union field by field — `null` when the
 * answer carries none (a doctor without a till, the patient's side: the server leaves the key off) and for one that is
 * not whole (an open receipt without its id, an issued one without its document): nothing is ever made up.
 */
export function readAppointmentReceipt(value: unknown): AppointmentReceipt | null {
	const receipt = record(value);
	switch (receipt?.state) {
		case 'NONE':
			return { state: 'none' };
		case 'OPEN': {
			const cartId = serverId(receipt.cartId);
			return cartId ? { state: 'open', cartId, startedAt: readInstant(receipt.startedAt) } : null;
		}
		case 'ISSUED':
			return issuedOf(receipt.document);
		default:
			return null;
	}
}
