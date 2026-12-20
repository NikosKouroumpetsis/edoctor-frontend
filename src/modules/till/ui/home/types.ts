import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillReportAddress } from '$modules/till/lib/reports';
import type { TillSettingsSectionId } from '$modules/till/lib/settings';

/**
 * The addresses the till's home leads to, already resolved in the page's language by the screen (a module knows no route):
 * 🔴 D-W61-B7 «Συνέχεια ρύθμισης» — the first set-up (97); each row — its section of «Ρυθμίσεις ταμείου» (99, 100, 101,
 * 104), «Σειρές παραστατικών» (102) and 🔴 (D-W62-15) «Τρόποι πληρωμής» (120) with the office in their search; «Σύνδεση
 * παρόχου» of state 5 — screen 101; «Λογαριασμός γιατρού» of an ended licence — screen 94. 🔴 D-W62-ED: 107 of a receipt
 * («Νέα απόδειξη», «Συνέχεια»), 113 / 114 of a payment (its receipt and its id). Rewritten by D-W64-2E (screen 131): of
 * 6.4 a document's page (`document`, by its id) — from a row of 130 and from «Τελευταίες αποδείξεις»; 🔴 w64-w5b
 * (D-W64-5A) «Διόρθωση» of a refused one of «Θέλουν προσοχή» (`fix`, 134); 🔴 D-W64-6A · D-W64-67 (screen 135) «Όλα τα
 * «Θέλουν προσοχή»» (`attention`), a refund's 133 (`refund`) and «Συσκευές και εκτυπωτές» with an office (`devices`, 124);
 * 🔴 D-W64-86 (screen 137) «Αναφορές» — of 96 its month (`reports`), of 130's period its own (`reportsOf`).
 */
export type TillHomeLinks = {
	setup: string;
	section: (id: TillSettingsSectionId) => string;
	seriesOffice: (officeId: string) => string;
	payOffice: (officeId: string) => string;
	account: string;
	cart: (cartId: string) => string;
	run: (cartId: string, attemptId: string) => string;
	document: (documentId: string) => string;
	fix: (documentId: string) => string;
	attention: string;
	refund: (documentId: string, attemptId: string) => string;
	devices: (officeId: string | null) => string;
	reports: string;
	reportsOf: (address: TillReportAddress) => string;
};

/**
 * Screen 96 «Ταμείο» (D-W61-B5 … B9), with what the screen composes from outside the module: the doctor's offices (`null`
 * on their way; a read that failed, and how to ask again), the office this device remembers (U-251.3, `null` none) and how
 * a choice is kept (the device's memory alone, D-W61-B5: never the server), and whether the browser is offline.
 */
export type TillHomeProps = {
	locale: SupportedLocale;
	links: TillHomeLinks;
	places: readonly TillOfficePlace[] | null;
	placesFailed: boolean;
	onRetryPlaces: () => void;
	office: string | null;
	onOffice: (officeId: string) => void;
	offline: boolean;
};
