import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { formatClock, readZonedParts, zonedDay } from '$shared/lib/format';
import type { TillOpenCartFacts } from '$modules/till/api/cart';
import type {
	TillAttentionFacts,
	TillReceiptFacts,
	TillUnbilledFacts
} from '$modules/till/api/documents';
import type { TillOfficeMenuRow, TillPaymentMethod } from '$modules/till/api/payment-methods';
import type { TillReadinessBlocker, TillReadinessOffice } from '$modules/till/api/readiness';
import { tillAmountText } from '$modules/till/lib/items';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import { isTillPayOfficeWorking, tillMenuWorkingWays } from '$modules/till/lib/pay-methods';
import { TILL_SETUP_STEPS, type TillSetupStep } from '$modules/till/lib/setup';

/*
 * Wave 6.1 · screen 96 «Ταμείο», the tab's home (D-W61-B5 … B9; `review/wave6/till.js` Screen 96 `:83-147`, `96-home.html`):
 * the page's rules — pure, no runes. What the server answers is read by `api/`; here only which page shows (the first set-up,
 * the day, an ended licence), the office of this device, and the words of each line.
 */

type Locale = 'el' | 'en';

/** 🔴 D-W61-B5 … B8: what the tab shows — the first set-up (B7), the day (B6, with its notices), an ended licence (B8). */
export type TillHomePage = 'setup' | 'day' | 'expired';

/** The platform's today (`YYYY-MM-DD`, the Greek calendar, D-118) of an instant — the server's «now». */
export function tillHomeDay(now: number): string {
	return zonedDay(now, PLATFORM_TIME_ZONE);
}

/** «Κυριακή 29 Νοεμβρίου» (`till.js` `top`, «Σήμερα»'s line under the pills): a day in the reader's words. */
export function tillHomeDateLabel(day: string, locale: Locale): string {
	return formatCalendarDay(day, locale, { weekday: 'long', day: 'numeric', month: 'long' }) ?? '';
}

/**
 * 🔴 D-W61-B0 · D-W61-B5: one office of the doctor's as the till's home takes it — the screen's place (its street, its town)
 * and what the readiness says of its till: whether it has one, and how many active series.
 */
export type TillHomeOffice = TillOfficePlace & { till: boolean; series: number };

/**
 * 🔴 U-251.3 (3) · D-W61-B0 · D-W61-B5: the offices the till of this device can stand in — the doctor's offices in their own
 * order (screen 86's), each with its till as the readiness tells it (an office it does not name has none); those with a
 * till, or every office while none has one (a till not set up).
 */
export function tillHomeOffices(
	places: readonly TillOfficePlace[],
	tills: readonly TillReadinessOffice[]
): TillHomeOffice[] {
	const offices = places.map((place) => {
		const fact = tills.find((entry) => entry.officeId === place.id);
		return { ...place, till: fact?.till ?? false, series: fact?.series ?? 0 };
	});
	const withTill = offices.filter((office) => office.till);
	return withTill.length > 0 ? withTill : offices;
}

/**
 * 🔴 U-251.3 (3): the office this device's till opens in — the last one chosen on it while it is still one of them (a server
 * id of another account, or a gone office, counts for nothing); else the first with a till, else the first.
 */
export function tillHomeOffice(
	remembered: string | null,
	offices: readonly TillHomeOffice[]
): TillHomeOffice | null {
	const named = remembered ? offices.find((office) => office.id === remembered) : undefined;
	return named ?? offices.find((office) => office.till) ?? offices[0] ?? null;
}

/** 🔴 D-W61-B5 (`till.js` `.k-ofm`): one office of the choice — its street, and its town under it. */
export type TillHomeOfficeChoice = { value: string; label: string; detail: string };

/** 🔴 D-W61-B5: the offices of the choice, in their order. */
export function tillHomeOfficeChoices(offices: readonly TillHomeOffice[]): TillHomeOfficeChoice[] {
	return offices.map((office) => ({ value: office.id, label: office.title, detail: office.town }));
}

/**
 * 🔴 D-W61-B7 · D-W61-BA: one row of the first set-up — its step, whether it is done, and what its done line tells: how many
 * («Έδρα και ιατρεία» the offices with a till, «Είδη και τιμές» the items) or which ways («Τρόποι πληρωμής»).
 */
export type TillHomeSetupRow = {
	step: TillSetupStep;
	ready: boolean;
	count?: number;
	ways?: readonly TillPaymentMethod[];
};

