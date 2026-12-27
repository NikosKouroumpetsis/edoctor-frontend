import type { SupportedLocale } from '$shared/preferences/i18n/locales';

/** What of the sign-up the eDoctor team corrects after its end (screen 151): each a page of its own (U-102). */
export type DoctorCorrectionKind = 'name' | 'profession' | 'licence';

/**
 * One correction: the page's language, which of the three, the page it was opened from (`backHref`), leaving it with nothing
 * written (`onClose`) and once the server took it (`onSaved`), both by the screen (a module knows no route).
 */
export type DoctorCorrectionProps = {
	locale: SupportedLocale;
	kind: DoctorCorrectionKind;
	backHref: string;
	onClose: () => void;
	onSaved: () => void;
};

/** Where the page's read stands: on its way, without an answer, or answered. */
export type DoctorCorrectionState = 'loading' | 'failed' | 'ready';
