import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { readAppointmentReceipt } from '$shared/lib/appointment-receipt';
import { zonedDay } from '$shared/lib/format';
import { isUuid } from '$shared/lib/ids';
import { mapTillAttemptRef, type TillCardState } from '$modules/till/api/attempts';
import { readTillRejectionCategory } from '$modules/till/api/issued';
import type { TillPaymentMethod } from '$modules/till/api/payment-methods';
import { TILL_ATTENTION_ROWS, TILL_HOME_LATEST_ROWS } from '$modules/till/config';
import type {
	TillAppointmentsView,
	TillAttention,
	TillAttentionFacts,
	TillAttentionKind,
	TillAttentionProvider,
	TillDailyPaymentsView,
	TillDayTakings,
	TillDayWay,
	TillDocumentFacts,
	TillDocumentKind,
	TillDocumentsDay,
	TillDocumentsPage,
	TillDocumentsSummary,
	TillDocumentsView,
	TillDocumentStage,
	TillPendingDocumentsView,
	TillProviderBlockReason,
	TillReceiptFacts,
	TillTransmitOutcome,
	TillUnbilledFacts
} from './types';

// The contract's ways (`ErpFinancialDocumentPaymentMethod`), in the order a tie of totals keeps — 🔴 D-W62-19 (U-289): the
// daily report names «IRIS από απόσταση» and web banking by the application's values (`iris-remote`, `web-banking`).
const METHODS: readonly TillPaymentMethod[] = [
	'cash',
	'pos',
	'iris',
	'deposit',
	'iris-remote',
	'web-banking',
	'check',
	'credit',
	'free'
];
// A text past this is no name or number of a receipt's; a day holds far fewer rows of a report than this.
const MAX_TEXT = 500;
const MAX_ROWS = 200;

/**
 * 🔴 D-W61-B6: the categories of the server's pending list that «Θέλουν προσοχή» shows — a receipt the provider rejected,
 * and a card payment that has not closed (on the terminal, uncertain, waiting for a person: «σε εξέλιξη» to the doctor).
 * 🔴 Widened by D-W64-61 · D-W64-66 (screen 135): every category of the contract — what waits for the provider, a print
 * nobody confirmed, a flagged one, and «Για ενημέρωση» (cancelled keeping its number).
 */
const ATTENTION: Record<string, TillAttentionKind> = {
	rejected: 'rejected',
	awaitingDevice: 'card',
	uncertain: 'card',
	manualReview: 'card',
	deferred: 'deferred',
	needsAttention: 'flagged',
	unconfirmedPrint: 'printer',
	canceledWithNumber: 'info'
};

/**
 * 🔴 w64-w7d · D-W64-7D (screen 136): where a card payment of the list stands, by its category — on the terminal or its
 * device, nobody knows the end of it (the doctor declares), or with support (`manualReview`: support alone closes it).
 */
const CARD_BY_CATEGORY: Record<string, TillCardState> = {
	awaitingDevice: 'running',
	uncertain: 'uncertain',
	manualReview: 'review'
};

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

/** A word of the answer, trimmed, within its bound; else none. */
function text(value: unknown): string | null {
	if (typeof value !== 'string') return null;
	const read = value.trim();
	return read && read.length <= MAX_TEXT ? read : null;
}

