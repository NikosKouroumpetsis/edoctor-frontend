import type { Pathname } from '$app/types';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { localizeHref } from '$paraglide/runtime';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import { staffHomePath } from '$modules/auth/config/staff';

/** Wave 7.1 · screen 140: the page's language, and the two ways on — the backoffice and the sign-in — in it. */
export function useStaffInvitationScreen() {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);
	return {
		get locale() {
			return locale;
		},
		get homeHref() {
			return href(staffHomePath);
		},
		get loginHref() {
			return href('/login');
		}
	};
}
