import { m } from '$paraglide/messages.js';
import type { SupportedLocale } from '$shared/preferences/i18n/locales';
import type {
	StaffRegistrationFailure,
	StaffRegistrationState
} from '$modules/backoffice/api/registrations';

/** The longest email the server takes. */
export const STAFF_REGISTRATION_IDENTIFIER_MAX = 254;

type Message = (inputs: Record<string, never>, options: { locale: SupportedLocale }) => string;

const STATE_WORDS = {
	'no-doctor': m.backoffice_new_doctor_found,
	'in-progress': m.backoffice_new_doctor_in_progress,
	completed: m.backoffice_new_doctor_completed
} as const satisfies Record<StaffRegistrationState, Message>;

/** What the account that was found is, as a doctor. */
export function staffRegistrationStateWords(
	state: StaffRegistrationState,
	locale: SupportedLocale
): string {
	return STATE_WORDS[state]({}, { locale });
}

/** Why the lookup did not answer, in words; `null` for a session that ended, which the frame says itself. */
export function staffLookupFailureWords(
	failure: StaffRegistrationFailure,
	locale: SupportedLocale
): string | null {
	const options = { locale };
	switch (failure) {
		case 'session':
			return null;
		case 'missing':
			return m.backoffice_new_doctor_missing({}, options);
		case 'invalid':
			return m.backoffice_new_doctor_invalid({}, options);
		case 'forbidden':
			return m.backoffice_action_refused({}, options);
		case 'rate-limited':
			return m.backoffice_new_doctor_rate_limited({}, options);
		default:
			return m.backoffice_new_doctor_failed({}, options);
	}
}

/** Why the sign-up did not start, in words; `null` for a session that ended. */
export function staffStartFailureWords(
	failure: StaffRegistrationFailure,
	locale: SupportedLocale
): string | null {
	const options = { locale };
	switch (failure) {
		case 'session':
			return null;
		case 'locked':
			return m.backoffice_new_doctor_start_locked({}, options);
		case 'banned':
			return m.backoffice_new_doctor_start_banned({}, options);
		case 'forbidden':
			return m.backoffice_action_refused({}, options);
		case 'rate-limited':
			return m.backoffice_new_doctor_rate_limited({}, options);
		default:
			return m.backoffice_new_doctor_start_failed({}, options);
	}
}
