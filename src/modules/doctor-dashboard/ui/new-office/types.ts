import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { DoctorNewOfficeStep } from '$modules/doctor-dashboard/lib/paths';

/**
 * Every address «Νέο ιατρείο» leads to, resolved by the page that holds it in the page's language. 🔴 D-W53-40: for the
 * change of an office's address, `offices` is the office itself and `step` its three steps.
 */
export type DoctorNewOfficeLinks = {
	/** «Ιατρεία»: «Άκυρο» of the first step and «‹» of it below 950 (🔴 D-W53-40: the office, of the confirmation). */
	offices: string;
	/** One step of the three, its own page (U-102). */
	step: (step: DoctorNewOfficeStep) => string;
};

/**
 * 🔴 D-W53-40 (screen 87, U-232.3): the SAME three steps change one office's address — they open at the confirmation
 * with its address filled, «Αναζήτηση άλλης διεύθυνσης» leads to the search, the pin saves («Αποθήκευση», after
 * «Αλλαγή διεύθυνσης;» when appointments are booked there). `onSaved` once the server has it; `onWrite` what else the
 * write makes old outside the module.
 */
export type DoctorOfficeAddressEdit = {
	officeId: string;
	onSaved: () => void;
	onWrite?: () => void;
};

/**
 * «Νέο ιατρείο» (screen 86, D-W53-22): the page's language, the step its address names and its addresses; `onAdded`
 * takes the new office's id (`null` for an answer that names none) once the server has it. 🔴 D-W53-40: with `edit`,
 * the change of one office's address (ONE flow of an address, D-W53-03).
 */
export type DoctorNewOfficeProps = {
	locale: SupportedLocale;
	step: DoctorNewOfficeStep;
	links: DoctorNewOfficeLinks;
	onAdded: (officeId: string | null) => void;
	edit?: DoctorOfficeAddressEdit | null;
};
