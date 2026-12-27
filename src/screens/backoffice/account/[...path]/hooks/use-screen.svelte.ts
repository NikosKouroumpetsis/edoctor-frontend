import type { Pathname } from '$app/types';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { localizeHref } from '$paraglide/runtime';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import { accountPath, backofficePaths } from '$modules/backoffice/lib/paths';
import type { StaffAccountLinks } from '$modules/backoffice/ui/account';
import type { BackofficeAccountScreenData } from '../types';

/**
 * Wave 7.1 · screen 144 «Ο λογαριασμός μου» (`/backoffice/account[/password | /phone | /recovery-codes]`): the page the
 * route names, its language, and every address it leads to — in the page's language and resolved here.
 */
export function useBackofficeAccountScreen(data: () => BackofficeAccountScreenData) {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);
	const links = $derived<StaffAccountLinks>({
		menu: href(backofficePaths.menu),
		account: href(accountPath()),
		password: href(accountPath('password')),
		phone: href(accountPath('phone')),
		codes: href(accountPath('recovery-codes'))
	});
	return {
		get locale() {
			return locale;
		},
		get address() {
			return data().address;
		},
		get links() {
			return links;
		}
	};
}
