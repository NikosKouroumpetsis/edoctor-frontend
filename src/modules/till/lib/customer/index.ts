import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { formatClock, readZonedParts, zonedDay } from '$shared/lib/format';
import { Validators } from '$shared/lib/form';
import { officePhoneLine, type PhoneLine } from '$shared/lib/office';
import { clampTextLength } from '$shared/lib/text';
import type { StatusPillValue } from '$shared/ui/molecules/status-pill';
import type {
	TillCustomerCard,
	TillCustomerDocument,
	TillRegistryDetails,
	TillRegistryField
} from '$modules/till/api/traders';
import {
	TILL_CUSTOMER_ACTIVITY_MAX_LENGTH,
	TILL_CUSTOMER_ADDRESS_MAX_LENGTH,
	TILL_CUSTOMER_CITY_MAX_LENGTH,
	TILL_CUSTOMER_EMAIL_MAX_LENGTH,
	TILL_CUSTOMER_EMAIL_MIN_LENGTH,
	TILL_CUSTOMER_EU_TAX_NUMBER_MAX_LENGTH,
	TILL_CUSTOMER_NAME_MAX_LENGTH,
	TILL_CUSTOMER_PATIENT_SEARCH_MAX_LENGTH,
	TILL_CUSTOMER_PHONE_DOMESTIC_DIGITS,
	TILL_CUSTOMER_PHONE_MAX_LENGTH,
	TILL_CUSTOMER_POSTAL_CODE_MAX_LENGTH,
	TILL_CUSTOMER_TAX_OFFICE_MAX_LENGTH,
	TILL_TAX_NUMBER_LENGTH
} from '$modules/till/config';
import { isTillTaxNumberValid } from '$modules/till/lib/business';
import { tillCustomerTaxText } from '$modules/till/lib/customers';
import { tillAmountText } from '$modules/till/lib/items';

/*
 * Wave 6.2 · screen 119 «Ο πελάτης» (U-288; D-W62-55 … 5F; `review/wave6/sale.js` `cuCard`, `cuSub`, `cuSheet`, `cuNew`):
 * the words of a business's card, of its two pages of change and of «Νέος πελάτης» — pure, no runes. Every day on the
 * platform's calendar (D-118); a tax number only as the four last characters the server's mask shows, an email only as
 * its mask (U-169).
 */

type Locale = 'el' | 'en';

