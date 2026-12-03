import { m } from '$paraglide/messages.js';
import { formatDecimal } from '$shared/lib/format';
import { foldSearchText } from '$shared/lib/text';
import type { TillFromServicesFailure } from '$modules/till/api/failure';
import type {
	TillItemDefaults,
	TillItemFacts,
	TillItemsFromServicesInput,
	TillItemReference,
	TillProfileServiceChoice
} from '$modules/till/api/items';
import { TILL_FROM_SERVICES_MAX_ROWS } from '$modules/till/config';
import { tillWriteFailureText } from '$modules/till/lib/business';
import { tillItemFieldAmount, tillItemPriceCents } from '$modules/till/lib/item-form';
import { tillAmountText, tillItemPriceText } from '$modules/till/lib/items';

/*
 * Wave 6.1 · screen 106 «Από τις υπηρεσίες μου» (U-245.4, U-253, U-260, U-262; D-W61-93 … 95; `review/wave6/till.js` `msOpen`,
 * `msBorn`, `msVat`, `msDup`, `msErr`, `msRow`, `msBody`, `msSave`): the page's rules — pure, no runes. Which services
 * have an item, the VAT an item is born with and the scheme are the server's (D-W61-90); here only what the page holds
 * and what «Δημιουργία {ν} ειδών» sends.
 */

type Locale = 'el' | 'en';

/**
 * 🔴 D-W61-94: one service of «Υπηρεσίες χωρίς είδος» as the page holds it — its id, its name and price on the profile
 * (U-260: they only propose), the text of the receipt and the final price as typed (`''` «Τιμή στην απόδειξη»), whether
 * it is chosen and whether its two fields are open.
 */
export type TillFromServicesRow = {
	serviceId: string;
	title: string;
	profileCents: number;
	description: string;
	price: string;
	chosen: boolean;
	open: boolean;
};

/** 🔴 D-W61-94: where the page stands — no service in the profile, every one with an item, or some without one. */
export type TillFromServicesState = 'none' | 'done' | 'open';

/** 🔴 D-W61-94 (`till.js` `msBody`): no service at all, none without an item, or the rows to choose. */
export function tillFromServicesState(
	services: readonly TillProfileServiceChoice[]
): TillFromServicesState {
	if (services.length === 0) return 'none';
	return services.some((service) => service.item === null) ? 'open' : 'done';
}

/**
 * 🔴 D-W61-94 · U-260.2 (`till.js` `msOpen`): the services of the profile without an ACTIVE item, the profile's order, every
 * one chosen and closed — the text of the receipt its name, the price its price on the profile (0: empty, «Τιμή στην
 * απόδειξη»), with its two decimals as «Το είδος» holds one.
 */
export function tillFromServicesRows(
	services: readonly TillProfileServiceChoice[],
	locale: Locale
): TillFromServicesRow[] {
	return services
		.filter((service) => service.item === null)
		.slice(0, TILL_FROM_SERVICES_MAX_ROWS)
		.map((service) => ({
			serviceId: service.id,
			title: service.title,
			profileCents: service.priceInCents,
			description: service.title,
			price: service.priceInCents > 0 ? tillItemFieldAmount(service.priceInCents, locale) : '',
			chosen: true,
			open: false
		}));
}

/** 🔴 D-W61-94: «Δημιουργία {ν} ειδών» counts the chosen ones only. */
export function tillFromServicesCount(rows: readonly TillFromServicesRow[]): number {
	return rows.filter((row) => row.chosen).length;
}

/** 🔴 D-W61-94 (`till.js` `msRow`): the row's words — the text of the receipt as typed, or the service's name while empty. */
export function tillFromServicesLabel(row: TillFromServicesRow): string {
	return row.description.trim() || row.title;
}

/**
 * 🔴 D-W61-94 · U-260 (`till.js` `msRow` `note`): the line under a row — «Όπως στο προφίλ» while the text is the service's
 * name as written, else «Στο προφίλ «{υπηρεσία}»»; and « · εκεί {ποσό}» when the price typed is another than the profile's.
 */
export function tillFromServicesNote(row: TillFromServicesRow, locale: Locale): string {
	const options = { locale };
	const same = row.description.trim() === row.title.trim();
	const words = same
		? m.till_from_services_as_profile({}, options)
		: m.till_from_services_in_profile({ service: row.title }, options);
	const cents = tillItemPriceCents(row.price);
	return cents !== null && cents !== row.profileCents
		? `${words} · ${m.till_from_services_there({ amount: tillAmountText(row.profileCents, locale) }, options)}`
		: words;
}

