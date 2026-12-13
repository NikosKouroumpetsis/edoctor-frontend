import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillOfficePlace } from '$modules/till/lib/offices';

/**
 * The addresses «Εμφάνιση απόδειξης» leads to, already resolved in the page's language by the screen (a module knows no
 * route): «Ρυθμίσεις ταμείου» («‹» below 950), the section with one office named in its search (102's way: the office stays
 * through a reload and «πίσω») and «Έδρα και ιατρεία» (the button of 102's note for an office without a till).
 */
export type TillLookLinks = {
	settings: string;
	office: (officeId: string) => string;
	offices: string;
};

/**
 * Where the page stands for the office it shows: its reads on their way, one without an answer, an office without a till
 * (102's note), or its look.
 */
export type TillLookView = 'loading' | 'failed' | 'no-till' | 'ready';

/** The page's two windows: «Μήνυμα στο τέλος» and «Αφαίρεση λογοτύπου;» (U-255). */
export type TillLookSheet = 'message' | 'remove' | null;

/**
 * «Εμφάνιση απόδειξης» (screen 127, U-303; D-W63-40 … 47): the page's language, the office its address names (`null` none:
 * this browser's till office, else 102's first), the doctor's offices as the screen read them (`null` on their way; a read
 * that failed, and how to ask again), an ended licence (everything shown, nothing changed; the preview still works), the
 * addresses and the note of an ended licence (below 950).
 */
export type TillLookProps = {
	locale: SupportedLocale;
	officeId: string | null;
	places: readonly TillOfficePlace[] | null;
	placesFailed: boolean;
	onRetryPlaces: () => void;
	readOnly: boolean;
	links: TillLookLinks;
	note?: Snippet;
};
