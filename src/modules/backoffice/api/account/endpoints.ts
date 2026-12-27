import { ApiError } from '$shared/lib/http';
import { isUuid } from '$shared/lib/ids';
import { staffGet, staffPost, staffSessionRenewed } from '$modules/backoffice/api/client';
import { mapMyStaffSessions, mapRecoveryCodes, mapStaffAccount, mapStaffPhoneSetup } from './map';
import type { StaffAccountFacts, StaffPhoneSetup, StaffSessionFacts } from './types';

const ME_PATH = '/auth/staff/me';
const SESSIONS_PATH = '/auth/sessions/me';

/** An answer that is not what the contract says is a call that did not go through, never half an answer. */
function known<Facts>(facts: Facts | null, path: string): Facts {
	if (facts === null) throw new ApiError('Not the answer of the contract', 0, path);
	return facts;
}

/** Who I am in the team, with my second step (`GET /auth/staff/me`). */
export async function readMyStaffAccount(signal?: AbortSignal): Promise<StaffAccountFacts> {
	return known(mapStaffAccount(await staffGet<unknown>(ME_PATH, { signal })), ME_PATH);
}

/** The devices I am signed in from, this one first (`GET /auth/sessions/me`). */
export async function listMyStaffSessions(signal?: AbortSignal): Promise<StaffSessionFacts[]> {
	return known(
		mapMyStaffSessions(await staffGet<unknown>(SESSIONS_PATH, { signal })),
		SESSIONS_PATH
	);
}

/** «Αποσύνδεση» of ONE other device; the id is checked again before it goes into the address. */
export async function endMyStaffSession(sessionId: string): Promise<void> {
	if (!isUuid(sessionId)) throw new ApiError('Not a session id', 404, SESSIONS_PATH);
	await staffPost<unknown>(`${SESSIONS_PATH}/${encodeURIComponent(sessionId)}/end`, { body: {} });
}

/** «Αποσύνδεση των άλλων»: every device but this one, which gets new cookies. */
export async function endMyOtherStaffSessions(): Promise<void> {
	await staffPost<unknown>(`${ME_PATH}/sessions/end-others`, { body: {} });
	staffSessionRenewed();
}

/** A new password with the current one; the server signs every other device out and gives this one new cookies. */
export async function changeMyStaffPassword(input: {
	currentPassword: string;
	newPassword: string;
}): Promise<void> {
	await staffPost<unknown>(`${ME_PATH}/password`, {
		body: { currentPassword: input.currentPassword, newPassword: input.newPassword }
	});
	staffSessionRenewed();
}

/** The first half of a new phone: a code of the phone I have, or one of need, for what the new one scans. */
export async function startMyPhoneReplacement(code: string): Promise<StaffPhoneSetup> {
	const path = `${ME_PATH}/second-step/replace/start`;
	return known(mapStaffPhoneSetup(await staffPost<unknown>(path, { body: { code } })), path);
}

/** The second half: six digits of the NEW phone. The eight new codes of need come once, with this answer. */
export async function confirmMyPhoneReplacement(ticket: string, code: string): Promise<string[]> {
	const path = `${ME_PATH}/second-step/replace/confirm`;
	const answer = await staffPost<unknown>(path, { body: { ticket, code } });
	staffSessionRenewed();
	return known(mapRecoveryCodes(answer), path);
}

/** Eight new codes of need, for a code of my phone or one of need; the old ones stop working at once. */
export async function renewMyRecoveryCodes(code: string): Promise<string[]> {
	const path = `${ME_PATH}/recovery-codes`;
	return known(mapRecoveryCodes(await staffPost<unknown>(path, { body: { code } })), path);
}
