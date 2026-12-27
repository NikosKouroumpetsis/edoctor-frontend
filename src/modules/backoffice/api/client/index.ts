import {
	ApiError,
	httpSessionDelete,
	httpSessionGet,
	httpSessionPatch,
	httpSessionPost,
	httpSessionPut,
	type HttpSessionOptions
} from '$shared/lib/http';
import { personalQueryMeta } from '$shared/query';
import {
	forgetStaffRenewal,
	readStaffRenewal,
	writeStaffRenewal
} from '$shared/storage/staff-session-storage';

const STAFF_ME_PATH = '/auth/staff/me';

/** How long the server's active token of the team lives: after it, the next call is the one that renews the session. */
export const STAFF_RENEWAL_MS = 5 * 60_000;

/** After a renewal that was lost, movement tries again after this long, twice as long each time, up to a minute. */
const RETRY_FIRST_MS = 2_000;
const RETRY_LAST_MS = 60_000;

/** The refusal of the server's sign-in gate; a `401` with another code answers what was written (a wrong password). */
const NO_SESSION_CODE = 'EC401';

/**
 * The connection of this browser tab: WHEN the session was last renewed, never what was read. Written only by the calls
 * below, which only a browser makes (the cookies live on the API, U-80.1 Ε6), so the page's server never touches it. The
 * same instant is kept for the other tabs and for a reload (`staff-session-storage`), since the cookies are one. `epoch` grows with every session: what an older one still answers changes nothing of the new one.
 */
const connection: {
	renewedAt: number | null;
	renewing: Promise<void> | null;
	/** Renewals lost in a row, and when movement may try the next one. */
	lost: number;
	retryAt: number;
	ended: boolean;
	epoch: number;
	listeners: Set<() => void>;
} = {
	renewedAt: null,
	renewing: null,
	lost: 0,
	retryAt: 0,
	ended: false,
	epoch: 0,
	listeners: new Set()
};

/** Whether an error says that the session itself is over, never that a word of the person's was wrong. */
export function isStaffSessionOver(error: unknown): boolean {
	return (
		error instanceof ApiError &&
		error.status === 401 &&
		(error.errorCode === undefined || error.errorCode === NO_SESSION_CODE)
	);
}

/** The server refused the session: whoever listens learns it once, however many calls were refused together. */
function sessionEnded() {
	connection.renewedAt = null;
	forgetStaffRenewal();
	if (connection.ended) return;
	connection.ended = true;
	for (const listener of [...connection.listeners]) listener();
}

/** A call's answer, with the end of the session made known to the frame before the caller hears it. */
async function watched<T>(call: Promise<T>): Promise<T> {
	const { epoch } = connection;
	try {
		const answer = await call;
		if (epoch === connection.epoch) connection.ended = false;
		return answer;
	} catch (error) {
		if (epoch === connection.epoch && isStaffSessionOver(error)) sessionEnded();
		throw error;
	}
}

/** The newest renewal this browser knows of, by this tab or any other; an instant of the future is none. */
function lastRenewal(now: number): number | null {
	const own =
		connection.renewedAt !== null && connection.renewedAt <= now ? connection.renewedAt : 0;
	return Math.max(own, readStaffRenewal(now) ?? 0) || null;
}

function isRenewalDue(): boolean {
	const now = Date.now();
	const last = lastRenewal(now);
	return last === null || now - last >= STAFF_RENEWAL_MS;
}

/** The server gave this browser new cookies just now, on whatever answer (a renewal, a new password). */
export function staffSessionRenewed(): void {
	connection.renewedAt = Date.now();
	connection.lost = 0;
	connection.retryAt = 0;
	writeStaffRenewal(connection.renewedAt);
}

function renewalLost() {
	const wait = Math.min(RETRY_LAST_MS, RETRY_FIRST_MS * 2 ** connection.lost);
	connection.lost += 1;
	connection.retryAt = Date.now() + wait;
}

