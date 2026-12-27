import { ApiError } from '$shared/lib/http';
import { isStaffSessionOver } from '$modules/backoffice/api/client';
import type { StaffTeamFailure } from './types';

const ALREADY_EXISTS = 'EC415';
const LAST_ADMIN = /last ADMIN/iu;
const EMAIL_BANNED = 'USER_LOCKED';

/**
 * Why a write of the team was refused, by the server's status and code; its words only to tell the last
 * admin from a value it would not take (both `422`). Never drawn: the page has its own words for each.
 */
export function readStaffTeamFailure(error: unknown): StaffTeamFailure {
	if (!(error instanceof ApiError)) return 'unknown';
	const { status, errorCode, message } = error;
	if (isStaffSessionOver(error)) return 'session';
	if (LAST_ADMIN.test(message)) return 'last-admin';
	if (status === 403) return errorCode === EMAIL_BANNED ? 'banned-email' : 'forbidden';
	if (status === 404) return 'gone';
	if (status === 409) return errorCode === ALREADY_EXISTS ? 'taken' : 'changed';
	if (status === 429) return 'rate-limited';
	if (status === 502) return 'mail';
	return status === 400 || status === 422 ? 'invalid' : 'unknown';
}