/**
 * 🔴 D-W61-B7 (`till.js` `STEPS`, `w61-b11` §4): what the first set-up reads — the till's blockers, the office of this device
 * as the readiness tells it (`null` none), how many offices have a till, how many items the doctor has; 🔴 D-W62-1E whether
 * an office with a till takes payment (`payWorks`, the readiness' `offices[]`: `tillHomePayOffice`) and that office's
 * menu with `configured` (screen 120's read; `undefined` while it is not read), whose ways make the done line.
 * D-W61-BA: no read of its own.
 */
export type TillHomeSetupReads = {
	blockers: readonly TillReadinessBlocker[];
	office: TillHomeOffice | null;
	tills: number;
	items: number;
	payWorks: boolean;
	payments?: readonly TillOfficeMenuRow[];
};

/**
 * 🔴 D-W62-1E (`w62-w1` Κρίσεις 1 replaced): the office «Τρόποι πληρωμής» of the first set-up stands on — an office with a
 * till whose menu works, as the readiness says (`isTillPayOfficeWorking`): this device's office when it is one, else the
 * first in the doctor's order. `null` while there is none: the row says «Λείπει», without a line (never the menu of an
 * office without a till, which works by «Μετρητά» by default).
 */
export function tillHomePayOffice(
	office: TillHomeOffice | null,
	offices: readonly TillHomeOffice[],
	tills: readonly TillReadinessOffice[]
): TillHomeOffice | null {
	const works = (entry: TillHomeOffice) =>
		tills.some((fact) => fact.officeId === entry.id && isTillPayOfficeWorking(fact));
	if (office && works(office)) return office;
	return offices.find(works) ?? null;
}

/**
 * 🔴 D-W61-BA · D-W62-15: the ways a menu offers in the «Πληρωμή», in the menu's order, each once — only what works
 * (screen 120's rule: «Κάρτα» once for every card terminal; a card without a terminal never).
 */
export function tillHomeMenuWays(rows: readonly TillOfficeMenuRow[]): TillPaymentMethod[] {
	return tillMenuWorkingWays(rows);
}

/**
 * 🔴 D-W61-B7: the six rows, in the wizard's order (97's `TILL_SETUP_STEPS`) — «Στοιχεία επιχείρησης» without the issuer's
 * blocker; «Έδρα και ιατρεία» with a seat and a till in this office; «Σύνδεση με τον πάροχο» without `ESP_MISSING` (a
 * provider that needs a check is a set-up till, state 5); «Σειρές παραστατικών» with an active series of this office;
 * «Είδη και τιμές» with an item; «Τρόποι πληρωμής» — 🔴 D-W62-1E — when an office with a till takes payment (the server's
 * readiness), its ways from that office's menu once read.
 */
export function tillHomeSetupRows(reads: TillHomeSetupReads): TillHomeSetupRow[] {
	const missing = (code: TillReadinessBlocker) => reads.blockers.includes(code);
	const ready: Record<TillSetupStep, boolean> = {
		business: !missing('ERP_ISSUER_MISSING'),
		offices: !missing('ERP_ISSUER_HQ_MISSING') && (reads.office?.till ?? false),
		provider: !missing('ESP_MISSING'),
		series: (reads.office?.series ?? 0) > 0,
		items: reads.items > 0,
		pay: reads.payWorks
	};
	return TILL_SETUP_STEPS.map((step): TillHomeSetupRow => {
		if (step === 'offices') return { step, ready: ready[step], count: reads.tills };
		if (step === 'items') return { step, ready: ready[step], count: reads.items };
		if (step === 'pay' && reads.payWorks && reads.payments) {
			return { step, ready: ready[step], ways: tillHomeMenuWays(reads.payments) };
		}
		return { step, ready: ready[step] };
	});
}

/**
 * 🔴 D-W61-BA (`till.js` `STEPS`, `96-home/shots/m-setup.png`): the line under a done row — «Συμπληρωμένα», «2 ιατρεία» /
 * «1 ιατρείο», «Συνδέθηκε», «Έτοιμες: φτιάχτηκαν αυτόματα», «7 είδη έτοιμα» / «1 είδος έτοιμο», the menu's ways («Μετρητά,
 * Κάρτα»); `null` for a row still missing (it says «Λείπει») and for ways not read.
 */
