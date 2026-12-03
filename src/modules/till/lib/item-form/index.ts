import { m } from '$paraglide/messages.js';
import { readAmount, readAmountInCents } from '$shared/lib/amount';
import { formatDecimal } from '$shared/lib/format';
import { foldSearchText } from '$shared/lib/text';
import type { TillItemFormFailure } from '$modules/till/api/failure';
import type {
	TillItemChange,
	TillItemDefaults,
	TillItemDetailFacts,
	TillItemExemption,
	TillItemFacts,
	TillItemInput,
	TillItemReference,
	TillItemType,
	TillItemUnit,
	TillItemVatRate,
	TillProfileServiceChoice
} from '$modules/till/api/items';
import {
	TILL_ITEM_AMOUNT_LENGTH,
	TILL_ITEM_AMOUNT_MAX_CENTS,
	TILL_ITEM_DESCRIPTION_MAX_LENGTH,
	TILL_ITEM_QUANTITY_LENGTH,
	TILL_ITEM_QUANTITY_MAX
} from '$modules/till/config';
import { tillWriteFailureText } from '$modules/till/lib/business';
import { tillAmountText } from '$modules/till/lib/items';

/*
 * Wave 6.1 · screen 105 «Το είδος» (U-245, U-253, U-255, U-260, U-262; D-W61-87 … 8C; `review/wave6/till.js` `ieOpen`,
 * `ieNew`, `ieErr`, `ieSplit`, `ieBody`, `ieSheet`, `ieSave`): the form's rules — pure, no runes. What an item is, its VAT
 * default and the issuer's scheme are the server's (D-W61-80 … 82); here only what the form holds and what a press sends.
 */

type Locale = 'el' | 'en';

/** 🔴 D-W61-89: the rates of «ΦΠΑ» in the prototype's order (`IE_RATE`), «Χωρίς ΦΠΑ» last. */
export const TILL_ITEM_RATES: readonly TillItemVatRate[] = [24, 13, 6, 0];
/** 🔴 D-W61-89: «Τύπος» (`IE_TYPE`) and «Μονάδα μέτρησης» (`IE_UNIT`) in the prototype's order. */
export const TILL_ITEM_TYPES: readonly TillItemType[] = ['service', 'good', 'product'];
export const TILL_ITEM_UNITS: readonly TillItemUnit[] = [
	'piece',
	'kilogram',
	'litre',
	'cubicMetre'
];
/** The value of «Καμία» among the services of «Υπηρεσία στο προφίλ» (a service's id is a uuid: never this word). */
export const TILL_ITEM_NO_SERVICE = 'none';

/**
 * What the form of an item holds (D-W61-89): its description, its final price as typed (`''` «Τιμή στην απόδειξη»), its
 * type and unit, its VAT rate and reason (`null` none chosen), the service of the profile (`null` none) and the two
 * warning limits as typed (`''` none).
 */
export type TillItemValues = {
	description: string;
	price: string;
	type: TillItemType;
	unit: TillItemUnit;
	rate: TillItemVatRate;
	cause: number | null;
	link: string | null;
	maxPrice: string;
	maxQuantity: string;
};

/** 🔴 U-253: the doctor's services are born with VAT (his profession's, or his own choice), not with the article 22. */
export function isTillItemTaxedDoctor(defaults: TillItemDefaults): boolean {
	return defaults.vatRate > 0;
}

/**
 * 🔴 U-253 · D-W61-89 (`till.js` `ieBorn`): the VAT an item of a type is born with — a service the doctor's default (the
 * article 22 for a doctor who is exempt, VAT for a profession that is not), goods always 24 % (no reason is ever guessed).
 */
export function tillItemBornVat(
	type: TillItemType,
	defaults: TillItemDefaults
): { rate: TillItemVatRate; cause: number | null } {
	if (type !== 'service') return { rate: 24, cause: null };
	return { rate: defaults.vatRate, cause: defaults.vatRate === 0 ? defaults.vatExemption : null };
}

/** The reason a «Χωρίς ΦΠΑ» starts with — the article's of a doctor who is exempt for a service, else none (U-253). */
function bornCause(type: TillItemType, defaults: TillItemDefaults): number | null {
	return type === 'service' && defaults.vatRate === 0 ? defaults.vatExemption : null;
}

