import { ApiError, httpSessionGet, httpSessionPost } from '$shared/lib/http';
import { staffRoles, type SessionStaff } from '$shared/state/session';
import { readSecondStepChallenge, type SecondStepChallenge } from '$modules/auth/api/second-step';

export const STAFF_SELF_PATH = '/auth/staff/me';
const INVITATIONS_PATH = '/auth/staff-invitations';

// Long enough for any real name or mask, short enough that a broken answer cannot grow what a page draws.
const MAX_FIELD_LENGTH = 120;
// The refusals that say «this account is not of the team»; a server without the route knows no team at all.
const NOT_STAFF_STATUSES = [403, 404];

/** When the session ends: after so long without a request, and at `endsAt` whatever happens (`null` when unsaid). */
export type StaffSessionLimits = { idleSeconds: number; endsAt: string | null };

/**
 * Screen 140: who of the eDoctor team the cookies belong to — `none` the server SAID it is no member of it, `ended` the
 * session is over (a sign-in without its second step, or one that ran out).
 */
export type StaffSelfFacts =
	| { kind: 'staff'; staff: SessionStaff; session: StaffSessionLimits }
	| { kind: 'none' }
	| { kind: 'ended' };

const record = (value: unknown): Record<string, unknown> =>
	typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};

const text = (value: unknown): string | null =>
	typeof value === 'string' && value.trim() && value.trim().length <= MAX_FIELD_LENGTH
		? value.trim()
		: null;

// 🔴 U-168: the sign-in address only as the server hides it; a whole one is no value.
const mask = (value: unknown): string | null => {
	const masked = text(value);
	return masked?.includes('***') ? masked : null;
};

const DEFAULT_IDLE_SECONDS = 30 * 60;

/** A `200` without a known role is no answer at all: it says neither «of the team» nor «not of it», so it is a failure. */
export function mapStaffSelf(value: unknown): Extract<StaffSelfFacts, { kind: 'staff' }> {
	const view = record(value);
	const role = staffRoles.find((entry) => entry === view.role);
	const tenantUserId = text(view.tenantUserId);
	if (!role || !tenantUserId) throw new Error('Unreadable answer about the team');
	const session = record(view.session);
	const idle = session.idleSeconds;
	const endsAt = text(session.endsAt);
	return {
		kind: 'staff',
		staff: {
			tenantUserId,
			role,
			firstName: text(view.firstName),
			lastName: text(view.lastName),
			maskedLoginEmail: mask(view.loginEmailMasked)
		},
		session: {
			idleSeconds: typeof idle === 'number' && idle > 0 ? idle : DEFAULT_IDLE_SECONDS,
			endsAt: endsAt && !Number.isNaN(Date.parse(endsAt)) ? endsAt : null
		}
	};
}

/** `GET /auth/staff/me`: the server renews the cookies on it. A refusal is an answer; an outage is thrown. */
export async function getStaffSelf(signal?: AbortSignal): Promise<StaffSelfFacts> {
	try {
		return mapStaffSelf(await httpSessionGet<unknown>(STAFF_SELF_PATH, { signal }));
	} catch (error) {
		if (error instanceof ApiError && error.status === 401) return { kind: 'ended' };
		if (error instanceof ApiError && NOT_STAFF_STATUSES.includes(error.status)) {
			return { kind: 'none' };
		}
		throw error;
	}
}

/** The email a working invitation was sent to; nothing is spent. */
export async function openStaffInvitation(token: string): Promise<{ email: string | null }> {
	const answer = await httpSessionPost<unknown>(`${INVITATIONS_PATH}/open`, { body: { token } });
	const email = record(answer).email;
	return { email: typeof email === 'string' && email.length <= 254 ? email.trim() || null : null };
}

/** Makes the invited member's account with its password; the answer is a ticket to connect the phone, never a session. */
export async function acceptStaffInvitation(
	token: string,
	password: string
): Promise<SecondStepChallenge> {
	const answer = await httpSessionPost<unknown>(`${INVITATIONS_PATH}/accept`, {
		body: { token, password }
	});
	const challenge = readSecondStepChallenge(record(answer).secondStep);
	if (!challenge) throw new Error('Unreadable answer to the invitation');
	return challenge;
}
