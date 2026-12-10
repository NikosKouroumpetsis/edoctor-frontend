import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillOfficePlace } from '$modules/till/lib/offices';

/**
 * The addresses «Τρόποι πληρωμής» leads to, already resolved in the page's language by the screen (a module knows no
 * route): «Ρυθμίσεις ταμείου» («‹» below 950), the section with one office named in its search (D-W62-14, 102's way: the
 * office stays through a reload and «πίσω») and 🔴 D-W62-1G «Έδρα και ιατρεία» (screen 100, the button of 102's note), 🔴
 * D-W62-2D «Τερματικά καρτών» with the same office (screen 121: the link under a card / IRIS without a terminal, the
 * button of the note «κανένας τρόπος»).
 */
export type TillPayMethodsLinks = {
	settings: string;
	office: (officeId: string) => string;
	offices: string;
	terminals: (officeId: string) => string;
};

/**
 * Where the page stands for the office it shows: its reads on their way, one without an answer, 🔴 D-W62-1G an office
 * without a till (102's note), or its menu.
 */
export type TillPayMethodsView = 'loading' | 'failed' | 'no-till' | 'ready';

/**
 * «Τρόποι πληρωμής» (screen 120, U-290, U-289; D-W62-14, D-W62-17): the page's language, the office its address names
 * (`null` none: the first), the doctor's offices as the screen read them (`null` on their way; a read that failed, and how
 * to ask again), an ended licence (D-W62-01: everything shown, nothing changed), the addresses, the note of an ended
 * licence (below 950) and what a write makes old outside the module.
 */
export type TillPayMethodsProps = {
	locale: SupportedLocale;
	officeId: string | null;
	places: readonly TillOfficePlace[] | null;
	placesFailed: boolean;
	onRetryPlaces: () => void;
	readOnly: boolean;
	links: TillPayMethodsLinks;
	note?: Snippet;
	onWrite?: () => void;
};
