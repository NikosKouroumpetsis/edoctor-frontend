import type { SupportedLocale } from '$shared/preferences/i18n/locales';

/** Every address «Ιατρεία» leads to, resolved by the page that holds it in the page's language. */
export type DoctorOfficesLinks = {
	/** «‹» below 950: «Ρυθμίσεις ιατρείου», the list. */
	settings: string;
	/** «Νέο ιατρείο», its first step (U-102: a page of its own). */
	newOffice: string;
	/** 🔴 D-W53-40: one office's own page (screen 87). */
	office: (officeId: string) => string;
};

/** «Ιατρεία» (screen 86): the page's language, its addresses and the office just added (marked); its facts are the browser's own read. */
export type DoctorOfficesProps = {
	locale: SupportedLocale;
	/** The office «Προσθήκη ιατρείου» added a moment ago, marked in the list (D-W53-22); `null` none. */
	added: string | null;
	links: DoctorOfficesLinks;
};

/** Where the page's read stands: on its way, without an answer, or answered. */
export type DoctorOfficesView = 'loading' | 'failed' | 'ready';