/**
 * 🔴 D-W61-94 (`till.js` `msRow` `.k-iamt`): the price at a row's end — its final amount, «Τιμή στην απόδειξη» when
 * empty, nothing while what is typed is no amount.
 */
export function tillFromServicesPrice(
	row: TillFromServicesRow,
	locale: Locale
): { text: string; priced: boolean } | null {
	const cents = tillItemPriceCents(row.price);
	if (cents === null) return null;
	return cents > 0
		? { text: tillAmountText(cents, locale), priced: true }
		: { text: m.till_items_price_on_receipt({}, { locale }), priced: false };
}

/**
 * 🔴 D-W61-94 (`till.js` `msDup`): another active item, or another CHOSEN row, already says this text — told apart neither
 * by accents nor by case; a warning, never a stop.
 */
export function isTillFromServicesDuplicate(
	row: TillFromServicesRow,
	rows: readonly TillFromServicesRow[],
	items: readonly TillItemFacts[]
): boolean {
	const typed = foldSearchText(row.description.trim());
	if (typed === '') return false;
	return (
		items.some((item) => foldSearchText(item.description) === typed) ||
		rows.some(
			(other) =>
				other.serviceId !== row.serviceId &&
				other.chosen &&
				foldSearchText(other.description.trim()) === typed
		)
	);
}

/** What is wrong with a chosen row, each under its field (D-W61-95, `till.js` `msErr`). */
export type TillFromServicesRowProblems = { description: boolean; price: boolean };

/** 🔴 D-W61-95 (`till.js` `msErr`): once «Δημιουργία» was tried — a chosen row without text, or with a price that is no amount. */
export function tillFromServicesRowProblems(
	row: TillFromServicesRow,
	tried: boolean
): TillFromServicesRowProblems {
	if (!tried || !row.chosen) return { description: false, price: false };
	return {
		description: row.description.trim() === '',
		price: tillItemPriceCents(row.price) === null
	};
}

/**
 * 🔴 U-253 · D-W61-94 (`till.js` `needCause`): under «Απαλλαγή από ΦΠΑ σε όλα» with services that carry VAT (a profession the
 * law does not exempt, or the doctor's own «Κανονικός ΦΠΑ σε όλα») ONE reason for every item made now — never guessed.
 */
export function isTillFromServicesCauseAsked(defaults: TillItemDefaults): boolean {
	return defaults.regime === 'zero' && defaults.vatRate > 0;
}

/** 🔴 D-W61-95 (`till.js` `msSave`): the reason is asked and none is chosen — once «Δημιουργία» was tried. */
export function isTillFromServicesCauseMissing(
	defaults: TillItemDefaults,
	cause: number | null,
	tried: boolean
): boolean {
	return tried && isTillFromServicesCauseAsked(defaults) && cause === null;
}

/** 🔴 D-W61-95: any chosen row has a problem, or the reason is missing — nothing is sent. */
export function hasTillFromServicesProblems(
	rows: readonly TillFromServicesRow[],
	defaults: TillItemDefaults,
	cause: number | null
): boolean {
	return (
		isTillFromServicesCauseMissing(defaults, cause, true) ||
		rows.some((row) => {
			const problems = tillFromServicesRowProblems(row, true);
			return problems.description || problems.price;
		})
	);
}

/**
 * 🔴 D-W61-90 · D-W61-95 (`till.js` `msSave`): «Δημιουργία {ν} ειδών» — every chosen row in the page's order with its text
 * (trimmed) and its final price in cents (empty 0), and the reason only where it is asked; `null` with none chosen or
 * while a problem stands (nothing reaches the server).
 */
export function tillFromServicesInput(
	rows: readonly TillFromServicesRow[],
	defaults: TillItemDefaults,
	cause: number | null
): TillItemsFromServicesInput | null {
	const asked = isTillFromServicesCauseAsked(defaults);
	if (asked && cause === null) return null;
	const chosen = rows.filter((row) => row.chosen);
	if (chosen.length === 0) return null;
	const made: TillItemsFromServicesInput['rows'] = [];
	for (const row of chosen) {
		const description = row.description.trim();
		const totalInCents = tillItemPriceCents(row.price);
		if (description === '' || totalInCents === null) return null;
		made.push({ doctorServiceId: row.serviceId, description, totalInCents });
	}
	return { rows: made, vatExemption: asked ? cause : null };
}

