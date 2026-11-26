import type { SupportedLocale } from '$shared/preferences/i18n/locales';

/**
 * 🔴 D-W53-108.7: «Αποδέχομαι» at the end of the doctors' terms — the page's language, the version of the text the page
 * shows (`null` none), and where the account's hub is (screen 94, resolved by the screen: a module knows no route).
 */
export type DoctorTermsAcceptProps = {
	locale: SupportedLocale;
	shownVersion: string | null;
	accountHref: string;
};
