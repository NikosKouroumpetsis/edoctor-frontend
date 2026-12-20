import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { zonedDay } from '$shared/lib/format';
import type { TillCorrection, TillSaleIssued } from '$modules/till/api/issued';
import type { TillNextNumber } from '$modules/till/api/correction';
import { tillDocumentsRejectedText, tillRejectionTitle } from '$modules/till/lib/documents';
import { tillHomeClock } from '$modules/till/lib/home';
import { tillAmountText } from '$modules/till/lib/items';
import { tillSaleDoneMethod, tillSaleDoneReason } from '$modules/till/lib/sale-done';
import { tillSeriesKindName } from '$modules/till/lib/series-form';

/*
 * Wave 6.4 · screen 134 «Διόρθωση απορριφθέντος» (D-W64-51 … 5C; `review/wave6/docs.js` `fxBody` / `fxSheet` / `fxApply`,
 * `134-fix.html` «Νέα κείμενα»): why the AADE refused a document in plain words, the correction that fits it first and the
 * others the server takes now under it, the cancel last and quiet; the reason of each correction written by the till itself
 * (D-W64-53). Pure, no runes; every day on the platform's calendar (D-118).
 */

type Locale = 'el' | 'en';

/** 🔴 D-W64-53: the cancel's reason, the server's bound (1 … 500). */
export const TILL_FIX_REASON_MAX_LENGTH = 500;

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/u;
// A character the server refuses in a text (C0 / C1 controls): typed, it is never sent.
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/u;
// eslint-disable-next-line no-control-regex
const CONTROLS = /[\u0000-\u001f\u007f-\u009f]/gu;

/** One row of «Τι θέλετε να κάνετε»: the correction, its words, its line, whether it is the one the server suggests. */
export type TillFixRow = { id: TillCorrection; title: string; line: string; suggested: boolean };

/**
 * Screen 134 in words: the kind and the number over «Διόρθωση»; the reason (`warm`, its title and its sentence); the card
 * (the amount, «{αριθμός} · {ημέρα}, {ώρα}», the way and the customer); the rows the server allows (none with a MARK or an
 * ended licence) with the foot under them; the cancel, last and quiet (none when the server offers none).
 */
export type TillFixPage = {
	eyebrow: string;
	title: string;
	reason: { title: string; body: string | null };
	amount: string;
	number: string;
	line: string;
	rows: TillFixRow[];
	foot: string | null;
	cancel: { label: string; line: string } | null;
};

const isInvoice = (issued: TillSaleIssued) => issued.document.kind === 'invoice';
const codeOf = (issued: TillSaleIssued) => `${issued.series.code} ${issued.series.number}`;
const dayOf = (at: number) => zonedDay(at, PLATFORM_TIME_ZONE);

/** «Σάββατο 14 Νοεμβρίου» of a day, in the reader's words. */
const longDay = (day: string, locale: Locale) =>
	formatCalendarDay(day, locale, { weekday: 'long', day: 'numeric', month: 'long' }) ?? day;

/** 🔴 D-W64-53: «13/11/2026» of a day, in the reader's words. */
export function tillFixDayText(day: string, locale: Locale): string {
	return (
		formatCalendarDay(day, locale, { day: '2-digit', month: '2-digit', year: 'numeric' }) ?? day
	);
}

/**
 * 🔴 D-W64-51 (`docs.js` `WHY`): the sentence under the reason — what it means and what to do; an invoice's own words where
 * the receipt's name it; `null` none of the five. 🔴 D-W64-5D: with a MARK on record, that it is neither corrected nor sent
 * again from here (no action is promised that does not exist).
 */
function reasonBody(issued: TillSaleIssued, locale: Locale): string | null {
	const options = { locale };
	const invoice = isInvoice(issued);
	const mark = issued.document.rejection?.mark ?? null;
	if (mark !== null) {
		return invoice
			? m.till_fix_why_marked_body_invoice({ mark }, options)
			: m.till_fix_why_marked_body({ mark }, options);
	}
	switch (issued.document.rejection?.reason ?? null) {
		case 'card-not-found':
			return invoice
				? m.till_fix_why_card_body_invoice({}, options)
				: m.till_fix_why_card_body({}, options);
		case 'number-taken':
			return invoice
				? m.till_fix_why_number_body_invoice({}, options)
				: m.till_fix_why_number_body({}, options);
		case 'customer':
			return m.till_fix_why_customer_body({}, options);
		case 'issue-date':
			return m.till_fix_why_date_body({}, options);
		case 'provider-may-hold':
			return invoice
				? m.till_fix_why_held_body_invoice({}, options)
				: m.till_fix_why_held_body({}, options);
		default:
			// None of the five: 115's own words of the provider's closed code, never its text (D-W62-E0).
			return tillSaleDoneReason(issued.transmission.rejection, locale);
	}
}

