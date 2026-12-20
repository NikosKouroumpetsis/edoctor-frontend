import { isUuid } from '$shared/lib/ids';
import type { TillCardState, TillSaleRunPlace } from '$modules/till/api/attempts';
import type { TillPaymentMethod, TillPaymentProvider } from '$modules/till/api/payment-methods';
import {
	TILL_SALE_QR_URL_MAX_LENGTH,
	TILL_SALE_RUN_POLL_MAX_MS,
	TILL_SALE_RUN_POLL_MIN_MS,
	TILL_SALE_RUN_POLL_MS
} from '$modules/till/config';
import type {
	TillCorrection,
	TillDocumentAction,
	TillDocumentCorrectionEntry,
	TillDocumentDelivery,
	TillDocumentFacts,
	TillDocumentHistoryKind,
	TillDocumentLine,
	TillDocumentPatient,
	TillDocumentRejection,
	TillRejectionCategory,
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
// 🔴 D-W64-21: a line's words, a tax office or an address past these is no word of the page; a page holds 20 sends (the
// server's `deliveriesMax`), a history and its lines a few more — a list past these bounds is cut, never trusted whole.
const MAX_LINE = 500;
const MAX_TAX_NUMBER = 20;
const MAX_LIST = 50;
const MAX_LINES = 500;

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

const ACTIONS: Record<string, TillDocumentAction> = {
	SEND_AGAIN: 'send-again',
	PRINT: 'print',
	DOWNLOAD_PDF: 'download-pdf',
	ISSUE_CREDIT: 'issue-credit',
	CORRECT: 'correct'
};
const HISTORY: Record<string, TillDocumentHistoryKind> = {
	PAYMENT_STARTED: 'payment-started',
	PAID: 'paid',
	ISSUED: 'issued',
	DEFERRED: 'deferred',
	TRANSMITTED: 'transmitted',
	REJECTED: 'rejected',
	PRINTED: 'printed',
	SENT_BY_SMS: 'sent-by-sms',
	SENT_BY_EMAIL: 'sent-by-email',
	CORRECTED: 'corrected',
	CREDITED: 'credited',
	CANCELED: 'canceled'
};
const CUSTOMERS: Record<string, TillDocumentFacts['customer']['kind']> = {
	PATIENT: 'patient',
	TRADER: 'trader',
	PRIVATE: 'private'
};
const PATIENT_KINDS: Record<string, TillDocumentPatient['kind']> = {
	ACCOUNT: 'account',
	RECORD: 'record'
};
// 🔴 D-W64-51 · D-W64-58: the server's five categories of a refusal, and the corrections it takes (never the cancel).
const CATEGORIES: Record<string, TillRejectionCategory> = {
	CARD_PAYMENT_NOT_FOUND: 'card-not-found',
	NUMBER_TAKEN: 'number-taken',
	CUSTOMER_DETAILS: 'customer',
	ISSUE_DATE: 'issue-date',
	PROVIDER_MAY_HOLD: 'provider-may-hold'
};
const CORRECTIONS: Record<string, TillCorrection> = {
	RESTORE_TRANSMISSION: 'restore',
	ISSUE_DATE: 'issue-date',
	COUNTERPART: 'counterpart',
	SERIES_NUMBER: 'series-number'
};
// 🔴 D-W64-21: the statuses of a card payment still under way (the server's `CARD_IN_PROGRESS`), and a cancelled one.
// 🔴 w64-w7d · D-W64-7D: each by where it stands — on the terminal, nobody knows (the doctor declares), with support.
const CARD_STATES: Record<string, TillCardState> = {
	PAYMENT_PENDING: 'running',
	PAYMENT_UNCERTAIN: 'uncertain',
	PAYMENT_MANUAL_REVIEW: 'review'
};
// The myDATA types of a credit note (`11.4`, `5.2`) and of an invoice (`1.x`, `2.x`): the server's rule of the list's kind.
const CREDIT_TYPES = ['11.4', '5.2'];
const INVOICE_TYPE = /^[12]\.\d+$/u;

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
	return { method, place: tillSalePlaceOf(paid.place) };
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
 * without credentials, 1 000 at most); the recipient only masked; whether the customer is a business (`trader` there).
 * 🔴 D-W64-21 · D-W64-2G: ONE mapping for both pages — what 131 adds in `document` (the business's name, tax number, tax
 * office and address there alone, D-W62-40 · D-W64-27). Everything else of the answer — the provider's words and codes,
 * the whole phone and email, a business's phone — is dropped here.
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
		pollMs: paceOf(document.pollIntervalMs),
		document: documentOf(document)
	};
}

