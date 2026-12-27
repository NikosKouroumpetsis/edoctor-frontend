import type { SupportedLocale } from '$shared/preferences/i18n/locales';

/** Where an invitation leads, resolved by the screen: «‹» to the list. */
export type StaffInvitationLinks = { list: string };

export type StaffInvitationProps = {
	locale: SupportedLocale;
	invitationId: string;
	links: StaffInvitationLinks;
};

/** What the page draws: its wait, the invitation, one that waits no more, a role that may not read it, a failed read. */
export type StaffInvitationView = 'loading' | 'ready' | 'missing' | 'denied' | 'failed';
