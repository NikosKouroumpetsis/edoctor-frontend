import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { zonedDay } from '$shared/lib/format';
import type { TillSeriesFailure } from '$modules/till/api/failure';
import type { TillSeriesFacts } from '$modules/till/api/series';
import { tillWriteFailureText } from '$modules/till/lib/business';
import type { TillOffice } from '$modules/till/lib/offices';

/*
 * Wave 6.1 · screen 102 «Σειρές παραστατικών» (U-251, U-258; D-W61-59 … 5F): the page's rules — pure, no runes. What a
 * series is for, its flags and its numbers are the server's (D-W61-51 / 52); here only how they are shown.
 */

type Locale = 'el' | 'en';

/** 🔴 D-W61-5D: the three groups of the page, in its order — receipts, invoices, credit notes. */
export type TillSeriesGroupId = 'receipts' | 'invoices' | 'credits';

const GROUP_ORDER: readonly TillSeriesGroupId[] = ['receipts', 'invoices', 'credits'];

/**
 * 🔴 D-W61-5D: what a series is for, from the server's own fields (never a table of ours) — a credit one cancels (`isCredit`,
 * first: a retail credit is retail too), an invoice one is for businesses (`isInvoice`), and a receipt is for individuals
 * (`isRetail`, and any other: the server's own kind of a series that is neither, `resolveDocumentSeriesDocumentKind`).
 */
export function tillSeriesGroupOf(series: TillSeriesFacts): TillSeriesGroupId {
	if (series.isCredit) return 'credits';
	return series.isInvoice ? 'invoices' : 'receipts';
}

// `till.js` `SR_KINDS` / `SR_TPL`: in a group, the six defaults in the prototype's order, any other type after them.
const TYPE_ORDER = ['11.2', '11.1', '2.1', '1.1', '11.4', '5.2'];

/** The place of a type in its group: the prototype's order, then any other by its code. */
const typeRank = (type: string) => {
	const index = TYPE_ORDER.indexOf(type);
	return index >= 0 ? index : TYPE_ORDER.length;
};

/**
 * The rows of a group stay where they are whatever the doctor changes (the server's own order, the latest change first,
 * would move a row each time «Ανοίγει πρώτη» moves): by type, two of one type by when they were made, then by id.
 */
function byPlace(left: TillSeriesFacts, right: TillSeriesFacts): number {
	return (
		typeRank(left.myDataType) - typeRank(right.myDataType) ||
		left.myDataType.localeCompare(right.myDataType) ||
		left.createdAt.localeCompare(right.createdAt) ||
		left.id.localeCompare(right.id)
	);
}

/** One group of the page: its title, its line, and its series in their place. */
export type TillSeriesGroup = {
	id: TillSeriesGroupId;
	title: string;
	hint: string;
	series: TillSeriesFacts[];
};

/** 🔴 D-W61-5D: «Αποδείξεις · Για ιδιώτες.», «Τιμολόγια · …», «Πιστωτικά · …» — a group without series is not written. */
export function tillSeriesGroups(
	list: readonly TillSeriesFacts[],
	locale: Locale
): TillSeriesGroup[] {
	const options = { locale };
	const words: Record<TillSeriesGroupId, { title: string; hint: string }> = {
		receipts: {
			title: m.till_series_receipts({}, options),
			hint: m.till_series_receipts_hint({}, options)
		},
		invoices: {
			title: m.till_series_invoices({}, options),
			hint: m.till_series_invoices_hint({}, options)
		},
		credits: {
			title: m.till_series_credits({}, options),
			hint: m.till_series_credits_hint({}, options)
		}
	};
	return GROUP_ORDER.flatMap((id) => {
		const series = list.filter((entry) => tillSeriesGroupOf(entry) === id).sort(byPlace);
		return series.length ? [{ id, ...words[id], series }] : [];
	});
}

/** The labels a row of the list wears over its words. */
export type TillSeriesTag = 'start' | 'default';

/**
 * 🔴 D-W61-5C · U-258.1: «Ανοίγει πρώτη» on the start series; «Προεπιλογή» on the default of a type only when the office
 * has two or more series of that type (with one of each, every series is its type's default and the page stays clean).
 */
export function tillSeriesTags(
	series: TillSeriesFacts,
	list: readonly TillSeriesFacts[]
): TillSeriesTag[] {
	const tags: TillSeriesTag[] = [];
	if (series.isStart) tags.push('start');
	const sameType = list.filter((entry) => entry.myDataType === series.myDataType).length;
	if (series.isDefault && sameType >= 2) tags.push('default');
	return tags;
}

/** A tag in the page's words. */
export function tillSeriesTagText(tag: TillSeriesTag, locale: Locale): string {
	return tag === 'start'
		? m.till_series_opens_first({}, { locale })
		: m.till_series_default({}, { locale });
}

/** 🔴 D-W61-5C: the series «Νέα απόδειξη» opens with (the server's flag as it holds), `null` none. */
export function tillSeriesStart(list: readonly TillSeriesFacts[]): TillSeriesFacts | null {
	return list.find((entry) => entry.isStart && !entry.isCredit) ?? null;
}