/**
 * 🔴 D-W61-82 · D-W61-89 (`till.js` `ieOpen` / `ieNew` with `K.reg === 'zero'`): under «Απαλλαγή από ΦΠΑ σε όλα» every
 * item is 0 % and only its reason is asked — the rate the form holds is 0, its reason the one it had or (none) the
 * doctor's own exemption; anything else as it is.
 */
export function tillItemInRegime(
	values: TillItemValues,
	defaults: TillItemDefaults
): TillItemValues {
	if (defaults.regime !== 'zero') return values;
	return { ...values, rate: 0, cause: values.cause ?? bornCause(values.type, defaults) };
}

/** 🔴 D-W61-89 (`till.js` `ieNew`): a new item — a service, its VAT the doctor's default, every field empty. */
export function tillItemNewValues(defaults: TillItemDefaults): TillItemValues {
	const born = tillItemBornVat('service', defaults);
	return tillItemInRegime(
		{
			description: '',
			price: '',
			type: 'service',
			unit: 'piece',
			rate: born.rate,
			cause: born.cause,
			link: null,
			maxPrice: '',
			maxQuantity: ''
		},
		defaults
	);
}

/**
 * An amount of cents as its field holds it: the language's decimal sign, two decimals, no grouping («60,00») — «Το
 * είδος»'s and 🔴 (D-W61-94) «Από τις υπηρεσίες μου»'s.
 */
export function tillItemFieldAmount(cents: number, locale: Locale): string {
	return new Intl.NumberFormat(locale, {
		useGrouping: false,
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	}).format(cents / 100);
}

/** A quantity as its field holds it: up to two decimals, no grouping («5», «1,5»). */
function fieldQuantity(quantity: number, locale: Locale): string {
	return new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: 2 }).format(
		quantity
	);
}

/**
 * 🔴 D-W61-89 (`till.js` `ieOpen`; `105-item.html` «Server»: «τιμή 0 από τον server = κενό πεδίο»): the form of an item that
 * exists — its saved description, its price with its two decimals (0: empty), its type, unit and VAT pair, the service it
 * is tied to (`link`) and its limits (none: empty) — as the server keeps them, so an item the issuer's scheme changes
 * (`tillItemInRegime`) reads as changed and «Αποθήκευση» lights (D-W61-8F).
 */
export function tillItemSavedValues(
	item: TillItemDetailFacts,
	link: string | null,
	locale: Locale
): TillItemValues {
	return {
		description: item.description,
		price: item.totalInCents > 0 ? tillItemFieldAmount(item.totalInCents, locale) : '',
		type: item.type,
		unit: item.type === 'service' ? 'piece' : item.unit,
		rate: item.vatRate,
		cause: item.vatRate === 0 ? item.vatExemption : null,
		link: item.type === 'service' ? link : null,
		maxPrice:
			item.maxPriceInCents !== null ? tillItemFieldAmount(item.maxPriceInCents, locale) : '',
		maxQuantity: item.maxQuantity !== null ? fieldQuantity(item.maxQuantity, locale) : ''
	};
}

// U-65.6: the server refuses a control character in a description (`ErpItemPolicy.ensureDescription`, `PlainTextPolicy`).
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001F\u007F]/gu;

/** 🔴 U-65.6: «Περιγραφή στην απόδειξη» as typed — no control character, 500 at most. */
export function tillItemDescriptionTyped(raw: string): string {
	return raw.replace(CONTROL, '').slice(0, TILL_ITEM_DESCRIPTION_MAX_LENGTH);
}

/** 🔴 D-W61-0A: an amount as typed — digits and a comma or a dot, the field's length at most (a letter leaves nothing). */
export function tillItemAmountTyped(raw: string): string {
	return raw.replace(/[^\d.,]/gu, '').slice(0, TILL_ITEM_AMOUNT_LENGTH);
}

/** 🔴 D-W61-89: «Ανώτατη ποσότητα» as typed — digits and a comma or a dot, the field's length at most. */
export function tillItemQuantityTyped(raw: string): string {
	return raw.replace(/[^\d.,]/gu, '').slice(0, TILL_ITEM_QUANTITY_LENGTH);
}

