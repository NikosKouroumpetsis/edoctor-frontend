import type { SupportedLocale } from '$shared/preferences/i18n/locales';

/** Where a member's card leads, resolved by the screen: «‹» to the list, «Αλλαγή» to the member's role. */
export type StaffMemberLinks = { list: string; role: string };

/** Screen 142's card of one member. */
export type StaffMemberProps = {
	locale: SupportedLocale;
	tenantUserId: string;
	links: StaffMemberLinks;
};

/** What the card draws: its wait, the member, one no longer in the team, a role that may not read it, a failed read. */
export type StaffMemberState = 'loading' | 'ready' | 'missing' | 'denied' | 'failed';

/** The question open over the card. */
export type StaffMemberQuestion = 'reset' | 'remove';
