import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillAttention } from '$modules/till/api/documents';
import type { TillOfficePlace } from '$modules/till/lib/offices';

/**
 * The addresses «Θέλουν προσοχή» leads to, already resolved in the page's language by the screen (a module knows no route):
 * 96 (`till`, the way back of 135 opened directly), 135 itself (`attention`), «Σύνδεση με τον πάροχο» (101), «Συσκευές και
 * εκτυπωτές» (124, with the office of the row in its search), a document's page (131), its «Διόρθωση» (134), a sale's
 * payment (113 / 114) and a refund (133).
 */
export type TillAttentionLinks = {
	till: string;
	attention: string;
	provider: string;
	devices: (officeId: string | null) => string;
	document: (documentId: string) => string;
	fix: (documentId: string) => string;
	run: (cartId: string, attemptId: string) => string;
	refund: (documentId: string, attemptId: string) => string;
};

/**
 * Wave 6.4 · screen 135 «Θέλουν προσοχή» (D-W64-6A, `/doctor/till-attention`), with what the screen composes from outside
 * the module: the doctor's offices (`null` on their way: then the documents say whether there is more than one).
 */
export type TillAttentionProps = {
	locale: SupportedLocale;
	links: TillAttentionLinks;
	places: readonly TillOfficePlace[] | null;
};

/**
 * 🔴 D-W64-68 (screen 96): the section «Θέλουν προσοχή» of the till's home — the list 96 read (`null` none yet), whether
 * the licence ended, more than one office with a till, the server's «now» and the addresses (96 itself is none of them).
 */
export type TillAttentionSectionProps = {
	locale: SupportedLocale;
	links: Omit<TillAttentionLinks, 'till'>;
	attention: TillAttention | null;
	readOnly: boolean;
	many: boolean;
	now: number;
};