/** 🔴 D-W61-89: the final price in cents — empty is 0 («Τιμή στην απόδειξη»); `null` what is no amount (a third decimal…). */
export function tillItemPriceCents(price: string): number | null {
	return price.trim() === '' ? 0 : readAmountInCents(price, TILL_ITEM_AMOUNT_MAX_CENTS);
}

/** A warning limit of price in cents — empty or 0 is none (`null`); `undefined` what is no amount. */
function limitPriceCents(text: string): number | null | undefined {
	if (text.trim() === '') return null;
	const cents = readAmountInCents(text, TILL_ITEM_AMOUNT_MAX_CENTS);
	if (cents === null) return undefined;
	return cents > 0 ? cents : null;
}

/** A warning limit of quantity — empty or 0 is none (`null`); `undefined` what is no number of the server's bound. */
function limitQuantity(text: string): number | null | undefined {
	if (text.trim() === '') return null;
	const quantity = readAmount(text, TILL_ITEM_QUANTITY_MAX);
	if (quantity === null) return undefined;
	return quantity > 0 ? quantity : null;
}

/** What is wrong with the form, each under its field (D-W61-8A, `till.js` `ieErr`). */
export type TillItemProblems = {
	description: boolean;
	price: boolean;
	cause: boolean;
	maxPrice: 'invalid' | 'below' | null;
	maxQuantity: boolean;
};

/**
 * 🔴 D-W61-8A (`till.js` `ieErr`): once «Αποθήκευση» / «Δημιουργία είδους» was tried — no description, a price that is no
 * amount, «Χωρίς ΦΠΑ» without a reason (it never reaches the server), a limit that is no amount (or a price limit under
 * the item's own price), a quantity that is no number.
 */
export function tillItemProblems(values: TillItemValues, tried: boolean): TillItemProblems {
	if (!tried) {
		return { description: false, price: false, cause: false, maxPrice: null, maxQuantity: false };
	}
	const price = tillItemPriceCents(values.price);
	const maxPrice = limitPriceCents(values.maxPrice);
	return {
		description: values.description.trim() === '',
		price: price === null,
		cause: values.rate === 0 && values.cause === null,
		maxPrice:
			maxPrice === undefined
				? 'invalid'
				: maxPrice !== null && price !== null && price > 0 && maxPrice < price
					? 'below'
					: null,
		maxQuantity: limitQuantity(values.maxQuantity) === undefined
	};
}

/** Any problem stands: nothing is sent. */
export function hasTillItemProblems(problems: TillItemProblems): boolean {
	return (
		problems.description ||
		problems.price ||
		problems.cause ||
		problems.maxPrice !== null ||
		problems.maxQuantity
	);
}

/** 🔴 D-W61-89: a problem of the limits — they open, so the doctor sees what stopped the save. */
export function isTillItemLimitProblem(problems: TillItemProblems): boolean {
	return problems.maxPrice !== null || problems.maxQuantity;
}

/** A field of the form that can hold a problem, in the page's order (top to bottom). */
export type TillItemProblemField = keyof TillItemProblems;

/** 🔴 D-W61-8G: the fields in the order the page draws them — the first with a problem is the one the page goes to. */
export const TILL_ITEM_PROBLEM_ORDER: readonly TillItemProblemField[] = [
	'description',
	'price',
	'cause',
	'maxPrice',
	'maxQuantity'
];

/** 🔴 D-W61-8G (`till.js` `ieSave`): the first field of the page with a problem — `null` when there is none. */
export function tillItemFirstProblem(problems: TillItemProblems): TillItemProblemField | null {
	return (
		TILL_ITEM_PROBLEM_ORDER.find((field) => {
			const problem = problems[field];
			return problem !== false && problem !== null;
		}) ?? null
	);
}

/**
 * 🔴 D-W61-89 (`till.js` `ieDup`): another ACTIVE item already has this description — told apart neither by accents nor
 * by case; a warning, never a stop (the server takes two items of one text).
 */
export function isTillItemDescriptionTaken(
	description: string,
	items: readonly TillItemFacts[],
	exceptId: string | null
): boolean {
	const typed = foldSearchText(description.trim());
	return (
		typed !== '' &&
		items.some((item) => item.id !== exceptId && foldSearchText(item.description) === typed)
	);
}