/**
 * 🔴 D-W64-51 (`docs.js` `fxBody` `order`): the server's corrections, the suggested one first with «Προτείνεται», the rest in
 * the server's order; «Αλλαγή αριθμού» names the series' next free number once it is read.
 */
function rowsOf(issued: TillSaleIssued, next: TillNextNumber | null, locale: Locale): TillFixRow[] {
	const options = { locale };
	const rejection = issued.document.rejection;
	if (!rejection) return [];
	const { suggested, corrections } = rejection;
	const order = suggested
		? [suggested, ...corrections.filter((correction) => correction !== suggested)]
		: corrections;
	const words: Record<TillCorrection, () => [string, string]> = {
		restore: () => [m.till_fix_restore({}, options), m.till_fix_restore_line({}, options)],
		'issue-date': () => [m.till_fix_date({}, options), m.till_fix_date_line({}, options)],
		counterpart: () => [m.till_fix_customer({}, options), m.till_fix_customer_line({}, options)],
		'series-number': () => [
			m.till_fix_number({}, options),
			next
				? m.till_fix_number_line({ number: `${issued.series.code} ${next.number}` }, options)
				: m.till_fix_number_line_plain({}, options)
		]
	};
	return order.map((id) => {
		const [title, line] = words[id]();
		return { id, title, line, suggested: id === suggested };
	});
}

/**
 * 🔴 D-W64-55 · D-W64-56 (`docs.js` `fxBody` `cancel`): «Ακύρωση της απόδειξης» («… του τιμολογίου») with «Δεν μετρά πουθενά
 * και δεν πηγαίνει στην ΑΑΔΕ.» and, paid with a card or an IRIS, that its money does not come back by itself; none when the
 * server offers no cancel (a MARK, an ended licence).
 */
function cancelOf(issued: TillSaleIssued, locale: Locale): TillFixPage['cancel'] {
	const options = { locale };
	const cancel = issued.document.rejection?.cancel ?? null;
	if (!cancel) return null;
	const paid = cancel.cardPaidInCents !== null;
	return {
		label: isInvoice(issued)
			? m.till_fix_cancel_invoice({}, options)
			: m.till_fix_cancel({}, options),
		line: !paid
			? m.till_fix_cancel_line({}, options)
			: issued.paidWith?.method === 'iris'
				? m.till_fix_cancel_line_iris({}, options)
				: m.till_fix_cancel_line_card({}, options)
	};
}

/**
 * 🔴 D-W64-51 … 56 (screen 134, `docs.js` `fxBody`): ONE refused document as its page — never a code; the corrections the
 * server takes now; with a MARK (D-W64-56) the reason alone.
 */
export function tillFixPage(
	issued: TillSaleIssued,
	next: TillNextNumber | null,
	locale: Locale
): TillFixPage {
	const options = { locale };
	const type = issued.document.myDataType;
	const kind = (type ? tillSeriesKindName(type, locale) : null) ?? issued.series.name;
	const code = codeOf(issued);
	const at = issued.issuedAt ?? issued.document.createdAt;
	const rows = rowsOf(issued, next, locale);
	const category = issued.document.rejection?.reason ?? null;
	return {
		eyebrow: [kind, code].filter(Boolean).join(' · '),
		title: m.till_fix_title({}, options),
		reason: {
			title: tillRejectionTitle(category, locale) ?? tillDocumentsRejectedText(null, locale),
			body: reasonBody(issued, locale)
		},
		amount: tillAmountText(issued.amountInCents, locale),
		number:
			at === null
				? code
				: `${code} · ${m.till_document_when(
						{ date: longDay(dayOf(at), locale), time: tillHomeClock(new Date(at).toISOString()) },
						options
					)}`,
		line: [
			tillSaleDoneMethod(issued.paidWith, locale, issued.document.issuedFrom?.stationName ?? null),
			issued.customerName ?? m.payments_customer_type_citizen({}, options)
		]
			.filter(Boolean)
			.join(' · '),
		rows,
		foot: rows.length
			? isInvoice(issued)
				? m.till_fix_foot_invoice({}, options)
				: m.till_fix_foot({}, options)
			: null,
		cancel: cancelOf(issued, locale)
	};
}

/**
 * 🔴 D-W64-5B · U-245.7: 134 is not this document's now — an ended licence (Δ: no correction), or a document the AADE did
 * not refuse (corrected meanwhile, cancelled, another kind): its 131 says why.
 */
