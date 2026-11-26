import { ApiError } from '$shared/lib/http';
import type { DoctorAvailabilityFailure } from './types';

// The server's codes, each a whole word at the end of its message (`w53-b4` §8.5: «Validation Error: …», «Already exist: …»).
const CODES: readonly [RegExp, DoctorAvailabilityFailure][] = [
	[/\bAVAILABILITY_DAY_IN_VACATION\b/u, 'day-in-vacation'],
	[/\bAVAILABILITY_OVERRIDE_IN_VACATION\b/u, 'day-in-vacation'],
	[/\bAVAILABILITY_HOURS_REQUIRED\b/u, 'hours-required'],
	[/\bOFFICE_PHONE_REQUIRED\b/u, 'phone-required'],
	[/\bAVAILABILITY_DATE_IN_PAST\b/u, 'date-in-past'],
	[/\bAVAILABILITY_VACATION_TOO_LONG\b/u, 'too-long'],
	[/\bAVAILABILITY_VACATION_LAST_BEFORE_FIRST\b/u, 'last-before-first'],
	[/\bAVAILABILITY_SCHEDULE_REQUIRED\b/u, 'schedule-required'],
	[/\bAVAILABILITY_OVERRIDE_LIMIT_REACHED\b/u, 'limit'],
	[/\bAVAILABILITY_DAY_NOT_FOUND\b/u, 'not-found']
];

/**
 * 🔴 D-W53-63 / 70.5 (`w53-b4` §8.5): why a write of the hours was refused — the session (401), no right (403: an office
 * or a schedule that is not the doctor's, a vacation of another, no licence), too many writes (429), else the server's
 * own code at the end of its message, as a whole word; any other refusal is a set out of shape (`invalid`) or nobody
 * decided (`unknown`). The page says it in its words and keeps what was typed.
 */
export function readDoctorAvailabilityFailure(error: unknown): DoctorAvailabilityFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	const { status, message } = error;
	if (status === 401) return 'session';
	if (status === 403) return 'forbidden';
	if (status === 429) return 'rate-limited';
	const coded = CODES.find(([code]) => code.test(message));
	if (coded) return coded[1];
	if (status === 422) return 'invalid';
	return 'unknown';
}