export function tillHomeSetupReadyLine(row: TillHomeSetupRow, locale: Locale): string | null {
	if (!row.ready) return null;
	const options = { locale };
	const count = row.count ?? 0;
	switch (row.step) {
		case 'business':
			return m.till_home_setup_business_ready({}, options);
		case 'offices':
			return count === 1
				? m.till_home_setup_offices_one({}, options)
				: m.doctor_hours_vacation_some({ count }, options);
		case 'provider':
			return m.till_home_setup_provider_ready({}, options);
		case 'series':
			return m.till_home_setup_series_ready({}, options);
		case 'items':
			return count === 1
				? m.till_home_setup_items_one({}, options)
				: m.till_home_setup_items_count({ count }, options);
		case 'pay': {
			const ways = row.ways ?? [];
			return ways.length > 0 ? ways.map((way) => tillHomeWayLabel(way, locale)).join(', ') : null;
		}
	}
}

/**
 * 🔴 D-W61-B7: the first set-up stands in the home's place while the issuer, the seat, the provider (`ESP_MISSING`), the
 * office's series or every item is missing — never for the ways of payment alone, never for a provider that needs a check.
 */
export function tillHomeNeedsSetup(rows: readonly TillHomeSetupRow[]): boolean {
	return rows.some((row) => row.step !== 'pay' && !row.ready);
}

/** 🔴 D-W61-B7 · D-W61-4C: a set-up till whose provider needs a check — `ESP_UNVERIFIED`, or its account blocked. */
export function tillHomeProviderNeedsCheck(
	blockers: readonly TillReadinessBlocker[],
	blocked: boolean
): boolean {
	return blockers.includes('ESP_UNVERIFIED') || blocked;
}

/**
 * 🔴 w64-w6b · D-W64-6G (screen 135, live finding): the notice of state 5 is drawn ONLY for a cause that is not the
 * account's block — `ESP_UNVERIFIED` (the stored credentials failed their check) while nothing blocks the account. A
 * blocked account (the bundle's `account.blocked`, or the pending list's `provider`) is told ONCE, by the provider's card of
 * «Θέλουν προσοχή» with its true reason (D-W64-63); «Νέα απόδειξη» stays off either way (`tillHomeProviderNeedsCheck`).
 */
export function tillHomeProviderNotice(
	blockers: readonly TillReadinessBlocker[],
	blocked: boolean
): boolean {
	return blockers.includes('ESP_UNVERIFIED') && !blocked;
}

/** 🔴 D-W61-B6: «7 αποδείξεις», «1 απόδειξη». */
export function tillHomeReceiptsText(count: number, locale: Locale): string {
	const options = { locale };
	return count === 1
		? m.till_home_receipts_one({}, options)
		: m.till_home_receipts_count({ count }, options);
}

/**
 * 🔴 D-W61-B6: a way of payment in the till's words — the profile's «Μετρητά · Κάρτα · IRIS», the first set-up's «Κατάθεση σε
 * λογαριασμό · Επιταγή · Επί πιστώσει» (one word in the till, U-173, D-W62-1B), the application's «Web banking», «Χωρίς χρέωση», 🔴 (U-289,
 * D-W62-19) «IRIS από απόσταση».
 */
export function tillHomeWayLabel(method: TillPaymentMethod, locale: Locale): string {
	const options = { locale };
	switch (method) {
		case 'cash':
			return m.doctor_detail_office_payment_cash({}, options);
		case 'pos':
			return m.doctor_detail_office_payment_card({}, options);
		case 'iris':
			return m.doctor_detail_office_payment_iris({}, options);
		case 'deposit':
			return m.till_setup_pay_deposit({}, options);
		case 'check':
			return m.till_setup_pay_check({}, options);
		case 'credit':
			return m.till_setup_pay_credit({}, options);
		case 'web-banking':
			return m.payments_method_web_banking({}, options);
		case 'free':
			return m.payments_method_free({}, options);
		case 'iris-remote':
			return m.payments_method_iris_remote({}, options);
	}
}

/** «12:20» of an instant on the platform's clock (D-118); `''` for no instant. */
export function tillHomeClock(at: string | null): string {
	const instant = at ? Date.parse(at) : Number.NaN;
	if (Number.isNaN(instant)) return '';
	const { hour, minute } = readZonedParts(instant, PLATFORM_TIME_ZONE);
	return formatClock(hour * 60 + minute) ?? '';
}