/**
 * 🔴 D-W61-89 (`till.js` `k-ftype`): another «Τύπος» — a service is measured in pieces; in a NEW item whose VAT the doctor
 * did not touch, the VAT follows the type (goods 24 %, a service the doctor's default), never under «Απαλλαγή από ΦΠΑ σε όλα».
 */
export function tillItemWithType(
	values: TillItemValues,
	type: TillItemType,
	vatTouched: boolean,
	defaults: TillItemDefaults
): TillItemValues {
	const next: TillItemValues = {
		...values,
		type,
		unit: type === 'service' ? 'piece' : values.unit
	};
	if (vatTouched || defaults.regime === 'zero') return next;
	const born = tillItemBornVat(type, defaults);
	return { ...next, rate: born.rate, cause: born.cause };
}

/** 🔴 D-W61-89 (`till.js` `k-frate`): another rate — «Χωρίς ΦΠΑ» starts with the article 22 only where it is the doctor's. */
export function tillItemWithRate(
	values: TillItemValues,
	rate: TillItemVatRate,
	defaults: TillItemDefaults
): TillItemValues {
	return {
		...values,
		rate,
		cause: rate === 0 ? (values.cause ?? bornCause(values.type, defaults)) : values.cause
	};
}

/** «Αποθήκευση» lights up with a change of what the form holds (the words as trimmed). */
export function tillItemChanged(saved: TillItemValues, values: TillItemValues): boolean {
	return (
		values.description.trim() !== saved.description.trim() ||
		values.price.trim() !== saved.price.trim() ||
		values.type !== saved.type ||
		(values.type !== 'service' && values.unit !== saved.unit) ||
		values.rate !== saved.rate ||
		(values.rate === 0 && values.cause !== saved.cause) ||
		values.link !== saved.link ||
		values.maxPrice.trim() !== saved.maxPrice.trim() ||
		values.maxQuantity.trim() !== saved.maxQuantity.trim()
	);
}

/**
 * 🔴 D-W61-80 / 83 (`till.js` `ieSave`): «Δημιουργία είδους» — every field, the price as the final amount (empty 0), the
 * reason only with 0, a service measured in pieces, the limits `null` when none; the service of the profile only for a
 * service and never for the till's licence alone (D-W61-8C). `null` while a problem stands.
 */
export function tillItemInputOf(values: TillItemValues, tillOnly: boolean): TillItemInput | null {
	const totalInCents = tillItemPriceCents(values.price);
	const maxPriceInCents = limitPriceCents(values.maxPrice);
	const maxQuantity = limitQuantity(values.maxQuantity);
	if (totalInCents === null || maxPriceInCents === undefined || maxQuantity === undefined) {
		return null;
	}
	if (values.rate === 0 && values.cause === null) return null;
	const service = values.type === 'service';
	return {
		description: values.description.trim(),
		type: values.type,
		unit: service ? 'piece' : values.unit,
		vatRate: values.rate,
		vatExemption: values.rate === 0 ? values.cause : null,
		totalInCents,
		maxPriceInCents,
		maxQuantity,
		...(!tillOnly && service && values.link !== null ? { doctorServiceId: values.link } : {})
	};
}

/**
 * 🔴 D-W61-80 / 89 · U-260.3: «Αποθήκευση» — ONLY what changed against what the server keeps: the VAT pair whole when
 * either part moved (under «Απαλλαγή από ΦΠΑ σε όλα» an item kept with VAT goes to 0 % with its reason, `w61-b8` κρίση 2),
 * the service only for a service and never for the till's licence alone (a type that leaves «Υπηρεσία» unties it at the
 * server); the description and the price never follow the service. `null`: nothing changed, or a problem stands.
 */
