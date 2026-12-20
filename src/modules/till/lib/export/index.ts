import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { formatClock, readZonedParts, zonedDay } from '$shared/lib/format';
import { isUuid } from '$shared/lib/ids';
import type {
	TillExportPeriodQuery,
	TillExportPreview,
	TillExportSend
} from '$modules/till/api/accountant-export';
import type { TillReport } from '$modules/till/api/reports';
import { tillCustomerEmailProblem } from '$modules/till/lib/customer';
import { tillAmountText } from '$modules/till/lib/items';
import {
	isTillReportDay,
	tillReportDaysText,
	tillReportMonthAccusative,
	tillReportMonthName,
	tillReportMonthShort,
	tillReportMonthText,
	tillReportReceiptsText,
	type TillReportAddress,
	type TillReportSpan
} from '$modules/till/lib/reports';

/*
 * Wave 6.4 · screen 138 «Εξαγωγή για τον λογιστή» (D-W64-91 … 99; `review/wave6/docs.js` `expRows`, `expPage`, `expSheet`,
 * `138-export.html`): the page's rules — pure, no runes. Every day is a Greek calendar day (`YYYY-MM-DD`, the platform's,
 * D-118); a period is a month, a quarter or a year by the server's own rule (D-W64-96), the current one up to today; the
 * money and the counts are the server's (137's ONE summary by month for the rows, the preview for «Τι θα πάρει»), never
 * guessed here.
 */

type Locale = 'el' | 'en';

/** 🔴 D-W64-96 (`docs.js` `expPage` `seg`): «Μήνας · Τρίμηνο · Έτος», in the prototype's order. */
export type TillExportKind = 'month' | 'quarter' | 'year';
export const TILL_EXPORT_KINDS: readonly TillExportKind[] = ['month', 'quarter', 'year'];

/** 🔴 D-W64-96: the current month and the five before it; «Παλαιότεροι μήνες» ⇒ fourteen. */
export const TILL_EXPORT_MONTHS = 6;
export const TILL_EXPORT_MONTHS_MORE = 14;
/** 🔴 D-W64-96: the current quarter and the four before it; the current year and the one before it. */
const QUARTERS = 5;
const YEARS = 2;

/** 🔴 D-W64-96 · D-W64-93: what the address of 138 may carry — 137's words (a period's word, its two days, one office). */
export type TillExportAddress = TillReportAddress;

/**
 * 🔴 D-W64-96: one period of 138 — its kind, its key (`2026-10`, `2026-Q4`, `2026`), its first and last day (the current one
 * up to today, «έως σήμερα») and whether it is the current one.
 */
export type TillExportPeriod = {
	kind: TillExportKind;
	key: string;
	from: string;
	to: string;
	current: boolean;
};

// ───────── The calendar (a day has no zone: UTC arithmetic) ─────────

const monthOf = (day: string) => day.slice(0, 7);
const yearOf = (day: string) => Number(day.slice(0, 4));
const firstOf = (month: string) => `${month}-01`;

function shiftMonth(month: string, months: number): string {
	const at = new Date(`${month}-01T00:00:00Z`);
	at.setUTCMonth(at.getUTCMonth() + months);
	return at.toISOString().slice(0, 7);
}

function lastOf(month: string): string {
	const [year, number] = month.split('-').map(Number);
	return new Date(Date.UTC(year, number, 0)).toISOString().slice(0, 10);
}

/** The first month of the quarter a month is in (`2026-11` ⇒ `2026-10`). */
const quarterStart = (month: string) =>
	`${month.slice(0, 4)}-${String(Math.floor((Number(month.slice(5, 7)) - 1) / 3) * 3 + 1).padStart(2, '0')}`;
const quarterNumber = (month: string) => Math.floor((Number(month.slice(5, 7)) - 1) / 3) + 1;

/** A period whose last day is today's or later reads up to today («έως σήμερα»); an earlier one is whole. */
function periodOf(kind: TillExportKind, key: string, from: string, last: string, today: string) {
	const current = from <= today && today <= last;
	return { kind, key, from, to: current ? today : last, current };
}

const monthPeriod = (month: string, today: string): TillExportPeriod =>
	periodOf('month', month, firstOf(month), lastOf(month), today);
