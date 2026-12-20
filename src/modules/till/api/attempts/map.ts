import { isUuid } from '$shared/lib/ids';
import type { TillPaymentProvider } from '$modules/till/api/payment-methods';
import {
	TILL_SALE_RUN_POLL_MAX_MS,
	TILL_SALE_RUN_POLL_MIN_MS,
	TILL_SALE_RUN_POLL_MS
} from '$modules/till/config';
import type {
	TillAttemptRef,
	TillPaymentPlace,
	TillRefundDocument,
	TillRefundRun,
	TillSaleRun,
	TillSaleRunDelivery,
	TillSaleRunKind,
	TillSaleRunOutcome,
	TillSaleRunPhase,
	TillSaleRunPlace,
	TillSaleRunAnswerView,
	TillSaleRunListView,
	TillSaleRunProviderSays,
	TillSaleRunView
} from './types';

// A name, a code or a masked recipient past these is no word of a payment's page; an id past 64 is no server id.
const MAX_NAME = 255;
const MAX_CODE = 50;
const MAX_MASKED = 320;
const MAX_ID = 64;

const PHASES: Record<string, TillSaleRunPhase> = {
	STARTED: 'started',
	AWAITING_TARGET: 'awaiting-target',
	AT_PROVIDER: 'at-provider',
	ASKING_PROVIDER: 'asking-provider',
	APPROVED: 'approved',
	DECLINED: 'declined',
	CANCELLED: 'cancelled',
	FAILED: 'failed',
	EXPIRED: 'expired',
	UNCERTAIN: 'uncertain',
	MANUAL_REVIEW: 'manual-review'
};
const PLACES: Record<string, TillSaleRunPlace['kind']> = {
	THIS_DEVICE: 'this-device',
	WEBECR: 'webecr',
	TARGET_DEVICE: 'target-device'
};
const METHODS: Record<string, TillSaleRun['method']> = { pos: 'card', iris: 'iris' };
const PROVIDERS: readonly TillPaymentProvider[] = [
	'viva',
	'epay',
	'nbg',
	'nexi',
	'worldline',
	'webecr'
];
const DELIVERIES: readonly NonNullable<TillSaleRunDelivery['method']>[] = ['PRINT', 'SMS', 'EMAIL'];
const OUTCOMES: Record<string, TillSaleRunOutcome> = {
	DECLINED: 'declined',
	CANCELLED_AT_TERMINAL: 'cancelled-at-terminal',
	CANCELLED_IN_PROVIDER_APP: 'cancelled-in-provider-app',
	CANCELLED_ON_DEVICE: 'cancelled-on-device',
	CANCELLED_BEFORE_START: 'cancelled-before-start',
	TIMED_OUT: 'timed-out',
	CLOSED_WITHOUT_ANSWER: 'closed-without-answer',
	FAILED: 'failed',
	UNCERTAIN: 'uncertain',
	DECLARED_NOT_PAID: 'declared-not-paid',
	MANUAL_REVIEW: 'manual-review',
	AWAITING_TARGET_ANSWER: 'awaiting-target-answer'
};
// 🔴 D-W64-42 · D-W64-4D (`w64-b4` §8): the attempt's kind — a sale or a refund; anything else (a void, an instruction's
// kind such as `deeplink-callback`) is no kind of these pages.
const KINDS: Record<string, TillSaleRunKind> = { SALE: 'sale', REFUND: 'refund' };
const SAYS: Record<string, TillSaleRunProviderSays> = {
	APPROVED: 'approved',
	DECLINED: 'declined',
	CANCELLED: 'cancelled',
	NO_ANSWER: 'no-answer'
};

const RUNNING: readonly TillSaleRunPhase[] = [
	'started',
	'awaiting-target',
	'at-provider',
	'asking-provider'
];

/** 🔴 D-W62-C8 · CA: a phase that is an end — the page stops reading and waits for its next screen (114 / 115). */
export function isTillSaleRunSettled(phase: TillSaleRunPhase): boolean {
	return !RUNNING.includes(phase);
}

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

/** 🔴 D-W62-C2: the server's pace, within 1″ … 60″; anything else the 2″ the server writes today. */
function paceOf(value: unknown): number {
	const ms = whole(value);
	return ms !== null && ms >= TILL_SALE_RUN_POLL_MIN_MS && ms <= TILL_SALE_RUN_POLL_MAX_MS
		? ms
		: TILL_SALE_RUN_POLL_MS;
}

/**
 * 🔴 D-W62-C0 · C7 · CB · U-65.6 · U-169 (screen 113): ONE running payment as FACTS, field by field from the page's closed
 * fields — the phase, the place and the way each from its closed list (anything else is no payment of this page: `null`),
 * the amount, the series and number, the lines, the customer's name, the receipt's way with its recipient masked only;
 * how long the running wait has left at the answer (`expiresAt − serverNow`, `null` when none runs or a time is not one),
 * stamped with the page's monotonic `readAt`. 🔴 D-W62-D0 · DD (114): the outcome from its closed list (a word off the
 * list is no payment of this page: `null`), the server's instants, the provider's last word from its closed list; the
 * document only once the receipt was issued (no outcome, settled). Everything else of the answer — the attempt's status,
 * the provider's words, codes and evidence, the old till's fields — is dropped here.
 */
