/** Which licence a page is for (`?for=`): one of the two, or both together. */
export type StaffLicensePreset = 'marketplace' | 'payments' | 'both';

/**
 * Where the parts of a doctor's card lead (screens 147 and 148): the card, the licences with their new one and the change
 * of one, the SMS with their new package — resolved by the page that holds them, in its language (a module knows no route).
 */
export type StaffDoctorPartLinks = {
	doctor: string;
	licenses: string;
	/** `cover`: «Κάλυψη κενού», the form opens on the days before the next licence. */
	newLicense: (preset: StaffLicensePreset | null, cover?: boolean) => string;
	changeLicense: (licenseId: string) => string;
	packages: string;
	newPackage: string;
};

/** What a part of the card draws of its read: its wait, the facts, a read that failed, no right, a doctor not found. */
export type StaffPartState = 'loading' | 'ready' | 'failed' | 'denied' | 'missing';
