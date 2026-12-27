import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { StaffDoctorPartLinks } from '$modules/backoffice/lib/licenses';

/** «Νέο πακέτο SMS» (screen 148): for whom, the page's language and where it leads. */
export type PackageFormProps = {
	doctorId: string;
	locale: SupportedLocale;
	links: StaffDoctorPartLinks;
};
