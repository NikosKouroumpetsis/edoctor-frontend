import type { Snippet } from 'svelte';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { BackofficeTeamAddress } from '$modules/backoffice/lib/paths';

/** Every address «Ομάδα» leads to, in the page's language and resolved by the screen (a module knows no route). */
export type StaffTeamLinks = {
	/** «‹» below 744, where the page was opened from «Μενού». */
	menu: string;
	list: string;
	create: string;
	member: (tenantUserId: string) => string;
	invitation: (invitationId: string) => string;
};

/** Screen 142 «Ομάδα»: the list, and beside it (from 950) or in its place (below) what the address opens (`pane`). */
export type StaffTeamProps = {
	locale: SupportedLocale;
	address: BackofficeTeamAddress;
	links: StaffTeamLinks;
	pane?: Snippet;
};

/** What the list draws: its wait, a role that may not read it, a read that failed, its rows. */
export type StaffTeamView = 'loading' | 'denied' | 'failed' | 'ready';
