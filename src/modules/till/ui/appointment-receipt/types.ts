import type { AppointmentReceipt } from '$shared/lib/appointment-receipt';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';

/**
 * 🔴 D-W62-G7 (screen 117): ONE appointment as its «Απόδειξη» needs it — what the doctor's page hands to its screen (a module
 * never imports another, D-W61-03): its id and office, the receipt read beside it (none, open, issued), the titles of its
 * active services and its final price in cents (`null`: not read there), and how its page reads it again.
 */
export type TillAppointmentReceiptFacts = {
	id: string;
	officeId: string | null;
	receipt: AppointmentReceipt;
	services: readonly string[];
	totalInCents: number | null;
	reread: () => void;
};

/** Where «Απόδειξη» leads, in the page's language and resolved by the screen: 107 of a receipt, 115 of a document. */
export type TillAppointmentReceiptLinks = {
	cart: (cartId: string) => string;
	done: (documentId: string) => string;
};

/**
 * 🔴 D-W62-G7: the receipt of an appointment on the appointment's page (`detail`, screen 68: a box with its words and its
 * press) or on a card of «Σήμερα» (`row`, screen 66: one press, or the number in its place).
 */
export type TillAppointmentReceiptProps = {
	locale: SupportedLocale;
	appointment: TillAppointmentReceiptFacts;
	links: TillAppointmentReceiptLinks;
	place: 'detail' | 'row';
};
