import { formatCalendarDay } from '$shared/lib/calendar-day';
import { ApiError, type ApiErrorDetails } from '$shared/lib/http';
import { readInstant } from '$shared/lib/instant';
import { isOwnAccountRefusal } from '$modules/backoffice/api/refusal';
import { readStaffLicenseCategory } from './map';
import type { StaffLicensesFailure } from './types';

/**
 * A day the server would not take (`LicenseTermRefusal`), by the word and the facts its 422 names; one without the facts its
 * word needs is a field the server will not take.
 */
function readRefusedDay(details: ApiErrorDetails | undefined): StaffLicensesFailure {
	const invalid: StaffLicensesFailure = { kind: 'invalid' };
	const { refusal, category, currentEndsAt, latestUntil, nextStartsAt } = details ?? {};
	switch (refusal) {
		case 'IN_THE_PAST':
			return { kind: 'past' };
		case 'TOO_FAR':
			return typeof latestUntil === 'string' && formatCalendarDay(latestUntil, 'el', {})
				? { kind: 'too-far', latestUntil }
				: invalid;
		case 'PAST_NEXT_START': {
			const starts = readInstant(nextStartsAt);
			return starts ? { kind: 'past-next', nextStartsAt: starts } : invalid;
		}
		case 'NOT_AFTER_CURRENT_END': {
			const named = readStaffLicenseCategory(category);
			const ends = readInstant(currentEndsAt);
			return named && ends ? { kind: 'ends-later', category: named, currentEndsAt: ends } : invalid;
		}
		default:
			return invalid;
	}
}

/** Why a read or a write of the licences was refused (`api-contract.md` §Ε), from its status and a 422's facts. */
export function readStaffLicensesFailure(error: unknown): StaffLicensesFailure {
	if (!(error instanceof ApiError)) return { kind: 'unknown' };
	switch (error.status) {
		case 401:
			return { kind: 'session' };
		case 403:
			return { kind: isOwnAccountRefusal(error) ? 'own-account' : 'forbidden' };
		case 404:
			return { kind: 'gone' };
		case 409:
			return { kind: 'conflict' };
		case 429:
			return { kind: 'rate-limited' };
		case 400:
		case 422:
			return readRefusedDay(error.details);
		default:
			return { kind: 'unknown' };
	}
}
