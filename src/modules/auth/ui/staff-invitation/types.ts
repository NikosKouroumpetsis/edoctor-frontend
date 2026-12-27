import type { SupportedLocale } from '$shared/preferences/i18n/locales';

export type StaffInvitationProps = {
	locale: SupportedLocale;
	/** Where a member goes once the codes are kept: the backoffice's home, in the page's language. */
	homeHref: string;
	/** The sign-in's page, for whoever already made the password. */
	loginHref: string;
};

/**
 * What the page shows: the three steps (`password`, `setup`, `codes`), what comes before them (`opening`, `failed`,
 * `signed-in`: another account is here) and what ends them (`invalid`, `expired`, `locked`).
 */
export type StaffInvitationPhase =
	| 'opening'
	| 'failed'
	| 'signed-in'
	| 'invalid'
	| 'password'
	| 'setup'
	| 'codes'
	| 'expired'
	| 'locked';
