import type { SupportedLocale } from '$shared/preferences/i18n/locales';

/**
 * The addresses screen 115 leaves for, in the page's language: «Ταμείο» (96) and 107 of a new receipt by its id
 * (D-W62-EA).
 */
export type TillSaleDoneLinks = {
	till: string;
	cart: (cartId: string) => string;
};

export type TillSaleDoneProps = {
	locale: SupportedLocale;
	documentId: string;
	links: TillSaleDoneLinks;
};

/** How the page stands: its read on its way, one without an answer of the page, the receipt. */
export type TillSaleDoneView = 'loading' | 'failed' | 'ready';