export function mapTillSaleRun(
	view: TillSaleRunView | TillSaleRunAnswerView | null | undefined,
	readAt: number
): TillSaleRun | null {
	const run = record(view);
	if (!run) return null;
	const id = serverId(run.id);
	const phase = own(PHASES, run.phase);
	const place = record(run.place);
	const kind = own(PLACES, place?.kind);
	const method = own(METHODS, run.method);
	const amountInCents = whole(run.amountInCents);
	const series = record(run.series);
	const code = text(series?.abbreviation, MAX_CODE);
	const number = whole(series?.number, 1);
	const outcome = run.outcome == null ? null : own(OUTCOMES, run.outcome);
	if (!id || !phase || !place || !kind || !method || amountInCents === null) return null;
	if (!code || number === null) return null;
	if (run.outcome != null && outcome === null) return null;
	const delivery = record(run.delivery);
	const deliveryMethod = DELIVERIES.find((entry) => entry === delivery?.method) ?? null;
	const expiresAt = instant(run.expiresAt);
	const serverNow = instant(run.serverNow);
	return {
		id,
		phase,
		place: {
			kind,
			id: kind === 'this-device' ? null : serverId(place.id),
			name: text(place.name, MAX_NAME),
			provider: PROVIDERS.find((entry) => entry === place.provider) ?? 'none'
		},
		method,
		amountInCents,
		series: { name: text(series?.name, MAX_NAME), code, number },
		itemCount: whole(run.itemCount) ?? 0,
		customerName: text(run.customerName, MAX_NAME),
		delivery: {
			method: deliveryMethod,
			recipientMasked: deliveryMethod === 'PRINT' ? null : maskedOf(delivery?.recipientMasked),
			printsOnTarget: delivery?.printsOnTarget === true
		},
		leftMs: expiresAt !== null && serverNow !== null ? expiresAt - serverNow : null,
		readAt,
		pollMs: paceOf(run.pollIntervalMs),
		cancellable: run.cancellable === true,
		documentId: outcome === null && isTillSaleRunSettled(phase) ? serverId(run.documentId) : null,
		cartId: serverId(run.cartId),
		outcome,
		startedAt: instant(run.startedAt),
		serverAt: serverNow,
		awaitsDecision: run.awaitsDecision === true,
		closesAt: instant(run.closesAt),
		providerSays: own(SAYS, run.providerSays),
		providerCheckedAt: instant(run.providerCheckedAt)
	};
}

/**
 * 🔴 D-W64-42 · D-W64-4D (`w64-b4` §8): the attempt's OWN kind, from the answer's `kind` and its closed list alone — a sale
 * or a refund; the kind of its instruction never says it. `null` for anything else.
 */
export function readTillSaleRunKind(view: unknown): TillSaleRunKind | null {
	return own(KINDS, record(view)?.kind);
}

/**
 * 🔴 D-W64-64 · D-W64-4D (screen 135): the latest payment the pending list names for a card document — its server id and
 * whether it is a refund, by the attempt's own kind (this file's ONE reader); a void, another kind or no id is none.
 */
export function mapTillAttemptRef(view: unknown): TillAttemptRef | null {
	const id = serverId(record(view)?.id);
	const kind = readTillSaleRunKind(view);
	return id && kind ? { id, refund: kind === 'refund' } : null;
}

/** 🔴 D-W64-42: a document a refund names — a server id, its series' code, its number from 1; else none. */
function documentOf(value: unknown): TillRefundDocument | null {
	const document = record(value);
	const id = serverId(document?.id);
	const code = text(document?.abbreviation, MAX_CODE);
	const number = whole(document?.number, 1);
	return id && code && number !== null ? { id, code, number } : null;
}

/**
 * 🔴 D-W64-42 · U-65.6 (screen 133 «Επιστροφή σε εξέλιξη»): ONE card refund as FACTS — 113's facts of the attempt
 * (`mapTillSaleRun`, the same closed fields) when the attempt is a REFUND by its own kind and names its credit note, with
 * the original it cancels (`null` once gone); a sale, a void or an answer without its credit note is no refund of the page.
 */
export function mapTillRefundRun(
	view: TillSaleRunView | TillSaleRunAnswerView | null | undefined,
	readAt: number
): TillRefundRun | null {
	if (readTillSaleRunKind(view) !== 'refund') return null;
	const run = mapTillSaleRun(view, readAt);
	const refund = record(record(view)?.refund);
	const creditNote = documentOf(refund?.creditNote);
	if (!run || !creditNote) return null;
	return { ...run, refund: { creditNote, original: documentOf(refund?.original) } };
}

/**
 * 🔴 D-W64-7C (screen 136, w64-w7c): where ONE payment's own page is — a sale or a refund by its own kind (this file's ONE
 * reader of it), the receipt it is paid in, the document it is of, and for a refund the original (else its credit note);
 * an answer that is no payment of the contract (no id, a void, another kind) is none.
 */
export function mapTillPaymentPlace(
	view: TillSaleRunView | null | undefined
): TillPaymentPlace | null {
	const run = record(view);
	const kind = readTillSaleRunKind(view);
	if (!run || !serverId(run.id) || !kind) return null;
	const refund = record(run.refund);
	const original = documentOf(refund?.original) ?? documentOf(refund?.creditNote);
	return {
		refund: kind === 'refund',
		cartId: serverId(run.cartId),
		documentId: serverId(run.erpFinancialDocumentId),
		originalId: kind === 'refund' ? (original?.id ?? null) : null
	};
}

/**
 * 🔴 D-W62-ED (screen 96 «Θέλουν προσοχή»): the id of the NEWEST payment of one document as the server lists them (the newest
 * first) — a server id of that very document's, else none; nothing else of the list is kept (U-65.6, U-169).
 */
export function mapTillSaleRunIdOf(
	view: TillSaleRunListView | null | undefined,
	documentId: string
): string | null {
	const items = record(view)?.items;
	const newest = record(Array.isArray(items) ? items[0] : null);
	const document = serverId(newest?.erpFinancialDocumentId);
	if (!document || document.toLowerCase() !== documentId.toLowerCase()) return null;
	return serverId(newest?.id);
}
