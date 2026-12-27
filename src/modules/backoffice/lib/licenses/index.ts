export {
	keepStaffAmount,
	newStaffLicenseForm,
	STAFF_AMOUNT_MAX_LENGTH,
	STAFF_NOTE_MAX,
	STAFF_TERM_CHOICES,
	staffAmountInCents,
	staffAmountText,
	staffLicenseCategoriesOf,
	staffLicenseTotal,
	staffTermOf,
	staffUntilError,
	toStaffLicenseItems,
	type StaffLicenseDraft,
	type StaffLicenseFormValues,
	type StaffTermChoice
} from './form';
export {
	staffLicenseIds,
	staffLicensesSaved,
	staffLicensesSavedWords,
	type StaffLicensePress
} from './saved';
export { staffPartState } from './state';
export type { StaffDoctorPartLinks, StaffLicensePreset, StaffPartState } from './types';
export {
	buildStaffLicenseRow,
	staffChangeEffects,
	staffChangeUntilError,
	staffGapText,
	staffLicenseGap,
	staffLicenseGroups,
	staffLicenseLabel,
	staffLicenseOpens,
	staffLicensePill,
	staffLicenseRuns,
	staffLicensesFailureText,
	staffLicenseSummary,
	staffQuoteSpan,
	staffRevokeEffects,
	type StaffChangeEffects,
	type StaffLicenseGap,
	type StaffLicenseGroups,
	type StaffLicenseRow
} from './words';
