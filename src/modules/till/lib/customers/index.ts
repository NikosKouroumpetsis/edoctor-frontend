import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { readZonedParts, zonedDay } from '$shared/lib/format';
import { clampTextLength } from '$shared/lib/text';
import type { TillCustomerFacts } from '$modules/till/api/traders';
import { TILL_CUSTOMERS_SEARCH_MAX_LENGTH } from '$modules/till/config';

/*
 * Wave 6.2 · screen 118 «Πελατολόγιο» · «Επιχειρήσεις» (U-286, U-287; D-W62-44 … 49; `review/wave6/sale.js` `CUS`, `cuMask`,
 * `cuRows`, `custsBody`): the words of the businesses' list — pure, no runes. Every day on the platform's calendar (D-118);
 * a tax number only as the four last characters the server's mask shows (U-169).
 */

type Locale = 'el' | 'en';

// The server's domestic country (`GREEK_COUNTRY_CODE`): its businesses carry «ΑΦΜ», no country after the city.
const DOMESTIC = 'GR';
// 🔴 U-169: the five dots of a masked tax number (the server's `maskTaxNumberForDisplay`).
const TAX_MASK = '•••••';
// The server's `PlainTextPolicy.hasHiddenCharacters` (`w62-b4` §4: a search holding one is a 422): control, zero-width,
// soft-hyphen and bidi characters — dropped from the words before they are asked.
const INVISIBLE =
	// eslint-disable-next-line no-control-regex
	/[\u0000-\u001F\u007F-\u009F\u00AD\u061C\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/gu;

/** 🔴 U-65.6 · D-W62-48: «Επωνυμία ή ΑΦΜ» as typed, cut to the server's 200 (never through an emoji). */
export function tillCustomersTyped(next: string): string {
	return clampTextLength(next, TILL_CUSTOMERS_SEARCH_MAX_LENGTH);
}

/**
 * 🔴 U-65.6 · D-W62-48 · D-W62-49: the words the server is asked for — what was typed without a hidden character (the
 * server refuses one), its spaces folded, trimmed, at most 200; `''` asks for every business.
 */
export function tillCustomersSearch(typed: string): string {
	const words = typed.replace(/\s+/gu, ' ').replace(INVISIBLE, '').trim();
	return clampTextLength(words, TILL_CUSTOMERS_SEARCH_MAX_LENGTH).trim();
}

/**
 * 🔴 D-W62-48 (the application's `payments/config/trader-countries`, the same words): the 27 states of the EU as the
 * backend's `EuMemberState` lists them (Greece among them), each by its name in the page's language.
 */
const EU_COUNTRY_NAMES = {
	AT: m.payments_country_at,
	BE: m.payments_country_be,
	BG: m.payments_country_bg,
	CY: m.payments_country_cy,
	CZ: m.payments_country_cz,
	DE: m.payments_country_de,
	DK: m.payments_country_dk,
	EE: m.payments_country_ee,
	ES: m.payments_country_es,
	FI: m.payments_country_fi,
	FR: m.payments_country_fr,
	GR: m.payments_country_gr,
	HR: m.payments_country_hr,
	HU: m.payments_country_hu,
	IE: m.payments_country_ie,
	IT: m.payments_country_it,
	LT: m.payments_country_lt,
	LU: m.payments_country_lu,
	LV: m.payments_country_lv,
	MT: m.payments_country_mt,
	NL: m.payments_country_nl,
	PL: m.payments_country_pl,
	PT: m.payments_country_pt,
	RO: m.payments_country_ro,
	SE: m.payments_country_se,
	SI: m.payments_country_si,
	SK: m.payments_country_sk
} as const;

export type TillEuCountry = keyof typeof EU_COUNTRY_NAMES;

/** 🔴 D-W62-48: the 27 states of the EU, the backend's (`tests/architecture/till-rules.test.ts` reads them against it). */
export const TILL_EU_COUNTRIES = Object.keys(EU_COUNTRY_NAMES) as TillEuCountry[];

const isEuCountry = (code: string): code is TillEuCountry => Object.hasOwn(EU_COUNTRY_NAMES, code);

/** 🔴 D-W62-48: a country by its name in the page's language («Γερμανία», «Germany») — a state outside the EU by its code. */
export function tillCountryName(code: string, locale: Locale): string {
	return isEuCountry(code) ? EU_COUNTRY_NAMES[code]({}, { locale }) : code;
}

/**
 * 🔴 D-W62-40 · D-W62-48 (U-169, `sale.js` `cuMask`; the application's `buildTraderTaxNumberLabel`): «ΑΦΜ •••••0152», and
 * for a business of another state of the EU «ΑΦΜ ΕΕ •••••4471» — five dots and the four last characters the server's mask
 * shows, never more; a state outside the EU keeps «ΑΦΜ».
 */
export function tillCustomerTaxText(customer: TillCustomerFacts, locale: Locale): string {
	const values = { masked: `${TAX_MASK}${customer.taxTail}` };
	return customer.country !== DOMESTIC && isEuCountry(customer.country)
		? m.payments_customer_tax_number_eu(values, { locale })
		: m.payments_customer_tax_number(values, { locale });
}

/** 🔴 D-W62-48: the city, and for a business abroad its country after it («München, Γερμανία»); none without either. */
export function tillCustomerPlace(customer: TillCustomerFacts, locale: Locale): string | null {
	if (customer.country === DOMESTIC) return customer.city;
	const country = tillCountryName(customer.country, locale);
	return customer.city
		? m.payments_customer_place({ city: customer.city, country }, { locale })
		: country;
}

/**
 * A day as the list writes it («14 Νοεμβρίου»; with its year when it is not this year's, «14 Νοεμβρίου 2025»), on the
 * platform's calendar; `null` an instant the calendar does not have.
 */
export function tillCustomerDay(instant: string, now: number, locale: Locale): string | null {
	const at = Date.parse(instant);
	if (!Number.isFinite(at) || !Number.isFinite(now)) return null;
	const sameYear =
		readZonedParts(at, PLATFORM_TIME_ZONE).year === readZonedParts(now, PLATFORM_TIME_ZONE).year;
	return formatCalendarDay(
		zonedDay(at, PLATFORM_TIME_ZONE),
		locale,
		sameYear
			? { day: 'numeric', month: 'long' }
			: { day: 'numeric', month: 'long', year: 'numeric' }
	);
}

/** 🔴 D-W62-48 (`sale.js` `cuRows` `where`): the row's first line — «ΑΦΜ •••••0152 · Αθήνα». */
export function tillCustomerWhereLine(customer: TillCustomerFacts, locale: Locale): string {
	return [tillCustomerTaxText(customer, locale), tillCustomerPlace(customer, locale)]
		.filter((part) => part !== null)
		.join(' · ');
}

/** 🔴 D-W62-48 (`sale.js` `cuRows` `tag`): «και ασθενής σας», else «ελέγχθηκε στο VIES», else «χωρίς έλεγχο στο μητρώο». */
function tagOf(customer: TillCustomerFacts, locale: Locale): string | null {
	if (customer.patient) return m.till_setup_businesses_patient({}, { locale });
	if (customer.check === 'vies') return m.till_setup_businesses_vies({}, { locale });
	if (customer.check === 'none') return m.till_setup_businesses_unchecked({}, { locale });
	return null;
}

/**
 * 🔴 D-W62-41 · D-W62-48 (`sale.js` `cuRows` `use`): the row's second line — «3 τιμολόγια · τελευταίο 14 Νοεμβρίου» (one:
 * «1 τιμολόγιο · …»), then what is told of it; without an invoice only that; `null` neither.
 */
export function tillCustomerUseLine(
	customer: TillCustomerFacts,
	now: number,
	locale: Locale
): string | null {
	const options = { locale };
	const date = customer.lastInvoiceAt ? tillCustomerDay(customer.lastInvoiceAt, now, locale) : null;
	const use =
		customer.invoices > 0 && date
			? customer.invoices === 1
				? m.till_setup_businesses_uses_one({ count: customer.invoices, date }, options)
				: m.till_setup_businesses_uses_other({ count: customer.invoices, date }, options)
			: null;
	const parts = [use, tagOf(customer, locale)].filter((part) => part !== null);
	return parts.length > 0 ? parts.join(' · ') : null;
}

/**
 * 🔴 D-W62-42 · D-W62-48 (`sale.js` `custsBody` `arch`): an archived business's line — «ΑΦΜ •••••1203 · Αθήνα · δεν
 * προτείνεται πια στα τιμολόγια · τελευταίο 14 Μαρτίου» (the last only when it was ever invoiced).
 */
export function tillCustomerArchivedLine(
	customer: TillCustomerFacts,
	now: number,
	locale: Locale
): string {
	const date = customer.lastInvoiceAt ? tillCustomerDay(customer.lastInvoiceAt, now, locale) : null;
	return [
		tillCustomerTaxText(customer, locale),
		tillCustomerPlace(customer, locale),
		m.till_setup_businesses_archived_line({}, { locale }),
		date ? m.till_setup_businesses_last({ date }, { locale }) : null
	]
		.filter((part) => part !== null)
		.join(' · ');
}

/** 🔴 D-W62-48: nobody for the words searched — «Κανένας πελάτης για «{κείμενο}».». */
export function tillCustomersNoneText(words: string, locale: Locale): string {
	return m.till_setup_businesses_none({ text: words }, { locale });
}
