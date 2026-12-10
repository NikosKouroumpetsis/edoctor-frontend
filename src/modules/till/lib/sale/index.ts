import { m } from '$paraglide/messages.js';
import { keepAmountTyped, readAmountInCents, type AmountKeyRules } from '$shared/lib/amount';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatClock, formatDecimal, readZonedParts } from '$shared/lib/format';
import { clampTextLength, countCodePoints } from '$shared/lib/text';
import type {
	TillSaleCart,
	TillSaleCustomer,
	TillSaleGoodsSeries,
	TillSaleLine,
	TillSalePatient,
	TillSaleSeries
} from '$modules/till/api/cart';
import type { TillItemFacts, TillItemType } from '$modules/till/api/items';
import {
	TILL_ITEM_AMOUNT_MAX_CENTS,
	TILL_SALE_AMOUNT_DECIMALS,
	TILL_SALE_AMOUNT_DIGITS,
	TILL_SALE_NOTE_MAX_LENGTH,
	TILL_SALE_QUANTITY_DECIMALS
} from '$modules/till/config';
import { tillCustomerTaxLine } from '$modules/till/lib/customer';
import { tillHomeDateLabel } from '$modules/till/lib/home';
import { tillAmountText } from '$modules/till/lib/items';
import { tillSeriesKindName } from '$modules/till/lib/series-form';

type Locale = 'el' | 'en';

/** 🔴 D-W62-68 (`sale.js:713`): «Σάββατο 14 Νοεμβρίου», and before it the office («Κηφισίας 120 · …») when there are more. */
export function tillSaleHeadLine(day: string, office: string | null, locale: Locale): string {
	const date = tillHomeDateLabel(day, locale);
	return office ? `${office} · ${date}` : date;
}

/** A quantity in the reader's words, its decimals the server's («1», «1,5»). */
export function tillSaleQuantityText(quantity: number, locale: Locale): string {
	return formatDecimal(quantity, locale, TILL_SALE_QUANTITY_DECIMALS, 0);
}

/** 🔴 D-W62-6A: ONE tag of VAT, 104's words — «Χωρίς ΦΠΑ» for an exempt rate, else «ΦΠΑ {σ} %». */
export function tillSaleVatText(rate: number, exempt: boolean, locale: Locale): string {
	const options = { locale };
	return exempt || rate === 0
		? m.till_items_vat_exempt({}, options)
		: m.till_items_vat({ rate: formatDecimal(rate, locale, 2, 0) }, options);
}

/** 🔴 D-W62-6A: a line's ONE tag of VAT, 104's words — «Χωρίς ΦΠΑ» for an exempt line, else «ΦΠΑ {σ} %». */
export function tillSaleVatTag(line: TillSaleLine, locale: Locale): string {
	return tillSaleVatText(line.vatRate, line.exempt, locale);
}

/**
 * 🔴 D-W62-68 (`sale.js:164-166`): the line under a line's words — «{π} × {τιμή} · {ΦΠΑ}», and 🔴 D-W62-75 (U-272)
 * « · τιμή αυτής της απόδειξης» when its price is the receipt's own (`ownPrice`, the server's).
 */
export function tillSaleLineText(line: TillSaleLine, locale: Locale): string {
	const text = m.till_sale_line(
		{
			quantity: tillSaleQuantityText(line.quantity, locale),
			price: tillAmountText(line.unitInCents, locale),
			vat: tillSaleVatTag(line, locale)
		},
		{ locale }
	);
	return line.ownPrice ? `${text} · ${m.payments_sale_lines_own_price({}, { locale })}` : text;
}

/** 🔴 D-W62-8C (`sale.js:61` `overMax`): a line over its item's limit — the server's `warnings` say so. */
export function isTillSaleLineOver(line: TillSaleLine): boolean {
	return line.warnings.length > 0;
}

/**
 * 🔴 D-W62-84 · D-W62-8C: the name a reader of the screen hears for the link of a line to its page (109) — its words, and
 * «Γραμμή πάνω από όριο» after them when it is over its item's limit (the application's `openLabel`).
 */