/**
 * 🔴 U-253 · D-W61-94 (`till.js` `msVat`, `msBody`): the ONE VAT of every item made now, the server's — under «Απαλλαγή από
 * ΦΠΑ σε όλα» «Χωρίς ΦΠΑ, με το ειδικό καθεστώς σας.»; a profession with VAT «ΦΠΑ {ν} %…» (under «Μειωμένοι συντελεστές»
 * with what the receipts carry); else «Χωρίς ΦΠΑ (άρθρο 22)…» — each but the scheme's saying it changes inside each item.
 */
export function tillFromServicesVatText(
	defaults: TillItemDefaults,
	reference: TillItemReference | null,
	locale: Locale
): string {
	const options = { locale };
	if (defaults.regime === 'zero') return m.till_from_services_vat_zero({}, options);
	if (defaults.vatRate === 0) return m.till_from_services_vat_exempt({}, options);
	const rate = formatDecimal(defaults.vatRate, locale, 2, 0);
	const reduced = reference?.reducedRates[defaults.vatRate];
	return defaults.regime === 'reduced' && reduced !== undefined
		? m.till_from_services_vat_reduced(
				{ rate, reduced: formatDecimal(reduced, locale, 2, 0) },
				options
			)
		: m.till_from_services_vat_rate({ rate }, options);
}

/** 🔴 D-W61-94 (`till.js` `msBody` `.a-sbar`): «Δημιουργία 1 είδους», «Δημιουργία {ν} ειδών», with none «Δημιουργία ειδών». */
export function tillFromServicesCreateLabel(count: number, locale: Locale): string {
	const options = { locale };
	if (count === 1) return m.till_from_services_create_one({}, options);
	return count > 1
		? m.till_from_services_create_many({ count }, options)
		: m.till_from_services_create({}, options);
}

/** 🔴 D-W61-94 (`till.js` `msSave`): the toast — «Δημιουργήθηκε 1 είδος», «Δημιουργήθηκαν {ν} είδη». */
export function tillFromServicesCreatedText(count: number, locale: Locale): string {
	return count === 1
		? m.till_from_services_created_one({}, { locale })
		: m.till_from_services_created_many({ count }, { locale });
}

/** 🔴 D-W61-94: one service of «Έχουν ήδη είδος» — its name, what its item says, its item's price, the item's page. */
export type TillFromServicesTiedRow = {
	serviceId: string;
	title: string;
	itemId: string;
	line: string;
	price: string | null;
	priced: boolean;
};

/**
 * 🔴 D-W61-94 · U-260.4 (`till.js` `haveList`): the services of the profile that have an ACTIVE item, the profile's order —
 * each its name, «Είδος με την ίδια περιγραφή» when its item says the same (told apart neither by accents nor by case, as
 * the 104's «υπηρεσία του προφίλ»), else «Είδος «{είδος}»», and the item's final price (none while the list is unread).
 */
export function tillFromServicesTiedRows(
	services: readonly TillProfileServiceChoice[],
	items: readonly TillItemFacts[],
	locale: Locale
): TillFromServicesTiedRow[] {
	const options = { locale };
	return services.flatMap((service) => {
		const item = service.item;
		if (!item) return [];
		const listed = items.find((entry) => entry.id === item.id);
		return [
			{
				serviceId: service.id,
				title: service.title,
				itemId: item.id,
				line:
					foldSearchText(item.description) === foldSearchText(service.title)
						? m.till_from_services_have_same({}, options)
						: m.till_from_services_have_item({ item: item.description }, options),
				price: listed ? tillItemPriceText(listed, locale) : null,
				priced: (listed?.totalInCents ?? 0) > 0
			}
		];
	});
}

/**
 * 🔴 D-W61-95: a refused «Δημιουργία» in the till's words — «Απαλλαγή από ΦΠΑ σε όλα»'s sentence of «Το είδος» for the
 * scheme, too many writes in the bound's, anything else (something changed meanwhile, the licence, no network) «Η αλλαγή
 * δεν αποθηκεύτηκε…»; never the server's words.
 */
export function tillFromServicesFailureText(
	failure: Exclude<TillFromServicesFailure, 'session'>,
	locale: Locale
): string {
	if (failure === 'vat-regime') return m.till_item_regime_zero({}, { locale });
	return tillWriteFailureText(failure === 'rate-limited' ? 'rate-limited' : 'unknown', locale);
}
