import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { StaffDoctorPartLinks } from '$modules/backoffice/lib/licenses';

/** Screen 147: whose licences, the page's language and where its links lead. */
export type LicensesProps = {
	doctorId: string;
	locale: SupportedLocale;
	links: StaffDoctorPartLinks;
};
