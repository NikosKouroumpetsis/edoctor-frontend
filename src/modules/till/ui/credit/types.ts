import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillReportAddress } from '$modules/till/lib/reports';

/**
 * 🔴 D-W64-38 · D-W64-3A (screen 132): the addresses «Πιστωτικό» leads to, already resolved by the screen in the page's
 * language — «Ταμείο» (96, the list's pill), a document's 131 (its «‹», the list's rows, the credit note it issues) and 🔴
 * D-W64-47 133 of a card refund (the refund it starts, «Δείτε την επιστροφή»).
 */
export type TillCreditLinks = {
	till: string;
	/** 🔴 D-W64-8C (w64-w8b Ε2): 137 of a period, from the list's total beside the page (from 1128). */
	reportsOf: (address: TillReportAddress) => string;
	document: (documentId: string) => string;
	refund: (documentId: string, attemptId: string) => string;
};

export type TillCreditProps = {
	locale: SupportedLocale;
	/** The document the credit note cancels (its server id, the route's closed rule). */
	documentId: string;
	links: TillCreditLinks;
	/** The doctor's offices (`[]` on their way): the list beside it from 1128 names them. */
	offices: readonly TillOfficePlace[];
};

/** How the page stands: its reads on their way, one without an answer of the page, the credit note to issue. */
export type TillCreditView = 'loading' | 'failed' | 'ready';
