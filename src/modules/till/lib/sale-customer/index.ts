import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatClock, readZonedParts, zonedDay } from '$shared/lib/format';
import type {
	TillSaleCart,
	TillSaleCounterpartChoice,
	TillSaleGoodsSeries,
	TillSalePatient,
	TillSalePatientKey
} from '$modules/till/api/cart';
import type { TillCustomerFacts } from '$modules/till/api/traders';
import { TILL_SALE_CUSTOMER_SEARCH_MIN_LENGTH } from '$modules/till/config';
import {
	tillCustomerDay,
	tillCustomersSearch,
	tillCustomerWhereLine
} from '$modules/till/lib/customers';

type Locale = 'el' | 'en';

export type TillSaleCustomerTab = 'private' | 'business';

export type TillSalePatientChoice = {
	key: TillSalePatientKey;
	name: string;
	nextAt: string | null;
	arrived: boolean;
	lastVisitAt: string | null;
};

export type TillSaleChoiceRow = { id: string; name: string; line: string | null; chosen: boolean };

export type TillSalePatientGroups =
	| { kind: 'groups'; today: TillSaleChoiceRow[]; mine: TillSaleChoiceRow[] }
	| { kind: 'found'; rows: TillSaleChoiceRow[] }
	| { kind: 'none'; words: string };

/** The hour of an instant on the platform's clock («10:30»); `null` for no instant. */
function clockOf(instant: string | null): string | null {
	const at = instant ? Date.parse(instant) : Number.NaN;
	if (!Number.isFinite(at)) return null;
	const parts = readZonedParts(at, PLATFORM_TIME_ZONE);
	return formatClock(parts.hour * 60 + parts.minute) || null;
}

/** Whether an instant falls on the platform's day of `now`. */
function isToday(instant: string | null, now: number): boolean {
	const at = instant ? Date.parse(instant) : Number.NaN;
	return (
		Number.isFinite(at) && zonedDay(at, PLATFORM_TIME_ZONE) === zonedDay(now, PLATFORM_TIME_ZONE)
	);
}

/** 🔴 D-W62-A8 · D-W62-A9 · U-65.6: the words the server is asked for — none below three characters (cleaned as 118's). */
export function tillSaleCustomerSearch(typed: string): string {
	const words = tillCustomersSearch(typed);
	return [...words].length >= TILL_SALE_CUSTOMER_SEARCH_MIN_LENGTH ? words : '';
}

const keyId = (key: TillSalePatientKey) => `${key.kind}:${key.id}`;

/** 🔴 D-W62-A8 (`sale.js` `PATS` `when`): «Σήμερα 10:30 · Έφτασε», «Σήμερα 11:15», «Τελευταίο ραντεβού 28 Οκτωβρίου». */
function patientLine(choice: TillSalePatientChoice, now: number, locale: Locale): string | null {
	const options = { locale };
	const today = isToday(choice.nextAt, now) ? choice.nextAt : null;
	const visited = isToday(choice.lastVisitAt, now) ? choice.lastVisitAt : null;
	const time = clockOf(today ?? visited);
	if (time) {
		return today && choice.arrived
			? m.payments_sale_customer_today_arrived({ time }, options)
			: m.payments_sale_customer_today_at({ time }, options);
	}
	const date = choice.lastVisitAt ? tillCustomerDay(choice.lastVisitAt, now, locale) : null;
	return date ? m.payments_sale_customer_last_visit({ date }, options) : null;
}

/**
 * 🔴 D-W62-A8, D-W62-AG (`sale.js` `patRows`): the patients of «Ιδιώτης» — «Ραντεβού σήμερα» in the order of the day's
 * clock and «Οι ασθενείς μου», or the ones the server found for the words, or none for them; the receipt's patient is marked.
 */
export function tillSalePatientGroups(
	choices: readonly TillSalePatientChoice[],
	patient: TillSalePatient | null,
	words: string,
	now: number,
	locale: Locale
): TillSalePatientGroups {
	const chosen = patient ? keyId(patient.key) : null;
	const list = [...choices];
	if (!words && patient && !list.some((choice) => keyId(choice.key) === chosen)) {
		list.unshift({
			key: patient.key,
			name: patient.name,
			nextAt: patient.todayAt,
			arrived: false,
			lastVisitAt: null
		});
	}
	const rowOf = (choice: TillSalePatientChoice): TillSaleChoiceRow => ({
		id: keyId(choice.key),
		name: choice.name,
		line: patientLine(choice, now, locale),
		chosen: keyId(choice.key) === chosen
	});
	if (words) {
		return list.length > 0 ? { kind: 'found', rows: list.map(rowOf) } : { kind: 'none', words };
	}
	const today = (choice: TillSalePatientChoice) =>
		isToday(choice.nextAt, now) || isToday(choice.lastVisitAt, now);
	const todayAt = (choice: TillSalePatientChoice) =>
		Date.parse((isToday(choice.nextAt, now) ? choice.nextAt : choice.lastVisitAt) ?? '');
	return {
		kind: 'groups',
		today: list
			.filter(today)
			.sort((a, b) => todayAt(a) - todayAt(b))
			.map(rowOf),
		mine: list.filter((choice) => !today(choice)).map(rowOf)
	};
}

