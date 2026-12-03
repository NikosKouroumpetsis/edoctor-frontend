import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillOfficeLine, TillOfficePlace } from '$modules/till/lib/offices';

/**
 * 🔴 D-W61-39: what the screen draws for one card of «Έδρα και ιατρεία» — screen 86's own card (a module never imports
 * another: the screen composes it), with the office, its page, «Έδρα» in «Κύριο»'s place (`null` none), the till's line in
 * the week's place and the card's test id.
 */
export type TillOfficeCardSlot = {
	officeId: string;
	href: string;
	badge: string | null;
	detail: TillOfficeLine;
	testId: string;
};

/**
 * The addresses «Έδρα και ιατρεία» leads to, already resolved in the page's language by the screen (a module knows no
 * route): «Ρυθμίσεις ταμείου» («‹» of the section below 950), the section itself, one office's page, «Στοιχεία επιχείρησης»
 * (D-W61-3A), and — for the till's licence alone (D-W61-3E) — the first step of «Νέο ιατρείο» and of an office's address.
 */
export type TillOfficesLinks = {
	settings: string;
	offices: string;
	office: (officeId: string) => string;
	business: string;
	newOffice: string;
	address: (officeId: string) => string;
};

/** Where the section's reads stand: on their way, one without an answer, the list of offices, or one office's page. */
export type TillOfficesView = 'loading' | 'failed' | 'list' | 'office';

/**
 * «Έδρα και ιατρεία» (screen 100, D-W61-38 … 3F): the page's language, the office its address names (`null` the section:
 * the list, or with one office its form), the doctor's offices as the screen read them (`null` on their way), the open
 * office's own phone (the first «Προσθήκη ταμείου», D-W61-3B), the till's licence alone (D-W61-3E) and an ended licence
 * (D-W61-3F), the addresses, the card of screen 86 (a snippet of the screen's), the note of an ended licence (below 950)
 * and what a write makes old outside the module.
 */
export type TillOfficesProps = {
	locale: SupportedLocale;
	officeId: string | null;
	places: readonly TillOfficePlace[] | null;
	placesFailed: boolean;
	onRetryPlaces: () => void;
	phone: string | null;
	tillOnly: boolean;
	readOnly: boolean;
	links: TillOfficesLinks;
	card: Snippet<[TillOfficeCardSlot]>;
	note?: Snippet;
	onWrite?: () => void;
};
