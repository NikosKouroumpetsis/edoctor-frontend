import type { SupportedLocale } from '$shared/preferences/i18n/locales';

export type IdleGuardProps = {
	locale: SupportedLocale;
	/** 30 minutes without movement: the caller hides the page and ends the session. */
	onOver: () => void;
	/** The last movement in any tab of this browser, each time this one learns of a newer. */
	onMove: (movedAt: number) => void;
	/** «Αποσύνδεση» of the question. */
	onSignOut: () => void;
};
