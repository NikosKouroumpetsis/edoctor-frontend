import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillReportAddress } from '$modules/till/lib/reports';

/** 🔴 D-W64-5A: which page of «Διόρθωση» — 134 itself, «Άλλος πελάτης», or «Νέος πελάτης με ΑΦΜ» under it. */
export type TillFixStep = 'fix' | 'customer' | 'new';

/**
 * 🔴 D-W64-5A (screen 134): the addresses «Διόρθωση» leads to, already resolved by the screen in the page's language —
 * «Ταμείο» (96, the list's pill), a document's 131 (its «‹», the list's rows, where a correction ends) and its pages of
 * «Διόρθωση».
 */
export type TillFixLinks = {
	till: string;
	/** 🔴 D-W64-8C (w64-w8b Ε2): 137 of a period, from the list's total beside the page (from 1128). */
	reportsOf: (address: TillReportAddress) => string;
	document: (documentId: string) => string;
	fix: (documentId: string, step: TillFixStep) => string;
};

export type TillFixProps = {
	locale: SupportedLocale;
	/** The refused document (its server id, the route's closed rule). */
	documentId: string;
	step: TillFixStep;
	links: TillFixLinks;
	/** The doctor's offices (`[]` on their way): the list beside it from 1128 names them. */
	offices: readonly TillOfficePlace[];
};

/** How the page stands: its read on its way, one without an answer of the page, the refused document. */
export type TillFixView = 'loading' | 'failed' | 'ready';

/** 🔴 D-W64-51: the window open over 134 — a correction's own (U-321: its fields 28 from its buttons) or the cancel's. */
export type TillFixSheet = 'issue-date' | 'series-number' | 'counterpart' | 'cancel';
