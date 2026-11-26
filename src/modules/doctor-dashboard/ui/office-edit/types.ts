import type { SupportedLocale } from '$shared/preferences/i18n/locales';

/** The three pages of «Το ιατρείο» that write the registration's groups (D-W53-39): «Πώς θα σας βρουν», «Παροχές», «Πληρωμές». */
export type DoctorOfficeEditPage = 'reach' | 'amenities' | 'payments';

/**
 * 🔴 W8-Σ1 · D-W53-39: the sign-in's own rule for a number, composed by the screen (a module never imports another) — a
 * typed phone in the server's form (`null` for none), and a kept one as the field shows it.
 */
export type DoctorOfficePhoneRule = {
	compose: (typed: string) => string | null;
	show: (stored: string) => string;
};

/**
 * One page of «Το ιατρείο» with «Άκυρο · Αποθήκευση» (screen 87, D-W53-39 / 40): the page's language, the office and the
 * page its address names, «‹» (the office's address), the phone's rule, and what happens on «Άκυρο» or once it is saved
 * (`onClose`: the office), when the server says the office is not the doctor's (`onGone`) and what else a write makes
 * old (`onWrite`).
 */
export type DoctorOfficeEditProps = {
	locale: SupportedLocale;
	officeId: string;
	page: DoctorOfficeEditPage;
	officeHref: string;
	phone: DoctorOfficePhoneRule;
	onClose: () => void;
	onGone: () => void;
	onWrite?: () => void;
};