const quarterPeriod = (start: string, today: string): TillExportPeriod =>
	periodOf(
		'quarter',
		`${start.slice(0, 4)}-Q${quarterNumber(start)}`,
		firstOf(start),
		lastOf(shiftMonth(start, 2)),
		today
	);
const yearPeriod = (year: number, today: string): TillExportPeriod =>
	periodOf('year', String(year), `${year}-01-01`, `${year}-12-31`, today);

// ───────── The periods ─────────

/**
 * 🔴 D-W64-96 (`docs.js` `expRows`): the rows of a kind on `today`, the current first — the month and the five before it
 * (fourteen with «Παλαιότεροι μήνες»), the quarter and the four before it, the year and the one before it.
 */
export function tillExportPeriods(
	kind: TillExportKind,
	today: string,
	more = false
): TillExportPeriod[] {
	const month = monthOf(today);
	switch (kind) {
		case 'month':
			return Array.from(
				{ length: more ? TILL_EXPORT_MONTHS_MORE : TILL_EXPORT_MONTHS },
				(_, index) => monthPeriod(shiftMonth(month, -index), today)
			);
		case 'quarter':
			return Array.from({ length: QUARTERS }, (_, index) =>
				quarterPeriod(shiftMonth(quarterStart(month), -3 * index), today)
			);
		case 'year':
			return Array.from({ length: YEARS }, (_, index) => yearPeriod(yearOf(today) - index, today));
	}
}

/** 🔴 D-W64-96 (`docs.js` `expNew`, `z-xt`): what a kind opens on — the previous whole one (October on 14 November). */
export function tillExportDefault(kind: TillExportKind, today: string): TillExportPeriod {
	return tillExportPeriods(kind, today)[1];
}

/** Whether a key is one of the rows a kind offers (the fourteen months for a month). */
function offered(kind: TillExportKind, key: string, today: string): TillExportPeriod | null {
	return tillExportPeriods(kind, today, true).find((period) => period.key === key) ?? null;
}

/**
 * 🔴 D-W64-96 · D-W64-91 (the server's `readErpAccountantExportPeriodKind`): what two days are — a month, a quarter or a
 * year from its first day up to its last day or an earlier one; any other run of days is none (`null`).
 */
export function tillExportKindOf(from: string, to: string): TillExportKind | null {
	if (!isTillReportDay(from) || !isTillReportDay(to) || to < from) return null;
	const [firstYear, firstMonth, firstDay] = from.split('-').map(Number);
	const [lastYear, lastMonth] = to.split('-').map(Number);
	if (firstDay !== 1 || firstYear !== lastYear || lastMonth < firstMonth) return null;
	if (lastMonth === firstMonth) return 'month';
	if (firstMonth % 3 === 1 && lastMonth <= firstMonth + 2) return 'quarter';
	return firstMonth === 1 ? 'year' : null;
}

/** The key of the period of a kind that holds a day (`2026-11`, `2026-Q4`, `2026`). */
function keyOf(kind: TillExportKind, day: string): string {
	const month = monthOf(day);
	if (kind === 'month') return month;
	if (kind === 'quarter') return `${month.slice(0, 4)}-Q${quarterNumber(month)}`;
	return month.slice(0, 4);
}

/** 🔴 D-W64-96: where 138 opens — a kind, the row chosen in it, and whether the older months show. */
export type TillExportStart = { kind: TillExportKind; key: string; more: boolean };

/**
 * 🔴 D-W64-96 · D-W64-93 · U-65.6 (137's «Εξαγωγή», 136's links `?period=month|quarter|year|range&from&to`): the period the
 * address asks for — a known kind and its first day (its kind read from the two days when the word is `range` or none), a
 * row the page offers (an older month opens the fourteen); anything else the previous whole month.
 */
