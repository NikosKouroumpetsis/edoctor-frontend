import { m } from '$paraglide/messages.js';
import type { MenuRowIcon } from '$shared/ui/molecules/menu-row';
import {
	doctorAccountPath,
	doctorBookingPath,
	doctorCalendarSyncPath,
	doctorHoursPath,
	doctorInsurersPath,
	doctorNotificationSettingsPath,
	doctorOfficesPath
} from '$modules/doctor-dashboard/lib/paths';

type Locale = 'el' | 'en';

/** The sections of «Ρυθμίσεις ιατρείου» built so far (D-W53-02: each joins with its screen, D-W45-02). */
export type DoctorPracticeSettingsSectionId =
	| 'hours'
	| 'offices'
	| 'booking'
	| 'calendar-sync'
	| 'insurers'
	| 'notifications'
	| 'account';

/**
 * A section's glyph: a row's (`MenuRowIcon`), or 🔴 D-W53-100.1 `link` — the chain of the prototype's «Σύνδεση
 * ημερολογίου» (`sw.js` `DSET` `I.link`, the application's `link-outline`), which the web's Ionicons kit lacks: drawn
 * from the Lucide set already installed, as screen 91's «Ακύρωση ή αλλαγή» (`ui/booking/components/row.svelte`).
 */
export type DoctorPracticeSettingsIcon = MenuRowIcon | 'link';

export type DoctorPracticeSettingsSection = {
	id: DoctorPracticeSettingsSectionId;
	icon: DoctorPracticeSettingsIcon;
	/** The section's own page (a path of the site, before the language). */
	path: string;
};

/**
 * 🔴 D-W53-02 · D-W53-21 (`64-switch/sw.js` `DSET`, U-201): the closed register of the sections of «Ρυθμίσεις ιατρείου»
 * on the web, in the application's order — since screen 86 «Ιατρεία» alone (the house with a cross of the prototype's
 * `clinic`). Every other row joins with its screen (87 … 94), never a row that leads to a void (D-W45-02). 🔴 D-W53-58
 * (screen 88): «Ασφαλιστικοί φορείς και ΕΟΠΥΥ» SECOND (the shield with its tick, the prototype's `shield`). 🔴 D-W53-68
 * (screen 89): «Ώρες διαθεσιμότητας» FIRST, as the prototype's order (`sw.js` `DSET`: «The hours first: the only one
 * opened now and then», the clock). 🔴 D-W53-90 (screen 91): «Ρυθμίσεις κρατήσεων» THIRD, after «Ιατρεία» (the prototype's
 * `sliders`: `options-outline`). 🔴 D-W53-100.1 (screen 92): «Σύνδεση ημερολογίου» FOURTH, after «Ρυθμίσεις κρατήσεων»
 * (the prototype's chain, `link`). 🔴 D-W53-104.1 (screen 93): «Ειδοποιήσεις και SMS» SIXTH, after «Ασφαλιστικοί φορείς και
 * ΕΟΠΥΥ» (the prototype's phone, `I.sms`: the Ionicons' `phone-portrait-outline`). 🔴 D-W53-108.1 (screen 94): «Λογαριασμός
 * γιατρού» SEVENTH and last (the prototype's case with a cross, `I.medkit`: the Ionicons' `medkit-outline`).
 */
export const doctorPracticeSettingsSections: readonly DoctorPracticeSettingsSection[] = [
	{ id: 'hours', icon: 'time-outline', path: doctorHoursPath },
	{ id: 'offices', icon: 'house-cross', path: doctorOfficesPath },
	{ id: 'booking', icon: 'options-outline', path: doctorBookingPath },
	{ id: 'calendar-sync', icon: 'link', path: doctorCalendarSyncPath },
	{ id: 'insurers', icon: 'shield-checkmark-outline', path: doctorInsurersPath },
	{ id: 'notifications', icon: 'phone-portrait-outline', path: doctorNotificationSettingsPath },
	{ id: 'account', icon: 'medkit-outline', path: doctorAccountPath }
];

/** The sections whose reads and writes belong to whoever is signed in: another account's cannot be opened by the team. */
const OWN_SECTIONS: readonly DoctorPracticeSettingsSectionId[] = ['calendar-sync', 'notifications'];

/**
 * Wave 7.2 · screen 151 (`api-contract.md` §Η.2): the sections the eDoctor team sees of a doctor's «Ρυθμίσεις ιατρείου» — all but
 * the calendar's connection and the doctor's own notifications.
 */
export const doctorPracticeSettingsSectionsOnBehalf: readonly DoctorPracticeSettingsSection[] =
	doctorPracticeSettingsSections.filter((section) => !OWN_SECTIONS.includes(section.id));

/** A section's name as the list and its own page write it. */
export function doctorPracticeSettingsSectionLabel(
	id: DoctorPracticeSettingsSectionId,
	locale: Locale
): string {
	switch (id) {
		case 'hours':
			return m.doctor_practice_settings_hours({}, { locale });
		case 'offices':
			return m.doctor_practice_settings_offices({}, { locale });
		case 'booking':
			return m.doctor_practice_settings_booking({}, { locale });
		case 'calendar-sync':
			return m.doctor_practice_settings_calendar_sync({}, { locale });
		case 'insurers':
			return m.doctor_practice_settings_insurers({}, { locale });
		case 'notifications':
			return m.doctor_practice_settings_notifications({}, { locale });
		case 'account':
			return m.doctor_practice_settings_account({}, { locale });
	}
}
