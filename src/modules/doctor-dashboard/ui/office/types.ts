import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { DoctorOfficePage } from '$modules/doctor-dashboard/lib/paths';

/** Every address «Το ιατρείο» leads to, resolved by the page that holds it in the page's language. */
export type DoctorOfficeLinks = {
	/** «‹» below 950: «Ιατρεία», the list. */
	offices: string;
	/** A row's own page (U-102: a page of its own). */
	page: (page: DoctorOfficePage) => string;
	/** «Τα ραντεβού του ιατρείου»: screen 67 narrowed to this office; `null` for the team, which has no such page. */
	appointments: string | null;
	/** 🔴 D-W53-69: the row «Ώρες» — screen 89, this office's hours. */
	hours: string;
};

/**
 * «Το ιατρείο» (screen 87, D-W53-40): the page's language, the office its address names and its addresses; its facts
 * are the browser's own read. `onDeleted` once the server deleted it (the list takes its place), `onGone` when the
 * server says it is no office of the doctor's (deleted elsewhere, an id of another's), `onWrite` what else a write
 * makes old outside the module.
 */
export type DoctorOfficeProps = {
	locale: SupportedLocale;
	officeId: string;
	links: DoctorOfficeLinks;
	onDeleted: () => void;
	onGone: () => void;
	onWrite?: () => void;
};

/** Where the page's read stands: on its way, without an answer, or answered. */
export type DoctorOfficeView = 'loading' | 'failed' | 'ready';

/** Which window of the deletion is open: the question, «Δεν διαγράφεται ακόμη», or none. */
export type DoctorOfficeAsked = 'delete' | 'active' | null;
