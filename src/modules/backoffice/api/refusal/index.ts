import { ApiError } from '$shared/lib/http';

// The server's own words (`access/own-account`, `commands/ban`): a `403` of these carries the code of every other one.
const OWN_ACCOUNT = /\bown doctor account\b|\byour own account\b/iu;

/**
 * 🔴 A `403` to a press is not always a role that may not: nobody decides on the doctor's account that is their own — an
 * approval, a licence, a ban. The words are read, never drawn; `tests/architecture/server-words` keeps them the server's.
 */
export function isOwnAccountRefusal(error: unknown): boolean {
	return error instanceof ApiError && error.status === 403 && OWN_ACCOUNT.test(error.message);
}
