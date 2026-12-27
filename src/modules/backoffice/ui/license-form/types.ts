import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { StaffDoctorPartLinks, StaffLicensePreset } from '$modules/backoffice/lib/licenses';

/** Screen 147's form: whose licence, which one the address names (`null`: the member chooses), and where it leads. */
export type LicenseFormProps = {
	doctorId: string;
	preset: StaffLicensePreset | null;
	/** «Κάλυψη κενού»: opens on «Μέχρι» the day before the next licence. */
	cover?: boolean;
	locale: SupportedLocale;
	links: StaffDoctorPartLinks;
};

/** What «Θα ισχύει» draws: nothing chosen yet, the server is counting, its days, or why there are none. */
export type LicenseQuoteState = 'none' | 'loading' | 'ready' | 'failed';
