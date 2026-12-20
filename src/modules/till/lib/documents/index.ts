import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { zonedDay } from '$shared/lib/format';
import { clampTextLength } from '$shared/lib/text';
import type { TillCardState } from '$modules/till/api/attempts';
import type {
	TillDocumentFacts,
	TillDocumentKind,
	TillDocumentsDay,
	TillDocumentsQuery,
	TillDocumentsState,
	TillDocumentsSummary
} from '$modules/till/api/documents';
import type { TillRejectionCategory } from '$modules/till/api/issued';
import type { TillPaymentMethod } from '$modules/till/api/payment-methods';
import { TILL_DOCUMENTS_SEARCH_MAX_LENGTH } from '$modules/till/config';
import { tillHomeClock, tillHomeCustomer, tillHomeWayLabel } from '$modules/till/lib/home';
import { tillAmountText, tillSignedAmountText } from '$modules/till/lib/items';
import type { TillOfficePlace } from '$modules/till/lib/offices';

/*
 * Wave 6.4 · screen 130 «Παραστατικά» (D-W64-11 … 1D; `review/wave6/docs.js` Screen 130 `:51-232`, `130-docs.html`): the
 * list's rules — pure, no runes. What the server answers is read by `api/`; here only the filter it is asked for (the
 * period on the Greek calendar, the week from Monday), and the words of each line. Every day on the platform's calendar
 * (D-118); the money of a day and of a period is the server's (D-W64-14), never summed here.
 */

type Locale = 'el' | 'en';

/** 🔴 D-W64-1D (`docs.js` `PERIODS`, U-316.4): the ready periods, «Όλες οι ημέρες» the list's own. */
export type TillDocumentsPeriod = 'all' | 'today' | 'week' | 'month' | 'year' | 'range';
export const TILL_DOCUMENTS_PERIODS: readonly TillDocumentsPeriod[] = [
	'all',
	'today',
	'week',
	'month',
	'year',
	'range'
];

/** 🔴 D-W64-12 (`docs.js` `KINDS`, `STATES`): the rows of «Είδος» and «Κατάσταση», in the prototype's order. */
export const TILL_DOCUMENTS_KINDS: readonly TillDocumentKind[] = ['receipt', 'invoice', 'credit'];
export const TILL_DOCUMENTS_STATES: readonly TillDocumentsState[] = [
	'REJECTED',
	'AWAITING_TRANSMISSION',
	'CARD_IN_PROGRESS',
	'CANCELED_BY_CREDIT',
	'NOT_ISSUED'
];

/** 🔴 D-W64-1H: a row of «Πληρωμή», named by the first of the server's ways it stands for. */
export type TillDocumentsPay = Extract<TillPaymentMethod, 'cash' | 'pos' | 'iris' | 'deposit'>;

/**
 * 🔴 D-W64-1H (`docs.js` `PAYS`, the application's `PAYMENTS_LEDGER_PAYMENTS`): the four rows of «Πληρωμή» — Μετρητά,
 * Κάρτα, IRIS (on the spot and from afar, one row) and the deposit — each with the server's ways it asks for.
 */
export const TILL_DOCUMENTS_PAYS: readonly {
	id: TillDocumentsPay;
	methods: readonly TillPaymentMethod[];
}[] = [
	{ id: 'cash', methods: ['cash'] },
	{ id: 'pos', methods: ['pos'] },
	{ id: 'iris', methods: ['iris', 'iris-remote'] },
	{ id: 'deposit', methods: ['deposit'] }
];

/**
 * The choices of «Φίλτρα» (`docs.js` `draftOf`): the kinds, the rows of «Πληρωμή» (D-W64-1H: IRIS one choice), the states
 * and one office (`null` every office).
 */
export type TillDocumentsChoices = {
	kinds: TillDocumentKind[];
	methods: TillDocumentsPay[];
	states: TillDocumentsState[];
	office: string | null;
};

/** «Καθαρισμός»: no choice at all. */
export function tillDocumentsNoChoices(): TillDocumentsChoices {
	return { kinds: [], methods: [], states: [], office: null };
}

/** 🔴 D-W64-1D: the two days of «Από - έως» (`YYYY-MM-DD`), as picked. */
export type TillDocumentsRange = { from: string; to: string };

