import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillOfficePlace } from '$modules/till/lib/offices';

/**
 * The addresses «Συσκευές και εκτυπωτές» leads to, already resolved in the page's language by the screen (a module knows no
 * route): «Ρυθμίσεις ταμείου» («‹» below 950), the section with one office named in its search (102's way: the office stays
 * through a reload and «πίσω»), «Έδρα και ιατρεία» (screen 100, the button of 102's note for an office without a till) and
 * 🔴 D-W63-25 one registered device's page (screen 125) with the office shown.
 */
export type TillDevicesLinks = {
	settings: string;
	office: (officeId: string) => string;
	offices: string;
	device: (stationId: string, officeId: string) => string;
};

/**
 * Where the page stands for the office it shows: its reads on their way, one without an answer, an office without a till
 * (102's note, 121's way), or its devices.
 */
export type TillDevicesView = 'loading' | 'failed' | 'no-till' | 'ready';

/**
 * «Συσκευές και εκτυπωτές» (screen 124, U-300; D-W63-11 … 15): the page's language, the office its address names (`null`
 * none: this browser's till office, else 102's first), the doctor's offices as the screen read them (`null` on their way; a
 * read that failed, and how to ask again), an ended licence (D-W63-15: everything shown — the page changes nothing anyway),
 * the addresses and the note of an ended licence (below 950).
 */
export type TillDevicesProps = {
	locale: SupportedLocale;
	officeId: string | null;
	places: readonly TillOfficePlace[] | null;
	placesFailed: boolean;
	onRetryPlaces: () => void;
	readOnly: boolean;
	links: TillDevicesLinks;
	note?: Snippet;
};
