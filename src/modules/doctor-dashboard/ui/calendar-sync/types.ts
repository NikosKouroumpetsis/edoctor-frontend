import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type {
	DoctorCalendarSyncChoice,
	DoctorCalendarSyncOutcome
} from '$modules/doctor-dashboard/lib/paths';

/** Every address «Σύνδεση ημερολογίου» leads to, resolved by the page that holds it in the page's language. */
export type DoctorCalendarSyncLinks = {
	/** «‹» of the hub below 950: «Ρυθμίσεις ιατρείου». */
	settings: string;
	/** The hub itself: «‹» of a page of the choice below 950, and the address the provider's consent page returns to. */
	hub: string;
	/** A page of the choice (U-102: a page of its own). */
	choice: (choice: DoctorCalendarSyncChoice) => string;
};

/**
 * «Σύνδεση ημερολογίου» (screen 92, D-W53-100): the page's language, the page of the choice its address names (`null` the
 * hub), its addresses and the return from the provider's consent page (`null` none, `outcome: null` one that says
 * nothing of the closed lists); its facts are the browser's own reads. `onHub` leaves a page of the choice for the hub
 * (`replace` after a save or a refusal: the page leaves the history); `leave` takes the whole page to the provider (the
 * browser's own, `window.location.assign`, by default).
 */
export type DoctorCalendarSyncProps = {
	locale: SupportedLocale;
	choice: DoctorCalendarSyncChoice | null;
	links: DoctorCalendarSyncLinks;
	outcome?: DoctorCalendarSyncOutcome | null;
	onHub: (replace: boolean) => void;
	leave?: (url: string) => void;
};

/** Where a read of the page stands: on its way, without an answer, or answered. */
export type DoctorCalendarSyncState = 'loading' | 'failed' | 'ready';
