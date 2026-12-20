import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillReportAddress } from '$modules/till/lib/reports';

/**
 * 🔴 D-W64-4C (screen 133): the addresses «Επιστροφή σε εξέλιξη» leads to, already resolved by the screen in the page's
 * language — «Ταμείο» (96, the list's pill), a document's 131 («Πίσω στην απόδειξη», the credit note once paid back, the
 * list's rows), its 132 (after «Ακύρωση», «Δοκιμάστε ξανά» missing anything) and 133 of a refund (a new one, its own
 * address with its original).
 */
export type TillRefundLinks = {
	till: string;
	/** 🔴 D-W64-8C (w64-w8b Ε2): 137 of a period, from the list's total beside the page (from 1128). */
	reportsOf: (address: TillReportAddress) => string;
	document: (documentId: string) => string;
	credit: (documentId: string) => string;
	refund: (documentId: string, attemptId: string) => string;
};

export type TillRefundProps = {
	locale: SupportedLocale;
	/** The original the refund cancels (its server id, the route's closed rule). */
	documentId: string;
	/** The card refund's payment (its server id, the route's closed rule). */
	attemptId: string;
	links: TillRefundLinks;
	/** The doctor's offices (`[]` on their way): the list beside it from 1128 names them. */
	offices: readonly TillOfficePlace[];
};

/** How the page stands: its read on its way, one without an answer of the page, the refund. */
export type TillRefundView = 'loading' | 'failed' | 'ready';