export function tillExportStart(address: TillExportAddress, today: string): TillExportStart {
	const fallback = {
		kind: 'month' as const,
		key: tillExportDefault('month', today).key,
		more: false
	};
	const from = isTillReportDay(address.from) && address.from <= today ? address.from : null;
	if (!from) return fallback;
	const word = TILL_EXPORT_KINDS.find((kind) => kind === address.period) ?? null;
	const kind = word ?? (address.to ? tillExportKindOf(from, address.to) : null);
	if (!kind) return fallback;
	const period = offered(kind, keyOf(kind, from), today);
	if (!period) return fallback;
	const more =
		kind === 'month' &&
		tillExportPeriods('month', today).every((entry) => entry.key !== period.key);
	return { kind, key: period.key, more };
}

/** 🔴 D-W64-96: the row a key names among a kind's (the fourteen months), else the kind's default. */
export function tillExportPeriodOf(
	kind: TillExportKind,
	key: string,
	today: string
): TillExportPeriod {
	return offered(kind, key, today) ?? tillExportDefault(kind, today);
}

/** 🔴 D-W64-95: what the server is asked of a period — its two days and one office (`null` every office). */
export function tillExportQueryOf(
	period: TillExportPeriod,
	officeId: string | null
): TillExportPeriodQuery {
	return { from: period.from, to: period.to, officeId };
}

/**
 * 🔴 D-W64-95 (ONE summary of 137 for every row): the months 137 is asked by month — from the earliest month any row of the
 * three kinds may show (the fourteen months, the year before) up to today.
 */
export function tillExportSummarySpan(today: string): { from: string; to: string } {
	const months = shiftMonth(monthOf(today), -(TILL_EXPORT_MONTHS_MORE - 1));
	const years = `${yearOf(today) - (YEARS - 1)}-01`;
	return { from: firstOf(months < years ? months : years), to: today };
}

// ───────── Words ─────────

const QUARTER_WORDS = [
	m.till_export_quarter_1,
	m.till_export_quarter_2,
	m.till_export_quarter_3,
	m.till_export_quarter_4
];

/** 🔴 D-W64-96 (`docs.js` `expRows` `t`): «Οκτώβριος 2026», «Δ΄ τρίμηνο 2026», «2026». */
export function tillExportPeriodTitle(
	period: Pick<TillExportPeriod, 'kind' | 'from'>,
	locale: Locale
): string {
	const month = monthOf(period.from);
	if (period.kind === 'month') return tillReportMonthText(month, locale);
	if (period.kind === 'quarter') {
		return QUARTER_WORDS[quarterNumber(month) - 1]({ year: month.slice(0, 4) }, { locale });
	}
	return month.slice(0, 4);
}

/**
 * 🔴 D-W64-93 · D-W64-96 (the server's `describeErpAccountantExportPeriod`): the title of any two days — a month, a quarter
 * or a year by its words, any other run of days by the days themselves («12–13 Νοεμβρίου»).
 */
export function tillExportTitleOf(from: string, to: string, locale: Locale): string {
	const kind = tillExportKindOf(from, to);
	return kind
		? tillExportPeriodTitle({ kind, from }, locale)
		: tillReportDaysText(from, to, locale);
}

/**
 * 🔴 D-W64-96 (`docs.js` `expRows` `d`, `expPage` `z-xhd`): «Οκτώβριος 2026 · 1–31 Οκτωβρίου», the current month «1–14
 * Νοεμβρίου (έως σήμερα)»; «Γ΄ τρίμηνο 2026 · Ιουλ – Σεπ»; «2025 · Ιανουάριος – Δεκέμβριος».
 */
export function tillExportHeading(period: TillExportPeriod, locale: Locale): string {
	const month = monthOf(period.from);
	const days =
		period.kind === 'month'
			? tillReportDaysText(period.from, period.to, locale)
			: period.kind === 'quarter'
				? `${tillReportMonthShort(month, locale)} – ${tillReportMonthShort(shiftMonth(month, 2), locale)}`
				: `${tillReportMonthName(month, locale)} – ${tillReportMonthName(shiftMonth(month, 11), locale)}`;
	const words = { title: tillExportPeriodTitle(period, locale), days };
	return period.current
		? m.till_export_heading_today(words, { locale })
		: m.till_export_heading(words, { locale });
}

/** «2 Νοεμβρίου» (with its year when it is not today's). */
function dateText(day: string, today: string, locale: Locale): string {
	return (
		formatCalendarDay(day, locale, {
			day: 'numeric',
			month: 'long',
			...(yearOf(day) === yearOf(today) ? {} : { year: 'numeric' })
		}) ?? day
	);
}