/** A count or an amount of cents: a whole number from 0, else none. */
function whole(value: unknown): number | null {
	return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/** An instant the answer names (ISO), else none. */
function instant(value: unknown): string | null {
	return typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : null;
}

const methodOf = (value: unknown): TillPaymentMethod | null =>
	METHODS.find((method) => method === value) ?? null;

/** 🔴 D-W61-B6: a document's number as the receipt prints it — its series' abbreviation and its number («ΑΠΥ-Α 125»). */
function numberOf(series: unknown): string | null {
	const read = record(series);
	const abbreviation = text(read?.abbreviation);
	const number = whole(read?.number);
	return abbreviation && number !== null ? `${abbreviation} ${number}` : null;
}

/**
 * 🔴 D-W61-B6 · D-W61-B2 · U-65.6 (screen 96 «Εισπράξεις σήμερα»): the sales block of the server's daily report — its
 * total, its receipts and each way once (rows of the same way summed), the largest first; a row of no known way or no
 * whole amount is dropped, and a broken answer is a day of nothing.
 */
export function mapTillDayTakings(view: TillDailyPaymentsView | null | undefined): TillDayTakings {
	const sales = record(record(view)?.sales);
	const ways = new Map<TillPaymentMethod, TillDayWay>();
	const rows = Array.isArray(sales?.rows) ? sales.rows.slice(0, MAX_ROWS) : [];
	for (const entry of rows) {
		const row = record(entry);
		const method = methodOf(row?.paymentMethod);
		const receipts = whole(row?.documents);
		const total = whole(row?.totalAmountInCents);
		if (!method || receipts === null || total === null) continue;
		const known = ways.get(method);
		ways.set(method, {
			method,
			receipts: (known?.receipts ?? 0) + receipts,
			totalInCents: (known?.totalInCents ?? 0) + total
		});
	}
	return {
		totalInCents: whole(record(sales?.totals)?.totalAmountInCents) ?? 0,
		receipts: whole(sales?.documents) ?? 0,
		ways: [...ways.values()].sort(
			(left, right) =>
				right.totalInCents - left.totalInCents ||
				METHODS.indexOf(left.method) - METHODS.indexOf(right.method)
		)
	};
}

/** A server id the answer names, else none. */
const serverId = (value: unknown): string | null =>
	typeof value === 'string' && isUuid(value) ? value : null;

/**
 * 🔴 D-W64-66 · D-W64-61: a flagged document's reason that is about a card payment (it stands with the card payments) —
 * the contract's words; any other reason stands with what waits for the provider.
 */
const PAYMENT_REASON = /^(?:PAYMENT_[A-Z_]+|UNBOUND_CARD_SEND_FAILED)$/u;

/** 🔴 D-W64-63: the server's closed words of the provider's block; a word off the list is «anything else». */
const BLOCK_REASONS: Record<string, TillProviderBlockReason> = {
	CREDENTIALS: 'credentials',
	NO_CREDITS: 'no-credits',
	SUBSCRIPTION_LOCKED: 'locked',
	OTHER: 'other'
};

/**
 * 🔴 D-W64-63 · U-65.6: the block of the account while the provider refuses it, else none; never the provider's text.
 * 🔴 w64-w6c (D-W64-6H): the ONE reader of a block — the pending list's `provider` and the bundle's `account` alike (the
 * same closed list); a block without a reason of the list is «anything else», without an instant its `since` is none.
 */
export function mapTillProviderBlock(value: unknown): TillAttentionProvider | null {
	const block = record(value);
	if (block?.blocked !== true) return null;
	const word = typeof block.reason === 'string' ? block.reason : '';
	const reason = Object.hasOwn(BLOCK_REASONS, word) ? BLOCK_REASONS[word] : 'other';
	return { reason, since: instant(block.since) };
}

/**
 * Rewritten by D-W64-61 … 66 (card w64-w6, screen 135; before: the rejected first, then the card payments, of ONE office —
 * every other category, the customer and the office dropped). 🔴 D-W61-B6 · U-169 · U-65.6: «Θέλουν προσοχή» of every
 * office — each document once (a server id, a whole total, a category of the list), in the server's order, with its number,
 * total and time, the CORRECT / RETRY the server gives, its office and street, the customer's NAME, a refused one's reason
 * by its category, the latest card attempt, the wait for the provider and the device by name; the provider's block and the
 * server's count of what waits. The tax number, the last error and every word of the provider are never kept.
 */
export function mapTillAttention(view: TillPendingDocumentsView | null | undefined): TillAttention {
	const answer = record(view);
	const items = answer?.items;
	const rows: TillAttentionFacts[] = [];
	for (const entry of Array.isArray(items) ? items.slice(0, TILL_ATTENTION_ROWS) : []) {
		const item = record(entry);
		const category = typeof item?.category === 'string' ? item.category : '';
		const kind = Object.hasOwn(ATTENTION, category) ? ATTENTION[category] : undefined;
		const id = serverId(item?.id);
		const total = whole(item?.totalAmountInCents);
		if (!kind || !id || total === null) continue;
		if (rows.some((known) => known.id === id)) continue;
		const office = record(item?.office);
		const card = kind === 'card';
		const deferred = kind === 'deferred';
		rows.push({
			id,
			kind,
			cardState:
				card && Object.hasOwn(CARD_BY_CATEGORY, category) ? CARD_BY_CATEGORY[category] : null,
			payment:
				kind === 'flagged' &&
				typeof item?.needsAttentionReason === 'string' &&
				PAYMENT_REASON.test(item.needsAttentionReason),
			number: numberOf(item?.documentSeries),
			totalInCents: total,
			at: instant(item?.issueDate) ?? instant(item?.createdAt),
			// 🔴 w64-w5b (D-W64-5A): «Διόρθωση» ⇒ 134 only where the server says CORRECT, and only of a refused one.
			correct: kind === 'rejected' && item?.nextAction === 'CORRECT',
			// 🔴 D-W64-65: «Αποστολή τώρα» only where the server says RETRY, and only of one that waits for the provider.
			retry: deferred && item?.nextAction === 'RETRY',
			officeId: serverId(office?.id) ?? serverId(item?.officeId),
			office: text(office?.name),
			customer: text(item?.customer),
			rejection: kind === 'rejected' ? readTillRejectionCategory(item?.rejection) : null,
			attempt: card ? mapTillAttemptRef(item?.attempt) : null,
			since: deferred ? instant(item?.deferredSince) : null,
			overdue: deferred && item?.overdue === true,
			device: text(record(item?.device)?.name)
		});
	}
	const provider = mapTillProviderBlock(answer?.provider);
	const counted = rows.filter((row) => row.kind !== 'info').length + (provider ? 1 : 0);
	return {
		provider,
		total: whole(record(answer?.counters)?.total) ?? counted,
		rows
	};
}

/**
 * 🔴 D-W64-65 · U-65.6 («Αποστολή τώρα»): a send now by its envelope's word alone — `success` the provider took it; any
 * other (the server's `error`: the provider refused or did not answer, a send already on its way) refused, its words never
 * shown.
 */
export function mapTillTransmitOutcome(
	envelope: { status: string | null } | null | undefined
): TillTransmitOutcome {
	return envelope?.status === 'success' ? 'sent' : 'refused';
}

/**
 * 🔴 D-W61-B6 · U-169 (screen 96 «Τελευταίες αποδείξεις»): the server's latest documents (its order, the newest first), at
 * most five, each once — the customer's NAME alone (its tax number dropped), the number, the way, the total. 🔴 D-W64-11
 * (screen 130): the name is the server's `customer` (the business, else the patient), as the rows of «Παραστατικά».
 */
export function mapTillReceipts(view: TillDocumentsView | null | undefined): TillReceiptFacts[] {
	const items = record(view)?.items;
	const list: TillReceiptFacts[] = [];
	for (const entry of Array.isArray(items) ? items.slice(0, MAX_ROWS) : []) {
		if (list.length >= TILL_HOME_LATEST_ROWS) break;
		const item = record(entry);
		const id = item?.id;
		const total = whole(item?.totalAmountInCents);
		if (typeof id !== 'string' || !isUuid(id) || total === null) continue;
		if (list.some((known) => known.id === id)) continue;
		list.push({
			id,
			issuedAt: instant(item?.issueDate),
			customer: text(item?.customer),
			number: numberOf(item?.documentSeries),
			method: methodOf(item?.paymentMethod),
			totalInCents: total
		});
	}
	return list;
}

// 🔴 D-W64-11: the server's kinds of a row, and the statuses of a card payment that has not closed (no receipt yet) —
// 🔴 w64-w7e · D-W64-7E each by where it stands: on the terminal, nobody knows (the doctor declares), with support.
const KINDS: Record<string, TillDocumentKind> = {
	RECEIPT: 'receipt',
	INVOICE: 'invoice',
	CREDIT: 'credit'
};
const CARD_BY_STATUS: Record<string, TillCardState> = {
	PAYMENT_PENDING: 'running',
	PAYMENT_UNCERTAIN: 'uncertain',
	PAYMENT_MANUAL_REVIEW: 'review'
};
// 🔴 D-W64-1E: the one reason of a cancellation the doctor made by hand — a word of the contract's closed list, so a
// contract that renames it fails `check`, never the row.
const CANCELED_BY_HAND: NonNullable<TillDocumentsView['items'][number]['cancelReason']> = 'MANUAL';
// The contract's bound of a cursor (`cursor` 1 … 200): one past it is no cursor of the server's.
const MAX_CURSOR = 200;
const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/u;

/** A sum that may be below 0 (a day's net when its credit notes outweigh it): a whole number, else none. */
function integer(value: unknown): number | null {
	return typeof value === 'number' && Number.isSafeInteger(value) ? value : null;
}

/** 🔴 w64-w7e · D-W64-7E: where a card payment of the row stands, by its status (`null` none that has not closed). */
function cardStateOf(status: unknown): TillCardState | null {
	return typeof status === 'string' && Object.hasOwn(CARD_BY_STATUS, status)
		? CARD_BY_STATUS[status]
		: null;
}

function stageOf(status: unknown): TillDocumentStage {
	if (cardStateOf(status)) return 'card';
	return status === 'CANCELED' ? 'canceled' : 'issued';
}

/** One row of «Παραστατικά», or none for a row without a server id or a whole total. */
function documentOf(entry: unknown): TillDocumentFacts | null {
	const item = record(entry);
	const id = item?.id;
	const total = whole(item?.totalAmountInCents);
	if (!item || typeof id !== 'string' || !isUuid(id) || total === null) return null;
	const officeId =
		typeof item.officeId === 'string' && isUuid(item.officeId) ? item.officeId : null;
	const stage = stageOf(item.status);
	return {
		id,
		officeId,
		at: instant(item.issueDate) ?? instant(item.createdAt),
		customer: text(item.customer),
		number: numberOf(item.documentSeries),
		kind: KINDS[typeof item.kind === 'string' ? item.kind : ''] ?? 'receipt',
		method: methodOf(item.paymentMethod),
		totalInCents: total,
		stage,
		cardState: cardStateOf(item.status),
		aade: item.state === 'REJECTED' ? 'rejected' : item.state === 'DEFERRED' ? 'deferred' : null,
		canceledBy: numberOf(item.canceledByCredit),
		creditOf: numberOf(item.creditOf),
		canceledByYou: stage === 'canceled' && item.cancelReason === CANCELED_BY_HAND,
		device: text(item.deviceName),
		// 🔴 D-W64-58: why a refused one was refused, by the server's category alone (never the provider's words).
		rejection: item.state === 'REJECTED' ? readTillRejectionCategory(item.rejection) : null
	};
}

/**
 * 🔴 D-W64-14 · D-W64-A4: the money of the whole filter, field by field — the four sums or none; the sales and credit notes
 * it counts (screen 139) only as two whole numbers of the server's, never guessed from the rows.
 */
export function readTillDocumentsSummary(value: unknown): TillDocumentsSummary | null {
	const read = record(value);
	const count = whole(read?.count);
	const takings = whole(read?.takingsInCents);
	const credits = whole(read?.creditsInCents);
	const net = integer(read?.netInCents);
	if (count === null || takings === null || credits === null || net === null) return null;
	const sales = whole(read?.salesCount);
	const creditCount = whole(read?.creditCount);
	return {
		count,
		takingsInCents: takings,
		creditsInCents: credits,
		netInCents: net,
		...(sales !== null && creditCount !== null ? { salesCount: sales, creditCount } : {})
	};
}

/** 🔴 D-W64-A5 (screen 139): a way of payment of the contract's, else none (the business's card reads it with the list). */
export const readTillDocumentMethod = methodOf;

/**
 * 🔴 D-W64-11 … 15 · U-169 · U-65.6 (screen 130 «Παραστατικά»): one page of the server's list read by its cursor — its
 * rows in the server's order (the newest first), each once: the customer's NAME alone (the masked tax number is dropped
 * too), the number, the kind, the way, the total, the stage, the AADE's word, the credit notes' numbers, whether it was
 * cancelled by hand (D-W64-1E) and the card's device (D-W64-1F); the next page's cursor (`null` the last, or one past the
 * contract's bound); the money of the whole filter; each day's net; 🔴 D-W64-58 a refused one's category. A row without a server id or a whole total, a day not
 * of the calendar's form, a broken answer — dropped, never guessed.
 */
export function mapTillDocumentsPage(
	view: TillDocumentsView | null | undefined
): TillDocumentsPage {
	const read = record(view);
	const items: TillDocumentFacts[] = [];
	for (const entry of Array.isArray(read?.items) ? read.items.slice(0, MAX_ROWS) : []) {
		const row = documentOf(entry);
		if (row && !items.some((known) => known.id === row.id)) items.push(row);
	}
	const days: TillDocumentsDay[] = [];
	for (const entry of Array.isArray(read?.days) ? read.days.slice(0, MAX_ROWS) : []) {
		const day = record(entry);
		const net = integer(day?.netInCents);
		if (typeof day?.day !== 'string' || !CALENDAR_DAY.test(day.day) || net === null) continue;
		if (!days.some((known) => known.day === day.day)) days.push({ day: day.day, netInCents: net });
	}
	const cursor = read?.nextCursor;
	return {
		items,
		nextCursor:
			typeof cursor === 'string' && cursor.length > 0 && cursor.length <= MAX_CURSOR
				? cursor
				: null,
		summary: readTillDocumentsSummary(read?.summary),
		days
	};
}

/** The person who came: the relative when it was booked for one, else the account's holder; first and last name. */
function personOf(appointment: Record<string, unknown>): string | null {
	const relative = record(appointment.relativeSnapshot);
	const person =
		appointment.bookedForType === 'RELATIVE' || relative !== null
			? relative
			: record(appointment.patientSnapshot);
	const name = [text(person?.firstName), text(person?.lastName)].filter(Boolean).join(' ');
	return name || null;
}

/** The titles of the visit's services, in their order (its active lines; all of them when none says so). */
function servicesOf(lines: unknown): string | null {
	const list = (Array.isArray(lines) ? lines : []).map(record);
	const active = list.filter((line) => line?.isActive !== false);
	const titles = active.flatMap((line) => {
		const title = text(line?.serviceTitleSnapshot);
		return title ? [title] : [];
	});
	return titles.length > 0 ? [...new Set(titles)].join(', ') : null;
}

/** A price in euros (the appointment's `finalTotalAmount`) in cents, `null` for no price. */
function priceInCents(value: unknown): number | null {
	if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
	return Math.round(value * 100);
}

// 🔴 D-W62-G7 · U-270.1: who «Ήρθε» (still at the office) and who completed the visit — the two states of a receipt.
const RECEIPTABLE = ['checked_in', 'completed'];

/**
 * 🔴 D-W61-B1 · U-169 · 🔴 D-W62-G5 · G7 · U-270.1 (screen 96 «Ραντεβού χωρίς απόδειξη», screen 117): the appointments of
 * `day` (`YYYY-MM-DD`, on the platform's calendar) that arrived or were completed and have no receipt issued (the server's
 * `receipt` beside each: none, or open and not paid yet), each once, in their order of the day — a server id, its start,
 * whether the patient is still at the office («στο ιατρείο»), the person's name, the services, the final price, the
 * receipt. Every other fact of the answer (the person's phone, email, ΑΜΚΑ, ΑΦΜ, notes) is dropped here.
 */
export function mapTillUnbilledAppointments(
	view: TillAppointmentsView | null | undefined,
	day: string
): TillUnbilledFacts[] {
	const items = record(view)?.items;
	const list: TillUnbilledFacts[] = [];
	for (const entry of Array.isArray(items) ? items.slice(0, MAX_ROWS) : []) {
		const appointment = record(entry);
		if (!appointment || !RECEIPTABLE.includes(String(appointment.status))) continue;
		const id = appointment.id;
		const startTime = instant(appointment.startTime);
		if (typeof id !== 'string' || !isUuid(id) || !startTime) continue;
		if (zonedDay(Date.parse(startTime), PLATFORM_TIME_ZONE) !== day) continue;
		if (list.some((known) => known.id === id)) continue;
		const receipt = readAppointmentReceipt(appointment.receipt);
		if (receipt?.state === 'issued') continue;
		list.push({
			id,
			startTime,
			arrived: appointment.status === 'checked_in',
			name: personOf(appointment),
			service: servicesOf(appointment.serviceLines),
			totalInCents: priceInCents(appointment.finalTotalAmount),
			receipt
		});
	}
	return list.sort((left, right) => Date.parse(left.startTime) - Date.parse(right.startTime));
}