// The server's `PlainTextPolicy.hasHiddenCharacters` (the customers' search, D-W62-48): control, zero-width, soft-hyphen
// and bidi characters — dropped from the words before they are asked.
const INVISIBLE =
	// eslint-disable-next-line no-control-regex
	/[\u0000-\u001F\u007F-\u009F\u00AD\u061C\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/gu;
const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/u;

/** 🔴 U-65.6 · D-W64-13: the search as typed, cut to the server's 100 (never through an emoji). */
export function tillDocumentsTyped(next: string): string {
	return clampTextLength(next, TILL_DOCUMENTS_SEARCH_MAX_LENGTH);
}

/**
 * 🔴 U-65.6 · D-W64-13: the words the server is asked for — what was typed without a hidden character, its spaces folded,
 * trimmed, at most 100; `''` asks for every document. They live in the page's memory alone (D-W62-48).
 */
export function tillDocumentsSearch(typed: string): string {
	const words = typed.replace(/\s+/gu, ' ').replace(INVISIBLE, '').trim();
	return clampTextLength(words, TILL_DOCUMENTS_SEARCH_MAX_LENGTH).trim();
}

/** A calendar day moved by whole days (UTC arithmetic: a day has no zone). */
function shiftDay(day: string, days: number): string {
	const at = new Date(`${day}T00:00:00Z`);
	at.setUTCDate(at.getUTCDate() + days);
	return at.toISOString().slice(0, 10);
}

/**
 * 🔴 D-W64-14 (U-316.4: the week from Monday, Greek days): the days a period keeps, up to `today` (the platform's,
 * `YYYY-MM-DD`) — `null` for «Όλες οι ημέρες»; «Από - έως» in its order whichever was picked first, `null` while one of
 * its days is not a day of the calendar.
 */
export function tillDocumentsSpan(
	period: TillDocumentsPeriod,
	today: string,
	range: TillDocumentsRange
): TillDocumentsRange | null {
	switch (period) {
		case 'all':
			return null;
		case 'today':
			return { from: today, to: today };
		case 'week': {
			const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
			return { from: shiftDay(today, -((weekday + 6) % 7)), to: today };
		}
		case 'month':
			return { from: `${today.slice(0, 8)}01`, to: today };
		case 'year':
			return { from: `${today.slice(0, 5)}01-01`, to: today };
		case 'range': {
			if (!CALENDAR_DAY.test(range.from) || !CALENDAR_DAY.test(range.to)) return null;
			return range.from <= range.to ? { ...range } : { from: range.to, to: range.from };
		}
	}
}

/**
 * 🔴 D-W64-12 · D-W64-13: what the list is asked for — the words, the period's days, the choices; 🔴 D-W64-1H each row of
 * «Πληρωμή» as the server's ways it stands for, in the order pressed (IRIS ⇒ `iris`, `iris-remote`).
 */
export function tillDocumentsQueryOf(
	words: string,
	period: TillDocumentsPeriod,
	range: TillDocumentsRange,
	choices: TillDocumentsChoices,
	today: string
): TillDocumentsQuery {
	const span = tillDocumentsSpan(period, today, range);
	return {
		search: words,
		from: span?.from ?? null,
		to: span?.to ?? null,
		kinds: choices.kinds,
		methods: choices.methods.flatMap(
			(id) => TILL_DOCUMENTS_PAYS.find((pay) => pay.id === id)?.methods ?? []
		),
		states: choices.states,
		officeIds: choices.office ? [choices.office] : []
	};
}

/** «Φίλτρα 3» (`docs.js` `nFilters`): each kind, row of «Πληρωμή» (IRIS once, D-W64-1H) and state chosen, and an office. */
export function tillDocumentsChoiceCount(choices: TillDocumentsChoices): number {
	return (
		choices.kinds.length +
		choices.methods.length +
		choices.states.length +
		(choices.office === null ? 0 : 1)
	);
}

/** Whether two sets of choices keep the same documents (the order of the presses aside). */
export function tillDocumentsSameChoices(
	left: TillDocumentsChoices,
	right: TillDocumentsChoices
): boolean {
	const same = (a: readonly string[], b: readonly string[]) =>
		a.length === b.length && a.every((value) => b.includes(value));
	return (
		same(left.kinds, right.kinds) &&
		same(left.methods, right.methods) &&
		same(left.states, right.states) &&
		left.office === right.office
	);
}

/** A row of «Φίλτρα» pressed: in the list once, or out of it. */
export function tillDocumentsToggle<T>(list: readonly T[], value: T): T[] {
	return list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value];
}

