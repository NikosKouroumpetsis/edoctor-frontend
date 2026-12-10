import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillOfficePlace } from '$modules/till/lib/offices';

/**
 * The addresses «Τερματικά καρτών» leads to, already resolved in the page's language by the screen (a module knows no
 * route): «Ρυθμίσεις ταμείου» («‹» below 950), the section with one office named in its search (102's way: the office stays
 * through a reload and «πίσω»), «Έδρα και ιατρεία» (screen 100, the button of 102's note for an office without a till) and
 * «Τρόποι πληρωμής» with the same office (screen 120, the page's last link). 🔴 D-W62-38 (screen 122): «Νέο τερματικό
 * WebECR» for the office, and one WebECR terminal's page (with the office it was opened from).
 */
export type TillTerminalsLinks = {
	settings: string;
	office: (officeId: string) => string;
	offices: string;
	pay: (officeId: string) => string;
	newWebEcr: (officeId: string) => string;
	webEcr: (terminalId: string, officeId: string) => string;
};

/**
 * Where the page stands for the office it shows: its reads on their way, one without an answer, an office without a till
 * (102's note, D-W62-1G), or its devices and terminals.
 */
export type TillTerminalsView = 'loading' | 'failed' | 'no-till' | 'ready';

/**
 * The window over the page, one at a time (`sale.js` `TMV.sheet`): a device's facts, the question before its card goes
 * (U-255), the IRIS's choice, the Worldline account; `null` none.
 */
export type TillTerminalsSheet =
	| { kind: 'device'; stationId: string }
	| { kind: 'remove'; stationId: string }
	| { kind: 'iris' }
	| { kind: 'worldline' }
	| null;

/**
 * «Τερματικά καρτών» (screen 121, U-291; D-W62-28, 2C, 2D, 2E): the page's language, the office its address names (`null`
 * none: 102's first), the doctor's offices as the screen read them (`null` on their way; a read that failed, and how to ask
 * again), an ended licence (D-W62-01: everything shown, nothing changed), the addresses, the note of an ended licence (below
 * 950) and what a write makes old outside the module.
 */
export type TillTerminalsProps = {
	locale: SupportedLocale;
	officeId: string | null;
	places: readonly TillOfficePlace[] | null;
	placesFailed: boolean;
	onRetryPlaces: () => void;
	readOnly: boolean;
	links: TillTerminalsLinks;
	note?: Snippet;
	onWrite?: () => void;
};
