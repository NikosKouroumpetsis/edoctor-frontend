import { ApiError } from '$shared/lib/http';
import { isOwnAccountRefusal } from '$modules/backoffice/api/refusal';
import type { StaffDoctorWriteFailure } from './types';

const TEAM_MEMBER = /\bremoved from the team, not banned\b/iu;
const TEAM_ADMIN = /\bonly an ADMIN may modify\b/iu;

/** What a `403` to a press is about, by the server's own words; `forbidden` when it does not say. */
function readForbidden(error: ApiError): StaffDoctorWriteFailure {
	if (isOwnAccountRefusal(error)) return 'own-account';
	if (TEAM_MEMBER.test(error.message)) return 'team-member';
	return TEAM_ADMIN.test(error.message) ? 'team-admin' : 'forbidden';
}

/** Why a write of the card was refused: its status, and for a `403` whose account it is about. */
export function readStaffDoctorWriteFailure(error: unknown): StaffDoctorWriteFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	switch (error.status) {
		case 401:
			return 'session';
		case 403:
			return readForbidden(error);
		case 404:
			return 'missing';
		case 409:
			return 'conflict';
		case 400:
		case 422:
			return 'invalid';
		case 429:
			return 'rate-limited';
		default:
			return 'unknown';
	}
}
