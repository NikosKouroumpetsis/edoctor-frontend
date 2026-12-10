import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillItemDetailFacts } from '$modules/till/api/items';

/**
 * Where «Είδη και τιμές» stands: its read on its way, one without an answer, no item yet (D-W61-7A), or the items
 * (D-W61-79).
 */
export type TillItemsView = 'loading' | 'failed' | 'empty' | 'list';

/**
 * 🔴 D-W61-87: the page under «Είδη και τιμές» the address names — «Νέο είδος», or one item (screen 105), or 🔴 (D-W61-93)
 * «Από τις υπηρεσίες μου» (screen 106); `null` the section itself (screen 104).
 */
export type TillItemsPage =
	| { kind: 'new' }
	| { kind: 'item'; itemId: string }
	| { kind: 'from-services' };

/**
 * The addresses «Είδη και τιμές» leads to, already resolved in the page's language by the screen (a module knows no
 * route): «Ρυθμίσεις ταμείου» (the section's «‹» below 950), the section itself (the item's «‹», where a write goes back),
 * 🔴 D-W61-88 «Νέο είδος» and the page of one item; 🔴 D-W61-93 «Από τις υπηρεσίες μου» and «Υπηρεσίες και τιμές» of the
 * profile (screen 83, the doctor's).
 */
export type TillItemsLinks = {
	settings: string;
	list: string;
	newItem: string;
	item: (itemId: string) => string;
	fromServices: string;
	profileServices: string;
};

/**
 * «Είδη και τιμές» (screen 104, D-W61-77 … 7E), the page of an item under it (screen 105, D-W61-87 … 8C) and «Από τις
 * υπηρεσίες μου» (screen 106, D-W61-93 … 95): the page's
 * language, the page the address names (`null` the section), an ended licence (D-W61-7C / 8B), the till's licence alone
 * (D-W61-7E / 8C: nothing of the profile), the addresses, the note of an ended licence (below 950) and what a write makes
 * old outside the module. The items are the doctor's, not an office's: nothing of the offices is asked.
 */
export type TillItemsProps = {
	locale: SupportedLocale;
	page?: TillItemsPage | null;
	readOnly: boolean;
	tillOnly: boolean;
	links: TillItemsLinks;
	note?: Snippet;
	onWrite?: () => void;
};

export type TillItemFormEmbed = {
	backHref: string;
	onLeave: () => void;
	onCreated: (item: TillItemDetailFacts) => void;
};
