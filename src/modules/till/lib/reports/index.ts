import { m } from '$paraglide/messages.js';
import { controls, media, radius, spacing, step } from '$shared/design/tokens';
import { addCalendarDays, formatCalendarDay } from '$shared/lib/calendar-day';
import { isUuid } from '$shared/lib/ids';
import type { TillPaymentMethod } from '$modules/till/api/payment-methods';
import type {
	TillReport,
	TillReportPoint,
	TillReportQuery,
	TillReportUnit
} from '$modules/till/api/reports';
import { TILL_DOCUMENTS_PAYS, type TillDocumentsPeriod } from '$modules/till/lib/documents';
import { tillHomeWayLabel } from '$modules/till/lib/home';
import { tillAmountText, tillSignedAmountText } from '$modules/till/lib/items';
import type { TillOfficePlace } from '$modules/till/lib/offices';

/*
 * Wave 6.4 · screen 137 «Αναφορές» (D-W64-81 … 89; `review/wave6/docs.js` `rp`, `chart`, `repPage`, `repSheet`,
 * `137-reports.html`): the page's rules — pure, no runes. Every day is a Greek calendar day (`YYYY-MM-DD`, the platform's,
 * D-118), the week from Monday; the money is the server's (one read per period), never summed here but for the net and
 * the groups of «Πληρωμή» (D-W64-1H). ONE table of the comparison (D-W64-87), the application's own rows.
 */

type Locale = 'el' | 'en';

/** 🔴 D-W64-87 (`docs.js` `RP`): the ready periods, in the prototype's order. */
export type TillReportPeriod = 'today' | 'week' | 'month' | 'months' | 'year' | 'range';
export const TILL_REPORT_PERIODS: readonly TillReportPeriod[] = [
	'today',
	'week',
	'month',
	'months',
	'year',
	'range'
];

/** 🔴 D-W64-86: what opens with no period in the address — 96's «Αναφορές» opens «Μήνας». */
export const TILL_REPORT_DEFAULT_PERIOD: TillReportPeriod = 'month';

/** The days a report shows: its period, its first and last day (both included). */
export type TillReportSpan = { period: TillReportPeriod; from: string; to: string };

/** 🔴 D-W64-86: what the address may carry — a period's word, its two days and one office (no personal word ever). */
export type TillReportAddress = {
	period: string | null;
	from: string | null;
	to: string | null;
	officeId: string | null;
};

/** 🔴 D-W64-87: by day up to 92 days of «Από-έως», by month past them. */
export const TILL_REPORT_DAYS_BY_DAY = 92;
/** 🔴 D-W64-82: the server's bound of a period by month (ten years); «Από-έως» never asks past it. */
export const TILL_REPORT_MAX_DAYS = 3660;
/** 🔴 D-W64-88 (`docs.js` `repPage` `items`): the items shown before «Όλα τα είδη ({ν})». */
export const TILL_REPORT_ITEMS_SHOWN = 4;
/** 🔴 D-W64-87 (`docs.js` `repNew` `mm`): «Μήνα-μήνα» opens on the current month and the four before it. */
const MONTHS_BACK = 4;
/** 🔴 D-W64-87: «Μήνα-μήνα» offers the months of this year and of the two before it. */
const MONTHS_YEARS = 2;

const DAY = /^\d{4}-\d{2}-\d{2}$/u;
const PERIOD_WORD = /^[a-z]{1,12}$/u;

// ───────── The calendar (a day has no zone: UTC arithmetic) ─────────

const dateOf = (day: string) => new Date(`${day}T00:00:00Z`);
const isoOf = (date: Date) => date.toISOString().slice(0, 10);

/** Whether a word is a day the calendar has (`2026-02-31` never rolls). */
export function isTillReportDay(value: string | null | undefined): value is string {
	if (!value || !DAY.test(value)) return false;
	return addCalendarDays(value, 0) === value;
}

const shiftDay = (day: string, days: number) => addCalendarDays(day, days) ?? day;
const monthOf = (day: string) => day.slice(0, 7);
const yearOf = (day: string) => Number(day.slice(0, 4));

function shiftMonth(month: string, months: number): string {
	const at = new Date(`${month}-01T00:00:00Z`);
	at.setUTCMonth(at.getUTCMonth() + months);
	return isoOf(at).slice(0, 7);
}

const firstOf = (month: string) => `${month}-01`;
function lastOf(month: string): string {
	const [year, number] = month.split('-').map(Number);
	return isoOf(new Date(Date.UTC(year, number, 0)));
}

/** 0 Sunday … 6 Saturday. */
const weekdayOf = (day: string) => dateOf(day).getUTCDay();
const mondayOf = (day: string) => shiftDay(day, -((weekdayOf(day) + 6) % 7));

/** How many days a span holds, both ends included. */
export function tillReportDayCount(from: string, to: string): number {
	return Math.round((dateOf(to).getTime() - dateOf(from).getTime()) / 86_400_000) + 1;
}

/** The same day a year before — 29 February is the 28th of a common year. */
function sameDayYearBefore(day: string): string {
	const month = shiftMonth(monthOf(day), -12);
	const date = Math.min(Number(day.slice(8, 10)), Number(lastOf(month).slice(8, 10)));
	return `${month}-${String(date).padStart(2, '0')}`;
}