export function tillSaleLineName(line: TillSaleLine, locale: Locale): string {
	return isTillSaleLineOver(line)
		? `${line.description}, ${m.payments_sale_lines_over_label({}, { locale })}`
		: line.description;
}

/**
 * 🔴 D-W62-69 (`sale.js:1616-1617`): the quantity «−» / «+» ask for — one more; one less, or `null` (the line leaves) when
 * it is 1 or less; within the server's three decimals («1,5» ⇒ «0,5» ⇒ leaves).
 */
export function tillSaleNextQuantity(quantity: number, delta: 1 | -1): number | null {
	if (delta < 0 && quantity <= 1) return null;
	const scale = 10 ** TILL_SALE_QUANTITY_DECIMALS;
	return Math.round((quantity + delta) * scale) / scale;
}

/**
 * 🔴 D-W62-68 (`sale.js:132` `count`): how many items the bottom bar says — each line its quantity when it is whole («3 ×
 * Ιατρική επίσκεψη» are 3), a line of a part of a unit (1,5 kg) one.
 */
export function tillSaleItemCount(lines: readonly TillSaleLine[]): number {
	return lines.reduce(
		(sum, line) => sum + (Number.isInteger(line.quantity) ? line.quantity : 1),
		0
	);
}

/** «1 είδος», «{ν} είδη» (96's words). */
export function tillSaleCountText(count: number, locale: Locale): string {
	const options = { locale };
	return count === 1
		? m.till_home_open_one({}, options)
		: m.till_home_open_count({ count }, options);
}

export type TillSaleCustomerRow = { value: string; line: string | null; missing: boolean };

/** 🔴 D-W62-AC (117's words): «Ασθενής», a patient without an eDoctor account, « · ραντεβού σήμερα {ώρα}». */
function patientLineOf(patient: TillSalePatient, locale: Locale): string {
	const options = { locale };
	const at = patient.todayAt ? Date.parse(patient.todayAt) : Number.NaN;
	const parts = Number.isFinite(at) ? readZonedParts(at, PLATFORM_TIME_ZONE) : null;
	const time = parts ? formatClock(parts.hour * 60 + parts.minute) : '';
	if (patient.record) {
		return time
			? m.payments_sale_customer_record_today({ time }, options)
			: m.payments_sale_customer_record({}, options);
	}
	return time
		? m.payments_sale_customer_patient_today({ time }, options)
		: m.payments_sale_customer_patient({}, options);
}

/**
 * 🔴 D-W62-68 · D-W62-63 · D-W62-AC (`sale.js:151-155`): «Ιδιώτης» and «Για ιδιώτη δεν χρειάζονται στοιχεία.»; the linked
 * patient by name and «Ασθενής …»; a business by name and «ΑΦΜ •••••0152 · Αθήνα» (U-169); an invoice without one «Λείπει».
 */
export function tillSaleCustomerRow(
	customer: TillSaleCustomer | null,
	invoice: boolean,
	locale: Locale,
	patient: TillSalePatient | null = null
): TillSaleCustomerRow {
	const options = { locale };
	if (patient && customer?.kind !== 'business') {
		return { value: patient.name, line: patientLineOf(patient, locale), missing: invoice };
	}
	if (!customer) {
		return invoice
			? { value: m.till_home_setup_missing({}, options), line: null, missing: true }
			: {
					value: m.till_home_private({}, options),
					line: m.payments_sale_customer_private({}, options),
					missing: false
				};
	}
	if (customer.kind === 'patient') return { value: customer.name, line: null, missing: false };
	const tax = customer.taxTail ? tillCustomerTaxLine(customer, locale) : null;
	const line = [tax, customer.city].filter((part): part is string => Boolean(part)).join(' · ');
	return { value: customer.name, line: line || null, missing: false };
}

export type TillSaleCustomerAction = {
	label: string;
	must: boolean;
	tab: 'private' | 'business';
};