/** 🔴 D-W64-1D: a period in the till's words («Όλες οι ημέρες», «Αυτή την εβδομάδα» …). */
export function tillDocumentsPeriodLabel(period: TillDocumentsPeriod, locale: Locale): string {
	const options = { locale };
	switch (period) {
		case 'all':
			return m.till_documents_period_all({}, options);
		case 'today':
			return m.till_documents_period_today({}, options);
		case 'week':
			return m.till_documents_period_week({}, options);
		case 'month':
			return m.till_documents_period_month({}, options);
		case 'year':
			return m.till_documents_period_year({}, options);
		case 'range':
			return m.till_documents_period_range({}, options);
	}
}

/** «9–14 Νοεμβρίου», «1 Ιανουαρίου – 14 Νοεμβρίου», «13 Νοεμβρίου» (the language's own range of days). */
export function tillDocumentsSpanText(span: TillDocumentsRange, locale: Locale): string {
	const sameYear = span.from.slice(0, 4) === span.to.slice(0, 4);
	return new Intl.DateTimeFormat(locale, {
		day: 'numeric',
		month: 'long',
		...(sameYear ? {} : { year: 'numeric' }),
		timeZone: 'UTC'
	}).formatRange(new Date(`${span.from}T00:00:00Z`), new Date(`${span.to}T00:00:00Z`));
}

/** The words of the period's chip (`docs.js` `head`): the period's name, or the days of «Από - έως». */
export function tillDocumentsChipLabel(
	period: TillDocumentsPeriod,
	span: TillDocumentsRange | null,
	locale: Locale
): string {
	return period === 'range' && span
		? tillDocumentsSpanText(span, locale)
		: tillDocumentsPeriodLabel(period, locale);
}

/** «12 παραστατικά», «1 παραστατικό». */
export function tillDocumentsCountText(count: number, locale: Locale): string {
	const options = { locale };
	return count === 1
		? m.till_documents_count_one({}, options)
		: m.till_documents_count({ count }, options);
}

/** 🔴 D-W64-14 (`docs.js` `band`): the period's total — its name and days, what was taken in, how many, the credit notes. */
export type TillDocumentsBand = { label: string; amount: string; count: string };

/**
 * 🔴 D-W64-14 (`docs.js` `band`, `130-docs.html` «Σύνολο περιόδου»): the period's total, only for a period longer than a
 * day and with nothing searched or chosen (the days say the rest) — «Αυτή την εβδομάδα · 9–14 Νοεμβρίου», the takings,
 * «18 παραστατικά · πιστωτικά −60,00 €» (credit notes apart, never subtracted silently); none without the server's sums.
 */
export function tillDocumentsBand(
	period: TillDocumentsPeriod,
	span: TillDocumentsRange | null,
	summary: TillDocumentsSummary | null,
	locale: Locale
): TillDocumentsBand | null {
	if (period === 'all' || period === 'today' || !span || !summary) return null;
	const days = tillDocumentsSpanText(span, locale);
	const credits =
		summary.creditsInCents > 0
			? m.till_documents_credits(
					{ amount: tillSignedAmountText(-summary.creditsInCents, locale) },
					{ locale }
				)
			: null;
	return {
		label:
			period === 'range'
				? days
				: m.till_documents_band(
						{ period: tillDocumentsPeriodLabel(period, locale), span: days },
						{ locale }
					),
		amount: tillAmountText(summary.takingsInCents, locale),
		count: [tillDocumentsCountText(summary.count, locale), credits].filter(Boolean).join(' · ')
	};
}

