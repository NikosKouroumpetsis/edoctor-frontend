import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { StaffDoctorPartLinks } from '$modules/backoffice/lib/licenses';

/** «SMS» on a doctor's card (screen 146): whose, the page's language and where its links lead. */
export type PackagesSummaryProps = {
	doctorId: string;
	locale: SupportedLocale;
	links: StaffDoctorPartLinks;
};