/**
 * 🔴 D-W61-5C (`till.js` `srSheet` start): the choices of «Με ποια σειρά ανοίγει η «Νέα απόδειξη»;» — every series of the
 * office that is not a credit one (a credit note comes only from a cancellation), in the page's order.
 */
export function tillSeriesStartChoices(list: readonly TillSeriesFacts[]): TillSeriesFacts[] {
	return list.filter((entry) => !entry.isCredit).sort(byPlace);
}

/** «ΑΠΥ-Α · Απόδειξη παροχής υπηρεσιών»: a series as the start row and its window name it. */
export function tillSeriesName(series: TillSeriesFacts): string {
	return `${series.code} · ${series.description}`;
}

/**
 * 🔴 D-W61-52: the line under a series — «Επόμενος αριθμός {ν}», or while a card payment holds one of its numbers «Περιμένει
 * μια πληρωμή με κάρτα · επόμενος αριθμός {ν}» (the strong colour, `.w-miss`).
 */
export function tillSeriesNextLine(series: TillSeriesFacts, locale: Locale): string {
	const values = { number: series.nextNumber };
	return series.busy
		? m.till_series_busy(values, { locale })
		: m.till_series_next(values, { locale });
}

/** A whole date («30 Δεκεμβρίου 2025») on the platform's calendar (Greece's, D-118), the licence note's formatter. */
export function tillSeriesDate(instant: string, locale: Locale): string | null {
	const at = Date.parse(instant);
	if (!Number.isFinite(at)) return null;
	return formatCalendarDay(zonedDay(at, PLATFORM_TIME_ZONE), locale, {
		day: 'numeric',
		month: 'long',
		year: 'numeric'
	});
}

/**
 * 🔴 D-W61-5E: the line of an archived series — «Δεν κόβει πια · τελευταία απόδειξη 30 Δεκεμβρίου 2025» (the kind of its
 * last document, its whole date in Greece's time), without a document «Δεν κόβει πια» alone.
 */
export function tillSeriesArchivedLine(series: TillSeriesFacts, locale: Locale): string {
	const options = { locale };
	const last = series.lastDocument;
	const date = last ? tillSeriesDate(last.issuedAt, locale) : null;
	if (!last || !date) return m.till_series_archived_none({}, options);
	const document =
		last.kind === 'credit'
			? m.till_series_last_credit({ date }, options)
			: last.kind === 'invoice'
				? m.till_series_last_invoice({ date }, options)
				: m.till_series_last_receipt({ date }, options);
	return m.till_series_archived_line({ last: document }, options);
}

/**
 * 🔴 D-W61-5E (`102-series.html` «Νέα κείμενα», the 100's way): what «Δημιουργία βασικών σειρών» says once done —
 * «Φτιάχτηκαν 6 σειρές παραστατικών», one in its own words; none made (the office had them meanwhile) says nothing.
 */
export function tillSeriesCreatedText(created: number, locale: Locale): string | null {
	if (created === 1) return m.till_series_created_one({}, { locale });
	return created > 1 ? m.till_series_created({ count: created }, { locale }) : null;
}

/**
 * A refused write in the page's words: an active series that took the name (D-W61-5E) in its own sentence, too many writes
 * in the bound's, anything else «Η αλλαγή δεν αποθηκεύτηκε…» (the till's settings' words, no new sentence).
 */
export function tillSeriesFailureText(
	failure: Exclude<TillSeriesFailure, 'session'>,
	locale: Locale
): string {
	if (failure === 'name-taken') return m.till_series_name_taken({}, { locale });
	return tillWriteFailureText(failure === 'rate-limited' ? 'rate-limited' : 'unknown', locale);
}

/** One office of the choice «Ιατρείο»: its id, its street, and its town with what it is to the till. */
export type TillSeriesOfficeChoice = { value: string; label: string; detail: string };

/**
 * 🔴 D-W61-5A (`till.js` `srOffices`): every office of the doctor's, in their own order (screen 86's) — its street, and
 * under it its town, «έδρα» for the seat, «χωρίς ταμείο» for one without a till.
 */
export function tillSeriesOfficeChoices(
	offices: readonly TillOffice[],
	locale: Locale
): TillSeriesOfficeChoice[] {
	const options = { locale };
	return offices.map((office) => ({
		value: office.id,
		label: office.title,
		detail: [
			office.town,
			office.branch?.seat ? m.till_series_office_seat({}, options) : '',
			office.branch ? '' : m.till_series_office_no_till({}, options)
		]
			.filter(Boolean)
			.join(' · ')
	}));
}

/**
 * 🔴 D-W61-59 · U-65.6: the office the page shows — the one its address names when it is the doctor's; else (none, another
 * doctor's, gone) the first: the seat with its till, else the first office with a till, else the first office.
 */
export function tillSeriesOfficeOf(
	requested: string | null,
	offices: readonly TillOffice[]
): TillOffice | null {
	const named = requested ? offices.find((office) => office.id === requested) : undefined;
	return (
		named ??
		offices.find((office) => office.branch?.seat) ??
		offices.find((office) => office.branch) ??
		offices[0] ??
		null
	);
}
