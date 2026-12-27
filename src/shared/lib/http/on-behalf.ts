import { isUuid } from '$shared/lib/ids';
import type { HttpSessionMethod } from './index';

/** One session call, as a visit judges it: its method and its path (no query, no origin). */
export type OnBehalfCall = { method: HttpSessionMethod; path: string };

/**
 * Whose a call of this tab is while a visit is open: the visited account's (`account`), the signed-in person's own (`own`),
 * or nobody's (`refused`: it never leaves, so nothing is written to the wrong account by a page that forgot about it).
 */
export type OnBehalfVerdict = 'account' | 'own' | 'refused';

/** Wave 7.2 · screens 150, 151: whose account the pages work for, and what each of its calls goes through. */
export type OnBehalfVisit = {
	/** The doctor's account (`tenantUserId`), the value of `X-Doctor-Account`. */
	account: string;
	judge: (call: OnBehalfCall) => OnBehalfVerdict;
	/** Runs a call of the account: the session's renewal first, its end told to the frame. */
	run: <T>(send: () => Promise<T>) => Promise<T>;
	/** Whether the visit's pages are still in the middle of a write no call of which is out right now. */
	busy: () => boolean;
	/** A call of the account that is no `GET` was accepted. */
	onWritten?: (call: OnBehalfCall) => void;
};

type Lease = {
	visit: OnBehalfVisit;
	calls: number;
	closing: boolean;
	abort: AbortController;
	onOpen: () => void;
};

/** How long a visit that closed waits for its own writes before it gives them up. */
export const ON_BEHALF_DRAIN_MS = 10_000;
const DRAIN_POLL_MS = 50;

/**
 * The visit of this tab, and those that wait for it to end. Only a page of the browser opens one (an effect), so the page's
 * server never touches it; without one every call is exactly what it was.
 */
let current: Lease | null = null;
let waiting: Lease[] = [];

function open(lease: Lease) {
	current = lease;
	lease.onOpen();
}

function release(lease: Lease) {
	if (current !== lease) return;
	current = null;
	const next = waiting.shift();
	if (next) open(next);
}

/** Lets go of a visit that closed once nothing of it is out, looking again a moment later: a write may follow a write. */
function drain(lease: Lease, since: number) {
	const quiet = () => lease.calls === 0 && !lease.visit.busy();
	const look = () => {
		if (quiet()) return release(lease);
		if (Date.now() - since >= ON_BEHALF_DRAIN_MS) {
			if (lease.abort.signal.aborted && lease.calls === 0) return release(lease);
			lease.abort.abort();
		}
		setTimeout(look, DRAIN_POLL_MS);
	};
	setTimeout(look, 0);
}

/**
 * Opens a visit as soon as the one before it has ended (at once with none), and answers what closes it. 🔴 One doctor at a
 * time: the late write of a page that was left still goes to its own doctor, and the next doctor's pages wait for it.
 */
export function openOnBehalf(visit: OnBehalfVisit, onOpen: () => void): () => void {
	if (!isUuid(visit.account)) throw new Error('Not an account');
	const lease: Lease = {
		visit,
		calls: 0,
		closing: false,
		abort: new AbortController(),
		onOpen
	};
	if (current === null) open(lease);
	else waiting = [...waiting, lease];
	return () => {
		if (lease.closing) return;
		lease.closing = true;
		if (current === lease) drain(lease, Date.now());
		else waiting = waiting.filter((entry) => entry !== lease);
	};
}

/** What a call of the account carries more than any other: whose it is, and the signal that gives up a late one. */
export type OnBehalfSend = { headers: Record<string, string>; signal?: AbortSignal };

/** The one place that writes the header (`X-Doctor-Account`). */
export function onBehalfHeaders(account: string): Record<string, string> {
	return { 'X-Doctor-Account': account };
}

/**
 * Sends one session call for whom it is, decided the moment it is made: what the person opens next never changes it.
 * `refuse` answers for a call that may not leave.
 */
export function sendForWhom<T>(
	call: OnBehalfCall,
	send: (extra: OnBehalfSend) => Promise<T>,
	refuse: () => Error
): Promise<T> {
	const lease = current;
	const verdict = lease?.visit.judge(call) ?? 'own';
	if (lease === null || verdict === 'own') return send({ headers: {} });
	if (verdict === 'refused') return Promise.reject(refuse());

	const { visit, abort } = lease;
	const extra = { headers: onBehalfHeaders(visit.account), signal: abort.signal };
	lease.calls += 1;
	return visit
		.run(() => send(extra))
		.then((answer) => {
			if (call.method !== 'GET') visit.onWritten?.(call);
			return answer;
		})
		.finally(() => {
			lease.calls -= 1;
		});
}
