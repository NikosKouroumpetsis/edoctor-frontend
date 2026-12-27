import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { DoctorDescriptionReader } from '$modules/doctor-dashboard/api/profile';

/**
 * «Περιγραφή» for the eDoctor team (screen 151): the page's language, the public page's own reader of a description (handed
 * in by the screen), the section it was opened from (`backHref`), leaving it with nothing written and once it was saved.
 */
export type DoctorDescriptionProps = {
	locale: SupportedLocale;
	readDescription: DoctorDescriptionReader;
	backHref: string;
	onClose: () => void;
	onSaved: () => void;
};

/** Where the page's read stands: on its way, without an answer, or answered. */
export type DoctorDescriptionState = 'loading' | 'failed' | 'ready';
