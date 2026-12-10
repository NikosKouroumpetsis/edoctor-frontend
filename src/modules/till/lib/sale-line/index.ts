import { m } from '$paraglide/messages.js';
import { formatDecimal } from '$shared/lib/format';
import type { TillSaleLine, TillSaleLineChange } from '$modules/till/api/cart';
import { TILL_ITEM_QUANTITY_MAX, TILL_SALE_QUANTITY_DECIMALS } from '$modules/till/config';
import { tillItemUnitLabel } from '$modules/till/lib/item-form';
import { tillAmountText } from '$modules/till/lib/items';
import {
	tillSaleAmountCents,
	tillSaleAmountRules,
	tillSaleQuantityText,
	tillSaleVatTag
} from '$modules/till/lib/sale';

type Locale = 'el' | 'en';

export type TillSaleLineDraft = { quantity: number; price: string; tried: boolean };

export type TillSaleLineErrors = { price: string | null; quantity: string | null };

export type TillSaleLineView = {
	lead: string;
	quantity: {
		value: string;
		unit: string | null;
		hint: string | null;
		canDecrease: boolean;
		canIncrease: boolean;
		error: string | null;
	};
	price: {
		label: string;
		help: string;
		reset: boolean;
		limits: string | null;
		error: string | null;
	};
	total: { amount: string; line: string };
};

/** 🔴 D-W62-84: the line of the receipt by its number — none when it is not (or no longer) there. */
export function tillSaleLineByNumber(
	lines: readonly TillSaleLine[],
	lineNumber: number
): TillSaleLine | null {
	return lines.find((line) => line.number === lineNumber) ?? null;
}

/** 🔴 D-W62-85 / 87: an amount as the price field holds it — «60», «60,50» (the language's sign), never cents. */
export function tillSaleFieldAmount(cents: number, locale: Locale): string {
	const whole = Math.floor(cents / 100);
	const rest = cents % 100;
	if (rest === 0) return String(whole);
	return `${whole}${tillSaleAmountRules(locale).separator}${String(rest).padStart(2, '0')}`;
}

/** 🔴 D-W62-85 / 87: the form as it opens — the line's quantity and its price in euros, nothing tried yet. */
export function tillSaleLineDraftOf(line: TillSaleLine, locale: Locale): TillSaleLineDraft {
	return {
		quantity: line.quantity,
		price: tillSaleFieldAmount(line.unitInCents, locale),
		tried: false
	};
}

/**
 * 🔴 D-W62-86: one step of «−» / «+» — ± 1 on what is there (1,5 ⇒ 2,5, the server's three decimals), never under 1 (the
 * line leaves by «Αφαίρεση») nor past the server's 9 999 999: there it stays.
 */
export function tillSaleLineStep(quantity: number, delta: 1 | -1): number {
	const scale = 10 ** TILL_SALE_QUANTITY_DECIMALS;
	const next = Math.round((quantity + delta) * scale) / scale;
	return next < 1 || next > TILL_ITEM_QUANTITY_MAX ? quantity : next;
}

/** 🔴 D-W62-87: the item's fixed price to come back to — none for an item of 0 or a line without one. */
export function tillSaleLineItemPrice(line: TillSaleLine): number | null {
	return line.itemUnitInCents !== null && line.itemUnitInCents > 0 ? line.itemUnitInCents : null;
}

/**
 * 🔴 D-W62-88 (`sale.js` `lineErr`, one at a time): no price above 0 ⇒ «Γράψτε μια τιμή πάνω από 0.» once «Αποθήκευση» was
 * tried (at once for an item with no fixed price); the line's total past the item's maximum amount, then a quantity past
 * its maximum ⇒ said at once. The limits are the line's own as the server sends them (the item's now, D-W62-80).
 */
export function tillSaleLineErrors(
	draft: TillSaleLineDraft,
	line: TillSaleLine,
	locale: Locale
): TillSaleLineErrors {
	const options = { locale };
	const cents = tillSaleAmountCents(draft.price);
	if (cents === null) {
		const say = draft.tried || tillSaleLineItemPrice(line) === null;
		return { price: say ? m.payments_sale_add_price_error({}, options) : null, quantity: null };
	}
	if (line.maxLineInCents !== null && Math.round(cents * draft.quantity) > line.maxLineInCents) {
		const amount = tillAmountText(line.maxLineInCents, locale);
		return { price: m.payments_sale_line_price_over({ amount }, options), quantity: null };
	}
	if (line.maxQuantity !== null && draft.quantity > line.maxQuantity) {
		const count = tillSaleQuantityText(line.maxQuantity, locale);
		return { price: null, quantity: m.payments_sale_line_quantity_over({ count }, options) };
	}
	return { price: null, quantity: null };
}

/**
 * 🔴 D-W62-89 (`sale.js` `.q-llim`): «Όρια του είδους: …» with the maximum line amount, the maximum quantity or both — only
 * for a line of an item that has one (a doctor's service without an item has none).
 */
