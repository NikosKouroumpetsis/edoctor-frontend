import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type { StaffDoctorCard } from '$modules/backoffice/api/doctors';

/** «Έγκριση» of a doctor's card (screen 146): the card as it was read, and a way to read it again. */
export type ApprovalProps = {
	locale: SupportedLocale;
	card: StaffDoctorCard;
	onRetry: () => void;
};

/** Which question is open: to give the approval, or to take it back. */
export type ApprovalQuestion = 'approve' | 'withdraw';