export function tillItemChangePlan(
	item: TillItemDetailFacts,
	storedLink: string | null,
	values: TillItemValues,
	tillOnly: boolean
): TillItemChange | null {
	const input = tillItemInputOf(values, true);
	if (!input) return null;
	const change: TillItemChange = {};
	if (input.description !== item.description) change.description = input.description;
	if (input.totalInCents !== item.totalInCents) change.totalInCents = input.totalInCents;
	if (input.type !== item.type) change.type = input.type;
	if (input.unit !== item.unit) change.unit = input.unit;
	if (input.vatRate !== item.vatRate || input.vatExemption !== item.vatExemption) {
		change.vatRate = input.vatRate;
		change.vatExemption = input.vatExemption;
	}
	if (input.maxPriceInCents !== item.maxPriceInCents) {
		change.maxPriceInCents = input.maxPriceInCents;
	}
	if (input.maxQuantity !== item.maxQuantity) change.maxQuantity = input.maxQuantity;
	if (!tillOnly && values.type === 'service' && values.link !== storedLink) {
		change.doctorServiceId = values.link;
	}
	return Object.keys(change).length > 0 ? change : null;
}

/** The service of the profile an item is tied to now — the one whose active item it is (`null` none). */
export function tillItemStoredLink(
	itemId: string,
	services: readonly TillProfileServiceChoice[]
): string | null {
	return services.find((service) => service.item?.id === itemId)?.id ?? null;
}

/** 🔴 D-W61-89: a type's name and the line under it in «Τι είναι αυτό το είδος;». */
export function tillItemTypeLabel(type: TillItemType, locale: Locale): string {
	const options = { locale };
	if (type === 'service') return m.doctor_new_service({}, options);
	return type === 'good'
		? m.till_item_type_good({}, options)
		: m.till_item_type_product({}, options);
}

function typeNote(type: TillItemType, locale: Locale): string {
	const options = { locale };
	if (type === 'service') return m.till_item_type_service_note({}, options);
	return type === 'good'
		? m.till_item_type_good_note({}, options)
		: m.till_item_type_product_note({}, options);
}

/** One choice of a list of the page: its value, its words, and a muted line under them. */
export type TillItemChoice = { value: string; label: string; detail?: string };

/** One radio of «ΦΠΑ»: its rate, its words, and under them what the rate is (`till.js` `.w-arkind` `small`). */
export type TillItemRateChoice = { value: string; label: string; note: string };

/** 🔴 D-W61-89 (`till.js` `IE_TYPE`): the three types one under the other, each with what it is. */
export function tillItemTypeChoices(locale: Locale): TillItemChoice[] {
	return TILL_ITEM_TYPES.map((type) => ({
		value: type,
		label: tillItemTypeLabel(type, locale),
		detail: typeNote(type, locale)
	}));
}

/** 🔴 D-W61-89 (`till.js` `IE_UNIT`): a unit's name. */
export function tillItemUnitLabel(unit: TillItemUnit, locale: Locale): string {
	const options = { locale };
	switch (unit) {
		case 'piece':
			return m.till_item_unit_piece({}, options);
		case 'kilogram':
			return m.till_item_unit_kilogram({}, options);
		case 'litre':
			return m.till_item_unit_litre({}, options);
		case 'cubicMetre':
			return m.till_item_unit_cubic_metre({}, options);
	}
}

/** The four units one under the other. */
export function tillItemUnitChoices(locale: Locale): TillItemChoice[] {
	return TILL_ITEM_UNITS.map((unit) => ({ value: unit, label: tillItemUnitLabel(unit, locale) }));
}

/** A rate the page names, read back from its radio (`'24'` ⇒ 24); anything else none. */
export function readTillItemRate(value: string): TillItemVatRate | null {
	return TILL_ITEM_RATES.find((rate) => String(rate) === value) ?? null;
}

/**
 * 🔴 D-W61-89 (`till.js` `IE_RATE`, `rates`): «ΦΠΑ» whole — 24 / 13 / 6 % with what each rate is, «Χωρίς ΦΠΑ» «Με αιτία
 * απαλλαγής»; under «Μειωμένοι συντελεστές» each rate says what the receipts will carry («Στις αποδείξεις σας 17 %», the
 * server's `reducedMap`).
 */
