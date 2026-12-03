import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '$shared/lib/http';
import {
	createTillProvider,
	getTillProvider,
	removeTillProvider,
	updateTillProvider,
	verifyTillProvider
} from './endpoints';
import { mapTillProvider, toTillProviderCreateBody, toTillProviderUpdateBody } from './map';
import { tillProviderQuery } from './queries';

// Made-up values only: the server masks the names (D-W61-40), the secrets never come back (`has…`).
const VIEW = {
	id: '0199c000-0000-7000-8000-000000000101',
	username: 'e***a@example.gr',
	apiUserName: 'a***r',
	hasPassword: true,
	hasSubscriptionKey: true,
	hasApiLoginCode: true,
	espVerified: false,
	lastVerifiedAt: null,
	lastVerificationError: 'ESP_CREDENTIALS_INVALID: status 401',
	lastVerificationFailedAt: '2026-11-26T09:00:00.000Z',
	createdAt: '2026-11-20T09:00:00.000Z',
	updatedAt: '2026-11-26T09:00:00.000Z'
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

describe('the provider’s account (wave 6.1, screen 101, D-W61-42, D-W61-40)', () => {
	it('🔴 D-W61-42 · D-W61-40 · U-65.6: field by field — the masked names, the booleans, the instants; never an id, never the server’s words of a refusal', () => {
		const facts = mapTillProvider(VIEW);
		expect(facts).toEqual({
			account: 'e***a@example.gr',
			apiAccount: 'a***r',
			hasApiCode: true,
			verified: false,
			checkedAt: null,
			refusedAt: '2026-11-26T09:00:00.000Z',
			changedAt: '2026-11-26T09:00:00.000Z'
		});
		expect(JSON.stringify(facts)).not.toContain('ESP_CREDENTIALS_INVALID');
		expect(
			mapTillProvider({ ...VIEW, espVerified: true, lastVerifiedAt: '2026-11-28T07:12:00.000Z' })
		).toMatchObject({ verified: true, checkedAt: '2026-11-28T07:12:00.000Z' });
		expect(mapTillProvider({ ...VIEW, apiUserName: null })?.apiAccount).toBeNull();
	});

	it('U-65.6 (negative): no masked email, a name past 255, a word for a boolean or a date — no account, false, none', () => {
		for (const broken of [null, undefined, [], 'text', { ...VIEW, username: '' }]) {
			expect(mapTillProvider(broken as never), JSON.stringify(broken)).toBeNull();
		}
		expect(mapTillProvider({ ...VIEW, username: 'x'.repeat(256) })).toBeNull();
		const odd = mapTillProvider({
			...VIEW,
			espVerified: 'true',
			hasApiLoginCode: 1,
			lastVerificationFailedAt: 'yesterday',
			apiUserName: 'y'.repeat(256)
		} as never);
		expect(odd).toMatchObject({
			verified: false,
			hasApiCode: false,
			refusedAt: null,
			apiAccount: null
		});
	});

	it('🔴 D-W61-4F: the first connection whole (the API user only as a pair); a change only what it names — `null` the API user’s two to remove it', () => {
		expect(
			toTillProviderCreateBody({ account: 'a@b.gr', password: 'p', key: 'k', api: null })
		).toEqual({ username: 'a@b.gr', password: 'p', subscriptionKey: 'k' });
		expect(
			toTillProviderCreateBody({
				account: 'a@b.gr',
				password: 'p',
				key: 'k',
				api: { account: 'api', code: 'c' }
			})
		).toEqual({
			username: 'a@b.gr',
			password: 'p',
			subscriptionKey: 'k',
			apiUserName: 'api',
			apiLoginCode: 'c'
		});
		expect(toTillProviderUpdateBody({ password: 'p' })).toEqual({ password: 'p' });
		expect(toTillProviderUpdateBody({ apiAccount: null, apiCode: null })).toEqual({
			apiUserName: null,
			apiLoginCode: null
		});
		expect(toTillProviderUpdateBody({})).toEqual({});
	});

	it('🔴 D-W61-42: `data: null` is «Χωρίς πάροχο»; an answer that is no account is a failed read; a 404 stays a failure', async () => {
		answer(200, ok(null));
		await expect(getTillProvider()).resolves.toBeNull();
		answer(200, ok(VIEW));
		await expect(getTillProvider()).resolves.toMatchObject({ account: 'e***a@example.gr' });
		answer(200, ok({ id: 'x' }));
		await expect(getTillProvider()).resolves.toBeUndefined();
		answer(200, ok({ id: 'x' }));
		await expect(
			(tillProviderQuery().queryFn as (context: { signal?: AbortSignal }) => Promise<unknown>)({})
		).rejects.toBeInstanceOf(ApiError);
		answer(404, { errorCode: 'EC404', errorMessage: 'Not found' });
		await expect(getTillProvider()).rejects.toMatchObject({ status: 404 });
	});

	it('🔴 D-W61-4F · D-W61-4H · D-W61-4I: each write by its method, address and body — `verify` and `DELETE` with the body `{}`', async () => {
		let fetchMock = answer(201, ok(VIEW));
		await createTillProvider({ account: 'a@b.gr', password: 'p', key: 'k', api: null });
		expect(sent(fetchMock)).toEqual({
			url: '/erp-financial-settings/doctor/esp-settings',
			method: 'POST',
			body: { username: 'a@b.gr', password: 'p', subscriptionKey: 'k' }
		});
		fetchMock = answer(200, ok(VIEW));
		await updateTillProvider({ key: 'k2' });
		expect(sent(fetchMock)).toEqual({
			url: '/erp-financial-settings/doctor/esp-settings',
			method: 'PATCH',
			body: { subscriptionKey: 'k2' }
		});
		fetchMock = answer(200, ok({ ...VIEW, espVerified: true }));
		await expect(verifyTillProvider()).resolves.toMatchObject({ verified: true });
		expect(sent(fetchMock)).toEqual({
			url: '/erp-financial-settings/doctor/esp-settings/verify',
			method: 'POST',
			body: {}
		});
		fetchMock = answer(200, ok(VIEW));
		await removeTillProvider();
		expect(sent(fetchMock)).toEqual({
			url: '/erp-financial-settings/doctor/esp-settings',
			method: 'DELETE',
			body: {}
		});
	});

	it('🔴 U-169: the refusal of a write keeps none of what was sent — its words are the server’s, the body nowhere', async () => {
		answer(422, {
			errorCode: 'EC422',
			errorMessage: 'Validation Error: ESP_CREDENTIALS_INVALID: status 401'
		});
		const error = await createTillProvider({
			account: 'a@b.gr',
			password: 'secret-typed',
			key: 'key-typed',
			api: null
		}).catch((caught: unknown) => caught);
		expect(error).toBeInstanceOf(ApiError);
		expect(JSON.stringify(error)).not.toMatch(/secret-typed|key-typed/u);
		expect((error as ApiError).message).not.toMatch(/secret-typed|key-typed/u);
	});

	it('the read is personal, read each time its page opens, never by a focus, no more after a refusal that is an answer', () => {
		const options = tillProviderQuery();
		expect(options.queryKey).toEqual(['till', 'provider']);
		expect(options.meta).toMatchObject({ personal: true });
		expect(options.staleTime).toBe(0);
		expect(options.refetchOnWindowFocus).toBe(false);
		const retry = options.retry as (failures: number, error: unknown) => boolean;
		expect(retry(0, new ApiError('x', 401, '/x'))).toBe(false);
		expect(retry(0, new ApiError('x', 503, '/x'))).toBe(true);
		expect(retry(1, new ApiError('x', 503, '/x'))).toBe(false);
	});
});
