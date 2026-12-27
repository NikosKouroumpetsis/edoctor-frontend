import { ApiError } from '$shared/lib/http';

/** Why a description was not saved, as facts: the session ended, words the server refuses, too many tries; else lost. */
export type DoctorDescriptionFailure = 'session' | 'refused' | 'rate-limited' | 'unknown';

export function readDoctorDescriptionFailure(error: unknown): DoctorDescriptionFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	if (error.status === 401) return 'session';
	if (error.status === 429) return 'rate-limited';
	return error.status >= 400 && error.status < 500 ? 'refused' : 'unknown';
}
