import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { DoctorAccountPage } from '$modules/doctor-dashboard/lib/paths';

/** Every address «Λογαριασμός γιατρού» leads to, resolved by the page that holds it in the page's language. */
export type DoctorAccountLinks = {
	/** «‹» of the hub below 950: «Ρυθμίσεις ιατρείου». */
	settings: string;
	/** The hub itself: «‹» of a page below 950. */
	hub: string;
	/** A page of the account (U-102: a page of its own). */
	page: (page: DoctorAccountPage) => string;
	/** «γράψτε μας»: the contact of the Help Centre (D-W53-104.3, the same way). */
	help: string;
	/** «Όροι για γιατρούς»: the text in force (`/legal/doctor-marketplace-terms`), and the announced one. */
	terms: string;
	termsUpcoming: string;
};

/**
 * «Λογαριασμός γιατρού» (screen 94, D-W53-108): the page's language, the page its address names (`null` the hub) and its
 * addresses; its facts are the browser's own reads. `onHub` leaves a page for the hub (`replace` after a write: the page
 * leaves the history).
 */
export type DoctorAccountProps = {
	locale: SupportedLocale;
	page: DoctorAccountPage | null;
	links: DoctorAccountLinks;
	onHub: (replace: boolean) => void;
};

/** Where the page's reads stand: on their way, without an answer, or answered. */
export type DoctorAccountState = 'loading' | 'failed' | 'ready';

/** The reads a page of the account needs: the hub all three, a page its own. */
export type DoctorAccountRead = 'dashboard' | 'licences' | 'account';
