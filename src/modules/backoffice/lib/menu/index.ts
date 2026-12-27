import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { IoniconName } from '$shared/ui/icons/ionicon';
import {
	canManageTeam,
	canReadAllHistory,
	type StaffRoleHeld
} from '$modules/backoffice/lib/rights';

/** The rows of the team's menu; the pages of 7.3 and after join them with their screens. */
export type BackofficeMenuRowId = 'history' | 'team' | 'account' | 'sign-out';

export type BackofficeMenuRow = { id: BackofficeMenuRowId; label: string; icon: IoniconName };

/**
 * Wave 7.1 · screen 141: the menu by role — «Ιστορικό» for whoever reads the whole of it, «Ομάδα» for the admin, then «Ο
 * λογαριασμός μου» and «Αποσύνδεση» for everyone. A row that would lead nowhere does not exist, nor does an empty group.
 */
export function buildBackofficeMenuGroups(
	role: StaffRoleHeld,
	locale: SupportedLocale
): BackofficeMenuRow[][] {
	const options = { locale };
	const pages: BackofficeMenuRow[] = [];
	if (canReadAllHistory(role)) {
		pages.push({
			id: 'history',
			label: m.backoffice_history_title({}, options),
			icon: 'time-outline'
		});
	}
	if (canManageTeam(role)) {
		pages.push({ id: 'team', label: m.backoffice_team_title({}, options), icon: 'people-outline' });
	}
	const own: BackofficeMenuRow[] = [
		{ id: 'account', label: m.backoffice_account_title({}, options), icon: 'person-outline' },
		{ id: 'sign-out', label: m.account_menu_sign_out({}, options), icon: 'log-out-outline' }
	];
	return pages.length > 0 ? [pages, own] : [own];
}
