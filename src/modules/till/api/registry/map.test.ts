import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import {
	createTillRegistry,
	getTillRegistry,
	removeTillRegistry,
	updateTillRegistry
} from './endpoints';
import { mapTillRegistry, toTillRegistryCreateBody, toTillRegistryUpdateBody } from './map';
import { tillRegistryQuery } from './queries';

// Made-up values only: the user name as the server masks it (D-W61-40); the password never comes back.
const VIEW = {
	id: '0199c000-0000-7000-8000-000000000201',
	username: 'r***r',
	hasPassword: true,
	createdAt: '2026-11-20T09:00:00.000Z',
	updatedAt: '2026-11-20T09:00:00.000Z'
} as const;

function answer(status: number, body: unknown) {
	const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
	vi.stubGlobal('fetch', fetchMock);
	return fetchMock;
}

const ok = (data: unknown) => ({ status: 'success', message: '', data });

const sent = (fetchMock: ReturnType<typeof vi.fn>) => {
	const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
	return {
		url: new URL(url).pathname.replace(/^\/api\/v1/u, ''),
		method: init.method,
		body: init.body ? JSON.parse(String(init.body)) : undefined
	};
};

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('the registry’s codes (wave 6.1, screen 101, D-W61-44, D-W61-40)', () => {
	it('🔴 D-W61-40 · U-65.6: the masked user name alone — no id, no dates, no `hasPassword` (a row is a stored pair)', () => {
		expect(mapTillRegistry(VIEW)).toEqual({ account: 'r***r' });
		for (const broken of [
			null,
			undefined,
			[],
			'text',
			{ ...VIEW, username: '' },
			{ ...VIEW, username: 7 },
			{ ...VIEW, username: 'x'.repeat(256) }
		]) {
			expect(mapTillRegistry(broken as never), JSON.stringify(broken)).toBeNull();
		}
	});

	it('🔴 D-W61-4F: both the first time; a change only what it names', () => {
		expect(toTillRegistryCreateBody({ account: 'u', password: 'p' })).toEqual({
			username: 'u',
			password: 'p'
		});
		expect(toTillRegistryUpdateBody({ password: 'p' })).toEqual({ password: 'p' });
		expect(toTillRegistryUpdateBody({ account: 'u' })).toEqual({ username: 'u' });
		expect(toTillRegistryUpdateBody({})).toEqual({});
	});

	it('`data: null` is «none»; an answer that is no row a failed read', async () => {
		answer(200, ok(null));
		await expect(getTillRegistry()).resolves.toBeNull();
		answer(200, ok({ id: 'x' }));
		await expect(getTillRegistry()).resolves.toBeUndefined();
		answer(200, ok({ id: 'x' }));
		await expect(
			(tillRegistryQuery().queryFn as (context: { signal?: AbortSignal }) => Promise<unknown>)({})
		).rejects.toBeInstanceOf(ApiError);
	});

	it('🔴 D-W61-44 · D-W61-4I: each write by its method, address and body — the `DELETE` with the body `{}`', async () => {
		let fetchMock = answer(201, ok(VIEW));
		await expect(createTillRegistry({ account: 'u', password: 'p' })).resolves.toEqual({
			account: 'r***r'
		});
		expect(sent(fetchMock)).toEqual({
			url: '/erp-financial-settings/doctor/gsis-settings',
			method: 'POST',
			body: { username: 'u', password: 'p' }
		});
		fetchMock = answer(200, ok(VIEW));
		await updateTillRegistry({ password: 'p2' });
		expect(sent(fetchMock)).toEqual({
			url: '/erp-financial-settings/doctor/gsis-settings',
			method: 'PATCH',
			body: { password: 'p2' }
		});
		fetchMock = answer(200, ok(VIEW));
		await removeTillRegistry();
		expect(sent(fetchMock)).toEqual({
			url: '/erp-financial-settings/doctor/gsis-settings',
			method: 'DELETE',
			body: {}
		});
	});

	it('the read is personal, never by a focus, no more after a refusal that is an answer', () => {
		const options = tillRegistryQuery();
		expect(options.queryKey).toEqual(['till', 'registry']);
		expect(options.meta).toMatchObject({ personal: true });
		expect(options.refetchOnWindowFocus).toBe(false);
		const retry = options.retry as (failures: number, error: unknown) => boolean;
		expect(retry(0, new ApiError('x', 403, '/x'))).toBe(false);
		expect(retry(0, new ApiError('x', 0, '/x'))).toBe(true);
	});
});