export function tillSaleLineLimits(line: TillSaleLine, locale: Locale): string | null {
	const options = { locale };
	const amount = line.maxLineInCents === null ? null : tillAmountText(line.maxLineInCents, locale);
	const count = line.maxQuantity === null ? null : tillSaleQuantityText(line.maxQuantity, locale);
	if (!line.itemId || (amount === null && count === null)) return null;
	if (amount !== null && count !== null) {
		return m.payments_sale_line_limits_both({ amount, count }, options);
	}
	return amount !== null
		? m.payments_sale_line_limits_amount({ amount }, options)
		: m.payments_sale_line_limits_quantity({ count: count ?? '' }, options);
}

/** The VAT inside a final amount (the application's `splitGrossAmountInCents`): the amount less its net, to the cent. */
function vatInside(gross: number, rate: number): number {
	return gross - Math.round((gross * 100) / (100 + rate) + Number.EPSILON);
}

/**
 * 🔴 D-W62-85 … 8A (`sale.js` `linePage`): the page in words — «{ΦΠΑ} · Υπηρεσία / Αγαθό»; the quantity (a good's unit and
 * «Σε …, χωρίς δεκαδικά.»), «−» off at 1; «Τιμή (€)» / «Τιμή μονάδας (€)», its help in three forms with «Επαναφορά», the
 * item's limits; «Σύνολο γραμμής» as typed — a preview to the cent: after «Αποθήκευση» the server's sums hold.
 */
export function tillSaleLineView(
	draft: TillSaleLineDraft,
	line: TillSaleLine,
	locale: Locale
): TillSaleLineView {
	const options = { locale };
	const errors = tillSaleLineErrors(draft, line, locale);
	const cents = tillSaleAmountCents(draft.price);
	const itemPrice = tillSaleLineItemPrice(line);
	const differs = itemPrice !== null && cents !== null && cents !== itemPrice;
	const total = Math.round((cents ?? 0) * draft.quantity);
	const count = tillSaleQuantityText(draft.quantity, locale);
	const price = tillAmountText(cents ?? 0, locale);
	const unit =
		line.type === 'service' ? null : tillItemUnitLabel(line.unit, locale).toLocaleLowerCase(locale);
	const vat = tillSaleVatTag(line, locale);
	const taxed = !line.exempt && line.vatRate > 0;
	return {
		lead:
			line.type === 'service'
				? m.payments_sale_line_service({ vat }, options)
				: m.payments_sale_line_good({ vat }, options),
		quantity: {
			value: count,
			unit,
			hint: unit === null ? null : m.payments_sale_line_quantity_hint({ unit }, options),
			canDecrease: tillSaleLineStep(draft.quantity, -1) !== draft.quantity,
			canIncrease: tillSaleLineStep(draft.quantity, 1) !== draft.quantity,
			error: errors.quantity
		},
		price: {
			label:
				draft.quantity > 1
					? m.payments_sale_line_unit_price({}, options)
					: m.payments_sale_line_price({}, options),
			help:
				itemPrice === null
					? m.payments_sale_line_price_none({}, options)
					: differs
						? m.payments_sale_line_price_other(
								{ price: tillAmountText(itemPrice, locale) },
								options
							)
						: m.payments_sale_line_price_same({}, options),
			reset: differs,
			limits: tillSaleLineLimits(line, locale),
			error: errors.price
		},
		total: {
			amount: tillAmountText(total, locale),
			line: taxed
				? m.payments_sale_line_total_vat(
						{
							count,
							price,
							rate: formatDecimal(line.vatRate, locale, 2, 0),
							amount: tillAmountText(vatInside(total, line.vatRate), locale)
						},
						options
					)
				: m.payments_sale_line_total_line({ count, price }, options)
		}
	};
}

/** 🔴 D-W62-87 «Επαναφορά»: the item's price as the field writes it — none for an item with no fixed price. */
export function tillSaleLineResetPrice(line: TillSaleLine, locale: Locale): string | null {
	const itemPrice = tillSaleLineItemPrice(line);
	return itemPrice === null ? null : tillSaleFieldAmount(itemPrice, locale);
}

/**
 * 🔴 D-W62-8B: what «Αποθήκευση» sends, planned on the receipt as the last answer left it — the quantity AND the price
 * together; nothing when the line is gone, the price is no price, or the line holds both already («τίποτα δεν άλλαξε»).
 */
export function tillSaleLineChange(
	lines: readonly TillSaleLine[],
	lineNumber: number,
	draft: TillSaleLineDraft
): TillSaleLineChange | null {
	const line = tillSaleLineByNumber(lines, lineNumber);
	const cents = tillSaleAmountCents(draft.price);
	if (!line || cents === null) return null;
	if (line.quantity === draft.quantity && line.unitInCents === cents) return null;
	return { quantity: draft.quantity, priceInCents: cents };
}
