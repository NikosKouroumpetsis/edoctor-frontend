import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { staffRenewalStorageKey } from '$shared/config/env';
import { ApiError } from '$shared/lib/http';
import { readStaffRenewal, writeStaffRenewal } from '$shared/storage/staff-session-storage';
import {
	forgetStaffSession,
	isStaffSessionOver,
	keepStaffSession,
	onStaffSessionEnded,
	renewStaffSessionWhileMoving,
	staffDelete,
	staffGet,
	staffPatch,
	staffPost,
	staffPut,
	staffQueryDefaults,
	staffSessionRenewed
} from '.';

const MINUTE = 60_000;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const ok = (data: unknown = {}) => json({ status: 'success', data });
const refused = (status: number, errorCode?: string) =>
	json({ errorCode, errorMessage: 'x' }, status);

type Answer = (path: string, init: RequestInit) => Response | Promise<Response>;

/** The API of a test: which paths were asked, and what each answers. */
function api(answer: Answer = () => ok()) {
	const asked: string[] = [];
	const spy = vi.fn(async (url: string, init: RequestInit = {}) => {
		const path = new URL(url).pathname.replace('/api/v1', '');
		asked.push(`${init.method} ${path}`);
		return answer(path, init);
	});
	vi.stubGlobal('fetch', spy);
	return { asked, spy };
}

