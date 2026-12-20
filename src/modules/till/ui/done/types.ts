import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillDocumentPatient } from '$modules/till/api/issued';
import type { TillDocumentFixed } from '$modules/till/lib/document';
import type { TillOfficePlace } from '$modules/till/lib/offices';

/**
 * The addresses screen 115 leaves for, in the page's language: «Ταμείο» (96) and 107 of a new receipt by its id
 * (D-W62-EA).
 */
export type TillSaleDoneLinks = {
	till: string;
	cart: (cartId: string) => string;
	/** 🔴 w64-w5b (D-W64-5A): 134 «Διόρθωση» of a refused receipt (none: no «Διόρθωση» drawn). */
	fix?: (documentId: string) => string;
};

/**
 * 🔴 D-W64-2G: the two moments of ONE page — «μόλις εκδόθηκε» (115: «Νέα απόδειξη», «Πίσω στο ταμείο») and «αργότερα» (131:
 * «‹», the actions the server offers).
 */
export type TillSaleDoneMode = 'issued' | 'later';

/**
 * 🔴 D-W64-2H (screen 131): where its links lead, already resolved by the screen — the payment that runs (113), another
 * document (131), the business (119); the patient's card (73) and the appointment (68) only with the marketplace (`null`
 * for the till's licence alone, D-W64-K1).
 */
export type TillDocumentLinks = {
	document: (documentId: string) => string;
	/** 🔴 D-W64-38: 132 «Πιστωτικό» of a document. */
	credit: (documentId: string) => string;
	payment: (cartId: string, attemptId: string) => string;
	/** 🔴 D-W64-4F: 133 «Επιστροφή σε εξέλιξη» of a credit note's card refund (by the original and the payment). */
	refund: (documentId: string, attemptId: string) => string;
	/** 🔴 D-W64-5A: 134 «Διόρθωση» of a refused document. */
	fix: (documentId: string) => string;
	customer: (traderId: string) => string;
	patient: ((patient: TillDocumentPatient) => string) | null;
	appointment: ((appointmentId: string) => string) | null;
};

/**
 * 🔴 D-W64-2E: 131's «‹» below 1128 — to the list (130); its address for a new tab, its press for the way back.
 */
export type TillDocumentBack = { href: string; onPress: (event: MouseEvent) => void };

export type TillSaleDoneProps = {
	locale: SupportedLocale;
	documentId: string;
	links: TillSaleDoneLinks;
	/** 🔴 D-W64-2G: 115 by default; 131 «αργότερα». */
	mode?: TillSaleDoneMode;
	/** 🔴 D-W64-2H (131): its links. */
	documentLinks?: TillDocumentLinks;
	/** 🔴 D-W64-2L (131): the doctor's offices — «Εκδόθηκε» names the office. */
	offices?: readonly TillOfficePlace[];
	/** 🔴 D-W64-2E (131): «‹» below 1128 (none beside the list). */
	back?: TillDocumentBack | null;
	/** 🔴 D-W64-2E (131): a document not the doctor's — the page's own way back. */
	onGone?: () => void;
	/** 🔴 D-W64-34 (131): a credit note 132 just issued in cash — its green «Εκδόθηκε» (the navigation's memory). */
	creditIssued?: boolean;
	/** 🔴 D-W64-38 (131): «Έκδοση πιστωτικού» pressed — 132 one step on (its link is the screen's address). */
	onOpenCredit?: (event: MouseEvent) => void;
	/** 🔴 D-W64-54 (131): the correction 134 just sent — its green «Διορθώθηκε» (the navigation's memory). */
	fixed?: TillDocumentFixed | null;
	/** 🔴 D-W64-5A (131): «Διόρθωση» pressed — 134 one step on (its link is the screen's address). */
	onOpenFix?: (event: MouseEvent) => void;
};

/** How the page stands: its read on its way, one without an answer of the page, the receipt. */
export type TillSaleDoneView = 'loading' | 'failed' | 'ready';
