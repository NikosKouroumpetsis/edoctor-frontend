import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillDocumentsPerson } from '$modules/till/api/documents';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillDocumentPageLinks } from '$modules/till/ui/document';

/**
 * 🔴 D-W64-A6 · D-W64-A7 · D-W64-A8 (screen 139): where the documents of ONE person lead, already resolved by the screen
 * in the page's language (a module knows no route) — the list for one (`…/for/<kind>/<id>`) and one of its documents
 * there (`…/<id>/<documentId>`: from 1128 beside the list, below it alone with «‹»).
 */
export type TillPersonLinks = {
	list: string;
	document: (documentId: string) => string;
};

/**
 * 🔴 D-W64-A6 (screen 139): 73's «Αποδείξεις» — the page's language, the patient by the key of the card, where it leads.
 */
export type TillPersonReceiptsProps = {
	locale: SupportedLocale;
	person: TillDocumentsPerson;
	links: TillPersonLinks;
};

/**
 * 🔴 D-W64-A8 (screen 139): the list of 130 for ONE person — the person by its ids alone, its NAME from its card's read
 * (73's or 119's, composed by the screen; `null` while it is on its way — never from the address), the document the
 * address opens (`null` none: from 1128 the first beside the list), the card it goes back to («‹» «Πίσω στην καρτέλα»), the
 * list's own addresses, 131's addresses and the doctor's offices.
 */
export type TillPersonProps = {
	locale: SupportedLocale;
	person: TillDocumentsPerson;
	name: string | null;
	documentId: string | null;
	card: string;
	links: TillPersonLinks;
	documentLinks: TillDocumentPageLinks;
	offices: readonly TillOfficePlace[];
};

/** What the list for one draws: its wait, a read that failed, nothing yet, its days. */
export type TillPersonView = 'loading' | 'failed' | 'empty' | 'list';