export function tillFixLeaves(issued: TillSaleIssued, readOnly: boolean): boolean {
	return readOnly || issued.transmission.state !== 'rejected' || issued.document.stage !== 'issued';
}

/**
 * 🔴 D-W64-52 (`docs.js` `fxSheet` `date`): the day «Ημερομηνία έκδοσης» opens with — the day it was paid (its «Πληρώθηκε»
 * line of «Ιστορικό»), else the day it was issued; never past the server's today.
 */
export function tillFixDateDefault(issued: TillSaleIssued): string {
	const paid = issued.document.history.find((entry) => entry.kind === 'paid')?.at;
	const at = paid ?? issued.issuedAt ?? issued.document.createdAt ?? issued.serverAt ?? 0;
	const today = dayOf(issued.serverAt ?? at);
	const day = dayOf(at);
	return day > today ? today : day;
}

/** 🔴 D-W64-52: a calendar day as typed (`YYYY-MM-DD`) that is a real day — else none. */
function realDay(day: string): string | null {
	const parts = DAY.exec(day);
	if (!parts) return null;
	const [, year, month, date] = parts.map(Number);
	const at = new Date(Date.UTC(year, month - 1, date));
	return at.getUTCFullYear() === year && at.getUTCMonth() === month - 1 && at.getUTCDate() === date
		? day
		: null;
}

/**
 * 🔴 D-W64-52 («μόνο προς τα πίσω, έως σήμερα»): «Μόνο προς τα πίσω, έως σήμερα.» for a day that is none or lies after the
 * server's today (D-118: never the device's); `null` for a day that may be sent.
 */
export function tillFixDateProblem(
	day: string,
	issued: TillSaleIssued,
	locale: Locale
): string | null {
	const today = dayOf(issued.serverAt ?? Date.now());
	const read = realDay(day);
	return read && read <= today ? null : m.till_fix_date_line({}, { locale });
}

/**
 * 🔴 D-W64-52: the instant a new day is sent as (the contract's `date-time`) — the document's own time of day moved to that
 * day, never past the server's now (a day of today at a time still ahead becomes now); `null` for a day that may not be
 * sent.
 */
export function tillFixIssueDate(day: string, issued: TillSaleIssued): string | null {
	const read = realDay(day);
	const now = issued.serverAt ?? Date.now();
	if (!read || read > dayOf(now)) return null;
	const from = issued.issuedAt ?? issued.document.createdAt ?? now;
	const [year, month, date] = read.split('-').map(Number);
	const [fromYear, fromMonth, fromDate] = dayOf(from).split('-').map(Number);
	const shift = Date.UTC(year, month - 1, date) - Date.UTC(fromYear, fromMonth - 1, fromDate);
	let at = from + shift;
	// Across a change of the clock the hour may slip a day: noon of that day then, on the platform's calendar.
	if (dayOf(at) !== read) at = Date.UTC(year, month - 1, date, 10);
	if (at > now) at = now;
	return new Date(at).toISOString();
}

/** 🔴 D-W64-51 (`docs.js` `fxSheet` `date`): «ΑΠΥ-Α 125 · σήμερα γράφει Σάββατο 14 Νοεμβρίου». */
export function tillFixDateLead(issued: TillSaleIssued, locale: Locale): string {
	const at = issued.issuedAt ?? issued.document.createdAt;
	const code = codeOf(issued);
	return at === null
		? code
		: m.till_fix_date_lead({ number: code, date: longDay(dayOf(at), locale) }, { locale });
}

/**
 * 🔴 D-W64-51 (`docs.js` `fxSheet` `num`): «Αλλαγή αριθμού» in words — what happens to the old number, «Σειρά» («Αποδείξεις ·
 * ΑΠΥ-Α»), «Τώρα» and «Νέος αριθμός» (none until read).
 */
export function tillFixNumberSheet(
	issued: TillSaleIssued,
	next: TillNextNumber | null,
	locale: Locale
): { lead: string; series: string; now: string; next: string | null } {
	const options = { locale };
	const code = codeOf(issued);
	return {
		lead: isInvoice(issued)
			? m.till_fix_number_lead_invoice({ number: code }, options)
			: m.till_fix_number_lead({ number: code }, options),
		series: [issued.series.name, issued.series.code].filter(Boolean).join(' · '),
		now: code,
		next: next ? `${issued.series.code} ${next.number}` : null
	};
}