/** 🔴 D-W62-A9 (`sale.js` `TRADERS`): «ΑΦΜ •••••0152 · Αθήνα · Τελευταίο τιμολόγιο 14 Νοεμβρίου · ασθενής σας». */
export function tillSaleBusinessRow(
	customer: TillCustomerFacts,
	cart: TillSaleCart,
	now: number,
	locale: Locale
): TillSaleChoiceRow {
	return tillBusinessChoiceRow(
		customer,
		cart.customer?.kind === 'business' && cart.customer.traderId === customer.id,
		now,
		locale
	);
}

/**
 * 🔴 D-W64-51 (111's row, for 134's «Άλλος πελάτης» too): one business — its name, the line of 111 (its masked tax number,
 * town, last invoice, «ασθενής σας»), whether it is the chosen one.
 */
export function tillBusinessChoiceRow(
	customer: TillCustomerFacts,
	chosen: boolean,
	now: number,
	locale: Locale
): TillSaleChoiceRow {
	const options = { locale };
	const date = customer.lastInvoiceAt ? tillCustomerDay(customer.lastInvoiceAt, now, locale) : null;
	const line = [
		tillCustomerWhereLine(customer, locale),
		date ? m.payments_sale_customer_last_invoice({ date }, options) : null,
		customer.patient ? m.payments_sale_customer_your_patient({}, options) : null
	]
		.filter((part) => part)
		.join(' · ');
	return {
		id: customer.id,
		name: customer.name,
		line: line || null,
		chosen
	};
}

/** «{παραστατικό} ({κωδικός})» of a series the receipt moves to, as the lead and the toast write it. */
function documentOf(series: Pick<TillSaleGoodsSeries, 'name' | 'code'>) {
	return { document: series.name ?? series.code, code: series.code };
}

/**
 * 🔴 D-W62-A8 (`sale.js` `custBody` `lead`): «Ιδιώτης» — on an invoice what a private person turns it into; on a receipt
 * the patient's history and mobile, or (the till's licence alone, no patients) only the first sentence.
 */
export function tillSalePrivateLead(cart: TillSaleCart, patients: boolean, locale: Locale): string {
	const options = { locale };
	const target = cart.series?.privateSeries ?? null;
	if (cart.series?.isInvoice && target) {
		return m.payments_sale_customer_private_invoice(documentOf(target), options);
	}
	return patients
		? m.payments_sale_customer_private_lead({}, options)
		: m.payments_sale_customer_private_short({}, options);
}

/**
 * 🔴 D-W62-A9: «Επιχείρηση» — on an invoice what it prints, on a receipt the invoice it becomes; `null` for an office with
 * no invoice series (its note instead, and no business can be chosen).
 */
export function tillSaleBusinessLead(cart: TillSaleCart, locale: Locale): string | null {
	const options = { locale };
	if (cart.series?.isInvoice) return m.payments_sale_customer_business_invoice({}, options);
	const target = cart.series?.businessSeries ?? null;
	return target ? m.payments_sale_customer_business_lead(documentOf(target), options) : null;
}

const sameKey = (a: TillSalePatientKey | null, b: TillSalePatientKey | null) =>
	a === null || b === null ? a === b : a.kind === b.kind && a.id === b.id;

/**
 * 🔴 D-W62-AB: the ONE `PATCH` of «Χωρίς όνομα» or a patient — on an invoice with its private series (the business leaves);
 * `null` for the choice the receipt has already (nothing is written).
 */
export function tillSalePatientWrite(
	cart: TillSaleCart,
	patient: TillSalePatientKey | null
): { patient: TillSalePatientKey | null; seriesId: string | null } | null {
	const target = cart.series?.isInvoice ? (cart.series.privateSeries ?? null) : null;
	if (target) return { patient, seriesId: target.id };
	return sameKey(cart.patient?.key ?? null, patient) ? null : { patient, seriesId: null };
}

/**
 * 🔴 D-W62-AB: the ONE `PUT …/counterpart` of a business — on a receipt with its business series (`null`: the office has
 * none, nothing can be written); the business the invoice has already is `null` too.
 */
export function tillSaleBusinessWrite(
	cart: TillSaleCart,
	choice: TillSaleCounterpartChoice
): { choice: TillSaleCounterpartChoice; seriesId: string | null } | null {
	if (!cart.series?.isInvoice) {
		const target = cart.series?.businessSeries ?? null;
		return target ? { choice, seriesId: target.id } : null;
	}
	const same =
		choice.kind === 'trader' &&
		cart.customer?.kind === 'business' &&
		cart.customer.traderId === choice.traderId;
	return same ? null : { choice, seriesId: null };
}

/**
 * 🔴 D-W62-AB (`sale.js` `custSet`): the toast over 107 — the series the receipt became, else «Πελάτης: {όνομα}» (« · μπήκε
 * στους πελάτες σας» for one kept now), «Πελάτης: Ιδιώτης» for none; all of the server's answer.
 */
export function tillSaleCustomerDone(
	before: TillSaleCart | null,
	after: TillSaleCart,
	business: boolean,
	saved: boolean,
	locale: Locale
): string {
	const options = { locale };
	const name = business ? (after.customer?.name ?? null) : (after.patient?.name ?? null);
	const series = after.series;
	if (series && before?.series && before.series.id !== series.id) {
		const turned = { name: name ?? m.till_home_private({}, options), ...documentOf(series) };
		return m.payments_sale_customer_turned(turned, options);
	}
	if (!name) return m.payments_sale_customer_done_private({}, options);
	return saved
		? m.payments_sale_customer_done_saved({ name }, options)
		: m.payments_sale_customer_done({ name }, options);
}
