export {
	changeStaffLicense,
	getStaffLicenses,
	grantStaffLicenses,
	quoteStaffLicenses,
	revokeStaffLicense
} from './endpoints';
export { readStaffLicensesFailure } from './failure';
export {
	mapStaffLicense,
	mapStaffLicenseQuote,
	mapStaffLicenses,
	readStaffLicenseCategory,
	STAFF_LICENSE_CATEGORIES,
	toStaffLicenseItemBody
} from './map';
export { staffLicenseQuoteQuery, staffLicensesQuery } from './queries';
export type {
	StaffLicenseCategory,
	StaffLicenseCategoryFacts,
	StaffLicenseFacts,
	StaffLicenseItem,
	StaffLicenseQuoteFacts,
	StaffLicenseQuoteItem,
	StaffLicensesFacts,
	StaffLicensesFailure,
	StaffLicenseState,
	StaffLicenseTerm
} from './types';
