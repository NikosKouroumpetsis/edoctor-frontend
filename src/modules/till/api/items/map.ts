import { isUuid } from '$shared/lib/ids';
import {
	TILL_FROM_SERVICES_MAX_ROWS,
	TILL_ITEM_AMOUNT_MAX_CENTS,
	TILL_ITEM_QUANTITY_MAX,
	TILL_ITEMS_PAGE_ROWS
} from '$modules/till/config';
import type {
	TillAmountItem,
	TillAmountItemSavedView,
	TillAmountItemSource,
	TillAmountItemView,
	TillItemArchivedView,
	TillItemCatalogueCode,
	TillItemCatalogueEntry,
	TillItemCatalogueView,
	TillItemChange,
	TillItemCreateBody,
	TillItemDefaults,
	TillItemDefaultsView,
	TillItemDetailFacts,
	TillItemDetailView,
	TillItemExemption,
	TillItemFacts,
	TillItemInput,
	TillItemProfileService,
	TillItemReference,
	TillItemReferenceView,
	TillItemRegime,
	TillItemsFromServicesBody,
	TillItemsFromServicesInput,
	TillItemsFromServicesView,
	TillItemsPage,
	TillItemsPageView,
	TillItemsSeedBody,
	TillItemsSeedChoice,
	TillItemsSeedView,
	TillItemType,
	TillItemUnit,
	TillItemUpdateBody,
	TillItemVatRate,
	TillItemView,
	TillItemWrittenView,
	TillProfileServiceChoice,
	TillProfileServicesView,
	TillUnlinkedService,
	TillUnlinkedServicesView
} from './types';

// The server's bounds (`erp-item` schema, `w61-b7` §5; the contract's `createErpItem`): a description of 1 to 500, a VAT
// rate a percentage, a price whole cents from 0. A profile's services are a few dozen at most, «Έτοιμα είδη» seven: a
// longer answer is a broken one, cut here.
const MAX_DESCRIPTION = 500;
const MAX_TITLE = 500;
const MAX_SERVICES = 200;
const MAX_SEEDED = 100;
const ITEM_TYPES: readonly TillItemType[] = ['service', 'good', 'product'];
// 🔴 D-W61-79 (`w61-b7` «Σχήματα»): the exemption of the article 22 (`vatExemption 7` with the rate 0).
const ARTICLE_22 = 7;

const record = (value: unknown): Record<string, unknown> | null =>
	typeof value === 'object' && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: null;

/** A trimmed word within its bound, else none. */
function text(value: unknown, max: number): string | null {
	if (typeof value !== 'string') return null;
	const read = value.trim();
	return read && read.length <= max ? read : null;
}

/** An instant the calendar has, as the server wrote it; else none. */
function instant(value: unknown): string | null {
	return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : null;
}

/** 🔴 D-W61-72: the service of the profile an item is tied to — its id and its title, else none (one the profile lost). */
function profileServiceOf(value: unknown): TillItemProfileService | null {
	const row = record(value);
	const id = text(row?.id, 64);
	const title = text(row?.title, MAX_TITLE);
	return id && isUuid(id) && title ? { id, title } : null;
}

/**
 * 🔴 U-65.6 · D-W61-72 / 73: one item field by field — without an id of the server's, a description, a known type, a rate
 * and a whole price from 0 it is no item (`null`); the article 22 only when the server says both the rate 0 and its
 * exemption; the service of the profile only whole.
 */
export function mapTillItem(view: TillItemView | null | undefined): TillItemFacts | null {
	const row = record(view);
	if (!row) return null;
	const id = text(row.id, 64);
	const description = text(row.description, MAX_DESCRIPTION);
	const type = ITEM_TYPES.find((known) => known === row.type);
	const rate = row.vatRate;
	const total = row.totalAmountInCents;
	if (!id || !isUuid(id) || !description || !type) return null;
	if (typeof rate !== 'number' || !Number.isFinite(rate) || rate < 0 || rate > 100) return null;
	if (typeof total !== 'number' || !Number.isSafeInteger(total) || total < 0) return null;
	return {
		id,
		description,
		type,
		vatRate: rate,
		article22: rate === 0 && row.vatExemption === ARTICLE_22,
		totalInCents: total,
		archivedAt: instant(row.archivedAt),
		profileService: profileServiceOf(row.doctorService)
	};
}

/** 🔴 D-W61-72: one page of a list in the server's order — each item once, a broken row none, and the server's count. */
export function mapTillItemsPage(view: TillItemsPageView | null | undefined): TillItemsPage {
	const page = record(view);
	const rows = Array.isArray(page?.rows) ? page.rows.slice(0, TILL_ITEMS_PAGE_ROWS) : [];
	const total = page?.total;
	return {
		items: mergeTillItems([], rows.map(mapTillItem)),
		total: typeof total === 'number' && Number.isSafeInteger(total) && total >= 0 ? total : 0
	};
}