/**
 * 🔴 D-W61-B6 · D-W61-B8 (`till.js` `rows`, `DAY.older`): when a receipt was issued — its time on `day` («12:20»), its date
 * on any other day («31 Οκτ», the ended licence's latest); `''` for none.
 */
export function tillHomeWhen(at: string | null, day: string, locale: Locale): string {
	const instant = at ? Date.parse(at) : Number.NaN;
	if (Number.isNaN(instant)) return '';
	const on = zonedDay(instant, PLATFORM_TIME_ZONE);
	if (on === day) return tillHomeClock(at);
	return formatCalendarDay(on, locale, { day: 'numeric', month: 'short' }) ?? '';
}

/** 🔴 D-W61-B6: who a receipt or an open receipt is for — the customer's name, else «Ιδιώτης». */
export function tillHomeCustomer(customer: string | null, locale: Locale): string {
	return customer ?? m.till_home_private({}, { locale });
}

/** 🔴 D-W61-B6 (`till.js` `rows`): a receipt's line — its number and its way («ΑΠΥ-Α 128 · Κάρτα»). */
export function tillHomeReceiptLine(receipt: TillReceiptFacts, locale: Locale): string {
	return [receipt.number, receipt.method ? tillHomeWayLabel(receipt.method, locale) : null]
		.filter(Boolean)
		.join(' · ');
}

/**
 * 🔴 D-W61-B6: what 96's two cards of «Θέλουν προσοχή» read of a document — its id, kind, number, total, time and the
 * server's CORRECT (narrowed by D-W64-64: the rest of 135's facts are `lib/attention`'s).
 */
export type TillHomeAttentionItem = Pick<
	TillAttentionFacts,
	'id' | 'kind' | 'number' | 'totalInCents' | 'at' | 'correct'
>;

/** 🔴 D-W61-B6: «Η απόδειξη {αριθμός} δεν διαβιβάστηκε» / «Πληρωμή με κάρτα σε εξέλιξη». */
export function tillHomeAttentionTitle(item: TillHomeAttentionItem, locale: Locale): string {
	const options = { locale };
	return item.kind === 'rejected'
		? m.till_home_attention_rejected({ number: item.number ?? '—' }, options)
		: m.till_home_attention_card({}, options);
}

/** 🔴 D-W61-B6: the line under it — the amount and when («40,00 € · 12:31»); no words of the provider (U-65.6). */
export function tillHomeAttentionLine(
	item: TillHomeAttentionItem,
	day: string,
	locale: Locale
): string {
	return [tillAmountText(item.totalInCents, locale), tillHomeWhen(item.at, day, locale)]
		.filter(Boolean)
		.join(' · ');
}

/**
 * 🔴 D-W61-B6 · D-W61-BB (`till.js` `DAY.open`): what the open receipt holds — its lines' descriptions and how many
 * («Επίσκεψη, Ηλεκτροκαρδιογράφημα · 2 είδη», «Επίσκεψη · 1 είδος»).
 */
export function tillHomeCartLine(cart: TillOpenCartFacts, locale: Locale): string {
	const options = { locale };
	const count =
		cart.count === 1
			? m.till_home_open_one({}, options)
			: m.till_home_open_count({ count: cart.count }, options);
	return [cart.lines.join(', '), count].filter(Boolean).join(' · ');
}

/**
 * 🔴 D-W62-ED (`sale.js` `askSheet`): what «Υπάρχει ανοιχτή απόδειξη» says of the open receipt — its customer, its lines
 * and how many, its total («Αντώνης Πέτρου · Επίσκεψη, Ηλεκτροκαρδιογράφημα · 2 είδη · 90,00 €»).
 */
export function tillHomeOpenFacts(cart: TillOpenCartFacts, locale: Locale): string {
	return [
		tillHomeCustomer(cart.customer, locale),
		tillHomeCartLine(cart, locale),
		tillAmountText(cart.totalInCents, locale)
	].join(' · ');
}

/** 🔴 D-W61-B6 (`till.js` `.k-ap`): an appointment's line — its services and its final price («Επίσκεψη · 60,00 €»). */
export function tillHomeUnbilledLine(appointment: TillUnbilledFacts, locale: Locale): string {
	const price =
		appointment.totalInCents === null ? null : tillAmountText(appointment.totalInCents, locale);
	return [appointment.service, price].filter(Boolean).join(' · ');
}
