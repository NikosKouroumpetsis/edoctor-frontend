import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillSettingsSectionId } from '$modules/till/lib/settings';

/**
 * The addresses the till's home leads to, already resolved in the page's language by the screen (a module knows no route):
 * 🔴 D-W61-B7 «Συνέχεια ρύθμισης» — the first set-up (97); each row — its section of «Ρυθμίσεις ταμείου» (99, 100, 101,
 * 104), «Σειρές παραστατικών» (102) and 🔴 (D-W62-15) «Τρόποι πληρωμής» (120) with the office in their search; «Σύνδεση
 * παρόχου» of state 5 — screen 101; «Λογαριασμός γιατρού» of an ended licence — screen 94. 🔴 D-W62-ED: 107 of a receipt
 * («Νέα απόδειξη», «Συνέχεια»), 113 / 114 of a payment (its receipt and its id). 🔴 D-W61-B9: nothing of 6.4.
 */
export type TillHomeLinks = {
	setup: string;
	section: (id: TillSettingsSectionId) => string;
	seriesOffice: (officeId: string) => string;
	payOffice: (officeId: string) => string;
	account: string;
	cart: (cartId: string) => string;
	run: (cartId: string, attemptId: string) => string;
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
