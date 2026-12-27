import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { StaffDoctorPartLinks } from '$modules/backoffice/lib/licenses';

/** «Άδειες» on a doctor's card (screen 146): whose, the page's language and where its links lead. */
export type LicensesSummaryProps = {
	doctorId: string;
	locale: SupportedLocale;
	links: StaffDoctorPartLinks;
};