const renewals = (asked: string[]) => asked.filter((call) => call === 'GET /auth/staff/me').length;

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(new Date('2026-12-26T08:00:00Z'));
	forgetStaffSession();
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('backoffice/api/client (wave 7, `140-web-contract.md` §4)', () => {
	it('🔴 12 calls together after 6 minutes: ONE renewal, before all of them, and 12 answers', async () => {
		const { asked } = api((path) => ok(path));
		await staffGet('/license/a');
		expect(renewals(asked)).toBe(1);
		vi.advanceTimersByTime(6 * MINUTE);
		asked.length = 0;
		const paths = Array.from({ length: 12 }, (_, index) => `/doctor/backoffice/${index}`);
		await expect(Promise.all(paths.map((path) => staffGet(path)))).resolves.toEqual(paths);
		expect(asked).toHaveLength(13);
		expect(asked[0]).toBe('GET /auth/staff/me');
		expect(renewals(asked)).toBe(1);
	});

	it('within the 5 minutes a call goes alone; at 5 minutes the renewal goes first', async () => {
		const { asked } = api();
		await staffGet('/a');
		vi.advanceTimersByTime(5 * MINUTE - 1);
		await staffGet('/b');
		expect(renewals(asked)).toBe(1);
		vi.advanceTimersByTime(1);
		await staffGet('/c');
		expect(renewals(asked)).toBe(2);
		expect(asked).toEqual([
			'GET /auth/staff/me',
			'GET /a',
			'GET /b',
			'GET /auth/staff/me',
			'GET /c'
		]);
	});

	it('movement without a call renews on its own, once per 5 minutes', async () => {
		const { asked } = api();
		await Promise.all([keepStaffSession(), keepStaffSession()]);
		await keepStaffSession();
		expect(asked).toEqual(['GET /auth/staff/me']);
	});

	it('a computer’s clock set back renews, never trusts an instant of the future', async () => {
		const { asked } = api();
		await staffGet('/a');
		vi.setSystemTime(new Date('2026-12-26T07:00:00Z'));
		await staffGet('/b');
		expect(renewals(asked)).toBe(2);
	});

	it('🔴 m1: after a reload the age of the cookies is known: nothing extra before the 5 minutes, then ONE renewal for all', async () => {
		const { asked } = api();
		// The page of before renewed 4 minutes ago; a reload empties the memory of the page, never the browser's.
		writeStaffRenewal(Date.now() - 4 * MINUTE);
		await staffGet('/a');
		expect(asked).toEqual(['GET /a']);
		vi.advanceTimersByTime(MINUTE);
		asked.length = 0;
		await Promise.all(['/a', '/b', '/c', '/d', '/e', '/f', '/g'].map((path) => staffGet(path)));
		expect(asked[0]).toBe('GET /auth/staff/me');
		expect(asked).toHaveLength(8);
		expect(readStaffRenewal(Date.now())).toBe(Date.now());
	});

	it('m1: another tab’s renewal, or an answer with new cookies, counts for this one too', async () => {
		const { asked } = api();
		await staffGet('/a');
		vi.advanceTimersByTime(4 * MINUTE);
		writeStaffRenewal(Date.now());
		vi.advanceTimersByTime(4 * MINUTE);
		await staffGet('/b');
		expect(renewals(asked)).toBe(1);
		staffSessionRenewed();
		vi.advanceTimersByTime(4 * MINUTE);
		await staffGet('/c');
		expect(renewals(asked)).toBe(1);
	});

	it('🔴 m1 (negative): the end of the session forgets the instant, so the next one never trusts it', async () => {
		api((path) => (path === '/a' ? refused(401, 'EC401') : ok()));
		await expect(staffGet('/a')).rejects.toMatchObject({ status: 401 });
		expect(window.localStorage.getItem(staffRenewalStorageKey)).toBeNull();
		writeStaffRenewal(Date.now());
		forgetStaffSession();
		expect(window.localStorage.getItem(staffRenewalStorageKey)).toBeNull();
	});

	it('🔴 m7: movement waits after a renewal that was lost; a call of the member’s own never does', async () => {
		const { asked } = api(() => {
			throw new TypeError('offline');
		});
		await expect(keepStaffSession()).rejects.toMatchObject({ status: 0 });
		renewStaffSessionWhileMoving();
		vi.advanceTimersByTime(1_999);
		renewStaffSessionWhileMoving();
		expect(asked).toHaveLength(1);
		await expect(staffGet('/a')).rejects.toMatchObject({ status: 0 });
		expect(asked).toHaveLength(2);
		vi.advanceTimersByTime(3_999);
		renewStaffSessionWhileMoving();
		expect(asked).toHaveLength(2);
		vi.advanceTimersByTime(1);
		renewStaffSessionWhileMoving();
		expect(asked).toHaveLength(3);
	});

	it('every method carries the cookies, its own body and its reservation key', async () => {
		const { asked, spy } = api();
		await staffPost('/p', { body: { a: 1 }, idempotencyKey: 'key-12345678' });
		await staffPut('/u', { body: { b: 1 } });
		await staffPatch('/t', { body: { c: 1 } });
		await staffDelete('/d', { body: { reason: 'x' } });
		expect(asked.slice(1)).toEqual(['POST /p', 'PUT /u', 'PATCH /t', 'DELETE /d']);
		const init = spy.mock.calls[1][1];
		expect(init).toMatchObject({ credentials: 'include', body: '{"a":1}' });
		expect(init?.headers).toMatchObject({ 'Idempotency-Key': 'key-12345678' });
		expect(spy.mock.calls[4][1]).toMatchObject({ body: '{"reason":"x"}' });
	});

	it('🔴 a `401` ends the session: the frame learns it once, no call is asked twice', async () => {
		const { asked } = api((path) => (path === '/auth/staff/me' ? ok() : refused(401, 'EC401')));
		const ended = vi.fn();
		const stop = onStaffSessionEnded(ended);
		const answers = await Promise.allSettled([staffGet('/a'), staffGet('/b'), staffPost('/c')]);
		expect(answers.map((answer) => answer.status)).toEqual(['rejected', 'rejected', 'rejected']);
		expect(ended).toHaveBeenCalledTimes(1);
		expect(asked).toHaveLength(4);
		stop();
	});

	it('🔴 a `401` of the renewal: none of the calls that waited for it leaves', async () => {
		const { asked } = api(() => refused(401));
		const ended = vi.fn();
		const stop = onStaffSessionEnded(ended);
		const answers = await Promise.allSettled([staffGet('/a'), staffPost('/b')]);
		expect(answers.every((answer) => answer.status === 'rejected')).toBe(true);
		expect(asked).toEqual(['GET /auth/staff/me']);
		expect(ended).toHaveBeenCalledTimes(1);
		stop();
	});

	it('🔴 (negative) a wrong password or a wrong code is a `401` with a code of its own: the session lives', async () => {
		api((path) => (path === '/auth/staff/me' ? ok() : refused(401, 'EC412')));
		const ended = vi.fn();
		const stop = onStaffSessionEnded(ended);
		await expect(staffPost('/auth/staff/me/password')).rejects.toMatchObject({
			status: 401,
			errorCode: 'EC412'
		});
		expect(ended).not.toHaveBeenCalled();
		expect(isStaffSessionOver(new ApiError('x', 401, '/', 'EC011'))).toBe(false);
		expect(isStaffSessionOver(new ApiError('x', 401, '/'))).toBe(true);
		expect(isStaffSessionOver(new ApiError('x', 403, '/', 'EC401'))).toBe(false);
		stop();
	});

	it('(negative) a renewal that was lost ends nothing, and the next call tries it again', async () => {
		let down = true;
		const { asked } = api(() => {
			if (down) throw new TypeError('offline');
			return ok('here');
		});
		const ended = vi.fn();
		const stop = onStaffSessionEnded(ended);
		await expect(staffGet('/a')).rejects.toMatchObject({ status: 0 });
		expect(ended).not.toHaveBeenCalled();
		down = false;
		await expect(staffGet('/a')).resolves.toBe('here');
		expect(asked).toEqual(['GET /auth/staff/me', 'GET /auth/staff/me', 'GET /a']);
		stop();
	});

	it('🔴 another session: it renews first, and a late answer of the old one says nothing about it', async () => {
		let answerOld: (response: Response) => void = () => undefined;
		const { asked } = api((path) =>
			path === '/old' ? new Promise<Response>((resolve) => (answerOld = resolve)) : ok()
		);
		const ended = vi.fn();
		const stop = onStaffSessionEnded(ended);
		await keepStaffSession();
		const old = staffGet('/old');
		await vi.advanceTimersByTimeAsync(0);
		forgetStaffSession();
		answerOld(refused(401, 'EC401'));
		await expect(old).rejects.toMatchObject({ status: 401 });
		expect(ended).not.toHaveBeenCalled();
		await staffGet('/new');
		expect(asked.slice(-2)).toEqual(['GET /auth/staff/me', 'GET /new']);
		stop();
	});

	it('a read asks again once for an outage or a `429`, never for an answer that stands', () => {
		const { retry, meta } = staffQueryDefaults;
		const error = (status: number) => new ApiError('x', status, '/');
		for (const status of [0, 429, 500, 503])
			expect(retry(0, error(status)), `${status}`).toBe(true);
		for (const status of [400, 401, 403, 404, 409, 422]) {
			expect(retry(0, error(status)), `${status}`).toBe(false);
		}
		expect(retry(1, error(500))).toBe(false);
		expect(meta).toEqual({ personal: true });
	});
});