// ───────── Periods ─────────

/** 🔴 D-W64-87: the period of a word as it opens on `today` — the week Monday–Sunday, the whole month, the whole year. */
export function tillReportSpanOf(period: TillReportPeriod, today: string): TillReportSpan {
	switch (period) {
		case 'today':
			return { period, from: today, to: today };
		case 'week': {
			const monday = mondayOf(today);
			return { period, from: monday, to: shiftDay(monday, 6) };
		}
		case 'month':
			return { period, from: firstOf(monthOf(today)), to: lastOf(monthOf(today)) };
		case 'year':
			return { period, from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` };
		case 'months': {
			const month = monthOf(today);
			return { period, from: firstOf(shiftMonth(month, -MONTHS_BACK)), to: lastOf(month) };
		}
		case 'range':
			// 130's «Από - έως» (`use-documents`): this month, its first day up to today.
			return { period, from: firstOf(monthOf(today)), to: today };
	}
}

/**
 * 🔴 D-W64-86 · U-65.6: the period the address asks for, as the page can show it — a known word, else «Μήνας»; the week /
 * month / year of its first day, never one after today's; «Μήνα-μήνα» from the first month to the last, within this year
 * and the two before it; «Από-έως» in its order, up to today, at most ten years; anything else the word's own period.
 */
export function tillReportStart(address: TillReportAddress, today: string): TillReportSpan {
	const word = address.period && PERIOD_WORD.test(address.period) ? address.period : null;
	const period = TILL_REPORT_PERIODS.find((entry) => entry === word) ?? TILL_REPORT_DEFAULT_PERIOD;
	const from = isTillReportDay(address.from) && address.from <= today ? address.from : null;
	const to = isTillReportDay(address.to) ? address.to : null;
	if (!from) return tillReportSpanOf(period, today);
	switch (period) {
		case 'today':
			return { period, from, to: from };
		case 'week':
		case 'month':
		case 'year':
			return tillReportSpanOf(period, from);
		case 'months': {
			const earliest = `${yearOf(today) - MONTHS_YEARS}-01`;
			const first = monthOf(from) < earliest ? earliest : monthOf(from);
			const last = to && monthOf(to) <= monthOf(today) ? monthOf(to) : monthOf(today);
			return first <= last
				? { period, from: firstOf(first), to: lastOf(last) }
				: tillReportSpanOf(period, today);
		}
		case 'range': {
			const end = to && to <= today ? to : today;
			const [start, stop] = from <= end ? [from, end] : [end, from];
			const bound = shiftDay(stop, -(TILL_REPORT_MAX_DAYS - 1));
			return { period, from: start < bound ? bound : start, to: stop };
		}
	}
}

/** 🔴 D-W64-87: «‹ ›» go through Σήμερα / Εβδομάδα / Μήνας / Έτος; «Μήνα-μήνα» and «Από-έως» change by «Αλλαγή». */
export function tillReportSteps(period: TillReportPeriod): boolean {
	return period === 'today' || period === 'week' || period === 'month' || period === 'year';
}

/** The period before (`-1`) or after (`1`) — none past the one of today, none for a period without arrows. */
export function tillReportStep(
	span: TillReportSpan,
	direction: -1 | 1,
	today: string
): TillReportSpan | null {
	let next: TillReportSpan;
	switch (span.period) {
		case 'today':
			next = { ...span, from: shiftDay(span.from, direction), to: shiftDay(span.to, direction) };
			break;
		case 'week':
			next = tillReportSpanOf('week', shiftDay(span.from, 7 * direction));
			break;
		case 'month':
			next = tillReportSpanOf('month', firstOf(shiftMonth(monthOf(span.from), direction)));
			break;
		case 'year':
			next = tillReportSpanOf('year', `${yearOf(span.from) + direction}-01-01`);
			break;
		default:
			return null;
	}
	return next.from <= today ? next : null;
}

/** 🔴 D-W64-87: the period holds today (the current day, week, month, year; «Μήνα-μήνα» up to this month). */
export function tillReportIsCurrent(span: TillReportSpan, today: string): boolean {
	return span.from <= today && today <= span.to;
}

/** 🔴 D-W64-87: by month for «Έτος», «Μήνα-μήνα» and «Από-έως» past 92 days; by day for the rest. */
export function tillReportUnitOf(span: TillReportSpan): TillReportUnit {
	if (span.period === 'year' || span.period === 'months') return 'month';
	if (span.period === 'range') {
		return tillReportDayCount(span.from, span.to) > TILL_REPORT_DAYS_BY_DAY ? 'month' : 'day';
	}
	return 'day';
}

/**
 * 🔴 D-W64-87 (ONE table, the application's rows): the period a report is compared with —
 * - a day ⇒ the same day of the week before;
 * - this week ⇒ its days up to today, a week before; another week ⇒ the week before;
 * - this month ⇒ the month before from its 1st to today's date (cut at its end: a 31st reads the 30th); another ⇒ the month
 *   before;
 * - this year ⇒ the year before up to today's day; another year ⇒ none;
 * - «Μήνα-μήνα» ⇒ the same months a year before, cut at today's day when they reach this month;
 * - «Από-έως» ⇒ none.
 */
export function tillReportCompareSpan(
	span: TillReportSpan,
	today: string
): { from: string; to: string } | null {
	const current = tillReportIsCurrent(span, today);
	switch (span.period) {
		case 'today': {
			const day = shiftDay(span.from, -7);
			return { from: day, to: day };
		}
		case 'week':
			return {
				from: shiftDay(span.from, -7),
				to: shiftDay(current ? today : span.to, -7)
			};
		case 'month': {
			const month = shiftMonth(monthOf(span.from), -1);
			if (!current) return { from: firstOf(month), to: lastOf(month) };
			const end = lastOf(month);
			const date = `${month}-${today.slice(8, 10)}`;
			return { from: firstOf(month), to: date < end ? date : end };
		}
		case 'year':
			return current ? { from: `${yearOf(today) - 1}-01-01`, to: sameDayYearBefore(today) } : null;
		case 'months': {
			const from = firstOf(shiftMonth(monthOf(span.from), -12));
			const to = current ? sameDayYearBefore(today) : lastOf(shiftMonth(monthOf(span.to), -12));
			return { from, to };
		}
		case 'range':
			return null;
	}
}

/** 🔴 D-W64-81: what the server is asked for one period — its days, its unit, one office and its comparison. */
export function tillReportQueryOf(
	span: TillReportSpan,
	today: string,
	officeId: string | null
): TillReportQuery {
	return {
		from: span.from,
		to: span.to,
		unit: tillReportUnitOf(span),
		officeId,
		compare: tillReportCompareSpan(span, today)
	};
}

// ───────── Words of days and months ─────────

const number = (value: number, locale: Locale, digits = 0) =>
	new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value);

/** «Νοέμβριος» (the month's own name, never the date's «Νοεμβρίου»). */
function monthName(month: string, locale: Locale): string {
	const parts = new Intl.DateTimeFormat(locale, {
		month: 'long',
		year: 'numeric',
		timeZone: 'UTC'
	}).formatToParts(dateOf(firstOf(month)));
	return parts.find((part) => part.type === 'month')?.value ?? '';
}

/** «Νοέμβριος 2026». */
function monthYear(month: string, locale: Locale): string {
	return `${monthName(month, locale)} ${month.slice(0, 4)}`;
}

/** «τον Οκτώβριο»'s month: the accusative of the reader's language. */
function monthAccusative(month: string, locale: Locale): string {
	const options = { locale };
	const names = [
		m.till_reports_month_1,
		m.till_reports_month_2,
		m.till_reports_month_3,
		m.till_reports_month_4,
		m.till_reports_month_5,
		m.till_reports_month_6,
		m.till_reports_month_7,
		m.till_reports_month_8,
		m.till_reports_month_9,
		m.till_reports_month_10,
		m.till_reports_month_11,
		m.till_reports_month_12
	];
	return names[Number(month.slice(5, 7)) - 1]({}, options);
}

/** «Σάββατο 14 Νοεμβρίου» (with its year when it is not today's). */
function dayName(day: string, today: string, locale: Locale): string {
	return (
		formatCalendarDay(day, locale, {
			weekday: 'long',
			day: 'numeric',
			month: 'long',
			...(yearOf(day) === yearOf(today) ? {} : { year: 'numeric' })
		}) ?? day
	);
}

/** «14 Νοεμβρίου» (with its year when asked). */
function dateText(day: string, locale: Locale, withYear = false): string {
	return (
		formatCalendarDay(day, locale, {
			day: 'numeric',
			month: 'long',
			...(withYear ? { year: 'numeric' } : {})
		}) ?? day
	);
}

/** «9–15 Νοεμβρίου», «30 Οκτωβρίου – 5 Νοεμβρίου», «12 Δεκεμβρίου 2025 – 3 Ιανουαρίου 2026» (the language's own range). */
function daysText(from: string, to: string, locale: Locale, withYear = false): string {
	if (from === to) return dateText(from, locale, withYear);
	const years = withYear || yearOf(from) !== yearOf(to);
	return new Intl.DateTimeFormat(locale, {
		day: 'numeric',
		month: 'long',
		...(years ? { year: 'numeric' } : {}),
		timeZone: 'UTC'
	}).formatRange(dateOf(from), dateOf(to));
}

/** «Δε», «Τρ» … «Κυ» (`docs.js` `WDS`): the weekday's first two letters, without their accent. */
function weekdayShort(day: string, locale: Locale): string {
	const name = formatCalendarDay(day, locale, { weekday: 'long' }) ?? '';
	return name.normalize('NFD').replace(/\p{M}/gu, '').slice(0, 2);
}

/** «Ιαν», «Φεβ» … (the language's short month). */
function monthShort(month: string, locale: Locale): string {
	return formatCalendarDay(firstOf(month), locale, { month: 'short' }) ?? month;
}

/**
 * 🔴 D-W64-96 (screen 138, ONE way of the till's months and days): the words above for 138 — «Νοέμβριος» and «Νοέμβριος
 * 2026», «Ιουλ», «1–31 Οκτωβρίου».
 */
export const tillReportMonthName = monthName;
export const tillReportMonthText = monthYear;
export const tillReportMonthShort = monthShort;
export const tillReportDaysText = daysText;
/** 🔴 D-W64-96: «τον Οκτώβριο»'s month (the reader's accusative), 138's note to the accountant. */
export const tillReportMonthAccusative = monthAccusative;

/** 🔴 D-W64-87: a period's name in two parts — «Σήμερα» / «Χθες» / «Αυτή η εβδομάδα» … (none past them) and its days. */
export type TillReportLabel = { lead: string | null; span: string; text: string };

/**
 * 🔴 D-W64-87 (`docs.js` `rp`): «Σήμερα · Σάββατο 14 Νοεμβρίου», «Χθες · …», «Αυτή η εβδομάδα · 9–15 Νοεμβρίου», «Αυτός ο
 * μήνας · Νοέμβριος 2026», «Φέτος · 2026», «Ιούλιος – Νοέμβριος 2026», «12–13 Νοεμβρίου»; another year's days with it.
 */
export function tillReportLabel(
	span: TillReportSpan,
	today: string,
	locale: Locale
): TillReportLabel {
	const options = { locale };
	const current = tillReportIsCurrent(span, today);
	const otherYear = yearOf(span.from) !== yearOf(today);
	let lead: string | null = null;
	let text: string;
	switch (span.period) {
		case 'today':
			lead =
				span.from === today
					? m.till_reports_today({}, options)
					: span.from === shiftDay(today, -1)
						? m.till_reports_yesterday({}, options)
						: null;
			text = dayName(span.from, today, locale);
			break;
		case 'week':
			lead = current ? m.till_reports_this_week({}, options) : null;
			text = daysText(span.from, span.to, locale, otherYear);
			break;
		case 'month':
			lead = current ? m.till_reports_this_month({}, options) : null;
			text = monthYear(monthOf(span.from), locale);
			break;
		case 'year':
			lead = current ? m.till_reports_this_year({}, options) : null;
			text = span.from.slice(0, 4);
			break;
		case 'months': {
			const first = monthOf(span.from);
			const last = monthOf(span.to);
			text =
				first === last
					? monthYear(first, locale)
					: first.slice(0, 4) === last.slice(0, 4)
						? `${monthName(first, locale)} – ${monthYear(last, locale)}`
						: `${monthYear(first, locale)} – ${monthYear(last, locale)}`;
			break;
		}
		case 'range':
			text = daysText(span.from, span.to, locale, otherYear);
			break;
	}
	return { lead, span: text, text: lead ? `${lead} · ${text}` : text };
}

/** 🔴 D-W64-87: a ready period's chip («Σήμερα», «Εβδομάδα», «Μήνας», «Μήνα-μήνα», «Έτος», «Από-έως»). */
export function tillReportPeriodLabel(period: TillReportPeriod, locale: Locale): string {
	const options = { locale };
	switch (period) {
		case 'today':
			return m.till_reports_today({}, options);
		case 'week':
			return m.till_reports_week({}, options);
		case 'month':
			return m.till_reports_month({}, options);
		case 'months':
			return m.till_reports_months({}, options);
		case 'year':
			return m.till_reports_year({}, options);
		case 'range':
			return m.till_reports_range({}, options);
	}
}

/**
 * 🔴 D-W64-87 (the language's own article, the prototype's «το προηγούμενο» corrected): the period a report is compared with,
 * in words — «την προηγούμενη Τρίτη» but «το προηγούμενο Σάββατο»; «τις ίδιες ημέρες της προηγούμενης εβδομάδας, 2–7
 * Νοεμβρίου», «την προηγούμενη εβδομάδα, 2–8 Νοεμβρίου» (D-W64-87 «Διόρθωση 16/12»: a comma, the amount's parenthesis
 * follows); «1–14 Οκτωβρίου», «τον Οκτώβριο»; «το 2025 έως 14 Νοεμβρίου»;
 * «Ιούλιο – 14 Νοεμβρίου 2025», «τον Ιούλιο 2025»; none for «Από-έως» and another year.
 */
export function tillReportCompareWords(
	span: TillReportSpan,
	today: string,
	locale: Locale
): string | null {
	const compare = tillReportCompareSpan(span, today);
	if (!compare) return null;
	const options = { locale };
	const current = tillReportIsCurrent(span, today);
	switch (span.period) {
		case 'today': {
			const weekday = formatCalendarDay(compare.from, locale, { weekday: 'long' }) ?? '';
			return weekdayOf(compare.from) === 6
				? m.till_reports_compare_weekday_neuter({ weekday }, options)
				: m.till_reports_compare_weekday({ weekday }, options);
		}
		case 'week': {
			const days = daysText(
				compare.from,
				compare.to,
				locale,
				yearOf(compare.from) !== yearOf(today)
			);
			return current
				? m.till_reports_compare_same_days({ span: days }, options)
				: m.till_reports_compare_week({ span: days }, options);
		}
		case 'month': {
			if (current) {
				return daysText(compare.from, compare.to, locale, yearOf(compare.from) !== yearOf(today));
			}
			// The month before in another year than the month shown says its year («τον Δεκέμβριο 2025»).
			const month = monthAccusative(monthOf(compare.from), locale);
			const year = yearOf(compare.from) !== yearOf(span.from) ? ` ${compare.from.slice(0, 4)}` : '';
			return m.till_reports_compare_month({ month: `${month}${year}` }, options);
		}
		case 'year':
			return m.till_reports_compare_year(
				{ year: compare.from.slice(0, 4), day: dateText(compare.to, locale) },
				options
			);
		case 'months': {
			const first = monthOf(compare.from);
			const last = monthOf(compare.to);
			const lastYear = compare.to.slice(0, 4);
			if (first === last) {
				return current
					? daysText(compare.from, compare.to, locale, true)
					: m.till_reports_compare_month(
							{ month: `${monthAccusative(first, locale)} ${lastYear}` },
							options
						);
			}
			const start =
				first.slice(0, 4) === lastYear
					? monthAccusative(first, locale)
					: `${monthAccusative(first, locale)} ${first.slice(0, 4)}`;
			const end = current ? dateText(compare.to, locale) : monthAccusative(last, locale);
			return `${start} – ${end} ${lastYear}`;
		}
		case 'range':
			return null;
	}
}

// ───────── The total ─────────

/** «61 αποδείξεις», «1 απόδειξη» (the count in the reader's digits). */
export function tillReportReceiptsText(count: number, locale: Locale): string {
	const options = { locale };
	return count === 1
		? m.till_home_receipts_one({}, options)
		: m.till_home_receipts_count({ count: number(count, locale) }, options);
}

/** 🔴 D-W64-88: the hero figure and its line under it, and the comparison's line (`null` none). */
export type TillReportTotal = { amount: string; line: string; compare: string | null };

/**
 * 🔴 D-W64-88 (`docs.js` `repPage` `sub`, `cmp`): «Εισπράξεις» — the sales' total; «61 αποδείξεις · 1 πιστωτικό −60,00 € ·
 * καθαρά 4.060,00 €» or «· κανένα πιστωτικό» (with invoices «… · 2 τιμολόγια · …», 138's words); «+10 % σε σχέση με το 2025
 * έως 14 Νοεμβρίου (3.500,00 €)» only when the period compared took something (a rounded percentage, «−» its minus).
 */
export function tillReportTotal(
	report: TillReport,
	span: TillReportSpan,
	today: string,
	locale: Locale
): TillReportTotal {
	const options = { locale };
	const { sales, credits } = report;
	const parts: string[] = [];
	if (sales.receipts > 0 || sales.invoices === 0) {
		parts.push(tillReportReceiptsText(sales.receipts, locale));
	}
	if (sales.invoices > 0) {
		parts.push(
			sales.invoices === 1
				? m.till_reports_invoices_one({}, options)
				: m.till_reports_invoices({ count: number(sales.invoices, locale) }, options)
		);
	}
	if (credits.documents > 0) {
		const amount = tillSignedAmountText(-credits.totalInCents, locale);
		parts.push(
			credits.documents === 1
				? m.till_reports_credits_one({ amount }, options)
				: m.till_reports_credits({ count: number(credits.documents, locale), amount }, options)
		);
		parts.push(
			m.till_reports_net(
				{ amount: tillSignedAmountText(sales.totalInCents - credits.totalInCents, locale) },
				options
			)
		);
	} else {
		parts.push(m.till_reports_no_credits({}, options));
	}
	const before = report.comparison?.salesInCents ?? 0;
	const words = before > 0 ? tillReportCompareWords(span, today, locale) : null;
	let compare: string | null = null;
	if (words) {
		const change = Math.round(((sales.totalInCents - before) / before) * 100);
		const sign = change > 0 ? '+' : change < 0 ? '−' : '';
		compare = m.till_reports_compare_line(
			{
				change: `${sign}${number(Math.abs(change), locale)}`,
				period: words,
				amount: tillAmountText(before, locale)
			},
			options
		);
	}
	return { amount: tillAmountText(sales.totalInCents, locale), line: parts.join(' · '), compare };
}

/** 🔴 D-W64-88: «Καμία είσπραξη» — neither a sale nor a credit note in the period. */
export function tillReportIsEmpty(report: TillReport): boolean {
	return report.sales.documents === 0 && report.credits.documents === 0;
}

// ───────── The chart ─────────

/**
 * 🔴 D-W64-87 · D-W64-88 (`docs.js` `chart`): one unit of the chart and of «Ως πίνακας» — its axis word (`''` none), its
 * name, its sales (`null` after today: a word without a bar), its documents, whether it is today's, the box's words.
 */
export type TillReportBar = {
	key: string;
	axis: string;
	title: string;
	amountInCents: number | null;
	documents: number;
	current: boolean;
	value: string;
	receipts: string;
	tip: string;
	label: string;
	cap: string | null;
};

const MONTH_DAYS_ON_AXIS: readonly number[] = [1, 5, 10, 15, 20, 25, 30];
const RANGE_EVERY = 5;
const MONTHS_ON_AXIS = 12;

function axisOf(
	point: TillReportPoint,
	index: number,
	count: number,
	span: TillReportSpan,
	unit: TillReportUnit,
	locale: Locale
): string {
	if (unit === 'month') {
		const every = Math.ceil(count / MONTHS_ON_AXIS);
		return index % every === 0 ? monthShort(point.unit, locale) : '';
	}
	if (span.period === 'week') return weekdayShort(point.unit, locale);
	const date = Number(point.unit.slice(8, 10));
	if (span.period === 'month') return MONTH_DAYS_ON_AXIS.includes(date) ? String(date) : '';
	return count > 10 && index % RANGE_EVERY !== 0 ? '' : String(date);
}

/** «340 €»: the current bar's own figure, whole euros. */
const shortAmount = (cents: number, locale: Locale) =>
	new Intl.NumberFormat(locale, {
		style: 'currency',
		currency: 'EUR',
		maximumFractionDigits: 0
	}).format(cents / 100);

/** 🔴 D-W64-87 · D-W64-88: the units of the series as the chart draws them — a unit after today a word alone. */
export function tillReportBars(
	report: TillReport,
	span: TillReportSpan,
	today: string,
	locale: Locale
): TillReportBar[] {
	const unit = report.unit;
	return report.series.map((point, index, all) => {
		const start = unit === 'day' ? point.unit : firstOf(point.unit);
		const future = start > today;
		const current = unit === 'day' ? point.unit === today : point.unit === monthOf(today);
		const title =
			unit === 'day' ? dayName(point.unit, today, locale) : monthYear(point.unit, locale);
		const value = tillAmountText(point.salesInCents, locale);
		const receipts = tillReportReceiptsText(point.documents, locale);
		const tip = `${title} · ${receipts}`;
		return {
			key: point.unit,
			axis: axisOf(point, index, all.length, span, unit, locale),
			title,
			amountInCents: future ? null : point.salesInCents,
			documents: point.documents,
			current,
			value,
			receipts,
			tip,
			label: `${tip}: ${value}`,
			cap:
				current && !future && point.salesInCents > 0
					? shortAmount(point.salesInCents, locale)
					: null
		};
	});
}

/** 🔴 D-W64-88: «Η καλύτερη ημέρα: Πέμπτη 5 Νοεμβρίου · 600,00 €» / «Ο καλύτερος μήνας: …» — none without a sale. */
export function tillReportBest(
	bars: readonly TillReportBar[],
	unit: TillReportUnit,
	locale: Locale
): string | null {
	let best: TillReportBar | null = null;
	for (const bar of bars) {
		if ((bar.amountInCents ?? 0) > (best?.amountInCents ?? 0)) best = bar;
	}
	if (!best || best.amountInCents === null) return null;
	const words = { when: best.title, amount: best.value };
	return unit === 'day'
		? m.till_reports_best_day(words, { locale })
		: m.till_reports_best_month(words, { locale });
}

/** The chart's box in its own units (the box's width in CSS pixels): the tokens' sizes, never a number of ours. */
const CHART = {
	tall: media['placeholder-xl'] + step(4),
	head: spacing.grid,
	foot: spacing.grid,
	axis: controls['control-xs'] + step(3),
	widest: spacing.grid,
	thinnest: step(1),
	corner: radius.xs,
	fill: 0.62,
	lines: 4
} as const;
/** The width the chart takes before its box is measured (the prototype's 672). */
export const TILL_REPORT_CHART_WIDTH = controls['touch'] * 14;
// The steps of the value axis in euros (`docs.js` `chart`), then each power of ten again.
const AXIS_STEPS = [1, 2, 2.5, 5];
const AXIS_FIRST = 50;

/** One gridline: its height and its euros. */
export type TillReportGridLine = { key: string; y: number; label: string };
/** One bar as drawn: its shape (`null` none: nothing taken, or after today), its hit box, its centre, its figure's height. */
export type TillReportShape = {
	bar: TillReportBar;
	path: string | null;
	slotX: number;
	slotWidth: number;
	centre: number;
	capY: number;
	axisY: number;
};
export type TillReportChart = {
	width: number;
	height: number;
	left: number;
	top: number;
	plot: number;
	baseY: number;
	grid: TillReportGridLine[];
	shapes: TillReportShape[];
};

/** The value axis' step: the first of 50, 100, 200, 250, 500, 1.000 … € whose four lines hold the largest unit. */
export function tillReportAxisStep(maxInCents: number): number {
	const euros = maxInCents / 100;
	for (let power = 1; power < 12; power += 1) {
		for (const factor of AXIS_STEPS) {
			const value = factor * 10 ** power;
			if (value >= AXIS_FIRST && value * CHART.lines >= euros) return value;
		}
	}
	return AXIS_FIRST;
}

/**
 * 🔴 D-W64-88 (`docs.js` `chart`, `docs.css` `.z-chart`): the chart's geometry at `width` — four gridlines with their euros,
 * a bar per unit (its top corners round, 4), a box of the unit's whole slot for the pointer and the keyboard.
 */
export function tillReportChart(
	bars: readonly TillReportBar[],
	width: number,
	locale: Locale
): TillReportChart {
	const plotWidth = Math.max(1, width - CHART.axis);
	const plot = CHART.tall - CHART.head - CHART.foot;
	const baseY = CHART.head + plot;
	const max = Math.max(1, ...bars.map((bar) => bar.amountInCents ?? 0));
	const stepEuros = tillReportAxisStep(max);
	const topCents = stepEuros * CHART.lines * 100;
	const slot = plotWidth / Math.max(1, bars.length);
	const barWidth = Math.min(CHART.widest, Math.max(CHART.thinnest, slot * CHART.fill));
	const grid = Array.from({ length: CHART.lines + 1 }, (_, line) => ({
		key: String(line),
		y: baseY - (plot * line) / CHART.lines,
		label: number(stepEuros * line, locale)
	}));
	const shapes = bars.map((bar, index) => {
		const slotX = CHART.axis + slot * index;
		const centre = slotX + slot / 2;
		const height = bar.amountInCents ? (plot * bar.amountInCents) / topCents : 0;
		const x = centre - barWidth / 2;
		const r = Math.min(CHART.corner, barWidth / 2, height);
		const top = baseY - height;
		const path =
			height > 0
				? `M${x} ${baseY}V${top + r}Q${x} ${top} ${x + r} ${top}H${x + barWidth - r}Q${x + barWidth} ${top} ${x + barWidth} ${top + r}V${baseY}Z`
				: null;
		return {
			bar,
			path,
			slotX,
			slotWidth: slot,
			centre,
			capY: top - step(1.5),
			axisY: CHART.tall - step(1.5)
		};
	});
	return {
		width,
		height: CHART.tall,
		left: CHART.axis,
		top: CHART.head,
		plot,
		baseY,
		grid,
		shapes
	};
}

// ───────── The breakdowns ─────────

/** 🔴 D-W64-88 (`docs.js` `meter`): a row of a breakdown — its name, its line, its amount and its bar (0 … 1). */
export type TillReportRow = {
	key: string;
	label: string;
	detail: string;
	amount: string;
	share: number;
};

const ORDER: readonly TillPaymentMethod[] = [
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

function withShares(
	rows: readonly (Omit<TillReportRow, 'share'> & { cents: number })[]
): TillReportRow[] {
	const max = Math.max(1, ...rows.map((row) => row.cents));
	return rows.map(({ cents, ...row }) => ({ ...row, share: cents / max }));
}

/**
 * 🔴 D-W64-88 · D-W64-1H: «Τρόποι πληρωμής» — the four rows of 130's «Πληρωμή» (IRIS on the spot and from afar ONE row, its
 * documents and money summed), every other way by its own name; the largest first.
 */
export function tillReportWays(report: TillReport, locale: Locale): TillReportRow[] {
	const rows = new Map<TillPaymentMethod, { documents: number; cents: number }>();
	for (const way of report.ways) {
		const group = TILL_DOCUMENTS_PAYS.find((pay) => pay.methods.includes(way.method))?.id;
		const method = group ?? way.method;
		const known = rows.get(method);
		rows.set(method, {
			documents: (known?.documents ?? 0) + way.documents,
			cents: (known?.cents ?? 0) + way.totalInCents
		});
	}
	return withShares(
		[...rows.entries()]
			.sort(
				([left, a], [right, b]) => b.cents - a.cents || ORDER.indexOf(left) - ORDER.indexOf(right)
			)
			.map(([method, row]) => ({
				key: method,
				label: tillHomeWayLabel(method, locale),
				detail: tillReportReceiptsText(row.documents, locale),
				amount: tillAmountText(row.cents, locale),
				cents: row.cents
			}))
	);
}

/** 🔴 D-W64-88: a row of «ΦΠΑ» — its name and line, «Καθαρό … · ΦΠΑ …», its total. */
export type TillReportVatRow = {
	key: string;
	title: string;
	detail: string;
	numbers: string;
	total: string;
};

/** The myDATA exemption of medical services (article 22 of the VAT code). */
const ARTICLE_22 = 7;

/**
 * 🔴 D-W64-88 (`docs.js` `vatRow`): «ΦΠΑ» — exemption 7 «Απαλλαγή ΦΠΑ» / «Άρθρο 22 · ιατρικές υπηρεσίες», another exemption
 * «Απαλλαγή ΦΠΑ» / the server's label of it, a rate «ΦΠΑ 24 %» / its items; each «Καθαρό … · ΦΠΑ …» and its total.
 */
export function tillReportVat(report: TillReport, locale: Locale): TillReportVatRow[] {
	const options = { locale };
	return report.vat.map((row) => {
		const exempt = row.exemption !== null;
		return {
			key: `${row.rate}-${row.exemption ?? 'rate'}`,
			title: exempt
				? m.till_reports_vat_exempt({}, options)
				: m.till_reports_vat_rate({ rate: number(row.rate, locale, 2) }, options),
			detail:
				row.exemption === ARTICLE_22
					? m.till_reports_vat_article_22({}, options)
					: exempt
						? (row.exemptionLabel ?? '')
						: row.items.join(', '),
			numbers: m.till_reports_vat_numbers(
				{
					net: tillAmountText(row.netInCents, locale),
					vat: tillAmountText(row.vatInCents, locale)
				},
				options
			),
			total: tillAmountText(row.totalInCents, locale)
		};
	});
}

/** 🔴 D-W64-88: «Είδη και υπηρεσίες» — the rows shown and the button under them (`null` none). */
export type TillReportItems = { rows: TillReportRow[]; more: string | null; total: number };

/** «3 φορές», «1 φορά» (a quantity of three decimals at most). */
function timesText(quantity: number, locale: Locale): string {
	return quantity === 1
		? m.till_reports_times_one({}, { locale })
		: m.till_reports_times({ count: number(quantity, locale, 3) }, { locale });
}

/** 🔴 D-W64-88: the largest four, «Όλα τα είδη ({ν})» / «Λιγότερα»; each «{ν} φορές» (its quantity). */
export function tillReportItems(report: TillReport, all: boolean, locale: Locale): TillReportItems {
	const options = { locale };
	const rows = withShares(
		report.items.map((item, index) => ({
			key: item.itemId ?? `${index}-${item.description}`,
			label: item.description,
			detail: timesText(item.quantity, locale),
			amount: tillAmountText(item.totalInCents, locale),
			cents: item.totalInCents
		}))
	);
	const many = rows.length > TILL_REPORT_ITEMS_SHOWN;
	return {
		rows: all || !many ? rows : rows.slice(0, TILL_REPORT_ITEMS_SHOWN),
		more: many
			? all
				? m.till_reports_items_fewer({}, options)
				: m.till_reports_items_all({ count: number(rows.length, locale) }, options)
			: null,
		total: rows.length
	};
}

/**
 * 🔴 D-W64-88: «Ιατρεία» — each office of the sales by its street (the doctor's own place); an office the doctor no longer
 * has (no name to say) is left out.
 */
export function tillReportOffices(
	report: TillReport,
	places: readonly TillOfficePlace[],
	locale: Locale
): TillReportRow[] {
	return withShares(
		report.offices.flatMap((office) => {
			const place = places.find((entry) => entry.id === office.officeId);
			return place
				? [
						{
							key: office.officeId,
							label: place.title,
							detail: tillReportReceiptsText(office.documents, locale),
							amount: tillAmountText(office.totalInCents, locale),
							cents: office.totalInCents
						}
					]
				: [];
		})
	);
}

/** 🔴 D-W64-88 · D-W64-89: «Από ραντεβού» / «Χωρίς ραντεβού» — only when the server gives them (both licences). */
export function tillReportAppointments(report: TillReport, locale: Locale): TillReportRow[] | null {
	const split = report.appointments;
	if (!split) return null;
	const options = { locale };
	return withShares([
		{
			key: 'with',
			label: m.till_reports_appointments({}, options),
			detail: tillReportReceiptsText(split.withAppointment.documents, locale),
			amount: tillAmountText(split.withAppointment.totalInCents, locale),
			cents: split.withAppointment.totalInCents
		},
		{
			key: 'without',
			label: m.till_reports_without_appointment({}, options),
			detail: tillReportReceiptsText(split.withoutAppointment.documents, locale),
			amount: tillAmountText(split.withoutAppointment.totalInCents, locale),
			cents: split.withoutAppointment.totalInCents
		}
	]);
}

/**
 * 🔴 D-W64-88 · D-W64-89: «Ραντεβού χωρίς απόδειξη: {ν}» — 96's number of today, only on today / this week / this month,
 * with a licence that has not ended and something to show.
 */
export function tillReportShowsUnbilled(
	span: TillReportSpan,
	today: string,
	readOnly: boolean,
	count: number
): boolean {
	const ready = span.period === 'today' || span.period === 'week' || span.period === 'month';
	return ready && tillReportIsCurrent(span, today) && !readOnly && count > 0;
}

// ───────── «Αλλαγή» ─────────

/** 🔴 D-W64-87 (`docs.js` `repSheet`): a month of «Μήνα-μήνα» — its value (`YYYY-MM`) and «Νοέμβριος 2026». */
export type TillReportMonthChoice = { value: string; label: string };

/** 🔴 D-W64-87: the months of this year and of the two before it, up to this month, the newest first. */
export function tillReportMonthChoices(today: string, locale: Locale): TillReportMonthChoice[] {
	const last = monthOf(today);
	const first = `${yearOf(today) - MONTHS_YEARS}-01`;
	const choices: TillReportMonthChoice[] = [];
	for (let month = last; month >= first; month = shiftMonth(month, -1)) {
		choices.push({ value: month, label: monthYear(month, locale) });
	}
	return choices;
}

/** 🔴 D-W64-87: the earliest day «Από-έως» offers — ten years back (the server's bound by month). */
export function tillReportEarliestDay(today: string): string {
	return shiftDay(today, -(TILL_REPORT_MAX_DAYS - 1));
}

/** 🔴 D-W64-87: «Μήνα-μήνα» from two months (`YYYY-MM`) — `null` when the last comes before the first. */
export function tillReportMonthsSpan(first: string, last: string): TillReportSpan | null {
	return first <= last ? { period: 'months', from: firstOf(first), to: lastOf(last) } : null;
}

/** 🔴 D-W64-87: «Από-έως» from two days — `null` when «έως» comes before «από» or one is not a day. */
export function tillReportRangeSpan(from: string, to: string): TillReportSpan | null {
	if (!isTillReportDay(from) || !isTillReportDay(to) || to < from) return null;
	return { period: 'range', from, to };
}

/** 🔴 D-W64-86 · U-65.6: one office the address names — a server id alone, else none. */
export function tillReportOfficeOf(value: string | null): string | null {
	return value && isUuid(value) ? value : null;
}

/**
 * 🔴 D-W64-86 (`docs.js` `band`): the «Αναφορές» of 130's period — 137 on the same period (the week, month or year of its
 * days, «Από - έως» its own two days) and the same office when one is chosen; none for «Σήμερα» and «Όλες οι ημέρες»
 * (130 has no total for them).
 */
export function tillReportAddressOfDocuments(
	period: TillDocumentsPeriod,
	span: { from: string; to: string } | null,
	officeId: string | null
): TillReportAddress | null {
	if (!span || period === 'all' || period === 'today') return null;
	return { period, from: span.from, to: span.to, officeId };
}
