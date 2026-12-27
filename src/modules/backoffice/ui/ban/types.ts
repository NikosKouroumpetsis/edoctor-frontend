import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { StaffDoctorCard } from '$modules/backoffice/api/doctors';

/** «Λογαριασμός» of a doctor's card (screen 149): the card as it was read. */
export type BanProps = { locale: SupportedLocale; card: StaffDoctorCard };
