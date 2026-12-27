import type { Pathname } from '$app/types';
import { resolve } from '$app/paths';
import { page } from '$app/state';
import { localizeHref } from '$paraglide/runtime';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import { getPageLocale } from '$shared/preferences/i18n/page-locale';
import {
	backofficePaths,
	newTeamMemberPath,
	teamInvitationPath,
	teamMemberPath
} from '$modules/backoffice/lib/paths';
import type { StaffTeamLinks } from '$modules/backoffice/ui/team';
import type { BackofficeTeamScreenData } from '../types';

/**
 * Wave 7.1 · screen 142 «Ομάδα» (`/backoffice/team[/new | /<id>[/role] | /invitations/<id>]`): the page the route names,
 * its language, and every address it leads to — in the page's language and resolved here (a module knows no route).
 */
export function useBackofficeTeamScreen(data: () => BackofficeTeamScreenData) {
	const locale = $derived<SupportedLocale>(getPageLocale(page.url));
	const href = (path: string) => resolve(localizeHref(path, { locale }) as Pathname);
	const links = $derived<StaffTeamLinks>({
		menu: href(backofficePaths.menu),
		list: href(backofficePaths.team),
		create: href(newTeamMemberPath),
		member: (tenantUserId) => href(teamMemberPath(tenantUserId)),
		invitation: (invitationId) => href(teamInvitationPath(invitationId))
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
		},
		/** «Ρόλος» of one member (the card's «Αλλαγή»). */
		role: (tenantUserId: string) => href(teamMemberPath(tenantUserId, 'role'))
	};
}
