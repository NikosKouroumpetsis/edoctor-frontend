import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { readAppointmentReceipt } from '$shared/lib/appointment-receipt';
import { zonedDay } from '$shared/lib/format';
import { isUuid } from '$shared/lib/ids';
import type { TillPaymentMethod } from '$modules/till/api/payment-methods';
import { TILL_HOME_ATTENTION_ROWS, TILL_HOME_LATEST_ROWS } from '$modules/till/config';
import type {
	TillAppointmentsView,
	TillAttentionFacts,
	TillAttentionKind,
	TillDailyPaymentsView,
	TillDayTakings,
	TillDayWay,
	TillDocumentsView,
	TillPendingDocumentsView,
	TillReceiptFacts,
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
 */
const ATTENTION: Record<string, TillAttentionKind> = {
	rejected: 'rejected',
	awaitingDevice: 'card',
	uncertain: 'card',
	manualReview: 'card'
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

/**
 * 🔴 D-W61-B6 · U-169 (screen 96 «Θέλουν προσοχή»): the pending documents that are the doctor's to see — the rejected
 * first, then the card payments that have not closed — each once, a server id, its number, total and time; every other
 * category, the customer and the provider's words are dropped.
 */
export function mapTillAttention(
	view: TillPendingDocumentsView | null | undefined
): TillAttentionFacts[] {
	const items = record(view)?.items;
	const list: TillAttentionFacts[] = [];
	for (const entry of Array.isArray(items) ? items.slice(0, TILL_HOME_ATTENTION_ROWS) : []) {
		const item = record(entry);
		const kind = ATTENTION[typeof item?.category === 'string' ? item.category : ''];
		const id = item?.id;
		const total = whole(item?.totalAmountInCents);
		if (!kind || typeof id !== 'string' || !isUuid(id) || total === null) continue;
		if (list.some((known) => known.id === id)) continue;
		list.push({
			id,
			kind,
			number: numberOf(item?.documentSeries),
			totalInCents: total,
			at: instant(item?.issueDate) ?? instant(item?.createdAt)
		});
	}
	return [
		...list.filter((item) => item.kind === 'rejected'),
		...list.filter((item) => item.kind === 'card')
	];
}

/**
 * 🔴 D-W61-B6 · U-169 (screen 96 «Τελευταίες αποδείξεις»): the server's latest documents (its order, the newest first), at
 * most five, each once — the customer's NAME alone (its tax number dropped), the number, the way, the total.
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
			customer: text(record(item?.counterpart)?.name),
			number: numberOf(item?.documentSeries),
			method: methodOf(item?.paymentMethod),
			totalInCents: total
		});
	}
	return list;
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
