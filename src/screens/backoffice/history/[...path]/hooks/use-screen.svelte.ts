import type { Pathname } from '$app/types';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { localizeHref } from '$paraglide/runtime';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import { getSessionOptional } from '$shared/state/session';
import {
	backofficePaths,
	doctorPath,
	historyEntryPath,
	historySearch
} from '$modules/backoffice/lib/paths';
import { canManageTeam } from '$modules/backoffice/lib/rights';
import type { HistoryLinks } from '$modules/backoffice/ui/history';
import type { BackofficeHistoryScreenData } from '../types';

/**
 * Wave 7.1 · screen 143 «Ιστορικό» (`/backoffice/history[/<id>][?kind=&q=]`): the page the route names, its language, and
 * every address it leads to — in the page's language and resolved here (a module knows no route): the menu, the list and
 * each action with what was chosen and searched, the doctor an action was about, and «Ομάδα» for whoever may open it.
 */
export function useBackofficeHistoryScreen(data: () => BackofficeHistoryScreenData) {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);
	const session = getSessionOptional();
	const role = $derived(session?.staff?.role);
	const links = $derived<HistoryLinks>({
		menu: href(backofficePaths.menu),
		doctors: href(backofficePaths.doctors),
		at: (entryId, list) =>
			`${href(entryId ? historyEntryPath(entryId) : backofficePaths.history)}${historySearch(list)}`,
		doctor: (doctorId) => href(doctorPath(doctorId)),
		team: canManageTeam(role) ? href(backofficePaths.team) : null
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