/**
 * 🔴 D-W64-55 (`docs.js` `fxSheet` cancel): the cancel's window in words — «Ακύρωση της ΑΠΥ-Α 125;», what it does, and, paid
 * with a card or an IRIS, «Πληρώθηκε {ποσό} με κάρτα» with what the doctor does for the money (the server's amount).
 */
export function tillFixCancelSheet(
	issued: TillSaleIssued,
	locale: Locale
): { title: string; body: string; paid: { title: string; body: string } | null; help: string } {
	const options = { locale };
	const invoice = isInvoice(issued);
	const number = codeOf(issued);
	const cents = issued.document.rejection?.cancel?.cardPaidInCents ?? null;
	const amount = cents === null ? null : tillAmountText(cents, locale);
	return {
		title: invoice
			? m.till_fix_cancel_title_invoice({ number }, options)
			: m.till_fix_cancel_title({ number }, options),
		body: invoice
			? m.till_fix_cancel_body_invoice({}, options)
			: m.till_fix_cancel_body({}, options),
		paid: amount
			? {
					title:
						issued.paidWith?.method === 'iris'
							? m.till_fix_cancel_paid_iris({ amount }, options)
							: m.till_fix_cancel_paid_card({ amount }, options),
					body: invoice
						? m.till_fix_cancel_paid_body_invoice({}, options)
						: m.till_fix_cancel_paid_body({}, options)
				}
			: null,
		help: invoice
			? m.till_fix_cancel_help_invoice({}, options)
			: m.till_fix_cancel_help({}, options)
	};
}

/**
 * 🔴 D-W64-55 · U-65.6: the cancel's reason as it is sent — trimmed, 1 … 500, no control character; else none (the window
 * says «Γράψτε σε λίγες λέξεις γιατί.»).
 */
export function tillFixCancelReason(typed: string): string | null {
	const reason = typed.trim();
	return reason.length > 0 && reason.length <= TILL_FIX_REASON_MAX_LENGTH && !CONTROL.test(reason)
		? reason
		: null;
}

/** What a correction changed, for its reason (D-W64-53) and for 131's «Διορθώθηκε» (the navigation's memory). */
export type TillFixDone =
	| { correction: 'restore' }
	| { correction: 'issue-date'; day: string }
	| { correction: 'series-number'; number: string }
	| { correction: 'counterpart'; registry: true }
	| { correction: 'counterpart'; registry: false; name: string };

/**
 * 🔴 D-W64-53: the reason the till writes for a correction (the server keeps it required, 1 … 500) — «Ξανά αποστολή»,
 * «Αλλαγή ημερομηνίας σε 13/11/2026», «Αλλαγή αριθμού σε ΑΠΥ-Α 130», «Ενημέρωση πελάτη από το μητρώο», «Αλλαγή πελάτη σε
 * {όνομα}»; nobody types it.
 */
export function tillFixReason(done: TillFixDone, locale: Locale): string {
	const options = { locale };
	let reason: string;
	switch (done.correction) {
		case 'restore':
			reason = m.till_fix_reason_restore({}, options);
			break;
		case 'issue-date':
			reason = m.till_fix_reason_date({ date: tillFixDayText(done.day, locale) }, options);
			break;
		case 'series-number':
			reason = m.till_fix_reason_number({ number: done.number }, options);
			break;
		case 'counterpart':
			reason = done.registry
				? m.till_fix_reason_registry({}, options)
				: done.name.trim()
					? m.till_fix_reason_other({ name: done.name.replace(CONTROLS, ' ').trim() }, options)
					: m.till_fix_reason_other_plain({}, options);
	}
	return reason.slice(0, TILL_FIX_REASON_MAX_LENGTH);
}

/** 🔴 D-W64-51 (`docs.js` `fxSheet` `cust`): «Γυμναστήριο Κίνηση Ο.Ε. · ΑΦΜ 800418841» of the invoice's business. */
export function tillFixCustomerLead(issued: TillSaleIssued, locale: Locale): string | null {
	const trader = issued.document.trader;
	if (!trader) return issued.customerName;
	return m.till_fix_customer_lead(
		{ name: issued.customerName ?? trader.name, tax: trader.taxNumber },
		{ locale }
	);
}

/** 🔴 D-W64-55: «Η ΑΠΥ-Α 125 ακυρώθηκε» («Το ΤΠΥ-Α 13 ακυρώθηκε»), the toast after the cancel. */
export function tillFixCanceledText(issued: TillSaleIssued, locale: Locale): string {
	const number = codeOf(issued);
	return isInvoice(issued)
		? m.till_fix_canceled_invoice({ number }, { locale })
		: m.till_fix_canceled({ number }, { locale });
}