// The server's domestic country (`GREEK_COUNTRY_CODE`).
const DOMESTIC = 'GR';
// 🔴 U-169: the five dots of a masked tax number (the server's `maskTaxNumberForDisplay`).
const TAX_MASK = '•••••';
// A Greek postal code as the prototype writes it («115 26»): five digits, three and two.
const GREEK_POSTAL_CODE = /^(\d{3})\s?(\d{2})$/u;
// The server's `PlainTextPolicy.hasHiddenCharacters` (`w62-b5` §2: a field holding one is a 422): control, zero-width,
// soft-hyphen and bidi characters — never kept in a field (a tab or a line break neither).
const INVISIBLE =
	// eslint-disable-next-line no-control-regex
	/[\u0000-\u001F\u007F-\u009F\u00AD\u061C\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/gu;

/** 🔴 U-65.6 · D-W62-57: what a field keeps of what was typed — no hidden character, at most its bound (never in an emoji). */
export function tillCustomerTyped(raw: string, max: number): string {
	return clampTextLength(raw.replace(INVISIBLE, ''), max);
}

/** 🔴 D-W62-57: the bound of each detail typed by hand (the server's, `w62-b5` §2). */
export const TILL_CUSTOMER_FIELD_MAX: Record<TillRegistryField, number> = {
	name: TILL_CUSTOMER_NAME_MAX_LENGTH,
	address: TILL_CUSTOMER_ADDRESS_MAX_LENGTH,
	postalCode: TILL_CUSTOMER_POSTAL_CODE_MAX_LENGTH,
	city: TILL_CUSTOMER_CITY_MAX_LENGTH,
	taxOffice: TILL_CUSTOMER_TAX_OFFICE_MAX_LENGTH,
	activity: TILL_CUSTOMER_ACTIVITY_MAX_LENGTH
};

/** A day with its year («2 Μαρτίου 2026»), on the platform's calendar; `null` an instant the calendar does not have. */
function fullDay(instant: string, locale: Locale): string | null {
	const at = Date.parse(instant);
	if (!Number.isFinite(at)) return null;
	return formatCalendarDay(zonedDay(at, PLATFORM_TIME_ZONE), locale, {
		day: 'numeric',
		month: 'long',
		year: 'numeric'
	});
}

/**
 * 🔴 D-W62-55 (`sale.js` `cuCard` `row`): a document's day as the card writes it — «Δευτέρα 2 Νοεμβρίου», with its year when
 * it is not this year's; `null` an instant the calendar does not have.
 */
export function tillCustomerDocumentDay(
	instant: string,
	now: number,
	locale: Locale
): string | null {
	const at = Date.parse(instant);
	if (!Number.isFinite(at) || !Number.isFinite(now)) return null;
	const sameYear =
		readZonedParts(at, PLATFORM_TIME_ZONE).year === readZonedParts(now, PLATFORM_TIME_ZONE).year;
	return formatCalendarDay(
		zonedDay(at, PLATFORM_TIME_ZONE),
		locale,
		sameYear
			? { weekday: 'long', day: 'numeric', month: 'long' }
			: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
	);
}

/**
 * 🔴 D-W62-55 (`sale.js` `cuCard` `stats`): the line under the name — «3 τιμολόγια · 360,00 € · πρώτο 2 Μαρτίου 2026» (one:
 * «1 τιμολόγιο · …»; the amount less the credit notes), or «Κανένα τιμολόγιο ακόμη».
 */
export function tillCustomerStats(card: TillCustomerCard, locale: Locale): string {
	const options = { locale };
	const { count, totalCents, firstAt } = card.invoices;
	const date = firstAt ? fullDay(firstAt, locale) : null;
	if (count === 0 || !date) return m.till_setup_customer_stats_none({}, options);
	const values = { count, total: tillAmountText(totalCents, locale), date };
	return count === 1
		? m.till_setup_customer_stats_one(values, options)
		: m.till_setup_customer_stats_other(values, options);
}

/** 🔴 D-W62-55: the tags under the stats — where it was checked, and «Και ασθενής σας» for one linked to a patient. */
export function tillCustomerTags(
	card: TillCustomerCard,
	locale: Locale
): { id: string; label: string }[] {
	const options = { locale };
	const check =
		card.check === 'registry'
			? m.till_setup_customer_tag_gsis({}, options)
			: card.check === 'vies'
				? m.till_setup_customer_tag_vies({}, options)
				: m.till_setup_customer_tag_unchecked({}, options);
	return [
		{ id: 'check', label: check },
		...(card.patientId
			? [{ id: 'patient', label: m.till_setup_customer_tag_patient({}, options) }]
			: [])
	];
}

/** 🔴 D-W62-48: a business of another state of the EU writes «ΑΦΜ ΕΕ» and «Χώρα» (Greece and a third state: «ΑΦΜ», «ΔΟΥ»). */
export function isTillCustomerAbroad(card: Pick<TillCustomerCard, 'country'>): boolean {
	return card.country !== DOMESTIC;
}

/** 🔴 D-W62-40 (U-169): «•••••0152» — five dots and the four last characters the server's mask shows. */
export function tillCustomerTaxMasked(taxTail: string): string {
	return `${TAX_MASK}${taxTail}`;
}

/** 🔴 D-W62-48: the label of the tax number — «ΑΦΜ ΕΕ» for a business of another state of the EU, else «ΑΦΜ». */
export function tillCustomerTaxLabel(
	card: Pick<TillCustomerCard, 'country'>,
	locale: Locale
): string {
	const options = { locale };
	return isTillCustomerAbroad(card)
		? m.till_setup_customer_data_tax_number_eu({}, options)
		: m.till_setup_customer_data_tax_number({}, options);
}

/** A postal code as the card writes it: a Greek one in its two groups («115 26»), any other as kept. */
export function tillCustomerPostalCode(code: string | null, country: string): string | null {
	if (!code) return null;
	const greek = country === DOMESTIC ? GREEK_POSTAL_CODE.exec(code.trim()) : null;
	return greek ? `${greek[1]} ${greek[2]}` : code.trim();
}

/** 🔴 D-W62-55 (`sale.js` `CUX` `addr`): the address in one line — «Λεωφ. Κηφισίας 12, 115 26 Αθήνα»; none without any part. */
export function tillCustomerAddressLine(
	details: Pick<TillCustomerCard, 'address' | 'postalCode' | 'city' | 'country'>
): string | null {
	const place = [tillCustomerPostalCode(details.postalCode, details.country), details.city]
		.filter((part): part is string => Boolean(part))
		.join(' ');
	const line = [details.address, place].filter((part): part is string => Boolean(part)).join(', ');
	return line || null;
}

/**
 * 🔴 D-W62-52 · D-W62-55 (`sale.js` `cuCard` `src`): the line under the details — from the ΑΑΔΕ's registry with the day of
 * its check, from VIES, or typed by hand (with the way to check them).
 */
export function tillCustomerSourceNote(card: TillCustomerCard, locale: Locale): string {
	const options = { locale };
	const date = card.checkedAt ? fullDay(card.checkedAt, locale) : null;
	if (card.check === 'registry' && date) {
		return m.till_setup_customer_data_source_gsis({ date }, options);
	}
	if (card.check === 'vies' && date)
		return m.till_setup_customer_data_source_vies({ date }, options);
	return m.till_setup_customer_data_source_manual({}, options);
}

/** 🔴 D-W62-59 (73's «Κλήση»): the business's phone as read («210 690 1200») and dialled whole; none without one. */
export function tillCustomerPhoneLine(card: Pick<TillCustomerCard, 'phone'>): PhoneLine | null {
	return officePhoneLine(card.phone);
}

/** The pill of each state of a document (`sale.js` `cuCard` `st`): issued green, the other two neutral. */
const DOCUMENT_PILLS = {
	issued: { tone: 'success', word: m.till_setup_customer_invoices_issued },
	cancelled: { tone: 'muted', word: m.till_setup_customer_invoices_cancelled },
	credit: { tone: 'muted', word: m.till_setup_customer_invoices_credit }
} as const;

/** 🔴 D-W62-55 · D-W62-5A: one document of the card, in words. */
export type TillCustomerDocumentRow = {
	id: string;
	title: string;
	subtitle: string;
	pill: StatusPillValue;
};

/**
 * 🔴 D-W62-55 · D-W62-5A (`sale.js` `cuCard` `row`): one document — «ΤΠΥ-Α 39 · Δευτέρα 2 Νοεμβρίου», its amount («360,00 €»;
 * a credit note «Πιστωτικό του ΤΠΥ-Α 35 · −60,00 €»), and its state. Never a link (its page is 6.4's).
 */
export function tillCustomerDocumentRow(
	document: TillCustomerDocument,
	now: number,
	locale: Locale
): TillCustomerDocumentRow {
	const options = { locale };
	const day = tillCustomerDocumentDay(document.issuedAt, now, locale);
	const credit = document.state === 'credit';
	const amount = tillAmountText(credit ? -document.amountCents : document.amountCents, locale);
	const pill = DOCUMENT_PILLS[document.state];
	return {
		id: document.id,
		title: day ? `${document.label} · ${day}` : document.label,
		subtitle:
			credit && document.creditOf
				? `${m.till_setup_customer_invoices_credit_of({ number: document.creditOf }, options)} · ${amount}`
				: amount,
		pill: { label: pill.word({}, options), tone: pill.tone }
	};
}

/** 🔴 D-W62-52: the name of each registry detail as the card and the registry's window write it. */
export function tillRegistryFieldLabel(field: TillRegistryField, locale: Locale): string {
	const options = { locale };
	switch (field) {
		case 'name':
			return m.till_setup_customer_data_name({}, options);
		case 'taxOffice':
			return m.till_setup_customer_data_tax_office({}, options);
		case 'address':
			return m.till_setup_customer_data_address({}, options);
		case 'postalCode':
			return m.till_setup_customer_data_postal_code({}, options);
		case 'city':
			return m.till_setup_customer_data_city({}, options);
		case 'activity':
			return m.till_setup_customer_data_job_title({}, options);
	}
}

/** The registry's details as the window of «Βρέθηκε στο μητρώο» lists them (the address in one line), each one there. */
export function tillRegistryDetailRows(
	details: TillRegistryDetails,
	country: string,
	locale: Locale
): { id: string; label: string; value: string }[] {
	const address = tillCustomerAddressLine({ ...details, country });
	const rows: { id: string; label: string; value: string | null }[] = [
		{
			id: 'taxOffice',
			label: tillRegistryFieldLabel('taxOffice', locale),
			value: details.taxOffice
		},
		{ id: 'address', label: tillRegistryFieldLabel('address', locale), value: address },
		{ id: 'activity', label: tillRegistryFieldLabel('activity', locale), value: details.activity }
	];
	return rows.filter((row): row is { id: string; label: string; value: string } =>
		Boolean(row.value)
	);
}

/**
 * 🔴 D-W62-52 (`sale.js` `cuSheet` `refresh`): «Από το μητρώο της ΑΑΔΕ, σήμερα 12:40.» (VIES: «Από το VIES, …») — the hour of
 * the registry's answer on the platform's clock; `null` without an hour.
 */
export function tillRegistryAnsweredAt(
	provider: 'registry' | 'vies' | 'none',
	checkedAt: string | null,
	locale: Locale
): string | null {
	const at = checkedAt ? Date.parse(checkedAt) : Number.NaN;
	if (!Number.isFinite(at)) return null;
	const parts = readZonedParts(at, PLATFORM_TIME_ZONE);
	const time = formatClock(parts.hour * 60 + parts.minute);
	if (!time) return null;
	return provider === 'vies'
		? m.till_setup_customer_from_vies_at({ time }, { locale })
		: m.till_setup_customer_from_registry_at({ time }, { locale });
}

/** 🔴 U-65.6 · D-W62-57: the phone as typed — only digits, spaces and a `+`, 20 at most (the server's characters). */
export function tillCustomerPhoneTyped(raw: string): string {
	return raw.replace(/[^0-9 +]/gu, '').slice(0, TILL_CUSTOMER_PHONE_MAX_LENGTH);
}

/**
 * 🔴 D-W62-57 (the server's `TraderPolicy`, `sale.js` `cuTelOk`): a phone the server takes — none, or for Greece 10 digits
 * (spaces dropped), elsewhere 5 to 20 digits, spaces or a leading `+`. What it sends: the digits (and the `+`), no spaces.
 */
export function tillCustomerPhoneProblem(phone: string, country: string): boolean {
	const written = phone.trim();
	if (!written) return false;
	if (country === DOMESTIC) {
		return (
			!/^[\d ]+$/u.test(written) ||
			written.replace(/\D/gu, '').length !== TILL_CUSTOMER_PHONE_DOMESTIC_DIGITS
		);
	}
	const digits = written.replace(/\D/gu, '').length;
	return !/^\+?[\d ]+$/u.test(written) || digits < 5 || digits > TILL_CUSTOMER_PHONE_MAX_LENGTH;
}

/** 🔴 D-W62-57: the phone the server is sent — its digits (and a leading `+`), no spaces; `null` none. */
export function tillCustomerPhoneSent(phone: string): string | null {
	const written = phone.trim().replace(/ /gu, '');
	return written || null;
}

/** 🔴 U-65.6 · D-W62-50: the email as typed — no hidden character, no space, 254 at most. */
export function tillCustomerEmailTyped(raw: string): string {
	return tillCustomerTyped(raw.replace(/\s/gu, ''), TILL_CUSTOMER_EMAIL_MAX_LENGTH);
}

/**
 * 🔴 D-W62-50 (`sale.js` `cuMailOk`, the repo's `Validators.email`; the server's `EmailPolicy` with its ASCII local part):
 * an email the page sends — `local@domain.tld`, 3 to 254, its local part in ASCII. Empty is none (no problem).
 */
export function tillCustomerEmailProblem(email: string): boolean {
	const written = email.trim();
	if (!written) return false;
	const local = written.slice(0, Math.max(written.lastIndexOf('@'), 0));
	return (
		written.length < TILL_CUSTOMER_EMAIL_MIN_LENGTH ||
		written.length > TILL_CUSTOMER_EMAIL_MAX_LENGTH ||
		Validators.email(written) !== null ||
		!/^[\x21-\x7E]+$/u.test(local)
	);
}

/** 🔴 D-W62-5C (111's): the tax number as typed — for Greece its digits, nine at most; for the EU Latin capitals and digits. */
export function tillCustomerTaxNumberTyped(raw: string, country: string): string {
	if (country === DOMESTIC) return raw.replace(/\D/gu, '').slice(0, TILL_TAX_NUMBER_LENGTH);
	return raw
		.toUpperCase()
		.replace(/[^0-9A-Z]/gu, '')
		.slice(0, TILL_CUSTOMER_EU_TAX_NUMBER_MAX_LENGTH);
}

/** 🔴 D-W62-5K (α): what the doctor's businesses are searched with — the number, an EU one without its country's prefix. */
export function tillCustomerTaxSearch(taxNumber: string, country: string): string {
	return country !== DOMESTIC && taxNumber.startsWith(country)
		? taxNumber.slice(country.length)
		: taxNumber;
}

/**
 * 🔴 D-W62-5K (α) (the application's `isTraderOfTaxNumber`, D-W62-49 · U-169): whether a business the server found for a
 * typed number IS that number — the page never has a saved one whole, so the last four the server's mask shows are
 * compared with what the doctor typed.
 */
export function isTillCustomerOfTaxNumber(
	customer: { taxTail: string },
	taxNumber: string,
	country: string
): boolean {
	const typed = tillCustomerTaxSearch(taxNumber, country);
	return typed.length > 4 && customer.taxTail.toUpperCase() === typed.slice(-4);
}

/** Why «Αναζήτηση στο μητρώο» cannot ask yet: not nine digits, a check digit that does not fit, or an EU number too short. */
export type TillCustomerTaxProblem = 'length' | 'invalid' | 'eu';

/**
 * 🔴 D-W62-5C (`sale.js` `custLookup`, the server's rule): a Greek tax number is nine digits whose last is the check digit of
 * the first eight; an EU one 2 to 12 Latin letters or digits after its country's prefix. `null` a number the registry may
 * be asked for.
 */
export function tillCustomerTaxProblem(
	taxNumber: string,
	country: string
): TillCustomerTaxProblem | null {
	if (country === DOMESTIC) {
		if (!/^\d{9}$/u.test(taxNumber)) return 'length';
		return isTillTaxNumberValid(taxNumber) ? null : 'invalid';
	}
	const bare = taxNumber.startsWith(country) ? taxNumber.slice(country.length) : taxNumber;
	return /^[0-9A-Z]{2,12}$/u.test(bare) ? null : 'eu';
}

/** 🔴 D-W62-5C: the words of a tax number the registry may not be asked for. */
export function tillCustomerTaxProblemText(
	problem: TillCustomerTaxProblem,
	locale: Locale
): string {
	const options = { locale };
	switch (problem) {
		case 'length':
			return m.till_setup_customer_new_tax_number_length({}, options);
		case 'invalid':
			return m.till_business_tax_number_invalid({}, options);
		case 'eu':
			return m.till_setup_customer_tax_eu_problem({}, options);
	}
}

/** The details typed by hand of a business (`sale.js` `cuSub` `edit`, `cuNew` `manual`). */
export type TillCustomerManualValues = Record<TillRegistryField, string>;

/** 🔴 D-W62-57 (`sale.js` `cuSub` `e`): the four details an invoice cannot do without, each its own words when empty. */
export function tillCustomerManualProblems(
	values: TillCustomerManualValues,
	locale: Locale
): Partial<Record<TillRegistryField, string>> {
	const options = { locale };
	const problems: Partial<Record<TillRegistryField, string>> = {};
	if (!values.name.trim()) problems.name = m.till_business_name_missing({}, options);
	if (!values.address.trim()) problems.address = m.till_setup_customer_errors_address({}, options);
	if (!values.postalCode.trim()) {
		problems.postalCode = m.till_setup_customer_errors_postal_code({}, options);
	}
	if (!values.city.trim()) problems.city = m.till_setup_customer_errors_city({}, options);
	return problems;
}

/** The details of a card as the page of «Στοιχεία τιμολογίου» starts them (`sale.js` `cuSubOpen`): as the server keeps them. */
export function tillCustomerManualOf(card: TillCustomerCard): TillCustomerManualValues {
	return {
		name: card.name,
		address: card.address ?? '',
		postalCode: card.postalCode ?? '',
		city: card.city ?? '',
		taxOffice: card.taxOffice ?? '',
		activity: card.activity ?? ''
	};
}

/**
 * 🔴 D-W62-52 · D-W62-57: what «Αποθήκευση» of «Στοιχεία τιμολογίου» sends — ONLY the details that changed (trimmed; an empty
 * optional one removed); `null` nothing changed.
 */
export function tillCustomerManualChange(
	card: TillCustomerCard,
	values: TillCustomerManualValues
): Partial<Record<TillRegistryField, string | null>> | null {
	const saved = tillCustomerManualOf(card);
	const change: Partial<Record<TillRegistryField, string | null>> = {};
	for (const field of Object.keys(saved) as TillRegistryField[]) {
		const next = values[field].trim();
		if (next === saved[field].trim()) continue;
		change[field] = field === 'taxOffice' || field === 'activity' ? next || null : next;
	}
	return Object.keys(change).length > 0 ? change : null;
}

/** 🔴 D-W62-5D: «Σύνδεση με ασθενή»'s search as typed — screen 73's 40 at most, no hidden character. */
export function tillCustomerPatientTyped(raw: string): string {
	return tillCustomerTyped(raw, TILL_CUSTOMER_PATIENT_SEARCH_MAX_LENGTH);
}

/** 🔴 D-W62-5C: the words of the holder of a tax number (`sale.js` `cuNew` `exists` / `arch`): «{επωνυμία} · ΑΦΜ •••••{4}. …». */
export function tillCustomerHolderText(
	holder: Pick<TillCustomerCard, 'name' | 'taxTail' | 'country'>,
	archived: boolean,
	locale: Locale
): string {
	const options = { locale };
	const values = { name: holder.name, taxNumber: tillCustomerTaxLine(holder, locale) };
	return archived
		? m.till_setup_customer_new_archived_body(values, options)
		: m.till_setup_customer_new_exists_body(values, options);
}

/** 🔴 D-W62-57: the words of a phone the server would refuse — Greece ten digits, elsewhere 5 to 20. */
export function tillCustomerPhoneProblemText(country: string, locale: Locale): string {
	const options = { locale };
	return country === DOMESTIC
		? m.till_setup_customer_contact_phone_error({}, options)
		: m.till_setup_customer_contact_phone_error_abroad({}, options);
}

/** 🔴 D-W62-48: «ΑΦΜ •••••0152» / «ΑΦΜ ΕΕ •••••4471», the list's words, for a card too. */
export function tillCustomerTaxLine(
	card: Pick<TillCustomerCard, 'country' | 'taxTail'>,
	locale: Locale
): string {
	return tillCustomerTaxText(
		{
			id: '',
			name: '',
			taxTail: card.taxTail,
			country: card.country,
			city: null,
			patient: false,
			check: 'none',
			invoices: 0,
			lastInvoiceAt: null,
			archivedAt: null
		},
		locale
	);
}
