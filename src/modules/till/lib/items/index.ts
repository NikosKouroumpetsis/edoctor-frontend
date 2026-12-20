import { m } from '$paraglide/messages.js';
import { formatDecimal } from '$shared/lib/format';
import { clampTextLength, foldSearchText } from '$shared/lib/text';
import type { TillItemsFailure } from '$modules/till/api/failure';
import type {
	TillItemDefaults,
	TillItemFacts,
	TillItemType,
	TillUnlinkedService
} from '$modules/till/api/items';
import { TILL_ITEMS_SEARCH_MAX_LENGTH } from '$modules/till/config';
import { tillWriteFailureText } from '$modules/till/lib/business';

/*
 * Wave 6.1 · screen 104 «Είδη και τιμές» (U-245, U-260, U-261; D-W61-77 … 7E): the page's rules — pure, no runes. What an
 * item is, its price, its VAT and the service it is tied to are the server's (D-W61-72); here only how they are shown.
 */

type Locale = 'el' | 'en';

/** 🔴 D-W61-79: the filter of the page — «Όλα · Υπηρεσίες · Αγαθά». */
export type TillItemsFilter = 'all' | 'service' | 'good';

export const TILL_ITEMS_FILTERS: readonly TillItemsFilter[] = ['all', 'service', 'good'];

/** 🔴 D-W61-79: what an item is on the page — a service, or goods (the server's «προϊόν» with the goods). */
export function tillItemKind(type: TillItemType): Exclude<TillItemsFilter, 'all'> {
	return type === 'service' ? 'service' : 'good';
}

/** A filter's words: «Όλα», «Υπηρεσίες», «Αγαθά» (the first two the catalogue's own words, `w61-texts-s7.md`). */
export function tillItemsFilterLabel(filter: TillItemsFilter, locale: Locale): string {
	const options = { locale };
	if (filter === 'all') return m.articles_filter_all({}, options);
	return filter === 'service'
		? m.doctor_section_services({}, options)
		: m.till_items_goods({}, options);
}

/** 🔴 U-65.6: the words typed in «Αναζήτηση είδους» as the page keeps them — at most the server's bound of a search. */
export function tillItemsTyped(typed: string): string {
	return clampTextLength(typed, TILL_ITEMS_SEARCH_MAX_LENGTH);
}

/**
 * 🔴 D-W61-79 · §20.3: the items the page shows — of the filter's kind, and whose description holds the words typed
 * (trimmed), told apart neither by accents nor by case (`foldSearchText`, the one rule of the site and the application).
 */
export function tillItemsShown(
	items: readonly TillItemFacts[],
	filter: TillItemsFilter,
	typed: string
): TillItemFacts[] {
	const query = foldSearchText(typed.trim());
	return items.filter(
		(item) =>
			(filter === 'all' || tillItemKind(item.type) === filter) &&
			(!query || foldSearchText(item.description).includes(query))
	);
}

/** 🔴 D-W61-79: «Όλα» with nothing typed shows the two groups; a filter or a search one list without them. */
export function tillItemsGrouped(filter: TillItemsFilter, typed: string): boolean {
	return filter === 'all' && !typed.trim();
}

/** One group of «Όλα»: its id, its title, and its items in the server's order. */
export type TillItemsGroup = {
	id: 'services' | 'goods';
	title: string;
	items: TillItemFacts[];
};

/** 🔴 D-W61-79: «Υπηρεσίες» then «Αγαθά», each with its count beside it — a group without items is not written. */
export function tillItemsGroups(items: readonly TillItemFacts[], locale: Locale): TillItemsGroup[] {
	const services = items.filter((item) => tillItemKind(item.type) === 'service');
	const goods = items.filter((item) => tillItemKind(item.type) === 'good');
	return [
		{ id: 'services' as const, title: tillItemsFilterLabel('service', locale), items: services },
		{ id: 'goods' as const, title: tillItemsFilterLabel('good', locale), items: goods }
	].filter((group) => group.items.length > 0);
}

/**
 * 🔴 D-W61-79 (`till.js` `ieVatText`): an item's VAT — «Χωρίς ΦΠΑ (άρθρο 22)» for the article's exemption, «Χωρίς ΦΠΑ» for
 * another exemption reason (never «ΦΠΑ 0 %»), else «ΦΠΑ {ν} %», as the application.
 */
export function tillItemVatText(item: TillItemFacts, locale: Locale): string {
	const options = { locale };
	if (item.article22) return m.till_business_services_exempt({}, options);
	if (item.vatRate === 0) return m.till_items_vat_exempt({}, options);
	return m.till_items_vat({ rate: formatDecimal(item.vatRate, locale, 2, 0) }, options);
}

/**
 * 🔴 U-260.4 · D-W61-79 · D-W61-7E: the profile's word on an item tied to a service — «υπηρεσία του προφίλ» when its
 * description is the service's name (told apart neither by accents nor by case, as the application), «στο προφίλ «{υπηρεσία}»»
 * when it is another; none untied, and none at all for the till's licence alone (nothing of the profile is his).
 */
export function tillItemProfileText(
	item: TillItemFacts,
	tillOnly: boolean,
	locale: Locale
): string | null {
	const service = item.profileService;
	if (tillOnly || !service) return null;
	const options = { locale };
	return foldSearchText(item.description) === foldSearchText(service.title)
		? m.till_items_profile_same({}, options)
		: m.till_items_profile_other({ service: service.title }, options);
}