/** 🔴 D-W64-12: a row of «Είδος». */
export function tillDocumentsKindLabel(kind: TillDocumentKind, locale: Locale): string {
	const options = { locale };
	switch (kind) {
		case 'receipt':
			return m.till_documents_kind_receipts({}, options);
		case 'invoice':
			return m.till_documents_kind_invoices({}, options);
		case 'credit':
			return m.till_documents_kind_credits({}, options);
	}
}

/** 🔴 D-W64-12: a row of «Κατάσταση». */
export function tillDocumentsStateLabel(state: TillDocumentsState, locale: Locale): string {
	const options = { locale };
	switch (state) {
		case 'REJECTED':
			return m.till_documents_state_rejected({}, options);
		case 'AWAITING_TRANSMISSION':
			return m.till_documents_state_awaiting({}, options);
		case 'CARD_IN_PROGRESS':
			return m.till_documents_card({}, options);
		case 'CANCELED_BY_CREDIT':
			return m.till_documents_state_credited({}, options);
		case 'NOT_ISSUED':
			return m.till_documents_state_not_issued({}, options);
	}
}

/** 🔴 D-W64-14 (`docs.js` `z-fapply`): «Εμφάνιση 10 παραστατικών», «Εμφάνιση 1 παραστατικού», «Κανένα παραστατικό». */
export function tillDocumentsShowText(count: number, locale: Locale): string {
	const options = { locale };
	if (count === 0) return m.till_documents_show_none({}, options);
	return count === 1
		? m.till_documents_show_one({}, options)
		: m.till_documents_show({ count }, options);
}

/** The filters' button named whole, its count in its words («Φίλτρα, 3 ενεργά φίλτρα»). */
export function tillDocumentsFiltersLabel(count: number, locale: Locale): string {
	const options = { locale };
	return count > 0
		? m.till_documents_filters_count({ count }, options)
		: m.till_documents_filters({}, options);
}

/**
 * 🔴 D-W64-13 (`docs.js` `rowsHtml`): nothing found — «Κανένα παραστατικό για «Παπαδόπουλος».», with « με αυτά τα φίλτρα»
 * when a period or a filter narrows it too; without words «Κανένα παραστατικό με αυτά τα φίλτρα.».
 */
export function tillDocumentsNoneText(words: string, narrowed: boolean, locale: Locale): string {
	const options = { locale };
	if (!words) return m.till_documents_none_filtered({}, options);
	return narrowed
		? m.till_documents_none_search_filtered({ words }, options)
		: m.till_documents_none_search({ words }, options);
}

/** 🔴 D-W64-11 (`docs.js` `third`): the row's third line, only when something is not done — and how it reads. */
export type TillDocumentsNote = { text: string; tone: 'danger' | 'muted' };

/** How the amount reads: as it is, struck through (cancelled, not issued), muted (a card still running). */
export type TillDocumentsAmountLook = 'plain' | 'struck' | 'waiting';

/** One row of «Παραστατικά» in words. */
export type TillDocumentsRow = {
	id: string;
	time: string;
	customer: string;
	line: string;
	note: TillDocumentsNote | null;
	amount: string;
	look: TillDocumentsAmountLook;
};

/**
 * 🔴 w64-w7d · D-W64-7D (screen 136): where a card payment that has not closed stands ⇒ its ONE name, for 131's note and
 * 135 / 96's card (🔴 w64-w7e · D-W64-7E: and 130's row; before, `tillDocumentsCardText` «σε εξέλιξη») — on the terminal «Πληρωμή με κάρτα σε εξέλιξη», nobody knows «Δεν ξέρουμε αν πέρασε η κάρτα», with
 * support (`MANUAL_REVIEW`) «Η πληρωμή πέρασε στην υποστήριξη»; money going back (a refund, a credit note) the refund's
 * words: «Επιστροφή με κάρτα σε εξέλιξη», «Δεν ξέρουμε αν έγινε η επιστροφή», «Η επιστροφή πέρασε στην υποστήριξη».
 */
export function tillCardStateName(state: TillCardState, refund: boolean, locale: Locale): string {
	const options = { locale };
	switch (state) {
		case 'running':
			return refund ? m.till_document_refund_card({}, options) : m.till_documents_card({}, options);
		case 'uncertain':
			return refund
				? m.till_refund_fail_uncertain_title({}, options)
				: m.till_attention_card_unknown({}, options);
		case 'review':
			return refund
				? m.till_refund_fail_review_title({}, options)
				: m.payments_sale_fail_review_title({}, options);
	}
}

