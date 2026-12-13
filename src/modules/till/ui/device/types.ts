import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillOfficePlace } from '$modules/till/lib/offices';

/**
 * The addresses «Η συσκευή» leads to, already resolved in the page's language by the screen (a module knows no route):
 * 124 with one office in its search («‹», and where a removed or moved-away device leaves for), one device's page with its
 * office (after a move: the same device in its new office), and 114 of the card payment that holds a device («Η πληρωμή
 * που περιμένει», its receipt's id and its own).
 */
export type TillDeviceLinks = {
	office: (officeId: string) => string;
	device: (stationId: string, officeId: string) => string;
	saleRun: (cartId: string, attemptId: string) => string;
};

/** Where the page stands: its reads on their way, one without an answer, or the device. */
export type TillDeviceView = 'loading' | 'failed' | 'ready';

/**
 * The window over the page: the name's, the office's, the removal's, «Δεν αλλάζει ιατρείο ακόμη» (a move refused while a
 * card payment on it waits); `null` none.
 */
export type TillDeviceSheet = 'name' | 'office' | 'remove' | 'moveblock' | null;

/**
 * «Η συσκευή» (screen 125, U-301; D-W63-0A, 20 … 27): the page's language, the device its address names (a station's server
 * id) and the office its search names (`null` none: this browser's till office, else 102's first — 124's), the doctor's
 * offices as the screen read them (`null` on their way; a read that failed, and how to ask again), an ended licence
 * (D-W63-26: everything read, nothing changed), the addresses, the note of an ended licence (below 950) and what a write
 * makes old outside the module.
 */
export type TillDeviceProps = {
	locale: SupportedLocale;
	stationId: string;
	officeId: string | null;
	places: readonly TillOfficePlace[] | null;
	placesFailed: boolean;
	onRetryPlaces: () => void;
	readOnly: boolean;
	links: TillDeviceLinks;
	note?: Snippet;
	onWrite?: () => void;
};
