import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillReportAddress } from '$modules/till/lib/reports';
import type { TillDocumentLinks } from '$modules/till/ui/done';

/**
 * 🔴 D-W64-2E · D-W64-2H (screen 131): the addresses the document's page leads to, already resolved by the screen in the
 * page's language — «Ταμείο» (96: its «‹» and its pill), 107 of a new receipt (115's shared piece asks for it), and the
 * page's own links (113, another document, the business; the patient and the appointment only with the marketplace).
 */
export type TillDocumentPageLinks = TillDocumentLinks & {
	till: string;
	cart: (cartId: string) => string;
	/** 🔴 D-W64-8C (w64-w8b Ε2): 137 of a period, from the list's total beside the document (from 1128). */
	reportsOf: (address: TillReportAddress) => string;
};

export type TillDocumentProps = {
	locale: SupportedLocale;
	documentId: string;
	links: TillDocumentPageLinks;
	/** The doctor's offices (`[]` on their way): «Εκδόθηκε» names the office, the list its offices. */
	offices: readonly TillOfficePlace[];
};