/**
 * 🔴 D-W64-51 (`docs.js` `WHY`, `134-fix.html` «Νέα κείμενα»): why the AADE refused a document, the page's five titles — in
 * ONE place for 130's row, 131 and 134; `null` none of the five.
 */
export function tillRejectionTitle(
	category: TillRejectionCategory | null,
	locale: Locale
): string | null {
	const options = { locale };
	switch (category) {
		case 'card-not-found':
			return m.till_fix_why_card({}, options);
		case 'number-taken':
			return m.till_fix_why_number({}, options);
		case 'customer':
			return m.till_fix_why_customer({}, options);
		case 'issue-date':
			return m.till_fix_why_date({}, options);
		case 'provider-may-hold':
			return m.till_fix_why_held({}, options);
		default:
			return null;
	}
}

/**
 * 🔴 D-W64-58 · D-W64-1G (`docs.js` `third`, `134-fix/shots/m-list-rej.png`): a refused one's line — «Δεν τη δέχτηκε η ΑΑΔΕ ·
 * δεν βρήκε την πληρωμή με κάρτα», the reason's first letter small; without one of the five «Δεν τη δέχτηκε η ΑΑΔΕ» alone.
 * ONE place for 130's row and 131's row «ΑΑΔΕ»; never the provider's words.
 */
export function tillDocumentsRejectedText(
	category: TillRejectionCategory | null,
	locale: Locale
): string {
	const refused = m.till_documents_rejected({}, { locale });
	const title = tillRejectionTitle(category, locale);
	if (!title) return refused;
	return `${refused} · ${title.charAt(0).toLocaleLowerCase(locale)}${title.slice(1)}`;
}

/**
 * 🔴 D-W64-11 (`docs.js` `third`, `130-docs.html` «Γραμμή»): a card still running «Πληρωμή με κάρτα σε εξέλιξη» (🔴
 * D-W64-4F: a credit note's «Επιστροφή με κάρτα σε εξέλιξη»; 🔴 w64-w7e · D-W64-7E by where it stands, `tillCardStateName`:
 * «Δεν ξέρουμε αν πέρασε η κάρτα», «Η πληρωμή πέρασε στην υποστήριξη»); 🔴
 * D-W64-1E one not issued by the server's reason alone, never by its way — cancelled by hand «Ακυρώθηκε από εσάς», any
 * other «Δεν εκδόθηκε: η κάρτα δεν πέρασε»; «Ακυρώθηκε με το πιστωτικό ΠΣΛ-Α 3»; refused «Δεν τη δέχτηκε η ΑΑΔΕ» (red;
 * 🔴 D-W64-1G the provider's words are never the row's; 🔴 D-W64-58 the category's are: «… · δεν βρήκε την πληρωμή με
 * κάρτα»); «Περιμένει διαβίβαση». Nothing for one that is done.
 */
export function tillDocumentsNote(
	document: TillDocumentFacts,
	locale: Locale
): TillDocumentsNote | null {
	const options = { locale };
	if (document.stage === 'card') {
		// 🔴 w64-w7e · D-W64-7E: the name of 131 / 135 / 96 (no state said is one that runs); a credit note's is money going back.
		return {
			text: tillCardStateName(document.cardState ?? 'running', document.kind === 'credit', locale),
			tone: 'muted'
		};
	}
	if (document.stage === 'canceled') {
		return {
			text: document.canceledByYou
				? m.till_documents_canceled({}, options)
				: m.till_documents_not_issued({}, options),
			tone: 'muted'
		};
	}
	if (document.canceledBy) {
		return {
			text: m.till_documents_credited({ number: document.canceledBy }, options),
			tone: 'muted'
		};
	}
	if (document.aade === 'rejected') {
		// 🔴 D-W64-58: its reason by the server's category (D-W64-1G narrowed: the category's words, never the provider's).
		return { text: tillDocumentsRejectedText(document.rejection, locale), tone: 'danger' };
	}
	if (document.aade === 'deferred') {
		return { text: m.till_documents_awaiting({}, options), tone: 'muted' };
	}
	return null;
}