/** An instant's Greek day and «HH:MM» (D-118). */
function athens(instant: string): { day: string; time: string } | null {
	const at = Date.parse(instant);
	if (!Number.isFinite(at)) return null;
	const { hour, minute } = readZonedParts(at, PLATFORM_TIME_ZONE);
	const time = formatClock(hour * 60 + minute);
	return time ? { day: zonedDay(at, PLATFORM_TIME_ZONE), time } : null;
}

/**
 * 🔴 D-W64-95 · D-W64-96 («Στάλθηκε στις …» from the history): the last send of this very period and office that reached
 * the queue (`SENT`), its instant; none (`null`) when it was never sent, or only failed.
 */
export function tillExportSentAt(
	period: Pick<TillExportPeriod, 'from' | 'to'>,
	sends: readonly TillExportSend[],
	officeId: string | null
): string | null {
	return (
		sends.find(
			(send) =>
				send.status === 'SENT' &&
				send.from === period.from &&
				send.to === period.to &&
				send.officeId === officeId
		)?.sentAt ?? null
	);
}

/** 🔴 D-W64-96 (`docs.js` `expRows` `sent`): «Στάλθηκε στις 2 Νοεμβρίου». */
export function tillExportSentText(instant: string, today: string, locale: Locale): string | null {
	const at = athens(instant);
	return at ? m.till_export_sent_on({ date: dateText(at.day, today, locale) }, { locale }) : null;
}

/** 🔴 D-W64-96 · U-112: one row of the periods — its title, and under it its line. */
export type TillExportRow = { key: string; label: string; note: string };

/** How many sales documents and how much a period took, by 137's summary by month (`null`: no answer yet). */
function totalsOf(period: TillExportPeriod, report: TillReport) {
	const first = monthOf(period.from);
	const last = monthOf(period.to);
	return report.series
		.filter((point) => point.unit >= first && point.unit <= last)
		.reduce(
			(sum, point) => ({
				documents: sum.documents + point.documents,
				cents: sum.cents + point.salesInCents
			}),
			{ documents: 0, cents: 0 }
		);
}

/**
 * 🔴 D-W64-95 · D-W64-96 (`docs.js` `expRows` / `row`): the rows of a kind — «Οκτώβριος 2026» over «147 αποδείξεις · 9.310,00
 * € · Στάλθηκε στις 2 Νοεμβρίου», the current one «… · έως σήμερα», a period without a sale «Καμία απόδειξη»; the counts and
 * the money from ONE summary of 137 by month, summed here; «Στάλθηκε στις» from the history.
 */
export function tillExportRows(
	periods: readonly TillExportPeriod[],
	report: TillReport,
	sends: readonly TillExportSend[],
	officeId: string | null,
	today: string,
	locale: Locale
): TillExportRow[] {
	const options = { locale };
	return periods.map((period) => {
		const totals = totalsOf(period, report);
		const parts =
			totals.documents > 0
				? [tillReportReceiptsText(totals.documents, locale), tillAmountText(totals.cents, locale)]
				: [m.till_export_none({}, options)];
		if (period.current) parts.push(m.till_export_until_today({}, options));
		const sentAt = tillExportSentAt(period, sends, officeId);
		const sent = sentAt ? tillExportSentText(sentAt, today, locale) : null;
		if (sent) parts.push(sent);
		return {
			key: period.key,
			label: tillExportPeriodTitle(period, locale),
			note: parts.join(' · ')
		};
	});
}

/** 🔴 D-W64-95: «Καμία απόδειξη» — neither a receipt, an invoice nor a credit note in the period. */
export function tillExportIsEmpty(preview: TillExportPreview): boolean {
	return preview.receipts === 0 && preview.invoices === 0 && preview.credits === 0;
}

const count = (value: number, locale: Locale) => new Intl.NumberFormat(locale).format(value);

/**
 * 🔴 D-W64-95 · D-W64-9B (w64-w9b Ε2, `docs.js` `expPage` `z-xsum`): «144 αποδείξεις · 3 τιμολόγια · 2 πιστωτικά · εισπράξεις
 * 9.310,00 €» — the receipts and the takings always, the invoices and the credit notes only when there are some, each count
 * in its own number («1 τιμολόγιο»): «12 αποδείξεις · εισπράξεις 524,00 €».
 */
