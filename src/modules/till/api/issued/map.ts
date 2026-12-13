import { isUuid } from '$shared/lib/ids';
import type { TillSaleRunPlace } from '$modules/till/api/attempts';
import type { TillPaymentMethod, TillPaymentProvider } from '$modules/till/api/payment-methods';
import {
	TILL_SALE_QR_URL_MAX_LENGTH,
	TILL_SALE_RUN_POLL_MAX_MS,
	TILL_SALE_RUN_POLL_MIN_MS,
	TILL_SALE_RUN_POLL_MS
} from '$modules/till/config';
import type {
	TillSaleIssued,
	TillSaleIssuedDelivery,
	TillSaleIssuedDeliveryStatus,
	TillSaleIssuedTransmission,
	TillSaleIssuedView,
	TillSalePrintFailure,
	TillSalePrintKind,
	TillSaleRejection
} from './types';

// A name, a code, a MARK or a masked recipient past these is no word of the page; an id past 64 is no server id.
const MAX_NAME = 255;
const MAX_CODE = 50;
const MAX_MARK = 64;
const MAX_MASKED = 320;
const MAX_ID = 64;

const STATES: Record<string, TillSaleIssuedTransmission> = {
	TRANSMITTED: 'transmitted',
	TRANSMITTING: 'transmitting',
	DEFERRED: 'deferred',
	AWAITING_CARD_CONFIRMATION: 'awaiting-card',
	REJECTED: 'rejected',
	NOT_TRANSMITTED: 'not-transmitted',
	NOT_ISSUED: 'not-issued'
};
const REJECTIONS: Record<string, TillSaleRejection> = {
	INVALID_DATA: 'invalid-data',
	TOTALS_MISMATCH: 'totals-mismatch',
	CARD_PAYMENT_MISSING: 'card-payment-missing',
	CARD_AMOUNT_MISMATCH: 'card-amount-mismatch',
	CARD_PAYMENT_UNEXPECTED: 'card-payment-unexpected',
	CARD_PAYMENT_INVALID: 'card-payment-invalid',
	AADE_REFUSED: 'aade-refused'
};
const STATUSES: Record<string, TillSaleIssuedDeliveryStatus> = {
	PENDING: 'pending',
	DONE: 'done',
	AWAITING_TRANSMISSION: 'awaiting-transmission',
	RETRYING: 'retrying',
	FAILED: 'failed'
};
const FAILURES: Record<string, TillSalePrintFailure> = {
	NO_RESPONSE: 'no-response',
	PAPER_OUT: 'paper-out',
	BLUETOOTH_OFF: 'bluetooth-off',
	NO_PERMISSION: 'no-permission',
	EXPIRED: 'expired'
};
const PRINT_KINDS: Record<string, TillSalePrintKind> = {
	DEVICE: 'device',
	BROWSER: 'browser'
};
const DELIVERIES: Record<string, TillSaleIssuedDelivery['method']> = {
	PRINT: 'PRINT',
	SMS: 'SMS',
	EMAIL: 'EMAIL'
};
const METHODS: Record<string, TillPaymentMethod> = {
	cash: 'cash',
	pos: 'pos',
	iris: 'iris',
	'iris-remote': 'iris-remote',
	deposit: 'deposit',
	'web-banking': 'web-banking',
	check: 'check',
	credit: 'credit',
	free: 'free'
};
const PLACES: Record<string, TillSaleRunPlace['kind']> = {
	THIS_DEVICE: 'this-device',
	WEBECR: 'webecr',
	TARGET_DEVICE: 'target-device'
};
const PROVIDERS: readonly TillPaymentProvider[] = [
	'viva',
	'epay',
	'nbg',
	'nexi',
	'worldline',
	'webecr'
];

/** A word of a closed list by its own key alone (never `constructor` or another key of every object); else none. */
const own = <T>(list: Record<string, T>, value: unknown): T | null =>
	typeof value === 'string' && Object.hasOwn(list, value) ? list[value] : null;

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

/** A word of the answer, trimmed, within its bound; else none. */
function text(value: unknown, max: number): string | null {
	if (typeof value !== 'string') return null;
	const read = value.trim();
	return read && read.length <= max ? read : null;
}

/** A whole number from `min`, else none. */
function whole(value: unknown, min = 0): number | null {
	return typeof value === 'number' && Number.isSafeInteger(value) && value >= min ? value : null;
}

/** An id of the server's (a UUID), else none. */
function serverId(value: unknown): string | null {
	const id = text(value, MAX_ID);
	return id && isUuid(id) ? id : null;
}

/** 🔴 U-169: a recipient ONLY as the server masked it — a value without a mask (`•`, `*`) is never kept. */
function maskedOf(value: unknown): string | null {
	const masked = text(value, MAX_MASKED);
	return masked && /[•*]/u.test(masked) ? masked : null;
}

/** A time of the server's, in ms since the epoch; else none. */
function instant(value: unknown): number | null {
	if (typeof value !== 'string') return null;
	const at = Date.parse(value);
	return Number.isFinite(at) ? at : null;
}

/**
 * 🔴 D-W62-EH · E9 · U-65.6: the receipt's QR link as the page (and its print) may draw it — `https:`, no user name or
 * password in it, at most the server's 1 000 characters; anything else (another scheme, `javascript:`, a broken link) is none.
 */
