import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { BackofficeDoctorsList } from '$modules/backoffice/lib/paths';

export type BackofficeHomeProps = {
	locale: SupportedLocale;
	/** The doctors' list for a tab and a search, in the page's language. */
	doctorsHref: (list: Partial<BackofficeDoctorsList>) => string;
	/** One doctor's card with the list the card of «Αρχική» stands for beside it. */
	doctorHref: (doctorId: string, list: Partial<BackofficeDoctorsList>) => string;
};
