import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { StaffDoctorPartLinks } from '$modules/backoffice/lib/licenses';

/** Screen 148: whose SMS packages, the page's language and where its links lead. */
export type PackagesProps = {
	doctorId: string;
	locale: SupportedLocale;
	links: StaffDoctorPartLinks;
};