export function tillItemRateChoices(
	defaults: TillItemDefaults,
	reference: TillItemReference,
	locale: Locale
): TillItemRateChoice[] {
	const options = { locale };
	return TILL_ITEM_RATES.map((rate) => {
		if (rate === 0) {
			return {
				value: '0',
				label: m.till_items_vat_exempt({}, options),
				note: m.till_item_rate_exempt_note({}, options)
			};
		}
		const reduced = reference.reducedRates[rate];
		const note =
			defaults.regime === 'reduced' && reduced !== undefined
				? m.till_item_rate_on_receipts({ rate: formatDecimal(reduced, locale, 2, 0) }, options)
				: rate === 24
					? m.till_item_rate_standard({}, options)
					: rate === 13
						? m.till_item_rate_reduced({}, options)
						: m.till_item_rate_super_reduced({}, options);
		return {
			value: String(rate),
			label: m.till_item_rate({ rate: formatDecimal(rate, locale, 2, 0) }, options),
			note
		};
	});
}

/**
 * 🔴 D-W61-89 (`till.js` `ieSplit`): «Καθαρή αξία {ποσό} · ΦΠΑ {ν} % {ποσό}» under the VAT — only with a price and a rate;
 * under «Μειωμένοι συντελεστές» the rate the receipts carry. The final price stays whole (the server's rule): the net is
 * the price over the rate, the VAT what is left. `null` none to say.
 */
export function tillItemSplitText(
	values: TillItemValues,
	defaults: TillItemDefaults,
	reference: TillItemReference,
	locale: Locale
): string | null {
	const price = tillItemPriceCents(values.price);
	if (!price || values.rate === 0 || defaults.regime === 'zero') return null;
	const rate =
		defaults.regime === 'reduced'
			? (reference.reducedRates[values.rate] ?? values.rate)
			: values.rate;
	const net = Math.round(price / (1 + rate / 100));
	return m.till_item_split(
		{
			net: tillAmountText(net, locale),
			rate: formatDecimal(rate, locale, 2, 0),
			vat: tillAmountText(price - net, locale)
		},
		{ locale }
	);
}

// The prefix of most of the server's reasons, the same words for all — the prototype's `ieCause` leaves it out.
const EXEMPTION_PREFIX = /^Χωρίς ΦΠΑ\s*-\s*/u;

/**
 * 🔴 D-W61-89 (`till.js` `ieCause`): a reason of exemption in the server's own words, without their common «Χωρίς ΦΠΑ - »
 * and with its first letter a capital («Άρθρο 22 του Κώδικα ΦΠΑ»).
 */
export function tillItemExemptionLabel(label: string): string {
	const words = label.replace(EXEMPTION_PREFIX, '').trim();
	// The plain upper case keeps the accent of a first letter («Ά»); the Greek locale's drops it, as in a word of capitals.
	return words ? words.charAt(0).toUpperCase() + words.slice(1) : label;
}

/** 🔴 D-W61-89: the reasons of the AADE's list in the server's order, each in its words. */
export function tillItemExemptionChoices(
	exemptions: readonly TillItemExemption[]
): TillItemChoice[] {
	return exemptions.map((exemption) => ({
		value: String(exemption.code),
		label: tillItemExemptionLabel(exemption.label)
	}));
}

/** 🔴 D-W61-89: «Αιτία απαλλαγής»'s line — the reason chosen, or «Δεν έχετε διαλέξει». */
export function tillItemCauseText(
	cause: number | null,
	exemptions: readonly TillItemExemption[],
	locale: Locale
): string {
	const found = exemptions.find((exemption) => exemption.code === cause);
	return found ? tillItemExemptionLabel(found.label) : m.till_item_cause_none({}, { locale });
}

/** A reason the page names, read back from its radio; one the list does not have none. */
export function readTillItemCause(
	value: string,
	exemptions: readonly TillItemExemption[]
): number | null {
	return exemptions.find((exemption) => String(exemption.code) === value)?.code ?? null;
}

/**
 * 🔴 D-W61-89 (`till.js` `ieSheet` `link`): «Υπηρεσία στο προφίλ» — «Καμία» first («Το είδος το διαλέγετε εσείς στην
 * απόδειξη.»), then each service of the profile in its order with «{ποσό} στο προφίλ» and, when another item has it,
 * « · τώρα με το είδος «{είδος}»» (the item the server names).
 */
