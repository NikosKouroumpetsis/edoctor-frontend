import type { SupportedLocale } from '$shared/preferences/i18n/locales';

/** Where «Νέο μέλος» leads, resolved by the screen: «‹» and «Άκυρο» to the list, the invitation once it was sent. */
export type StaffInviteLinks = { list: string; invitation: (invitationId: string) => string };

export type StaffInviteProps = { locale: SupportedLocale; links: StaffInviteLinks };