export function tillExportSummaryLine(preview: TillExportPreview, locale: Locale): string {
	const options = { locale };
	const parts = [tillReportReceiptsText(preview.receipts, locale)];
	if (preview.invoices > 0) {
		parts.push(
			preview.invoices === 1
				? m.till_reports_invoices_one({}, options)
				: m.till_reports_invoices({ count: count(preview.invoices, locale) }, options)
		);
	}
	if (preview.credits > 0) {
		parts.push(
			preview.credits === 1
				? m.till_export_credits_one({}, options)
				: m.till_export_credits({ count: count(preview.credits, locale) }, options)
		);
	}
	parts.push(
		m.till_export_takings({ amount: tillAmountText(preview.takingsInCents, locale) }, options)
	);
	return parts.join(' · ');
}

/**
 * 🔴 D-W64-9B (w64-w9b Ε1, `docs.js` `expSheet` `cur.n`): how many the question names — the period's row's own count, every
 * sales document (receipts and invoices; 137's summary counts them so).
 */
export function tillExportSalesCount(
	preview: Pick<TillExportPreview, 'receipts' | 'invoices'>
): number {
	return preview.receipts + preview.invoices;
}

/** 🔴 D-W64-95 · D-W64-96: the note of what waits in a period — its title and its line (`null`: nothing waits). */
export type TillExportPending = { title: string; line: string };

/**
 * 🔴 D-W64-96 (`docs.js` `expPage` `pend`): «3 αποδείξεις περιμένουν» — «2 δεν τις δέχτηκε η ΑΑΔΕ και 1 περιμένει
 * διαβίβαση. Μπαίνουν στο PDF με την κατάστασή τους· καλύτερα να τις διορθώσετε πριν το στείλετε.» (each count in its own
 * number); none when nothing waits.
 */
export function tillExportPending(
	preview: TillExportPreview,
	locale: Locale
): TillExportPending | null {
	const options = { locale };
	const { rejected, awaitingTransmission: waiting } = preview.pending;
	const total = rejected + waiting;
	if (total === 0) return null;
	const parts: string[] = [];
	if (rejected > 0) {
		parts.push(
			rejected === 1
				? m.till_export_pending_rejected_one({}, options)
				: m.till_export_pending_rejected({ count: count(rejected, locale) }, options)
		);
	}
	if (waiting > 0) {
		parts.push(
			waiting === 1
				? m.till_export_pending_waiting_one({}, options)
				: m.till_export_pending_waiting({ count: count(waiting, locale) }, options)
		);
	}
	return {
		title:
			total === 1
				? m.till_export_pending_title_one({}, options)
				: m.till_export_pending_title({ count: count(total, locale) }, options),
		line: m.till_export_pending_line(
			{
				parts: parts.join(m.till_export_and({}, options)),
				advice:
					total === 1
						? m.till_export_pending_advice_one({}, options)
						: m.till_export_pending_advice({}, options)
			},
			options
		)
	};
}

/** 🔴 D-W64-93 · D-W64-96: one row of «Αποστολές» — its period, when and by whom, and whether it was not delivered. */
export type TillExportSendRow = { id: string; title: string; line: string; failed: boolean };

/** «2 Νοεμβρίου, 08:00», today «σήμερα 15:10». */
function whenText(instant: string, today: string, locale: Locale): string {
	const at = athens(instant);
	if (!at) return '';
	return at.day === today
		? m.till_export_sends_today({ time: at.time }, { locale })
		: m.till_export_sends_when(
				{ date: dateText(at.day, today, locale), time: at.time },
				{ locale }
			);
}

/**
 * 🔴 D-W64-93 (`docs.js` `expPage` `hist`): «Αποστολές», the newest first — «Οκτώβριος 2026» over «2 Νοεμβρίου, 08:00 ·
 * αυτόματα» (or «από εσάς»), «Στάλθηκε» or «Δεν παραδόθηκε».
 */
