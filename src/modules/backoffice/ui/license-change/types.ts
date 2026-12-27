import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { StaffDoctorPartLinks } from '$modules/backoffice/lib/licenses';

/** «Αλλαγή λήξης» of one licence (screen 147): whose, which one the address names, and where it leads. */
export type LicenseChangeProps = {
	doctorId: string;
	licenseId: string;
	locale: SupportedLocale;
	links: StaffDoctorPartLinks;
};

/** The form as it is written: the new last day, the amount as typed and why. */
export type LicenseChangeValues = { until: string; cost: string; reason: string };

/** What the page draws once it has read: the form, or that this licence no longer changes. */
export type LicenseChangeEntry = 'form' | 'closed';
