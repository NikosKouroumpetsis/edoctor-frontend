import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillNewReceipt } from './hooks';

/**
 * Where «Νέα απόδειξη» leaves for, in the page's language: 107 of a receipt by its id, and «Ταμείο» (96) when the office is
 * not there for the doctor any more — `null` on 96 itself (it reads its day again instead).
 */
export type TillNewReceiptLinks = {
	cart: (cartId: string) => string;
	till: string | null;
};

/** The question «Υπάρχει ανοιχτή απόδειξη» of a page that owns «Νέα απόδειξη» (96, 115). */
export type TillNewReceiptAskProps = {
	receipt: TillNewReceipt;
	locale: SupportedLocale;
};