/**
 * 🔴 D-W64-11 (`docs.js` `row`): a row in words — its time, the customer or «Ιδιώτης», «ΑΠΥ-Α 128 · Κάρτα» (a credit note
 * «ΠΣΛ-Α 3 · πιστωτικό της ΑΠΥ-Α 119 · Μετρητά»; 🔴 D-W64-1F the card's device after the way only while the card runs,
 * «ΑΠΥ-Α 129 · Κάρτα · iPhone 15» — never on an issued, refused or failed one, the device is screen 131's; with several
 * offices the office last), the third line, the amount (a credit note below 0, struck through when cancelled or not
 * issued, muted while a card runs).
 */
export function tillDocumentsRow(
	document: TillDocumentFacts,
	offices: readonly TillOfficePlace[],
	locale: Locale
): TillDocumentsRow {
	const credit = document.kind === 'credit';
	const office =
		offices.length > 1
			? (offices.find((entry) => entry.id === document.officeId)?.title ?? null)
			: null;
	const line = [
		document.number,
		credit && document.creditOf
			? m.till_documents_credit_of({ number: document.creditOf }, { locale })
			: null,
		document.method ? tillHomeWayLabel(document.method, locale) : null,
		document.stage === 'card' ? document.device : null,
		office
	]
		.filter(Boolean)
		.join(' · ');
	return {
		id: document.id,
		time: tillHomeClock(document.at),
		customer: tillHomeCustomer(document.customer, locale),
		line,
		note: tillDocumentsNote(document, locale),
		amount: tillSignedAmountText(credit ? -document.totalInCents : document.totalInCents, locale),
		look:
			document.stage === 'canceled' || document.canceledBy
				? 'struck'
				: document.stage === 'card'
					? 'waiting'
					: 'plain'
	};
}

/**
 * 🔴 D-W64-11 (`docs.js` `DAYS`): a day's heading — «Σήμερα · Σάββατο 14 Νοεμβρίου», «Χθες · Παρασκευή 13 Νοεμβρίου»,
 * «Πέμπτη 12 Νοεμβρίου»; a day of another year with its year.
 */
export function tillDocumentsDayLabel(day: string, today: string, locale: Locale): string {
	const options = { locale };
	const date =
		formatCalendarDay(day, locale, {
			weekday: 'long',
			day: 'numeric',
			month: 'long',
			...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' })
		}) ?? day;
	if (day === today) return m.till_documents_day_today({ date }, options);
	if (day === shiftDay(today, -1)) return m.till_documents_day_yesterday({ date }, options);
	return date;
}

/** One day of the list: its heading, its net (`null` none to show), its rows. */
export type TillDocumentsDayGroup = {
	day: string;
	label: string;
	net: string | null;
	rows: TillDocumentsRow[];
};

/**
 * 🔴 D-W64-11 · D-W64-14 (`docs.js` `rowsHtml`): the rows read so far by their Greek day, in the server's order, each day
 * with the server's net beside it (`days`; none when it is 0 or not told — never summed here). A row without a time sits
 * with the day before it.
 */
export function tillDocumentsDays(
	documents: readonly TillDocumentFacts[],
	nets: readonly TillDocumentsDay[],
	today: string,
	offices: readonly TillOfficePlace[],
	locale: Locale
): TillDocumentsDayGroup[] {
	const groups: TillDocumentsDayGroup[] = [];
	for (const document of documents) {
		const instant = document.at ? Date.parse(document.at) : Number.NaN;
		const day = Number.isNaN(instant)
			? (groups[groups.length - 1]?.day ?? today)
			: zonedDay(instant, PLATFORM_TIME_ZONE);
		let group = groups.find((entry) => entry.day === day);
		if (!group) {
			const net = nets.find((entry) => entry.day === day)?.netInCents ?? 0;
			group = {
				day,
				label: tillDocumentsDayLabel(day, today, locale),
				net: net === 0 ? null : tillSignedAmountText(net, locale),
				rows: []
			};
			groups.push(group);
		}
		group.rows.push(tillDocumentsRow(document, offices, locale));
	}
	return groups;
}
