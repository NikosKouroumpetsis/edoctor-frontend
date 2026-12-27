import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	ApiError,
	httpGet,
	httpSessionAttachment,
	httpSessionDelete,
	httpSessionEnvelope,
	httpSessionFile,
	httpSessionGet,
	httpSessionPatch,
	httpSessionPost,
	httpSessionPut,
	httpSessionUpload,
	ON_BEHALF_DRAIN_MS,
	ON_BEHALF_REFUSED,
	openOnBehalf,
	type OnBehalfVisit
} from '.';

/*
 * Wave 7.2 · screens 150, 151 (`api-contract.md` §Η.1): for whom a session call is. The server is stubbed at `fetch` and at
 * `XMLHttpRequest`; made-up accounts only.
 */

const A = '0193f000-0000-7000-8000-00000000000a';
const B = '0193f000-0000-7000-8000-00000000000b';
const HEADER = 'X-Doctor-Account';

type Sent = { method: string; path: string; account: string | undefined };
let sent: Sent[] = [];
let answer: (path: string, signal?: AbortSignal) => Promise<Response>;
const ok = () => new Response(JSON.stringify({ status: 'success', data: {} }), { status: 200 });
const later = () => new Promise((done) => setTimeout(done, 5));

class Upload {
	headers: Record<string, string> = {};
	upload = { onprogress: null };
	status = 200;
	responseText = JSON.stringify({ data: {} });
	onload: (() => void) | null = null;
	method = '';
	path = '';
	open(method: string, url: string) {
		this.method = method;
		this.path = new URL(url).pathname.replace(/^.*\/api\/v1/u, '');
	}
	setRequestHeader(name: string, value: string) {
		this.headers[name] = value;
	}
	send() {
		sent.push({ method: this.method, path: this.path, account: this.headers[HEADER] });
		queueMicrotask(() => this.onload?.());
	}
	abort() {}
}

let closers: (() => void)[] = [];
beforeEach(() => {
	sent = [];
	closers = [];
	answer = async () => ok();
	vi.stubGlobal('XMLHttpRequest', Upload);
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string, init: RequestInit) => {
			const path = new URL(url).pathname.replace(/^.*\/api\/v1/u, '');
			const headers = init.headers as Record<string, string>;
			sent.push({ method: init.method ?? 'GET', path, account: headers[HEADER] });
			return answer(path, init.signal ?? undefined);
		})
	);
});
afterEach(async () => {
	for (const close of closers) close();
	await vi.waitFor(() => {
		let free = false;
		openOnBehalf(visit(A), () => (free = true))();
		expect(free).toBe(true);
	});
	await later();
	vi.unstubAllGlobals();
});

const visit = (account: string, more: Partial<OnBehalfVisit> = {}): OnBehalfVisit => ({
	account,
	judge: ({ path }) =>
		path.startsWith('/doctor/profile') ? 'account' : path.startsWith('/auth') ? 'own' : 'refused',
	run: (send) => send(),
	busy: () => false,
	...more
});
function open(account: string, more: Partial<OnBehalfVisit> = {}) {
	const opened = vi.fn();
	const close = openOnBehalf(visit(account, more), opened);
	closers.push(close);
	return { opened, close };
}
const every = () => [
	httpSessionGet('/doctor/profile'),
	httpSessionPost('/doctor/profile'),
	httpSessionPut('/doctor/profile', { body: {} }),
	httpSessionPatch('/doctor/profile', { body: {} }),
	httpSessionDelete('/doctor/profile'),
	httpSessionEnvelope('GET', '/doctor/profile'),
	httpSessionFile('/doctor/profile'),
	httpSessionAttachment('/doctor/profile'),
	httpSessionUpload('POST', '/doctor/profile', { body: {} })
];

