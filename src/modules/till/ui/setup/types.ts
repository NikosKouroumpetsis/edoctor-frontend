import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { TillBusinessPrefill } from '$modules/till/lib/business';
import type { TillOfficePlace } from '$modules/till/lib/offices';

/**
 * The addresses «Οδηγός πρώτης ρύθμισης» leads to, already resolved in the page's language by the screen (a module knows no
 * route): «Βοήθεια» (the help centre, as the sign-up's pill), «Στο ταμείο» (screen 96), and «Νέα απόδειξη» (`null` while
 * this client has no receipt of its own: no button to nothing, D-W61-08).
 */
export type TillSetupLinks = {
	help: string;
	till: string;
	newReceipt: string | null;
};

/**
 * «Οδηγός πρώτης ρύθμισης» (screen 97, D-W61-A6 … AG): the page's language, its addresses, and what the screen composes
 * from outside the module (a module never imports another, D-W61-03) — the doctor's offices as the till takes them (`null`
 * on their way; a read that failed, and how to ask again), the profile's values of the first time (U-250.2, `null` for
 * the till's licence alone), the specialty, the eDoctor mark of the steps' top bar from 744 (the doctor's home), how the page
 * goes back where the doctor came from («Αποθήκευση και έξοδος», «Έξοδος»: the screen knows the history) and what a write
 * makes old outside the module.
 */
export type TillSetupProps = {
	locale: SupportedLocale;
	links: TillSetupLinks;
	places: readonly TillOfficePlace[] | null;
	placesFailed: boolean;
	onRetryPlaces: () => void;
	prefill: TillBusinessPrefill | null;
	specialty: string | null;
	brand?: Snippet;
	onLeave: () => void;
	onWrite?: () => void;
};