/** A list of the answer, at most `max` of its entries; else none. */
const listOf = (value: unknown, max: number): unknown[] =>
	Array.isArray(value) ? value.slice(0, max) : [];

/** A number of the answer that is finite and from 0 (a quantity, a rate); else none. */
function amount(value: unknown): number | null {
	return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

/**
 * A place of a payment, as 115's (`paidWithOf`) reads it; none for a place off its closed list. 🔴 D-W64-33: 132's ways
 * of a refund read their place by the same rule.
 */
export function tillSalePlaceOf(value: unknown): TillSaleRunPlace | null {
	const place = record(value);
	const kind = own(PLACES, place?.kind);
	if (!place || !kind) return null;
	return {
		kind,
		name: text(place.name, MAX_NAME),
		provider: PROVIDERS.find((entry) => entry === place.provider) ?? 'none'
	};
}

/** 🔴 D-W64-11: the kind of a document by its series' myDATA type — the server's rule of the list. */
function kindOf(myDataType: string | null): TillDocumentFacts['kind'] {
	if (myDataType && CREDIT_TYPES.includes(myDataType)) return 'credit';
	return myDataType && INVOICE_TYPE.test(myDataType) ? 'invoice' : 'receipt';
}

/** 🔴 D-W64-22: the server's actions from their closed list, each once, in its order; anything else is none. */
function actionsOf(value: unknown): TillDocumentAction[] {
	const actions: TillDocumentAction[] = [];
	for (const entry of listOf(value, MAX_LIST)) {
		const action = own(ACTIONS, entry);
		if (action && !actions.includes(action)) actions.push(action);
	}
	return actions;
}

/** 🔴 D-W64-25 (U-169): one send — its way and state from their closed lists, its time, the recipient only masked. */
function sendOf(value: unknown): TillDocumentDelivery | null {
	const send = record(value);
	const method = own(DELIVERIES, send?.method);
	const status = own(STATUSES, send?.status);
	const at = instant(send?.at);
	if (!send || !method || !status || at === null) return null;
	const print = method === 'PRINT';
	return {
		method,
		status,
		at,
		recipientMasked: print ? null : maskedOf(send.recipientMasked),
		stationName: print ? text(send.stationName, MAX_NAME) : null,
		stationKind: print ? own(PRINT_KINDS, send.stationKind) : null,
		printerName: print ? text(send.printerName, MAX_NAME) : null,
		copy: print && send.isCopy === true,
		failure: print ? own(FAILURES, send.failureReason) : null
	};
}

/**
 * 🔴 D-W64-26: «Ιστορικό», each line a kind of the closed list with its time, in the server's order (w64-b2d F5: the
 * client never sorts it); anything else is none. 🔴 w64-w2b F3: a print keeps where it came out, nothing else does.
 */
function historyOf(value: unknown): TillDocumentFacts['history'] {
	return listOf(value, MAX_LIST).flatMap((entry) => {
		const line = record(entry);
		const kind = own(HISTORY, line?.kind);
		const at = instant(line?.at);
		if (!kind || at === null) return [];
		const print = kind === 'printed';
		return [
			{
				kind,
				at,
				stationName: print ? text(line?.stationName, MAX_NAME) : null,
				stationKind: print ? own(PRINT_KINDS, line?.stationKind) : null,
				printerName: print ? text(line?.printerName, MAX_NAME) : null
			}
		];
	});
}

/** 🔴 D-W64-2H · w64-w2b F4: the appointment by its server id, with when it starts and its service; none without an id. */
function appointmentOf(value: unknown): TillDocumentFacts['appointment'] {
	const appointment = record(value);
	const id = serverId(appointment?.id);
	return id
		? {
				id,
				startsAt: instant(appointment?.startsAt),
				serviceName: text(appointment?.serviceName, MAX_NAME)
			}
		: null;
}

/**
 * 🔴 D-W64-27 · D-W64-K1 (U-324): who it is for — a business by its id, a patient by its keys (none of its contact), a
 * private person; the server's `null` patient stays none (a doctor without the marketplace).
 */
function customerOf(value: unknown): TillDocumentFacts['customer'] {
	const customer = record(value);
	const kind = own(CUSTOMERS, customer?.kind) ?? 'private';
	const patient = record(customer?.patient);
	const patientId = serverId(patient?.patientId);
	const patientKind = own(PATIENT_KINDS, patient?.patientKind);
	return {
		kind,
		name: kind === 'private' ? null : text(customer?.name, MAX_NAME),
		patient:
			kind === 'patient' && patientId && patientKind
				? { patientId, kind: patientKind, relativeId: serverId(patient?.relativeId) }
				: null,
		traderId: kind === 'trader' ? serverId(customer?.traderId) : null
	};
}

/** 🔴 D-W62-40 · D-W64-27: the business of the document — its name, WHOLE tax number, tax office and address alone. */
function traderOf(value: unknown): TillDocumentFacts['trader'] {
	const trader = record(value);
	const name = text(trader?.name, MAX_NAME);
	const taxNumber = text(trader?.taxNumber, MAX_TAX_NUMBER);
	if (!trader || !name || !taxNumber) return null;
	return {
		name,
		taxNumber,
		taxOffice: text(trader.taxOffice, MAX_NAME),
		address: text(trader.address, MAX_NAME),
		postalCode: text(trader.postalCode, MAX_CODE),
		city: text(trader.city, MAX_NAME)
	};
}

/** One line of «Τι γράφει»; a line without its words, quantity, price or total is none. */
function lineOf(value: unknown): TillDocumentLine | null {
	const line = record(value);
	const description = text(line?.description, MAX_LINE);
	const quantity = amount(line?.quantity);
	const unitInCents = whole(line?.selectedPriceInCents);
	const totalInCents = whole(line?.totalAmountInCents);
	if (!description || quantity === null || unitInCents === null || totalInCents === null) {
		return null;
	}
	return {
		description,
		quantity,
		unitInCents,
		vatRate: amount(line?.vatRate) ?? 0,
		exemption: whole(line?.vatExemption, 1),
		totalInCents
	};
}

/**
 * 🔴 D-W64-51 · D-W64-58 (U-65.6): a refusal's category by the server's closed list alone — the list's row (130), «Θέλουν
 * προσοχή» and the page (131 / 134) read it here; anything else (a code of the provider, its words) is none.
 */
export function readTillRejectionCategory(value: unknown): TillRejectionCategory | null {
	return own(CATEGORIES, record(value)?.reason);
}

/**
 * 🔴 D-W64-51 · D-W64-55 · D-W64-56 (screen 134): what «Διόρθωση» offers — the corrections from their closed list, each once,
 * in the server's order (never the cancel); the suggested one only when it is among them; the cancel with the card or IRIS
 * money it does not give back (a whole amount above 0, else none); 🔴 D-W64-5D the MARK on record (`signing.mark`, bounded as
 * a transmitted one's); `null` without an answer of the kind.
 */
function rejectionOf(value: unknown, signing: unknown): TillDocumentRejection | null {
	const rejection = record(value);
	if (!rejection) return null;
	const corrections: TillCorrection[] = [];
	for (const entry of listOf(rejection.actions, MAX_LIST)) {
		const correction = own(CORRECTIONS, entry);
		if (correction && !corrections.includes(correction)) corrections.push(correction);
	}
	const suggested = own(CORRECTIONS, rejection.suggestedAction);
	const cancel = record(rejection.cancel);
	return {
		reason: readTillRejectionCategory(rejection),
		suggested: suggested && corrections.includes(suggested) ? suggested : null,
		corrections,
		cancel: cancel ? { cardPaidInCents: whole(cancel.cardPaidInCents, 1) } : null,
		mark: text(record(signing)?.mark, MAX_MARK)
	};
}

/** 🔴 D-W64-54: every correction of the document — its kind from the closed list, its time; anything else is none. */
function correctionsOf(value: unknown): TillDocumentCorrectionEntry[] {
	return listOf(value, MAX_LIST).flatMap((entry) => {
		const line = record(entry);
		const correction = own(CORRECTIONS, line?.action);
		const at = instant(line?.at);
		return correction && at !== null ? [{ correction, at }] : [];
	});
}

/** The document's payments: «Δόθηκαν» of the cash one (D-W64-2J) and the way and amount of the first (a credit's refund). */
function paymentsOf(value: unknown) {
	const payments = listOf(value, MAX_LIST)
		.map(record)
		.filter((entry) => entry !== null);
	const cash = payments.find((entry) => entry.paymentMethod === 'cash');
	const first = payments[0];
	const method = own(METHODS, first?.paymentMethod);
	const paid = whole(first?.amountInCents);
	return {
		cashGivenInCents: whole(cash?.cashGivenInCents, 1),
		refund: method && paid !== null ? { method, amountInCents: paid } : null
	};
}

/**
 * 🔴 D-W64-21 … 2C (screen 131): what the page of any document adds to 115's facts — every field from its closed list or
 * bound, a server id only a uuid, a time only the server's; anything else is none.
 */
function documentOf(view: Record<string, unknown>): TillDocumentFacts {
	const status = typeof view.status === 'string' ? view.status : '';
	const series = record(view.documentSeries);
	const myDataType = text(series?.myDataType, MAX_CODE);
	const cardState = Object.hasOwn(CARD_STATES, status) ? CARD_STATES[status] : null;
	const stage = cardState ? 'card' : status === 'CANCELED' ? 'canceled' : 'issued';
	const credited = record(view.creditedBy);
	const creditedId = serverId(credited?.documentId);
	const creditedCode = text(credited?.abbreviation, MAX_CODE);
	const creditedNumber = whole(credited?.number, 1);
	const creditedAmount = whole(credited?.amountInCents);
	const of = record(view.creditOf);
	const ofId = serverId(of?.documentId);
	const ofCode = text(of?.abbreviation, MAX_CODE);
	const ofNumber = whole(of?.number, 1);
	const card = record(view.cardInProgress);
	const attemptId = serverId(card?.attemptId);
	const from = record(view.issuedFrom);
	const totals = {
		netInCents: whole(view.netAmountInCents) ?? 0,
		vatInCents: whole(view.vatAmountInCents) ?? 0,
		totalInCents: whole(view.totalAmountInCents) ?? 0
	};
	return {
		kind: kindOf(myDataType),
		myDataType,
		stage,
		cardState,
		canceledByYou: stage === 'canceled' && view.cancelReason === 'MANUAL',
		createdAt: instant(view.createdAt),
		canceledAt: instant(view.canceledAt),
		actions: actionsOf(view.pageActions),
		creditedBy:
			creditedId && creditedCode && creditedNumber !== null && creditedAmount !== null
				? {
						documentId: creditedId,
						code: creditedCode,
						number: creditedNumber,
						issuedAt: instant(credited?.issuedAt),
						amountInCents: creditedAmount,
						refundMethod: own(METHODS, credited?.refundMethod)
					}
				: null,
		creditOf:
			ofId && ofCode && ofNumber !== null
				? { documentId: ofId, code: ofCode, number: ofNumber }
				: null,
		cardInProgress:
			stage === 'card' && attemptId
				? { attemptId, startedAt: instant(card?.startedAt), place: tillSalePlaceOf(card?.place) }
				: null,
		sourceCartId: serverId(view.sourceCartId),
		issuedFrom:
			from && serverId(from.stationId) ? { stationName: text(from.stationName, MAX_NAME) } : null,
		deliveries: listOf(view.deliveries, MAX_LIST).flatMap((entry) => {
			const send = sendOf(entry);
			return send ? [send] : [];
		}),
		history: historyOf(view.history),
		customer: customerOf(view.customer),
		appointment: appointmentOf(view.appointment),
		trader: traderOf(view.trader),
		lines: listOf(view.items, MAX_LINES).flatMap((entry) => {
			const line = lineOf(entry);
			return line ? [line] : [];
		}),
		totals,
		...paymentsOf(view.payments),
		// 🔴 D-W64-51: a refusal's corrections only on a refused document (the server's `null` on any other).
		rejection:
			record(view.transmission)?.state === 'REJECTED'
				? rejectionOf(view.rejection, view.signing)
				: null,
		corrections: correctionsOf(view.corrections)
	};
}

/** 🔴 D-W62-E5: a receipt nothing of which moves any more — the page stops reading it. */
export function isTillSaleIssuedSettled(issued: TillSaleIssued): boolean {
	return issued.pollMs === null;
}