/** The items read so far and the next ones, in order — an id already there (a page that moved meanwhile) not twice. */
export function mergeTillItems(
	known: readonly TillItemFacts[],
	next: readonly (TillItemFacts | null)[]
): TillItemFacts[] {
	const list = [...known];
	for (const item of next) {
		if (item && !list.some((entry) => entry.id === item.id)) list.push(item);
	}
	return list;
}

/** 🔴 D-W61-74: the services of the profile without an item, in the profile's order — each once, a broken row none. */
export function mapTillUnlinkedServices(
	view: TillUnlinkedServicesView | null | undefined
): TillUnlinkedService[] {
	const rows = Array.isArray(view) ? view.slice(0, MAX_SERVICES) : [];
	const list: TillUnlinkedService[] = [];
	for (const row of rows) {
		const service = profileServiceOf(row);
		if (service && !list.some((known) => known.id === service.id)) list.push(service);
	}
	return list;
}

/** 🔴 D-W61-7A «Έτοιμα είδη»: how many it made (0: the doctor had them all, or a broken answer). */
export function mapTillItemsSeeded(view: TillItemsSeedView | null | undefined): number {
	const count = record(view)?.createdItems;
	return typeof count === 'number' && Number.isInteger(count) && count >= 0 && count <= MAX_SEEDED
		? count
		: 0;
}

// 🔴 D-W61-89 (the contract's `createErpItem`): the four rates, the four units, the reasons 1–31, the regimes of «Ειδικό
// καθεστώς ΦΠΑ»; the server's catalogue of reasons is 31 long, a longer one is broken (cut here).
const VAT_RATES: readonly TillItemVatRate[] = [24, 13, 6, 0];
const UNITS: readonly TillItemUnit[] = ['piece', 'kilogram', 'litre', 'cubicMetre'];
const REGIMES: readonly TillItemRegime[] = ['standard', 'reduced', 'zero'];
const MAX_EXEMPTIONS = 40;
const MAX_EXEMPTION_LABEL = 300;

/** A reason of exemption of the AADE's list (a whole number 1–31), else none. */
function exemptionCode(value: unknown): number | null {
	return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 31
		? value
		: null;
}

// 🔴 D-W61-A1 (`w61-b10` §2): the six codes of the starter catalogue, in its order — at most six entries.
export const TILL_ITEM_CATALOGUE_CODES: readonly TillItemCatalogueCode[] = [
	'visit',
	'medical-act',
	'recheck',
	'opinion',
	'consumables',
	'taxed-service'
];

/** A code of the starter catalogue, else none. */
function catalogueCode(value: unknown): TillItemCatalogueCode | null {
	return TILL_ITEM_CATALOGUE_CODES.find((code) => code === value) ?? null;
}

/**
 * 🔴 U-65.6 · D-W61-A1: the starter catalogue entry by entry, in the server's order — an entry without a known code, its
 * words, a known type and one of the four rates is none; a code twice is read once; the reason only as a reason (1–31),
 * else none.
 */
export function mapTillItemCatalogue(
	view: TillItemCatalogueView | null | undefined
): TillItemCatalogueEntry[] {
	const rows = Array.isArray(view) ? view.slice(0, TILL_ITEM_CATALOGUE_CODES.length) : [];
	const list: TillItemCatalogueEntry[] = [];
	for (const value of rows) {
		const row = record(value);
		const code = catalogueCode(row?.code);
		const description = text(row?.description, MAX_DESCRIPTION);
		const type = ITEM_TYPES.find((known) => known === row?.type);
		const vatRate = VAT_RATES.find((rate) => rate === row?.vatRate);
		if (!code || !description || !type || vatRate === undefined) continue;
		if (list.some((known) => known.code === code)) continue;
		list.push({ code, description, type, vatRate, vatExemption: exemptionCode(row?.vatExemption) });
	}
	return list;
}

/**
 * 🔴 D-W61-A1: what «Έτοιμα είδη» sends — `{}` for every starter item (the 104's button, as before); the codes chosen, each
 * once, when named; each price once, in whole cents of the column, and only of a code chosen (a code outside the catalogue,
 * twice, or a price of nothing chosen is never sent).
 */