/**
 * 🔴 D-W62-AC (`sale.js` `.q-chg`, `.q-chg.must`): the press of «Πελάτης» — «Προσθήκη» for none (dark on an invoice, which
 * needs one), else «Αλλαγή»; 111 opens on «Επιχείρηση» for an invoice without a patient or for a business.
 */
export function tillSaleCustomerAction(
	cart: Pick<TillSaleCart, 'customer' | 'patient' | 'series'>,
	locale: Locale
): TillSaleCustomerAction {
	const options = { locale };
	const invoice = cart.series?.isInvoice ?? false;
	const none = !cart.customer && !cart.patient;
	const business = cart.customer?.kind === 'business' || (invoice && none);
	return {
		label: none ? m.booking_summary_add({}, options) : m.booking_summary_change({}, options),
		must: invoice && none,
		tab: business ? 'business' : 'private'
	};
}

export type TillSaleSumRow = { key: string; label: string; amount: string };

/**
 * 🔴 D-W62-6A (`sale.js:185-187`): the VAT of «Σύνολο» — a row for each rate of the server's table above 0 («ΦΠΑ 24 %»), or
 * one «ΦΠΑ» with the receipt's VAT when none (0,00 €).
 */
export function tillSaleVatRows(cart: TillSaleCart, locale: Locale): TillSaleSumRow[] {
	const options = { locale };
	const rates = cart.vatTable.filter((row) => row.rate > 0);
	if (rates.length === 0) {
		return [
			{
				key: 'vat',
				label: m.till_item_vat({}, options),
				amount: tillAmountText(cart.totals.vatInCents, locale)
			}
		];
	}
	return rates.map((row) => ({
		key: `vat-${row.rate}`,
		label: m.till_items_vat({ rate: formatDecimal(row.rate, locale, 2, 0) }, options),
		amount: tillAmountText(row.vatInCents, locale)
	}));
}

/**
 * 🔴 D-W62-69 · U-255 (`sale.js:692-693`, `w62-texts-s6.md` «Ακύρωση»): what the window says leaves — «Τα {ν} είδη φεύγουν.»,
 * «Το είδος φεύγει.», or nothing of items — and that nothing was issued or charged.
 */
export function tillSaleCancelBody(lines: number, locale: Locale): string {
	const options = { locale };
	if (lines === 0) return m.payments_sale_cancel_body_none({}, options);
	return lines === 1
		? m.payments_sale_cancel_body_one({}, options)
		: m.payments_sale_cancel_body_other({ count: lines }, options);
}

/** 🔴 U-65.6 · D-W62-61: «Σημείωση» as typed, cut to 500 (never through an emoji). */
export function tillSaleNoteTyped(raw: string): string {
	return clampTextLength(raw, TILL_SALE_NOTE_MAX_LENGTH);
}

/** «{ν} / 500» under the note, counted as the server counts (code points). */
export function tillSaleNoteCounter(typed: string, locale: Locale): string {
	return m.payments_sale_note_counter(
		{ count: countCodePoints(typed), max: TILL_SALE_NOTE_MAX_LENGTH },
		{ locale }
	);
}

