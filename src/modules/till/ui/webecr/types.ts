import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillOfficePlace } from '$modules/till/lib/offices';
import type { TillWebEcrPage } from '$modules/till/lib/webecr';

/**
 * The addresses screen 122 leads to, already resolved in the page's language by the screen (a module knows no route) —
 * each with the office of «Τερματικά καρτών» it was opened from in its search (`null`: none, 102's first): 121 itself,
 * «Έδρα και ιατρεία» (the button of 102's note for an office without a till), one terminal's page, its «Ενεργοποίηση» and
 * its «Διόρθωση στοιχείων».
 */
export type TillWebEcrLinks = {
	terminals: (officeId: string | null) => string;
	offices: string;
	terminal: (terminalId: string, officeId: string | null) => string;
	activate: (terminalId: string, officeId: string | null) => string;
	correct: (terminalId: string, officeId: string | null) => string;
};

/**
 * «Τερματικό WebECR» (screen 122, U-292; D-W62-30 … 3A): the page's language, the page its address names, the office of
 * «Τερματικά καρτών» its search names (`null` none), the doctor's offices as the screen read them (`null` on their way; a
 * read that failed, and how to ask again), an ended licence (D-W62-01: read only), the addresses, the note of an ended
 * licence (below 950) and what a write makes old outside the module.
 */
export type TillWebEcrProps = {
	locale: SupportedLocale;
	page: TillWebEcrPage;
	officeId: string | null;
	places: readonly TillOfficePlace[] | null;
	placesFailed: boolean;
	onRetryPlaces: () => void;
	readOnly: boolean;
	links: TillWebEcrLinks;
	note?: Snippet;
	onWrite?: () => void;
};