export function tillExportSendRows(
	sends: readonly TillExportSend[],
	today: string,
	locale: Locale
): TillExportSendRow[] {
	const options = { locale };
	return sends.map((send) => ({
		id: send.id,
		title: tillExportTitleOf(send.from, send.to, locale),
		line: [
			whenText(send.sentAt, today, locale),
			send.trigger === 'AUTO'
				? m.till_export_sends_auto({}, options)
				: m.till_export_sends_manual({}, options)
		]
			.filter(Boolean)
			.join(' · '),
		failed: send.status === 'FAILED'
	}));
}

/**
 * 🔴 D-W64-93 · D-W64-96 (`docs.js` `expPage` `failed`): the send that did not reach the accountant and was not sent again
 * since — the newest `FAILED` without a later `SENT` of the same period and office; none (`null`) else.
 */
export function tillExportFailure(sends: readonly TillExportSend[]): TillExportSend | null {
	for (const [index, send] of sends.entries()) {
		if (send.status !== 'FAILED') continue;
		const again = sends
			.slice(0, index)
			.some(
				(later) =>
					later.status === 'SENT' &&
					later.from === send.from &&
					later.to === send.to &&
					later.officeId === send.officeId
			);
		if (!again) return send;
	}
	return null;
}

/**
 * 🔴 D-W64-96 (`docs.js` `expPage` `failed`): «Δεν παραδόθηκε: Αύγουστος 2026» — «Η διεύθυνση d***s@palios-logistis.gr δεν
 * υπάρχει πια. Αλλάξτε το email του λογιστή και στείλτε ξανά.» (the address ONLY masked, U-169).
 */
export function tillExportFailureNote(
	send: TillExportSend,
	locale: Locale
): { title: string; line: string } {
	const options = { locale };
	return {
		title: m.till_export_failed_title(
			{ period: tillExportTitleOf(send.from, send.to, locale) },
			options
		),
		line: m.till_export_failed_line({ email: send.recipientMasked }, options)
	};
}

/** 🔴 D-W64-96: the send just made, as the page keeps it for its note — its period, the server's instant, the masked address. */
export type TillExportDone = { from: string; to: string; sentAt: string; recipientMasked: string };

/**
 * 🔴 D-W64-96 (`docs.js` `expPage` `done`): «Στάλθηκε στον λογιστή» — «Οκτώβριος 2026 · σήμερα 15:10 · g***s@logistirio-p.gr.
 * Αν δεν παραδοθεί, θα το δείτε εδώ και θα σας ειδοποιήσουμε.» (the server's instant of the send, the address it masked).
 */
export function tillExportDoneLine(send: TillExportDone, today: string, locale: Locale): string {
	return m.till_export_done_line(
		{
			period: tillExportTitleOf(send.from, send.to, locale),
			when: whenText(send.sentAt, today, locale),
			email: send.recipientMasked
		},
		{ locale }
	);
}

/**
 * 🔴 D-W64-96 (`docs.js` `expSheet`): the lead of the confirmation — «Το PDF «Οκτώβριος 2026» (147 αποδείξεις) πηγαίνει
 * στο g***s@logistirio-p.gr.»
 */
export function tillExportConfirmLead(
	period: TillExportPeriod,
	preview: Pick<TillExportPreview, 'receipts' | 'invoices'>,
	email: string,
	locale: Locale
): string {
	return m.till_export_confirm_lead(
		{
			period: tillExportPeriodTitle(period, locale),
			receipts: tillReportReceiptsText(tillExportSalesCount(preview), locale),
			email
		},
		{ locale }
	);
}

/**
 * 🔴 D-W64-96 (`docs.js` `expSheet` `email`): the lead of the accountant's window — none yet «Το δίνετε μία φορά…»; one
 * already «Τώρα: {email}. Τα επόμενα PDF πηγαίνουν στη νέα διεύθυνση», «, και η αυτόματη αποστολή συνεχίζει εκεί» with it on.
 */
export function tillExportEmailLead(email: string | null, auto: boolean, locale: Locale): string {
	const options = { locale };
	if (!email) return m.till_export_email_lead_new({}, options);
	return auto
		? m.till_export_email_lead_change_auto({ email }, options)
		: m.till_export_email_lead_change({ email }, options);
}