export function tillItemServiceChoices(
	services: readonly TillProfileServiceChoice[],
	itemId: string | null,
	locale: Locale
): TillItemChoice[] {
	const options = { locale };
	return [
		{
			value: TILL_ITEM_NO_SERVICE,
			label: m.doctor_new_channel_none({}, options),
			detail: m.till_item_service_none_note({}, options)
		},
		...services.map((service) => {
			const price = m.till_item_service_price(
				{ amount: tillAmountText(service.priceInCents, locale) },
				options
			);
			const other = service.item && service.item.id !== itemId ? service.item : null;
			return {
				value: service.id,
				label: service.title,
				detail: other
					? `${price} · ${m.till_item_service_taken({ item: other.description }, options)}`
					: price
			};
		})
	];
}

/** 🔴 D-W61-89: the service a form's `link` names among the profile's (`null` none, or one the profile lost). */
export function tillItemLinkedService(
	link: string | null,
	services: readonly TillProfileServiceChoice[]
): TillProfileServiceChoice | null {
	return link === null ? null : (services.find((service) => service.id === link) ?? null);
}

/** 🔴 D-W61-89: «Υπηρεσία στο προφίλ»'s line — «{υπηρεσία} · {ποσό} στο προφίλ», or «Καμία». */
export function tillItemServiceText(
	service: TillProfileServiceChoice | null,
	locale: Locale
): string {
	const options = { locale };
	return service
		? m.till_item_service_value(
				{ service: service.title, amount: tillAmountText(service.priceInCents, locale) },
				options
			)
		: m.doctor_new_channel_none({}, options);
}

/**
 * 🔴 U-260.2 · D-W61-89 (`till.js` `dHelp`): the line under «Περιγραφή στην απόδειξη» — what it is, and for an item tied to
 * a service that the profile's name does not change, «Τώρα είναι ίδια.» when the words are the service's own.
 */
export function tillItemDescriptionHelp(
	description: string,
	service: TillProfileServiceChoice | null,
	locale: Locale
): string {
	const options = { locale };
	const help = m.till_item_description_help({}, options);
	if (!service) return help;
	const profile = m.till_item_description_profile({}, options);
	return isTillItemSameAsProfile(description, service)
		? `${help} ${profile} ${m.till_item_description_same({}, options)}`
		: `${help} ${profile}`;
}

/** 🔴 U-260.2 (`till.js` `same`): the description is the service's name, as written (the button «Ίδια με το προφίλ» goes). */
export function isTillItemSameAsProfile(
	description: string,
	service: TillProfileServiceChoice
): boolean {
	return description.trim() === service.title.trim();
}

/** The words of the window «Αρχειοθέτηση είδους;»: its title, what stops and stays, its button. */
export type TillItemArchiveWords = { title: string; body: string; action: string };

/**
 * 🔴 U-255 · D-W61-89 (`till.js` `ieSheet` `arch`): «Αρχειοθέτηση είδους;» — the item (its saved words) goes on no receipt
 * again, its receipts stay, «Αρχειοθετημένα» brings it back; and when it is tied to a service of the profile, that the
 * service is left without an item.
 */
export function tillItemArchiveWords(
	description: string,
	service: TillProfileServiceChoice | null,
	locale: Locale
): TillItemArchiveWords {
	const options = { locale };
	const body = m.till_item_archive_body({ item: description }, options);
	return {
		title: m.till_item_archive_title({}, options),
		body: service
			? `${body} ${m.till_item_archive_service({ service: service.title }, options)}`
			: body,
		action: m.till_item_archive({}, options)
	};
}

/**
 * 🔴 D-W61-8A: a refused write in the till's words — «Απαλλαγή από ΦΠΑ σε όλα»'s own sentence for VAT under it, too many
 * writes in the bound's, anything else (an item or a service gone meanwhile, the licence, no network) «Η αλλαγή δεν
 * αποθηκεύτηκε…»; never the server's words.
 */
export function tillItemFailureText(
	failure: Exclude<TillItemFormFailure, 'session'>,
	locale: Locale
): string {
	if (failure === 'vat-regime') return m.till_item_regime_zero({}, { locale });
	return tillWriteFailureText(failure === 'rate-limited' ? 'rate-limited' : 'unknown', locale);
}
