import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillBusinessPrefill } from '$modules/till/lib/business';

/** The page's reads: both answered (`ready`), one with no answer (`failed`: «Δοκιμάστε ξανά»), or on their way. */
export type TillBusinessState = 'ready' | 'failed' | 'loading';

/**
 * «Στοιχεία επιχείρησης» (screen 99, D-W61-2J): the page's language, the list of «Ρυθμίσεις ταμείου» its «‹» leads to below
 * 950 (already resolved: a module knows no route), what the screen hands in the first time (U-250.2: the profile's name,
 * specialty and the first office's phone; `null` for the till's licence alone), the specialty the VAT was chosen from,
 * whether the till's licence ended (D-W61-2K: everything shown, nothing changed, no bar), the note that says so (drawn
 * below the lead below 950; from 950 the settings' page draws it above), and what a write makes old outside the module.
 * 🔴 D-W61-4K: the page of «Κωδικοί μητρώου ΑΑΔΕ» (screen 101) that «Προσθήκη κωδικών» opens.
 */
export type TillBusinessProps = {
	locale: SupportedLocale;
	settingsHref: string;
	registryHref: string;
	prefill: TillBusinessPrefill | null;
	specialty: string | null;
	readOnly: boolean;
	note?: Snippet;
	onWrite?: () => void;
};
