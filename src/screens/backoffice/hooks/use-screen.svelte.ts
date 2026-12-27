import type { Pathname } from '$app/types';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { localizeHref } from '$paraglide/runtime';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import {
	backofficePaths,
	doctorPath,
	doctorsSearch,
	type BackofficeDoctorsList
} from '$modules/backoffice/lib/paths';

/** Wave 7.1 · screen 141 «Αρχική» (`/backoffice`): the page's language and where the search and the cards lead (145, 146). */
export function useBackofficeHomeScreen() {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);
	return {
		get locale() {
			return locale;
		},
		doctorsHref: (list: Partial<BackofficeDoctorsList>) =>
			`${href(backofficePaths.doctors)}${doctorsSearch(list)}`,
		doctorHref: (doctorId: string, list: Partial<BackofficeDoctorsList>) =>
			`${href(doctorPath(doctorId))}${doctorsSearch(list)}`
	};
}