const HIDDEN =
	// eslint-disable-next-line no-control-regex
	/[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u00AD\u061C\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/gu;

/**
 * 🔴 U-65.6 · D-W62-61 · D-W62-69: the note «Τέλος» sends — line endings a line feed, a tab a space, none of the hidden
 * characters the server refuses (control but `\n`, zero-width, bidi), trimmed, at most 500; empty is none (`null`).
 */
export function tillSaleNoteOf(typed: string): string | null {
	const clean = typed.replace(/\r\n?/gu, '\n').replace(/\t/gu, ' ').replace(HIDDEN, '').trim();
	return clean ? tillSaleNoteTyped(clean) : null;
}

/** 🔴 D-W62-7A (`sale.js:747`, `:796`): «Απόδειξη παροχής υπηρεσιών · ΑΠΥ-Α» under 108's title and in its card. */
export function tillSaleSeriesLine(series: TillSaleSeries | null, locale: Locale): string | null {
	return series
		? m.payments_sale_add_series({ series: series.name, code: series.code }, { locale })
		: null;
}

/** 🔴 D-W62-76 (`sale.js:725`): the first line of the receipt made of the item — its «−» / «+» are the item's. */
export function tillSaleLineOfItem(
	lines: readonly TillSaleLine[],
	itemId: string
): TillSaleLine | null {
	return lines.find((line) => line.itemId === itemId) ?? null;
}

/** 🔴 D-W62-77 · U-251.3: a good on a receipt of a series of services only (the server's `serviceOnly`). */
export function isTillSaleGoodsOnServices(
	series: TillSaleSeries | null,
	type: TillItemType
): boolean {
	return series?.serviceOnly === true && type !== 'service';
}

export type TillSaleCatalogueLine = { lead: string; priced: boolean; rest: string };

/**
 * 🔴 D-W62-76 · D-W62-77 (`sale.js:729-732`): the line under an item of 108 — its price first («60,00 €», or «Τιμή στην
 * απόδειξη»), its VAT, and « · μπαίνει σε απόδειξη λιανικής» (« · … τιμολόγιο πώλησης» on an invoice) for a good on a
 * receipt of services only.
 */
export function tillSaleCatalogueLine(
	item: TillItemFacts,
	series: TillSaleSeries | null,
	locale: Locale
): TillSaleCatalogueLine {
	const options = { locale };
	const priced = item.totalInCents > 0;
	const vat = tillSaleVatText(item.vatRate, false, locale);
	const goes = isTillSaleGoodsOnServices(series, item.type)
		? series?.isInvoice
			? m.payments_sale_add_goods_invoice({}, options)
			: m.payments_sale_add_goods_retail({}, options)
		: null;
	return {
		lead: priced
			? tillAmountText(item.totalInCents, locale)
			: m.till_items_price_on_receipt({}, options),
		priced,
		rest: goes ? `${vat} · ${goes}` : vat
	};
}

/** 🔴 D-W62-77: the goods' series by its own words, else by its myDATA type («Απόδειξη λιανικής πώλησης»), else its code. */
export function tillSaleGoodsSeriesName(goods: TillSaleGoodsSeries, locale: Locale): string {
	return goods.name ?? tillSeriesKindName(goods.myDataType, locale) ?? goods.code;
}

export type TillSaleGoodsAsk = { title: string; body: string; ready: boolean };

/**
 * 🔴 D-W62-77 (`sale.js:767-771`): the question of a good on a receipt of services only — «Τα αγαθά θέλουν απόδειξη
 * λιανικής» (or «… τιμολόγιο πώλησης»), what the receipt becomes with it; without such a series in the office, that it
 * has none (`ready` false: «Παραστατικά» in place of «Αλλαγή και προσθήκη»).
 */
export function tillSaleGoodsAsk(
	series: TillSaleSeries,
	item: string,
	locale: Locale
): TillSaleGoodsAsk {
	const options = { locale };
	const title = series.isInvoice
		? m.payments_sale_add_goods_title_invoice({}, options)
		: m.payments_sale_add_goods_title_retail({}, options);
	const goods = series.goodsSeries;
	if (!goods) {
		const body = series.isInvoice
			? m.payments_sale_add_goods_none_invoice({ series: series.name }, options)
			: m.payments_sale_add_goods_none_retail({ series: series.name }, options);
		return { title, body, ready: false };
	}
	const next = tillSaleGoodsSeriesName(goods, locale);
	return {
		title,
		body: m.payments_sale_add_goods_body(
			{ series: series.name, goods: next, code: goods.code, item },
			options
		),
		ready: true
	};
}

/** 🔴 D-W62-76 (`sale.js:755`): «Αυτό το είδος δεν έχει σταθερή τιμή…», with «μαζί με τον ΦΠΑ {σ} %» when it has VAT. */
export function tillSalePriceBody(rate: number, locale: Locale): string {
	const options = { locale };
	return rate > 0
		? m.payments_sale_add_price_body_vat({ rate: formatDecimal(rate, locale, 2, 0) }, options)
		: m.payments_sale_add_price_body({}, options);
}

/** 🔴 D-W62-78 · U-273: the rules of an amount typed — the language's decimal sign, at most 7 digits and 2 decimals. */
export function tillSaleAmountRules(locale: Locale): AmountKeyRules {
	return {
		separator: locale === 'el' ? ',' : '.',
		maxDigits: TILL_SALE_AMOUNT_DIGITS,
		maxDecimals: TILL_SALE_AMOUNT_DECIMALS
	};
}

/** 🔴 D-W62-78 · U-65.6: a price or an amount as a field keeps it — the keypad's rules over what was typed or pasted. */
export function tillSaleAmountTyped(raw: string, locale: Locale): string {
	return keepAmountTyped(raw, tillSaleAmountRules(locale));
}

/**
 * 🔴 D-W62-73 · D-W62-78: what is typed, in cents, when it is a price the server takes — above 0 and at most the bound
 * of an item's price; `null` for nothing, 0 or anything else. A sign left last («80,») reads as the amount before it.
 */
export function tillSaleAmountCents(typed: string): number | null {
	const cents = readAmountInCents(typed.trim().replace(/[.,]$/u, ''), TILL_ITEM_AMOUNT_MAX_CENTS);
	return cents !== null && cents > 0 ? cents : null;
}

/** 🔴 D-W62-78 (`sale.js:778`): the large amount below 744 — «80 €», «0 €» while nothing is typed. */
export function tillSaleAmountShown(typed: string, locale: Locale): string {
	return m.payments_sale_add_amount_value({ amount: typed || '0' }, { locale });
}

/**
 * 🔴 D-W62-78 · U-272 (`sale.js:784`): the line under «Η απόδειξη γράφει» — the item's VAT, and whether it is the
 * doctor's default or for this time only.
 */
export function tillSaleAmountItemLine(
	item: TillItemFacts,
	isDefault: boolean,
	locale: Locale
): string {
	const options = { locale };
	const when = isDefault
		? m.payments_sale_add_amount_your_default({}, options)
		: m.payments_sale_add_amount_this_time({}, options);
	return `${tillSaleVatText(item.vatRate, false, locale)} · ${when}`;
}

export type TillSaleAmountChoice = { value: string; label: string; detail: string };

/**
 * 🔴 D-W62-78 (`sale.js:760`): the doctor's items as the window of «Αλλαγή» offers them — services first, each its
 * description, and under it its price (or «Χωρίς σταθερή τιμή»), its VAT and « · η προεπιλογή σας» for the default.
 */
export function tillSaleAmountChoices(
	items: readonly TillItemFacts[],
	defaultId: string | null,
	locale: Locale
): TillSaleAmountChoice[] {
	const options = { locale };
	const ordered = [
		...items.filter((item) => item.type === 'service'),
		...items.filter((item) => item.type !== 'service')
	];
	return ordered.map((item) => {
		const price =
			item.totalInCents > 0
				? tillAmountText(item.totalInCents, locale)
				: m.payments_sale_add_item_no_price({}, options);
		const parts = [price, tillSaleVatText(item.vatRate, false, locale)];
		if (item.id === defaultId) parts.push(m.payments_sale_add_amount_your_default({}, options));
		return { value: item.id, label: item.description, detail: parts.join(' · ') };
	});
}

export type TillSaleReceiptRow = {
	id: string;
	description: string;
	times: string | null;
	amount: string;
};

/** 🔴 D-W62-7A (`sale.js:746`): the lines of 108's card — the item, « × {π}» above one, the line's amount. */
export function tillSaleReceiptRows(
	lines: readonly TillSaleLine[],
	locale: Locale
): TillSaleReceiptRow[] {
	return lines.map((line) => ({
		id: line.id,
		description: line.description,
		times: line.quantity === 1 ? null : `× ${tillSaleQuantityText(line.quantity, locale)}`,
		amount: tillAmountText(line.totalInCents, locale)
	}));
}
