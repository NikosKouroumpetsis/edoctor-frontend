import type { Pathname } from '$app/types';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { localizeHref } from '$paraglide/runtime';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import { backofficePaths } from '$modules/backoffice/lib/paths';

/** Wave 7.1 · screen 141 «Μενού» (`/backoffice/menu`): the page's language and where each row leads. */
export function useBackofficeMenuScreen() {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	return {
		get locale() {
			return locale;
		},
		hrefOf: (row: 'history' | 'team' | 'account') =>
			resolve(localizeHref(backofficePaths[row], { locale }) as Pathname)
	};
}
