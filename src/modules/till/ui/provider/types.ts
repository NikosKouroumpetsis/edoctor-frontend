import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';

/** 🔴 D-W61-4E: the two forms of «Σύνδεση με τον πάροχο» — «Στοιχεία σύνδεσης», «Κωδικοί μητρώου ΑΑΔΕ». */
export type TillProviderForm = 'connection' | 'registry';

/**
 * The addresses «Σύνδεση με τον πάροχο» leads to, already resolved in the page's language by the screen (a module knows no
 * route): «Ρυθμίσεις ταμείου» (the page's «‹» below 950), the page of the provider itself (a form's «‹», «Άκυρο» and where
 * a write ends), and each form's own page.
 */
export type TillProviderLinks = {
	settings: string;
	provider: string;
	form: (form: TillProviderForm) => string;
};

/** Where the section's reads stand: on their way, one without an answer, or both answered. */
export type TillProviderView = 'loading' | 'failed' | 'ready';

/** 🔴 U-255 · D-W61-4I: the two windows of the section — «Αποσύνδεση παρόχου;», «Διαγραφή κωδικών μητρώου;». */
export type TillProviderAsked = 'disconnect' | 'delete';

/**
 * «Σύνδεση με τον πάροχο» (screen 101, D-W61-4D … 4M): the page's language, the form its address names (`null` the page
 * of the provider's state), an ended licence (D-W61-4J: everything shown, nothing changed), the addresses, the note of an
 * ended licence (drawn below 950; from 950 the settings' page draws it above) and what a write makes old outside the module.
 */
export type TillProviderProps = {
	locale: SupportedLocale;
	form: TillProviderForm | null;
	readOnly: boolean;
	links: TillProviderLinks;
	note?: Snippet;
	onWrite?: () => void;
};