/**
 * Wave 7 (`140-web-contract.md` §4): the ONE renewal of the team's session. The active token lives 5 minutes and the server
 * takes at most 5 renewals of the same token in 10 seconds, so when it is due a single `GET /auth/staff/me` goes first and
 * every other call waits for it. Nothing leaves while the session is fresh, not even right after a reload.
 */
export function keepStaffSession(): Promise<void> {
	if (connection.renewing) return connection.renewing;
	if (!isRenewalDue()) return Promise.resolve();
	const { epoch } = connection;
	const renewing = watched(httpSessionGet<unknown>(STAFF_ME_PATH))
		.then(
			() => {
				if (epoch === connection.epoch) staffSessionRenewed();
			},
			(error: unknown) => {
				if (epoch === connection.epoch) renewalLost();
				throw error;
			}
		)
		.finally(() => {
			if (connection.renewing === renewing) connection.renewing = null;
		});
	connection.renewing = renewing;
	return renewing;
}

/**
 * The same renewal for somebody who moves without asking for anything: nobody waits for its answer, so a server that is down
 * is asked again after 2 seconds, then 4, up to once a minute. A call of the member's own never waits for this.
 */
export function renewStaffSessionWhileMoving(): void {
	const wait = connection.retryAt - Date.now();
	if (wait > 0 && wait <= RETRY_LAST_MS) return;
	keepStaffSession().catch(() => undefined);
}

/** Tells the frame that the session ended on the server (a `401`), once until a call is accepted again. */
export function onStaffSessionEnded(listener: () => void): () => void {
	connection.listeners.add(listener);
	return () => {
		connection.listeners.delete(listener);
	};
}

/** Another session, or none, from here on: the next call renews first. */
export function forgetStaffSession(): void {
	connection.renewedAt = null;
	connection.renewing = null;
	connection.lost = 0;
	connection.retryAt = 0;
	forgetStaffRenewal();
	connection.ended = false;
	connection.epoch += 1;
}

/**
 * What every call of the team goes through: the one renewal when it is due, and the end of the session told to the frame. A
 * doctor's own pages opened for that doctor (screens 150, 151) send theirs through it too.
 */
export async function throughStaffSession<T>(send: () => Promise<T>): Promise<T> {
	await keepStaffSession();
	return watched(send());
}

type SessionCall = <T>(path: string, options?: HttpSessionOptions) => Promise<T>;

/** A call of the backoffice: the renewal first when it is due, then the call itself, once. */
async function staffCall<T>(
	call: SessionCall,
	path: string,
	options: HttpSessionOptions
): Promise<T> {
	return throughStaffSession(() => call<T>(path, options));
}

/** Every call of the backoffice goes through these five: the API's cookies, the one renewal, a `401` to the frame. */
export function staffGet<T>(path: string, options: HttpSessionOptions = {}): Promise<T> {
	return staffCall<T>(httpSessionGet, path, options);
}

export function staffPost<T>(path: string, options: HttpSessionOptions = {}): Promise<T> {
	return staffCall<T>(httpSessionPost, path, options);
}

export function staffPut<T>(path: string, options: HttpSessionOptions = {}): Promise<T> {
	return staffCall<T>(httpSessionPut, path, options);
}

export function staffPatch<T>(path: string, options: HttpSessionOptions = {}): Promise<T> {
	return staffCall<T>(httpSessionPatch, path, options);
}

export function staffDelete<T = void>(path: string, options: HttpSessionOptions = {}): Promise<T> {
	return staffCall<T>(httpSessionDelete, path, options);
}

/** An answer that asking again cannot change: no session, no right, nothing there, or words the server refuses. */
const FINAL_ANSWERS = [400, 401, 403, 404, 409, 422];

/**
 * What every read of the backoffice wears: personal (a sign-out leaves none of it in the tab), and asked again once only
 * for an answer that may change (an outage, a `429`).
 */
export const staffQueryDefaults = {
	meta: personalQueryMeta,
	retry: (count: number, error: Error) =>
		!(error instanceof ApiError && FINAL_ANSWERS.includes(error.status)) && count < 1
};