/**
 * 🔴 D-W64-92 · U-65.6 (the server's `EmailPolicy` after the trim, the till's own rule of 119): an address the page sends —
 * empty, a form of no email or past 254 is a problem (the window says «Γράψτε ένα σωστό email…»); the server checks it too.
 */
export function tillExportEmailProblem(raw: string): boolean {
	return raw.trim() === '' || tillCustomerEmailProblem(raw);
}

/** 🔴 D-W64-96: an instant of the platform's clock (ms) as the server writes one (ISO), for a send it did not describe. */
export function tillExportInstantOf(now: number): string {
	return new Date(now).toISOString();
}

/** 🔴 D-W64-93 · U-65.6: the note sent — trimmed, `null` when nothing is left (the server cleans and bounds it too). */
export function tillExportNoteOf(raw: string): string | null {
	const note = raw.trim();
	return note ? note : null;
}

/**
 * 🔴 D-W64-91: the PDF's name when the browser may not read the server's — the server's own words, «Εξαγωγή {περίοδος}.pdf»
 * (the application's too).
 */
export function tillExportPdfName(
	period: Pick<TillExportPeriod, 'from' | 'to'>,
	locale: Locale
): string {
	return m.till_export_file_name(
		{ period: tillExportTitleOf(period.from, period.to, locale) },
		{ locale }
	);
}

/**
 * 🔴 D-W64-96 (`docs.js` `expSheet`, the application's rule): the example of the note — a month «π.χ. Καλημέρα, σας στέλνω
 * τον Οκτώβριο.», a quarter or a year «… το Γ΄ τρίμηνο 2026.».
 */
export function tillExportNotePlaceholder(period: TillExportPeriod, locale: Locale): string {
	return period.kind === 'month'
		? m.till_export_note_placeholder_month(
				{ month: tillReportMonthAccusative(monthOf(period.from), locale) },
				{ locale }
			)
		: m.till_export_note_placeholder({ period: tillExportPeriodTitle(period, locale) }, { locale });
}

// ───────── Addresses ─────────

/** 🔴 D-W64-96: the address of a period — its kind, its two days (its whole span) and one office. */
function addressOf(kind: TillExportKind, from: string, officeId: string | null): TillExportAddress {
	const month = monthOf(from);
	const last =
		kind === 'month'
			? lastOf(month)
			: kind === 'quarter'
				? lastOf(shiftMonth(quarterStart(month), 2))
				: `${month.slice(0, 4)}-12-31`;
	const first =
		kind === 'quarter'
			? firstOf(quarterStart(month))
			: kind === 'year'
				? `${month.slice(0, 4)}-01-01`
				: firstOf(month);
	return {
		period: kind,
		from: first,
		to: last,
		officeId: officeId && isUuid(officeId) ? officeId : null
	};
}

/**
 * 🔴 D-W64-88 · D-W64-96 (137's «Εξαγωγή για τον λογιστή»): 138 on the month 137 shows («Μήνας»), else on the previous whole
 * month; the office 137 keeps, when it keeps one.
 */
export function tillExportAddressOfReport(
	span: TillReportSpan,
	today: string,
	officeId: string | null
): TillExportAddress {
	const from = span.period === 'month' ? span.from : firstOf(shiftMonth(monthOf(today), -1));
	return addressOf('month', from, officeId);
}

/**
 * 🔴 D-W64-93 (136's lines «Η εξαγωγή … στάλθηκε / δεν παραδόθηκε», w64-w9): 138 on the period of one send — its kind by its
 * days (a run of days that is none opens 138 as it opens), its office.
 */
export function tillExportAddressOfSend(send: TillExportSend): TillExportAddress | null {
	const kind = tillExportKindOf(send.from, send.to);
	return kind ? addressOf(kind, send.from, send.officeId) : null;
}

/** 🔴 D-W64-94 (136's line «Η εξαγωγή {μήνα} δεν στάλθηκε»): 138 on a month (`YYYY-MM`). */
export function tillExportAddressOfMonth(month: string): TillExportAddress | null {
	return /^\d{4}-(0[1-9]|1[0-2])$/u.test(month) ? addressOf('month', firstOf(month), null) : null;
}
