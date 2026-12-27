import { ApiError } from '$shared/lib/http';
import { isStaffSessionOver } from '$modules/backoffice/api/client';
import type { StaffHistoryFailure } from './types';

/**
 * Why a read of the history was refused: the session ended, the role may not read it, no such action — anything else
 * (an outage, a server's error) is `unknown` and may be asked again.
 */
export function readStaffHistoryFailure(error: unknown): StaffHistoryFailure {
	if (isStaffSessionOver(error)) return 'session';
	if (!(error instanceof ApiError)) return 'unknown';
	if (error.status === 403) return 'denied';
	// An id the server would not take is an address that leads nowhere, as an unknown one.
	return [400, 404, 422].includes(error.status) ? 'missing' : 'unknown';
}
