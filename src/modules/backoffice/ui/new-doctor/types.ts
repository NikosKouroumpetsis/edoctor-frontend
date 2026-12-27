import type { SupportedLocale } from '$shared/preferences/i18n/locales';

/** Where «Νέα εγγραφή γιατρού» leads, resolved by the screen: the list, a doctor's card, a doctor's sign-up. */
export type NewDoctorLinks = {
	list: string;
	doctor: (doctorId: string) => string;
	registration: (doctorId: string) => string;
};

/**
 * Screen 150, its start. `readIdentifier` is the sign-in's own reading of an email or a mobile, composed by the screen (a
 * module never imports another): the words in the server's form, `null` when they are neither.
 */
export type NewDoctorProps = {
	locale: SupportedLocale;
	links: NewDoctorLinks;
	readIdentifier: (typed: string) => string | null;
};