export function tillSaleQrLinkOf(value: unknown): string | null {
	const link = text(value, TILL_SALE_QR_URL_MAX_LENGTH);
	if (!link) return null;
	try {
		const url = new URL(link);
		return url.protocol === 'https:' && !url.username && !url.password ? link : null;
	} catch {
		return null;
	}
}

/** 🔴 D-W62-E5: the server's pace while something still moves (1″ … 60″, else the 2″ it writes); `null` once settled. */
function paceOf(value: unknown): number | null {
	if (value === null || value === undefined) return null;
	const ms = whole(value);
	return ms !== null && ms >= TILL_SALE_RUN_POLL_MIN_MS && ms <= TILL_SALE_RUN_POLL_MAX_MS
		? ms
		: TILL_SALE_RUN_POLL_MS;
}

/** How it was paid: a way of the closed list and, for a card or an IRIS, where (`null` for cash, or none recorded). */
function paidWithOf(value: unknown): TillSaleIssued['paidWith'] {
	const paid = record(value);
	const method = own(METHODS, paid?.method);
	if (!paid || !method) return null;
	const place = record(paid.place);
	const kind = own(PLACES, place?.kind);
	return {
		method,
		place:
			place && kind
				? {
						kind,
						name: text(place.name, MAX_NAME),
						provider: PROVIDERS.find((entry) => entry === place.provider) ?? 'none'
					}
				: null
	};
}

/**
 * The latest send, its way and its state each from their closed list (anything else: none drawn). 🔴 D-W63-65 · D-W63-05
 * (U-169): a print's reason from its closed list alone (any other word, the device's text, is none), «Αντίγραφο» only when
 * the server says `true`, its device's first take and (🔴 D-W63-6F) its job's writing only as instants of the server's, its
 * job's station only as a server id; 🔴 D-W63-6S who prints it from its closed list alone.
 */
function deliveryOf(value: unknown): TillSaleIssuedDelivery | null {
	const delivery = record(value);
	const method = own(DELIVERIES, delivery?.method);
	const status = own(STATUSES, delivery?.status);
	if (!delivery || !method || !status) return null;
	const print = method === 'PRINT';
	return {
		method,
		status,
		doneAt: instant(delivery.doneAt),
		recipientMasked: print ? null : maskedOf(delivery.recipientMasked),
		printerName: print ? text(delivery.printerName, MAX_NAME) : null,
		stationName: print ? text(delivery.stationName, MAX_NAME) : null,
		jobId: serverId(delivery.jobId),
		failure: print ? own(FAILURES, delivery.failureReason) : null,
		copy: print && delivery.isCopy === true,
		takenAt: print ? instant(delivery.takenAt) : null,
		stationId: print ? serverId(delivery.stationId) : null,
		createdAt: print ? instant(delivery.createdAt) : null,
		printKind: print ? own(PRINT_KINDS, delivery.printKind) : null
	};
}

/**
 * 🔴 D-W62-E0 · E4 · EH · U-65.6 · U-169 (screen 115): ONE issued receipt as FACTS, field by field from the page's closed
 * fields — the AADE's state, the rejection's reason, the send's way and state each from its closed list (a state off the
 * list is no receipt of this page: `null`); the MARK and the QR link only once transmitted (the link only `https:`,
 * without credentials, 1 000 at most); the recipient only masked; whether the customer is a business (`trader` there, none
 * of its fields). Everything else of the answer — the document every old reader had, the provider's words and codes, the
 * whole phone and email — is dropped here.
 */
export function mapTillSaleIssued(
	view: TillSaleIssuedView | null | undefined
): TillSaleIssued | null {
	const document = record(view);
	if (!document) return null;
	const id = serverId(document.id);
	const officeId = serverId(document.officeId);
	const amountInCents = whole(document.amountInCents);
	const series = record(document.series);
	const code = text(series?.abbreviation, MAX_CODE);
	const number = whole(series?.number, 1);
	const transmission = record(document.transmission);
	const state = own(STATES, transmission?.state);
	if (!id || !officeId || amountInCents === null || !code || number === null || !state) return null;
	const transmitted = state === 'transmitted';
	return {
		id,
		officeId,
		amountInCents,
		series: { name: text(series?.name, MAX_NAME), code, number },
		itemCount: whole(document.itemCount) ?? 0,
		customerName: text(document.customerName, MAX_NAME),
		business: record(document.trader) !== null,
		issuedAt: instant(document.issuedAt),
		paidWith: paidWithOf(document.paidWith),
		transmission: {
			state,
			mark: transmitted ? text(transmission?.mark, MAX_MARK) : null,
			qrUrl: transmitted ? tillSaleQrLinkOf(transmission?.qrUrl) : null,
			rejection: state === 'rejected' ? own(REJECTIONS, transmission?.rejectionReason) : null
		},
		delivery: deliveryOf(document.delivery),
		smsUnits: whole(document.smsUnits),
		serverAt: instant(document.serverNow),
		pollMs: paceOf(document.pollIntervalMs)
	};
}

/** 🔴 D-W62-E5: a receipt nothing of which moves any more — the page stops reading it. */
export function isTillSaleIssuedSettled(issued: TillSaleIssued): boolean {
	return issued.pollMs === null;
}