describe('for whom a session call is', () => {
	it('🔴 with nobody visited no call has the header, whichever way it is made', async () => {
		await Promise.all(every());
		expect(sent).toHaveLength(9);
		expect(sent.filter((call) => call.account !== undefined)).toEqual([]);
	});

	it('a visit: all nine ways carry the account; the session’s own calls and a public read do not', async () => {
		open(A);
		await Promise.all(every());
		expect(sent.map((call) => call.account)).toEqual(Array(9).fill(A));
		sent = [];
		await httpSessionGet('/auth/staff/me');
		await httpGet('/doctor/public/speak-languages/options');
		expect(sent.map((call) => call.account)).toEqual([undefined, undefined]);
	});

	it('🔴 a call these pages may not make never leaves', async () => {
		open(A);
		const refusal = await httpSessionPost('/calendar-sync/connection').catch((error) => error);
		expect(refusal).toBeInstanceOf(ApiError);
		expect(refusal).toMatchObject({ status: 403, errorCode: ON_BEHALF_REFUSED });
		expect(sent).toEqual([]);
	});

	it('🔴 a call that waits for the session keeps the doctor it was pressed for', async () => {
		let renewed = () => {};
		const first = open(A, {
			run: async (send) => {
				await new Promise<void>((done) => (renewed = done));
				return send();
			}
		});
		const write = httpSessionPut('/doctor/profile', { body: {} });
		first.close();
		const second = open(B);
		await later();
		expect(second.opened).not.toHaveBeenCalled();
		renewed();
		await write;
		expect(sent).toEqual([{ method: 'PUT', path: '/doctor/profile', account: A }]);
		await vi.waitFor(() => expect(second.opened).toHaveBeenCalledOnce());
		await httpSessionGet('/doctor/profile');
		expect(sent.at(-1)?.account).toBe(B);
	});

	it('🔴 a write that follows a write goes to the same doctor, though the pages were left between them', async () => {
		const first = open(A);
		let reply = () => {};
		answer = () => new Promise((done) => (reply = () => done(ok())));
		const chain = (async () => {
			await httpSessionPost('/doctor/profile/one');
			answer = async () => ok();
			await httpSessionPost('/doctor/profile/two');
		})();
		first.close();
		const second = open(B);
		await later();
		reply();
		await chain;
		expect(sent.map(({ path, account }) => [path, account])).toEqual([
			['/doctor/profile/one', A],
			['/doctor/profile/two', A]
		]);
		await vi.waitFor(() => expect(second.opened).toHaveBeenCalledOnce());
	});

	it('the next doctor also waits for a write between its calls, and one that gave up waiting never opens', async () => {
		let writing = true;
		const first = open(A, { busy: () => writing });
		first.close();
		const gone = open(B);
		const second = open(B);
		gone.close();
		await later();
		expect(second.opened).not.toHaveBeenCalled();
		writing = false;
		await vi.waitFor(() => expect(second.opened).toHaveBeenCalledOnce());
		expect(gone.opened).not.toHaveBeenCalled();
	});

	it('a write with no answer is given up after a while, so the next doctor is not kept out', async () => {
		vi.useFakeTimers();
		try {
			answer = (_, signal) =>
				new Promise((_done, fail) =>
					signal?.addEventListener('abort', () => fail(new Error('aborted')))
				);
			const first = open(A);
			const lost = httpSessionPost('/doctor/profile').catch((error) => error);
			first.close();
			const second = open(B);
			await vi.advanceTimersByTimeAsync(ON_BEHALF_DRAIN_MS - 100);
			expect(second.opened).not.toHaveBeenCalled();
			await vi.advanceTimersByTimeAsync(300);
			expect(await lost).toMatchObject({ status: 0 });
			expect(second.opened).toHaveBeenCalledOnce();
			second.close();
			await vi.advanceTimersByTimeAsync(100);
		} finally {
			vi.useRealTimers();
		}
	});

	it('hears of each accepted write, of no read and of no refusal', async () => {
		const onWritten = vi.fn();
		open(A, { onWritten });
		await httpSessionGet('/doctor/profile');
		await httpSessionPatch('/doctor/profile', { body: {} });
		answer = async () => new Response('{}', { status: 422 });
		await httpSessionPatch('/doctor/profile', { body: {} }).catch(() => undefined);
		expect(onWritten).toHaveBeenCalledExactlyOnceWith({ method: 'PATCH', path: '/doctor/profile' });
	});

	it('one call may name its account by itself, with no visit open', async () => {
		await httpSessionPost('/doctor/onboarding/start', { body: {}, onBehalfOf: B });
		expect(sent).toEqual([{ method: 'POST', path: '/doctor/onboarding/start', account: B }]);
	});

	it('an account that is no server id opens nothing', () => {
		expect(() => openOnBehalf(visit('x\r\nCookie: 1'), () => {})).toThrow('Not an account');
	});
});
