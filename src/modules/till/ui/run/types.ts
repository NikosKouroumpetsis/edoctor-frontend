import type { SupportedLocale } from '$shared/preferences/i18n/locales';

/**
 * The addresses screens 113 / 114 leave for, in the page's language: «Ταμείο», the receipt (107) and its «Πληρωμή» (112);
 * 🔴 D-W62-D4 · D6 a new payment of the same receipt (113 at its id), the earlier payment that holds the terminal (its
 * receipt and its id, with this receipt as `?from`), and `fromPay` — 112 of the receipt of `?from`, when the page is that
 * earlier payment; 🔴 D-W62-EC 115 «Εκδόθηκε» of the issued document.
 */
export type TillSaleRunLinks = {
	till: string;
	cart: string;
	pay: string;
	run: (attemptId: string) => string;
	done: (documentId: string) => string;
	held: (cartId: string, attemptId: string) => string;
	fromPay: string | null;
};

export type TillSaleRunProps = {
	locale: SupportedLocale;
	cartId: string;
	attemptId: string;
	/** 🔴 D-W62-D4: the receipt that waits open while this earlier payment holds the terminal (`?from`, a uuid). */
	from?: string | null;
	links: TillSaleRunLinks;
};
