import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { DoctorBookingRule } from '$modules/doctor-dashboard/lib/paths';

/** Every address «Ρυθμίσεις κρατήσεων» leads to, resolved by the page that holds it in the page's language. */
export type DoctorBookingLinks = {
	/** «‹» of the hub below 950: «Ρυθμίσεις ιατρείου». */
	settings: string;
	/** The hub itself: «‹» of a rule's page below 950. */
	hub: string;
	/** A rule's page (U-102: a page of its own). */
	rule: (rule: DoctorBookingRule) => string;
	/** «Ώρες διαθεσιμότητας» (screen 89) with its way back here (`?from=booking`). */
	hours: string;
	/**
	 * 🔴 D-W53-92: «Κινητό» — the account's own mobile flow with a code by SMS (screen 57's «Προσωπικά στοιχεία»), with its
	 * way back here; composed by the screen (a module never imports another). `null` for the team: the mobile a doctor signs
	 * in with is confirmed by the doctor alone.
	 */
	phone: string | null;
};

/**
 * «Ρυθμίσεις κρατήσεων» (screen 91, D-W53-90 … 92): the page's language, the rule its address names (`null` the hub) and
 * its addresses; its facts are the browser's own reads. `onHub` leaves a rule's page for the hub (`replace` after a save:
 * the page leaves the history), `onWrite` what a write makes old outside the module (the public page in the same tab).
 */
export type DoctorBookingProps = {
	locale: SupportedLocale;
	rule: DoctorBookingRule | null;
	links: DoctorBookingLinks;
	onHub: (replace: boolean) => void;
	onWrite?: () => void;
};

/** Where the page's reads stand: on their way, without an answer, or answered. */
export type DoctorBookingState = 'loading' | 'failed' | 'ready';
