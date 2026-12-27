import type { SupportedLocale } from '$shared/preferences/i18n/locales';

/** Where «Ρόλος» goes back to, resolved by the screen: the member's card, and the list for a member who is gone. */
export type StaffRoleLinks = { member: string; list: string };

export type StaffRoleProps = {
	locale: SupportedLocale;
	tenantUserId: string;
	links: StaffRoleLinks;
};

/** What the page draws: its wait, the form, my own role (never mine to change), one gone, no right, a failed read. */
export type StaffRoleState = 'loading' | 'form' | 'self' | 'missing' | 'denied' | 'failed';