export function toTillItemsSeedBody(choice: TillItemsSeedChoice = {}): TillItemsSeedBody {
	const codes = choice.codes
		? [...new Set(choice.codes.filter((code) => catalogueCode(code) !== null))]
		: null;
	const prices: { code: TillItemCatalogueCode; totalAmountInCents: number }[] = [];
	for (const price of choice.prices ?? []) {
		if (catalogueCode(price.code) === null) continue;
		if (codes && !codes.includes(price.code)) continue;
		if (prices.some((known) => known.code === price.code)) continue;
		const cents = price.totalInCents;
		if (!Number.isSafeInteger(cents) || cents < 0 || cents > TILL_ITEM_AMOUNT_MAX_CENTS) continue;
		prices.push({ code: price.code, totalAmountInCents: cents });
	}
	return {
		...(codes && codes.length > 0 ? { codes } : {}),
		...(prices.length > 0 ? { prices } : {})
	};
}

/** A whole amount of cents within the column (0 counts as none for a limit), else none. */
function limitCents(value: unknown): number | null {
	return typeof value === 'number' &&
		Number.isSafeInteger(value) &&
		value > 0 &&
		value <= TILL_ITEM_AMOUNT_MAX_CENTS
		? value
		: null;
}

/** A quantity above 0 within the server's bound, else none. */
function limitQuantity(value: unknown): number | null {
	return typeof value === 'number' &&
		Number.isFinite(value) &&
		value > 0 &&
		value <= TILL_ITEM_QUANTITY_MAX
		? value
		: null;
}

/**
 * 🔴 U-65.6 · D-W61-89: ONE item field by field (`GET …/{id}`, and what `DELETE` answers) — without an id of the server's,
 * a description, a known type, one of the four rates and a whole price from 0 it is no item (`null`); a reason only with
 * the rate 0; an unknown unit reads «Τεμάχια»; a limit of 0 or outside the column none.
 */
export function mapTillItemDetail(
	view: TillItemDetailView | TillItemArchivedView | TillItemWrittenView | null | undefined
): TillItemDetailFacts | null {
	const row = record(view);
	if (!row) return null;
	const id = text(row.id, 64);
	const description = text(row.description, MAX_DESCRIPTION);
	const type = ITEM_TYPES.find((known) => known === row.type);
	const vatRate = VAT_RATES.find((known) => known === row.vatRate);
	const total = row.totalAmountInCents;
	if (!id || !isUuid(id) || !description || !type || vatRate === undefined) return null;
	if (typeof total !== 'number' || !Number.isSafeInteger(total) || total < 0) return null;
	return {
		id,
		description,
		type,
		unit: UNITS.find((known) => known === row.measurementUnit) ?? 'piece',
		vatRate,
		vatExemption: vatRate === 0 ? exemptionCode(row.vatExemption) : null,
		totalInCents: total,
		maxPriceInCents: limitCents(row.maxSellingPriceInCents),
		maxQuantity: limitQuantity(row.maxSellingQuantity),
		archivedAt: instant(row.archivedAt)
	};
}

/**
 * 🔴 D-W61-81: the services of the profile in the profile's order — each once, a broken row none; a price that is no whole
 * amount of cents reads 0; the item it is tied to only whole (an id of the server's and its description).
 */
export function mapTillProfileServices(
	view: TillProfileServicesView | null | undefined
): TillProfileServiceChoice[] {
	const rows = Array.isArray(view) ? view.slice(0, MAX_SERVICES) : [];
	const list: TillProfileServiceChoice[] = [];
	for (const entry of rows) {
		const service = profileServiceOf(entry);
		if (!service || list.some((known) => known.id === service.id)) continue;
		const row = record(entry);
		const price = row?.priceInCents;
		const item = record(row?.item);
		const itemId = text(item?.id, 64);
		const itemWords = text(item?.description, MAX_DESCRIPTION);
		list.push({
			...service,
			priceInCents:
				typeof price === 'number' && Number.isSafeInteger(price) && price >= 0 ? price : 0,
			item: itemId && isUuid(itemId) && itemWords ? { id: itemId, description: itemWords } : null
		});
	}
	return list;
}

/**
 * The server's catalogues, field by field: the reasons of exemption in the server's order and words (each code once, a
 * broken one none), and the reduced rate of each nominal one (a percentage, else none).
 */
export function mapTillItemReference(
	view: TillItemReferenceView | null | undefined
): TillItemReference | null {
	const data = record(view);
	if (!data || !Array.isArray(data.vatExemptions)) return null;
	const exemptions: TillItemExemption[] = [];
	for (const entry of data.vatExemptions.slice(0, MAX_EXEMPTIONS)) {
		const row = record(entry);
		const code = exemptionCode(row?.code);
		const label = text(row?.label, MAX_EXEMPTION_LABEL);
		if (code !== null && label && !exemptions.some((known) => known.code === code)) {
			exemptions.push({ code, label });
		}
	}
	const reduced = record(record(data.vatRates)?.reducedMap);
	const reducedRates: TillItemReference['reducedRates'] = {};
	for (const rate of VAT_RATES) {
		const value = reduced?.[String(rate)];
		if (
			rate > 0 &&
			typeof value === 'number' &&
			Number.isFinite(value) &&
			value > 0 &&
			value < 100
		) {
			reducedRates[rate] = value;
		}
	}
	return { exemptions, reducedRates };
}