/** 🔴 D-W61-79: the line under an item — its VAT, and after it what the profile says of it. */
export function tillItemLine(item: TillItemFacts, tillOnly: boolean, locale: Locale): string {
	const profile = tillItemProfileText(item, tillOnly, locale);
	const vat = tillItemVatText(item, locale);
	return profile ? `${vat} · ${profile}` : vat;
}

/** The size of an amount of cents in the language, two decimals («60,00 €» / «€60.00») — never a sign of its own. */
function sizeText(cents: number, locale: Locale): string {
	return new Intl.NumberFormat(locale, {
		style: 'currency',
		currency: 'EUR',
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	}).format(Math.abs(cents) / 100);
}

/** The minus sign of an amount taken off (U+2212), the prototype's and the application's — never `Intl`'s hyphen. */
const MINUS = '\u2212';

/**
 * 🔴 D-W61-0A: an amount of cents in the language, always with its two decimals («60,00 €» / «€60.00»); one below 0 through
 * the till's one sign rule (`tillSignedAmountText`, D-W64-8C · Ε4), so no screen of the till writes `Intl`'s hyphen.
 */
export function tillAmountText(cents: number, locale: Locale): string {
	return cents < 0 ? tillSignedAmountText(cents, locale) : sizeText(cents, locale);
}

/**
 * 🔴 D-W64-8C · Ε4 (w64-w8b, w64-w8c: every screen of the till): THE ONE place where a negative amount is written —
 * «−60,00 €», the minus sign (U+2212) before the language's amount of its size; zero and more as they are. A credit note,
 * a net below zero: every amount the till signs goes through here.
 */
export function tillSignedAmountText(cents: number, locale: Locale): string {
	return cents < 0 ? `${MINUS}${sizeText(cents, locale)}` : sizeText(cents, locale);
}

/** 🔴 D-W61-79: an item's FINAL price, or «Τιμή στην απόδειξη» when it has none (0: asked at the receipt). */
export function tillItemPriceText(item: TillItemFacts, locale: Locale): string {
	return item.totalInCents > 0
		? tillAmountText(item.totalInCents, locale)
		: m.till_items_price_on_receipt({}, { locale });
}

/** 🔴 D-W61-79 (`till.js` `.k-rold`): the line of an archived item — «Δεν μπαίνει πια σε απόδειξη · {ΦΠΑ} · {τιμή}». */
export function tillArchivedItemLine(item: TillItemFacts, locale: Locale): string {
	return [
		m.till_items_archived_line({}, { locale }),
		tillItemVatText(item, locale),
		tillItemPriceText(item, locale)
	].join(' · ');
}

/** 🔴 D-W61-79: nothing shown — «Κανένα είδος για «{αναζήτηση}».» for words typed, else «Δεν έχετε είδη αυτού του τύπου.». */
export function tillItemsNoneText(typed: string, locale: Locale): string {
	const search = typed.trim();
	return search
		? m.till_items_none_search({ search }, { locale })
		: m.till_items_none_type({}, { locale });
}

/** 🔴 D-W61-7B: the note's sentence — «1 υπηρεσία … δεν έχει είδος», «{ν} υπηρεσίες … δεν έχουν είδος». */
export function tillItemsUnlinkedTitle(count: number, locale: Locale): string {
	return count === 1
		? m.till_items_unlinked_one({}, { locale })
		: m.till_items_unlinked_many({ count }, { locale });
}

/** 🔴 D-W61-7B (`till.js` `miss`): the note's line — the services by name, then what an item would do for them. */
export function tillItemsUnlinkedLine(
	services: readonly TillUnlinkedService[],
	locale: Locale
): string {
	const names = services.map((service) => service.title).join(' · ');
	return `${names}. ${m.till_items_unlinked_body({}, { locale })}`;
}

/**
 * 🔴 D-W61-7A · D-W61-7E: «Δεν έχετε είδη»'s line — the doctor with a profile's, or the till's licence alone's; 🔴 D-W61-8E
 * without «Έτοιμα είδη» (`seedable` false) the same words cut before what they say of the ready-made ones (no new word).
 */
export function tillItemsEmptyBody(tillOnly: boolean, locale: Locale, seedable = true): string {
	if (!seedable) {
		return tillOnly
			? m.till_items_empty_body_regime_till({}, { locale })
			: m.till_items_empty_body_regime({}, { locale });
	}
	return tillOnly
		? m.till_items_empty_body_till({}, { locale })
		: m.till_items_empty_body({}, { locale });
}

/**
 * 🔴 D-W61-8E (`w61-b8` Γύρος 3, the prototype of 106 `till.js:778-813`): under «Απαλλαγή από ΦΠΑ σε όλα» every item is born
 * 0 % with a reason and no reason is ever guessed — a doctor whose services carry VAT («Κανονικός ΦΠΑ σε όλα», or his
 * profession's) gets no «Έτοιμα είδη» (the server would make none of them). Unread, the button stays (the server decides).
 */
export function isTillItemsSeedable(defaults: TillItemDefaults | null | undefined): boolean {
	return !(defaults?.regime === 'zero' && defaults.vatRate > 0);
}

/**
 * 🔴 D-W61-7D: a refused write in the till's words (no new sentence) — too many writes in the bound's, anything else
 * (an item gone, the licence, no network) «Η αλλαγή δεν αποθηκεύτηκε…»; never the server's words.
 */
export function tillItemsFailureText(
	failure: Exclude<TillItemsFailure, 'session'>,
	locale: Locale
): string {
	return tillWriteFailureText(failure === 'rate-limited' ? 'rate-limited' : 'unknown', locale);
}
