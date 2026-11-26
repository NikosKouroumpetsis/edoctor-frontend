import type { SupportedLocale } from '$shared/preferences/i18n/locales';

/** Every address «Ασφαλιστικοί φορείς και ΕΟΠΥΥ» leads to, resolved by the page that holds it in the page's language. */
export type DoctorInsurersLinks = {
	/** «‹» of the section below 950: «Ρυθμίσεις ιατρείου». */
	settings: string;
	/** «Γράψτε μας»: the Help Centre. */
	help: string;
};

/**
 * «Ασφαλιστικοί φορείς και ΕΟΠΥΥ» (screen 88, D-W53-57 / 58): the page's language, its addresses, and what happens once
 * «Αποθήκευση» is done or «Άκυρο» is pressed (the holder knows the width: below 950 the settings' list, from 950 the
 * page stays). 🔴 D-W53-59: «Σε ποια ιατρεία;» is the page's own sheet / window, no address of its own.
 */
export type DoctorInsurersProps = {
	locale: SupportedLocale;
	links: DoctorInsurersLinks;
	onClose: () => void;
};

/** Where the page stands: a read is on its way; one failed; or the doctor may choose. */
export type DoctorInsurersState = 'loading' | 'failed' | 'ready';
