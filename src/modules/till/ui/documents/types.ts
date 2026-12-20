import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillReportAddress } from '$modules/till/lib/reports';

/**
 * Screen 130 «Παραστατικά» (D-W64-11 … 1D), the second pill of 96: the page's language and the doctor's offices as the
 * screen composes them (`[]` on their way: no office's name on a row, no «Ιατρείο» among the filters until they come).
 * 🔴 D-W64-2E (screen 131): the page of a document by its id (the screen's address), the one open beside the list (from
 * 1128) and whether a row opens in place of the open one (the list beside a document) or one step on (96's pill).
 * 🔴 D-W64-86 (screen 137): the address of «Αναφορές» of a period and how it opens (96's pill: one step on, the list kept);
 * none beside a document.
 */
export type TillDocumentsProps = {
	locale: SupportedLocale;
	offices: readonly TillOfficePlace[];
	documentHref: (documentId: string) => string;
	selected?: string | null;
	inPlace?: boolean;
	reportsHref?: (address: TillReportAddress) => string;
	onReports?: (href: string) => void;
};

/**
 * What the list draws: its wait, a read that failed, no document at all yet, nothing for the words or filters, its days.
 */
export type TillDocumentsView = 'loading' | 'failed' | 'empty' | 'none' | 'list';