/**
 * 🔴 U-253 · D-W61-82: the doctor's VAT of a new item field by field — one of the four rates, its reason only with 0, and
 * the issuer's «Ειδικό καθεστώς ΦΠΑ» from the closed list (`null` none, or one the page does not know); no rate is no answer.
 */
export function mapTillItemDefaults(
	view: TillItemDefaultsView | null | undefined
): TillItemDefaults | null {
	const pair = record(view);
	const vatRate = VAT_RATES.find((known) => known === pair?.vatRate);
	if (!pair || vatRate === undefined) return null;
	return {
		vatRate,
		vatExemption: vatRate === 0 ? exemptionCode(pair.vatExemption) : null,
		regime: REGIMES.find((known) => known === pair.issuerVatCategory) ?? null
	};
}

/**
 * 🔴 D-W61-80 / 83 · D-W61-8A: the fields of the contract a form's values write — the price as its final amount (never a
 * net one, never `roundingDifference`), the reason only with the rate 0 (`null` with a rate), the limits `null` when none,
 * the service only when it is named (a goods' item never carries one).
 */
function bodyOf(input: TillItemChange): TillItemUpdateBody {
	const body: TillItemUpdateBody = {};
	if (input.description !== undefined) body.description = input.description;
	if (input.type !== undefined) body.type = input.type;
	if (input.unit !== undefined) body.measurementUnit = input.unit;
	if (input.vatRate !== undefined) {
		body.vatRate = input.vatRate;
		body.vatExemption = input.vatRate === 0 ? (input.vatExemption ?? null) : null;
	} else if (input.vatExemption !== undefined) {
		body.vatExemption = input.vatExemption;
	}
	if (input.totalInCents !== undefined) body.totalAmountInCents = input.totalInCents;
	if (input.maxPriceInCents !== undefined) body.maxSellingPriceInCents = input.maxPriceInCents;
	if (input.maxQuantity !== undefined) body.maxSellingQuantity = input.maxQuantity;
	if (input.doctorServiceId !== undefined) body.doctorServiceId = input.doctorServiceId;
	return body;
}

/** 🔴 D-W61-80: the body of «Δημιουργία είδους» — every field, the VAT pair explicit (never the server's default). */
export function toTillItemCreateBody(input: TillItemInput): TillItemCreateBody {
	return { ...bodyOf(input), description: input.description, vatRate: input.vatRate };
}

/** 🔴 D-W61-80 / 89: the body of «Αποθήκευση» — only what changed. */
export function toTillItemUpdateBody(change: TillItemChange): TillItemUpdateBody {
	return bodyOf(change);
}

/**
 * 🔴 D-W61-90 · U-253 · U-65.6: the body of «Δημιουργία {ν} ειδών» — each chosen service with its text and its final price
 * (never a VAT, a type, a unit or a doctor: the server's), and the reason of exemption only when one is named.
 */
export function toTillItemsFromServicesBody(
	input: TillItemsFromServicesInput
): TillItemsFromServicesBody {
	return {
		items: input.rows.map((row) => ({
			doctorServiceId: row.doctorServiceId,
			description: row.description,
			totalAmountInCents: row.totalInCents
		})),
		...(input.vatExemption !== null ? { vatExemption: input.vatExemption } : {})
	};
}

/** 🔴 D-W61-90: the new items the server answers, field by field, in its order — a broken row none. */
export function mapTillItemsFromServices(
	view: TillItemsFromServicesView | null | undefined
): TillItemFacts[] {
	const rows = Array.isArray(view) ? view.slice(0, TILL_FROM_SERVICES_MAX_ROWS) : [];
	return mergeTillItems([], rows.map(mapTillItem));
}

const AMOUNT_SOURCES: readonly TillAmountItemSource[] = ['SAVED', 'FIRST_SERVICE'];

/**
 * 🔴 D-W62-70 · U-272: the item «Ποσό» opens with, as the list shows it, and where it comes from — an answer that is no
 * active item (none, archived, broken) is `NONE` with no item.
 */
export function mapTillAmountItem(
	view: TillAmountItemView | TillAmountItemSavedView | null | undefined
): TillAmountItem {
	const row = record(view);
	const item = mapTillItem(row?.item as TillItemView | null | undefined);
	const source = AMOUNT_SOURCES.find((known) => known === row?.source);
	if (!item || item.archivedAt !== null || !source) return { item: null, source: 'NONE' };
	return { item, source };
}
