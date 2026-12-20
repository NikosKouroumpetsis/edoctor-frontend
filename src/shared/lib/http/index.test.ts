import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	ApiError,
	httpGet,
	httpGetWithMeta,
	httpPublicPost,
	httpPublicPut,
	httpSessionDelete,
	httpSessionEnvelope,
	httpSessionAttachment,
	httpSessionFile,
	httpSessionGet,
	httpSessionPatch,
	httpSessionPost,
	httpSessionPut,
	httpSessionUpload,
	readAttachmentName,
	requestLanguageHeaders
} from '.';

const answer = (status: number, body: unknown) =>
	new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const stubFetch = (response: Response | Error) => {
	const spy = vi.fn(async () => {
		if (response instanceof Error) throw response;
		return response;
	});
	vi.stubGlobal('fetch', spy);
	return spy;
};

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('the session’s requests (U-80.1 Ε6)', () => {
	it('U-80.1 Ε6: only a session call carries the cookies; a public read stays anonymous', async () => {
		const spy = stubFetch(answer(200, { status: 'ok', data: 1 }));
		await httpGet('/doctor/public/doctors');
		expect(spy.mock.calls[0] as unknown[]).toEqual([
			expect.any(String),
			expect.objectContaining({ credentials: 'omit' })
		]);
		stubFetch(answer(200, { status: 'ok', data: { id: 'p' } }));
		const session = vi.mocked(fetch);
		await expect(httpSessionGet('/patient/me')).resolves.toEqual({ id: 'p' });
		expect(session.mock.calls[0]?.[1]).toMatchObject({ method: 'GET', credentials: 'include' });
	});

	it('🔴 U-34.4 (Σ2): a public read through SvelteKit’s server `fetch` says `omit`, so the browser’s cookies stay behind and the rows are the guest’s', async () => {
		const serverFetch = vi.fn<typeof fetch>(async () =>
			answer(200, { status: 'ok', data: [], meta: { total: 0 } })
		);
		await httpGet('/doctor/public/doctors', { fetch: serverFetch });
		await httpGetWithMeta('/article/public/articles', { fetch: serverFetch });
		expect(serverFetch.mock.calls.map(([, init]) => init?.credentials)).toEqual(['omit', 'omit']);
		expect(new Headers(serverFetch.mock.calls[0][1]?.headers).has('cookie')).toBe(false);
	});

	it('🔴 D-W4-60 (security review of the web, MINOR-1): every call with the cookies — a read, a write, a file — says `cache: no-store`, so a personal answer is never kept in the browser’s HTTP cache past the sign-out', async () => {
		const calls: Record<string, () => Promise<unknown>> = {
			get: () => httpSessionGet('/patient/p-1/relatives'),
			post: () =>
				httpSessionPost('/appointment-rating/rating-invitations/i-1/submit', { body: {} }),
			put: () => httpSessionPut('/patient/favorites/doctors/d-1'),
			patch: () =>
				httpSessionPatch('/appointment/appointments/a-1', { body: { patientNote: 'x' } }),
			delete: () => httpSessionDelete('/patient/p-1/relatives/r-1'),
			file: () => httpSessionFile('/messages/conversations/c-1/export')
		};
		for (const [name, call] of Object.entries(calls)) {
			const spy = stubFetch(answer(200, { status: 'ok', data: {} }));
			await call();
			const init = (spy.mock.calls[0] as unknown as [string, RequestInit])[1];
			expect(init.cache, name).toBe('no-store');
			expect(init.credentials, name).toBe('include');
		}
	});

	it('🔴 D-W63-41 (wave 6.3, screen 127): a file a query names — its words escaped in the address, an absent one left out; the bytes as a `Blob`', async () => {
		const spy = stubFetch(new Response(new Uint8Array([137, 80, 78, 71]), { status: 200 }));
		const file = await httpSessionFile('/erp/receipt-preview', undefined, {
			officeId: 'o 1',
			paper: '58',
			message: 'α&b=c',
			templateId: undefined
		});
		const [url, init] = spy.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).toMatch(/\/erp\/receipt-preview\?officeId=o\+1&paper=58&message=%CE%B1%26b%3Dc$/u);
		expect(init).toMatchObject({ method: 'GET', credentials: 'include', cache: 'no-store' });
		// The bytes as they came (a `Blob` of the fetch's own realm, not jsdom's).
		expect(file.size).toBe(4);
		expect(new Uint8Array(await file.arrayBuffer())).toEqual(new Uint8Array([137, 80, 78, 71]));
		stubFetch(answer(429, { errorCode: 'EC429', errorMessage: 'Too many' }));
		await expect(
			httpSessionFile('/erp/receipt-preview', undefined, { officeId: 'o-1' })
		).rejects.toMatchObject({ status: 429, errorCode: 'EC429' });
	});

	it('🔴 D-W64-2I (wave 6.4, screen 131 «Λήψη PDF»): a download with the name the server gave it — `filename*` (UTF-8) first, else `filename`; none when the header cannot be read', async () => {
		const spy = stubFetch(
			new Response(new Uint8Array([37, 80, 68, 70]), {
				status: 200,
				headers: {
					'Content-Type': 'application/pdf',
					'Content-Disposition':
						'attachment; filename="receipt-7.pdf"; filename*=UTF-8\'\'%CE%91%CE%A0%CE%A5-7.pdf'
				}
			})
		);
		const file = await httpSessionAttachment(
			'/erp-print-station/documents/d-1/receipt',
			undefined,
			{
				officeId: 'o-1',
				format: 'pdf'
			}
		);
		const [url, init] = spy.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).toMatch(/\/erp-print-station\/documents\/d-1\/receipt\?officeId=o-1&format=pdf$/u);
		expect(init).toMatchObject({ method: 'GET', credentials: 'include', cache: 'no-store' });
		expect(file.fileName).toBe('ΑΠΥ-7.pdf');
		expect(file.blob.size).toBe(4);
		// Another origin that does not expose the header: the browser reads none.
		stubFetch(new Response(new Uint8Array([37]), { status: 200 }));
		await expect(httpSessionAttachment('/x')).resolves.toMatchObject({ fileName: null });
		stubFetch(answer(404, { errorCode: 'EC404', errorMessage: 'Not found' }));
		await expect(httpSessionAttachment('/x')).rejects.toMatchObject({ status: 404 });
	});

	it('🔴 D-W64-2I · U-65.6 (negative): a name with a path, a character of control, a broken escape, nothing or past 255 is none', () => {
		expect(readAttachmentName('attachment; filename="receipt-7.pdf"')).toBe('receipt-7.pdf');
		expect(readAttachmentName("attachment; filename*=UTF-8''%CE%91-1.pdf")).toBe('Α-1.pdf');
		for (const header of [
			null,
			'',
			'attachment',
			'attachment; filename=""',
			'attachment; filename="../etc/passwd"',
			'attachment; filename="a\\\\b.pdf"',
			"attachment; filename*=UTF-8''%E0%A4%A.pdf",
			"attachment; filename*=UTF-8''a%0Ab.pdf",
			`attachment; filename="${'a'.repeat(256)}.pdf"`,
			'attachment; filename=".."'
		]) {
			expect(readAttachmentName(header), String(header)).toBeNull();
		}
	});

	it('D-W4-60 (negative): a public, anonymous read keeps the browser’s own caching — `no-store` is the session’s alone', async () => {
		const spy = stubFetch(answer(200, { status: 'ok', data: 1 }));
		await httpGet('/doctor/public/doctors');
		const init = (spy.mock.calls[0] as unknown as [string, RequestInit])[1];
		expect(init.cache).toBeUndefined();
		expect(init.credentials).toBe('omit');
	});

	it('a write sends its JSON body with the cookies', async () => {
		const spy = stubFetch(answer(200, { status: 'ok', data: { success: true } }));
		await httpSessionPost('/auth/access/start', { body: { email: 'a@b.gr' } });
		expect(spy.mock.calls[0] as unknown[]).toEqual([
			expect.stringContaining('/auth/access/start'),
			expect.objectContaining({
				method: 'POST',
				credentials: 'include',
				body: JSON.stringify({ email: 'a@b.gr' })
			})
		]);
	});

	it('a refusal keeps the status, the backend’s code and its message', async () => {
		stubFetch(answer(400, { errorCode: 'EC011', errorMessage: ' wrong code ' }));
		const error = await httpSessionPost('/auth/access/verify').catch((failure) => failure);
		expect(error).toBeInstanceOf(ApiError);
		expect(error).toMatchObject({ status: 400, errorCode: 'EC011', message: 'wrong code' });
	});

	it('🔴 D-W51-44: a refusal keeps the flat `details` it names (the page says them in its own words)', async () => {
		const details = {
			durationMinutes: 40,
			overlapMinutes: 10,
			nextStartTime: '2026-11-16T09:30:00.000Z'
		};
		stubFetch(answer(409, { errorCode: 'EC415', errorMessage: 'Already exist: X', details }));
		const error = await httpSessionPut('/appointment/appointments/a-1/charges', {
			body: { services: [] }
		}).catch((failure: ApiError) => failure);
		expect(error).toMatchObject({ status: 409, errorCode: 'EC415', details });
	});

	it('U-65.6 (negative): `details` that are nested, an array, empty, too many or too long are none at all', async () => {
		const long = 'x'.repeat(201);
		const many = Object.fromEntries(Array.from({ length: 17 }, (_, index) => [`k${index}`, index]));
		for (const details of [{ next: { at: 1 } }, [1, 2], {}, many, { text: long }, '<b>x</b>']) {
			stubFetch(answer(409, { errorCode: 'EC415', errorMessage: 'no', details }));
			const error = await httpSessionGet('/patient/me').catch((failure: ApiError) => failure);
			expect((error as ApiError).details, JSON.stringify(details)).toBeUndefined();
		}
	});

	it('(negative) a refusal that is not JSON has no code; no network is status 0', async () => {
		stubFetch(new Response('<html>', { status: 502 }));
		const bad = await httpSessionGet('/patient/me').catch((failure: ApiError) => failure);
		expect(bad).toMatchObject({ status: 502 });
		expect((bad as ApiError).errorCode).toBeUndefined();
		stubFetch(new TypeError('offline'));
		await expect(httpSessionGet('/patient/me')).rejects.toMatchObject({ status: 0 });
	});
});

describe('🔴 D-W62-BD: the one extra header of a session call — `Idempotency-Key` (wave 6.2, screen 112)', () => {
	it('D-W62-BD: a write names its key in the header only, never in the body or the address; without one no header', async () => {
		const spy = vi.fn(async () => answer(200, { status: 'success', data: { cartId: 'c' } }));
		vi.stubGlobal('fetch', spy);
		const key = 'till-sale:0199a0d0-0000-7000-8000-0000000000d1:4f1c2b3a';
		await httpSessionPost('/erp-cart/carts/c/checkout', {
			body: { payment: { method: 'cash' } },
			idempotencyKey: key
		});
		const [url, init] = spy.mock.calls[0] as unknown as [string, RequestInit];
		expect(new Headers(init.headers).get('Idempotency-Key')).toBe(key);
		expect(init.credentials).toBe('include');
		expect(url).not.toContain(key);
		expect(String(init.body)).not.toContain(key);
		await httpSessionPost('/erp-cart/carts/c/lines', { body: {} });
		const [, plain] = spy.mock.calls[1] as unknown as [string, RequestInit];
		expect(new Headers(plain.headers).has('Idempotency-Key')).toBe(false);
	});

	it('(negative) D-W62-BD: a key of another shape — a space, a line break, a Greek word, too short or too long — is no request at all', async () => {
		const spy = stubFetch(answer(200, { status: 'success', data: null }));
		for (const key of [
			'short',
			'a key with spaces',
			'till-sale:1\r\nX-Evil: 1',
			'κλειδί-πληρωμής',
			'k'.repeat(129)
		]) {
			await expect(
				httpSessionPost('/erp-cart/carts/c/checkout', { body: {}, idempotencyKey: key })
			).rejects.toMatchObject({ status: 0, message: 'Invalid idempotency key' });
		}
		expect(spy).not.toHaveBeenCalled();
	});
});

describe('the writes that name everything in their address (U-85)', () => {
	it('U-65.6: a `PUT` without a body sends none and no content type, with the cookies', async () => {
		const spy = stubFetch(answer(200, { status: 'ok', data: { doctorId: 'd' } }));
		await expect(httpSessionPut('/patient/me/favorites/d')).resolves.toEqual({ doctorId: 'd' });
		const init = (spy.mock.calls[0] as unknown as [string, RequestInit])[1];
		expect(init.method).toBe('PUT');
		expect(init.credentials).toBe('include');
		expect(init.body).toBeUndefined();
		expect(init.headers).not.toHaveProperty('Content-Type');
	});

	it('a `DELETE` that answers `204` reads nothing and resolves', async () => {
		const spy = stubFetch(new Response(null, { status: 204 }));
		await expect(httpSessionDelete('/patient/me/favorites/d')).resolves.toBeUndefined();
		const init = (spy.mock.calls[0] as unknown as [string, RequestInit])[1];
		expect(init.method).toBe('DELETE');
		expect(init.body).toBeUndefined();
	});

	it('(negative) a refusal keeps its status and the server’s code', async () => {
		stubFetch(answer(409, { errorCode: 'FAVORITES_LIMIT_REACHED', errorMessage: 'limit' }));
		const error: unknown = await httpSessionPut('/patient/me/favorites/d').catch(
			(failure) => failure
		);
		expect(error).toBeInstanceOf(ApiError);
		expect((error as ApiError).status).toBe(409);
		expect((error as ApiError).errorCode).toBe('FAVORITES_LIMIT_REACHED');
	});
});

describe('🔴 D-W53-100.9: the whole envelope of a session call (wave 5.3, screen 92)', () => {
	it('D-W53-100.9 · U-80.1 Ε6: a module’s own refusal answered with `200` keeps its words beside its `data` — with the cookies, `no-store`, the method and the body asked', async () => {
		const spy = stubFetch(answer(200, { status: 'error', message: 'REAUTH_REQUIRED', data: [] }));
		await expect(
			httpSessionEnvelope('GET', '/calendar-sync/connection/google/calendars')
		).resolves.toEqual({ status: 'error', message: 'REAUTH_REQUIRED', data: [] });
		const read = (spy.mock.calls[0] as unknown as [string, RequestInit])[1];
		expect(read).toMatchObject({ method: 'GET', credentials: 'include', cache: 'no-store' });
		expect(read.body).toBeUndefined();
		const write = stubFetch(
			answer(200, { status: 'success', message: 'UPDATED', data: { code: 'UPDATED' } })
		);
		await expect(
			httpSessionEnvelope('PATCH', '/calendar-sync/connection/google/calendars', {
				body: { readCalendarRefs: ['a'], writeCalendarRef: 'a' }
			})
		).resolves.toEqual({ status: 'success', message: 'UPDATED', data: { code: 'UPDATED' } });
		expect((write.mock.calls[0] as unknown as [string, RequestInit])[1]).toMatchObject({
			method: 'PATCH',
			credentials: 'include',
			body: JSON.stringify({ readCalendarRefs: ['a'], writeCalendarRef: 'a' })
		});
	});

	it('U-65.6 (negative): words that are no words are `null`; a body that is no envelope has none of the three; a `204` reads nothing', async () => {
		stubFetch(answer(200, { status: 1, message: { code: 'X' }, data: null }));
		await expect(httpSessionEnvelope('POST', '/x')).resolves.toEqual({
			status: null,
			message: null,
			data: null
		});
		for (const body of [[1, 2], 'text', 7]) {
			stubFetch(answer(200, body));
			await expect(httpSessionEnvelope('GET', '/x'), JSON.stringify(body)).resolves.toEqual({
				status: null,
				message: null,
				data: undefined
			});
		}
		stubFetch(new Response(null, { status: 204 }));
		await expect(httpSessionEnvelope('DELETE', '/x')).resolves.toEqual({
			status: null,
			message: null,
			data: undefined
		});
	});

	it('(negative) a refusal of HTTP is an `ApiError` as every session call’s — its status and code; an answer that is no JSON and no network too', async () => {
		stubFetch(answer(429, { errorCode: 'TOO_MANY_REQUESTS', errorMessage: 'slow down' }));
		await expect(httpSessionEnvelope('POST', '/x')).rejects.toMatchObject({
			status: 429,
			errorCode: 'TOO_MANY_REQUESTS'
		});
		stubFetch(new Response('<html>', { status: 200 }));
		await expect(httpSessionEnvelope('GET', '/x')).rejects.toMatchObject({ status: 200 });
		stubFetch(new TypeError('offline'));
		await expect(httpSessionEnvelope('GET', '/x')).rejects.toMatchObject({ status: 0 });
	});

	it('(negative) the `data` of the other session calls is as it was — a body `null` is no JSON', async () => {
		stubFetch(answer(200, null));
		await expect(httpSessionGet('/patient/me')).rejects.toMatchObject({
			status: 200,
			message: 'Response was not valid JSON'
		});
	});
});

describe('a partial write of the person’s own facts (wave 3, the booking)', () => {
	it('a `PATCH` sends its JSON body with the cookies and reads the answer', async () => {
		const spy = stubFetch(answer(200, { status: 'ok', data: { id: 'p' } }));
		await expect(
			httpSessionPatch('/patient/me/profile', { body: { firstName: 'Ελένη' } })
		).resolves.toEqual({ id: 'p' });
		const init = (spy.mock.calls[0] as unknown as [string, RequestInit])[1];
		expect(init).toMatchObject({
			method: 'PATCH',
			credentials: 'include',
			body: JSON.stringify({ firstName: 'Ελένη' })
		});
		expect(init.headers).toHaveProperty('Content-Type', 'application/json');
	});

	it('(negative) a refused `PATCH` keeps its status and the server’s code', async () => {
		stubFetch(answer(422, { errorCode: 'EC010', errorMessage: 'dateOfBirth' }));
		const error: unknown = await httpSessionPatch('/patient/me/profile', {
			body: { dateOfBirth: 'x' }
		}).catch((failure) => failure);
		expect(error).toBeInstanceOf(ApiError);
		expect(error).toMatchObject({ status: 422, errorCode: 'EC010' });
	});
});

describe('a public write (U-78)', () => {
	it('U-78.1 Ε2: it never carries the cookies; the device’s key goes in a header, never in the address', async () => {
		const spy = stubFetch(answer(200, { status: 'ok', data: { value: 'up' } }));
		await httpPublicPut('/helpful-votes/public/vote', {
			body: { value: 'up' },
			headers: { 'X-Helpful-Voter': 'key' }
		});
		const [url, init] = spy.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).not.toContain('key');
		expect(init.credentials).toBe('omit');
		expect(init.headers).toMatchObject({ 'X-Helpful-Voter': 'key' });
		expect(init.body).toBe('{"value":"up"}');
	});

	it('(negative) a refusal is an error with its status; no network is status 0', async () => {
		stubFetch(answer(429, {}));
		const refused: unknown = await httpPublicPut('/v', { body: {} }).catch((failure) => failure);
		expect(refused).toBeInstanceOf(ApiError);
		expect((refused as ApiError).status).toBe(429);
		stubFetch(new TypeError('offline'));
		const offline: unknown = await httpPublicPut('/v', { body: {} }).catch((failure) => failure);
		expect((offline as ApiError).status).toBe(0);
	});

	it('D-W51-72: a public POST never carries the cookies and reads a refusal’s status, code and details', async () => {
		const spy = stubFetch(answer(200, { status: 'ok', data: { status: 'canceled' } }));
		const done = await httpPublicPost<{ status: string }>('/p', { body: { reasonCode: 'OTHER' } });
		expect(done).toEqual({ status: 'canceled' });
		const [, init] = spy.mock.calls[0] as unknown as [string, RequestInit];
		expect(init.method).toBe('POST');
		expect(init.credentials).toBe('omit');
		expect(init.body).toBe('{"reasonCode":"OTHER"}');
		stubFetch(
			answer(403, {
				errorCode: 'EC003',
				errorMessage: 'CANCEL_AFTER_CANCELLATION_CUTOFF',
				details: { a: 1 }
			})
		);
		const refused = (await httpPublicPost('/p', { body: {} }).catch(
			(failure) => failure
		)) as ApiError;
		expect(refused).toBeInstanceOf(ApiError);
		expect(refused).toMatchObject({
			status: 403,
			errorCode: 'EC003',
			message: 'CANCEL_AFTER_CANCELLATION_CUTOFF'
		});
		expect(refused.details).toEqual({ a: 1 });
	});

	it('a read may name its headers and leave the cookies behind', async () => {
		const spy = stubFetch(answer(200, { status: 'ok', data: [] }));
		await httpGet('/helpful-votes/public/vote/mine', {
			headers: { 'X-Helpful-Voter': 'key' },
			credentials: 'omit'
		});
		const init = (spy.mock.calls[0] as unknown as [string, RequestInit])[1];
		expect(init.credentials).toBe('omit');
		expect(init.headers).toMatchObject({ 'X-Helpful-Voter': 'key' });
	});
});

describe('🔴 D-W3-39: every request says the PAGE’s language (review w3-w6 R1 MAJOR-N1)', () => {
	afterEach(() => {
		window.history.replaceState(null, '', '/');
	});

	/** Every kind of call once: a public read, a session read and write, a session file, a public write. */
	async function languagesSent(): Promise<(string | null)[]> {
		const spy = vi.fn<typeof fetch>(
			async () =>
				new Response(JSON.stringify({ status: 'ok', data: {} }), {
					status: 200,
					headers: { 'Content-Type': 'application/json' }
				})
		);
		vi.stubGlobal('fetch', spy);
		await httpGet('/doctor/public/doctors');
		await httpSessionGet('/patient/me');
		await httpSessionPost('/auth/access/start', { body: { email: 'a@b.gr' } });
		await httpSessionFile('/messages/conversations/c/export');
		await httpPublicPut('/helpful-votes/public/vote', { body: { up: true } });
		return spy.mock.calls.map(([, init]) => new Headers(init?.headers).get('Accept-Language'));
	}

	it('a Greek page (`/…`) says `el` on all of them, an English one (`/en/…`) `en` — one word, never the browser’s list', async () => {
		window.history.replaceState(null, '', '/doctors');
		expect(await languagesSent()).toEqual(['el', 'el', 'el', 'el', 'el']);
		window.history.replaceState(null, '', '/en/doctors');
		expect(await languagesSent()).toEqual(['en', 'en', 'en', 'en', 'en']);
		expect(requestLanguageHeaders()).toEqual({ 'Accept-Language': 'en' });
	});

	it('(negative) the query never names the language — `/doctors?lang=en` stays Greek; an unknown prefix (`/fr/…`) is the base, Greek', async () => {
		window.history.replaceState(null, '', '/doctors?lang=en');
		expect(requestLanguageHeaders()).toEqual({ 'Accept-Language': 'el' });
		window.history.replaceState(null, '', '/fr/doctors');
		expect(requestLanguageHeaders()).toEqual({ 'Accept-Language': 'el' });
	});
});

/** A stand-in for the browser's `XMLHttpRequest`: what was asked of it, and the answer the test hands back. */
class FakeUpload {
	static last: FakeUpload | null = null;
	method = '';
	url = '';
	withCredentials = false;
	responseType = '';
	headers: Record<string, string> = {};
	sent: string | null = null;
	status = 0;
	responseText = '';
	upload: { onprogress: ((event: ProgressEvent) => void) | null } = { onprogress: null };
	onload: (() => void) | null = null;
	onerror: (() => void) | null = null;
	onabort: (() => void) | null = null;
	ontimeout: (() => void) | null = null;

	constructor() {
		FakeUpload.last = this;
	}
	open(method: string, url: string) {
		this.method = method;
		this.url = url;
	}
	setRequestHeader(name: string, value: string) {
		this.headers[name] = value;
	}
	send(body: string) {
		this.sent = body;
	}
	abort() {
		this.onabort?.();
	}
	progress(loaded: number, total: number, lengthComputable = true) {
		this.upload.onprogress?.({ loaded, total, lengthComputable } as ProgressEvent);
	}
	answer(status: number, body: unknown) {
		this.status = status;
		this.responseText = typeof body === 'string' ? body : JSON.stringify(body);
		this.onload?.();
	}
}

describe('🔴 D-W52-38: a session write that tells how much of it has been sent (wave 5.2, a photo inside the JSON)', () => {
	const sending = () => {
		vi.stubGlobal('XMLHttpRequest', FakeUpload);
		const fetchSpy = stubFetch(answer(200, { status: 'ok', data: null }));
		return { fetchSpy, request: () => FakeUpload.last as FakeUpload };
	};

	it('D-W52-38 · U-80.1 Ε6: it carries the cookies, JSON and the page’s language, reports the fraction sent and reads the envelope’s `data` — never through `fetch`', async () => {
		window.history.replaceState(null, '', '/en/doctor/profile/photos');
		const { fetchSpy, request } = sending();
		const seen: number[] = [];
		const write = httpSessionUpload<{ id: string }>('POST', '/doctor/profile/images', {
			body: { image: { file: 'data:image/png;base64,AAAA' } },
			onProgress: (fraction) => seen.push(fraction)
		});
		const sent = request();
		expect(sent.method).toBe('POST');
		expect(sent.url).toMatch(/\/doctor\/profile\/images$/u);
		expect(sent.withCredentials).toBe(true);
		expect(sent.headers).toEqual({
			Accept: 'application/json',
			'Content-Type': 'application/json',
			'Accept-Language': 'en'
		});
		expect(JSON.parse(sent.sent ?? '')).toEqual({ image: { file: 'data:image/png;base64,AAAA' } });
		sent.progress(25, 100);
		sent.progress(0, 0);
		sent.progress(40, 100, false);
		sent.progress(300, 100);
		sent.answer(201, { status: 'success', data: { id: 'a' } });
		await expect(write).resolves.toEqual({ id: 'a' });
		expect(seen).toEqual([0.25, 1]);
		expect(fetchSpy).not.toHaveBeenCalled();
		window.history.replaceState(null, '', '/');
	});

	it('D-W52-38: a `PATCH` goes the same way, and a `204` resolves with nothing', async () => {
		const { request } = sending();
		const write = httpSessionUpload('PATCH', '/doctor/profile/images/x', { body: {} });
		expect(request().method).toBe('PATCH');
		request().answer(204, '');
		await expect(write).resolves.toBeUndefined();
	});

	it('🔴 D-W63-43 (wave 6.3, screen 127): a `PUT` goes the same way — the cookies, JSON, the fraction sent, the envelope’s `data`', async () => {
		const { fetchSpy, request } = sending();
		const seen: number[] = [];
		const write = httpSessionUpload<{ id: string }>('PUT', '/erp/logo', {
			body: { officeId: 'o-1', receiptLogo: { file: 'data:image/png;base64,AAAA' } },
			onProgress: (fraction) => seen.push(fraction)
		});
		const sent = request();
		expect(sent.method).toBe('PUT');
		expect(sent.url).toMatch(/\/erp\/logo$/u);
		expect(sent.withCredentials).toBe(true);
		expect(JSON.parse(sent.sent ?? '')).toEqual({
			officeId: 'o-1',
			receiptLogo: { file: 'data:image/png;base64,AAAA' }
		});
		sent.progress(50, 100);
		sent.answer(200, { status: 'success', data: { id: 's-1' } });
		await expect(write).resolves.toEqual({ id: 's-1' });
		expect(seen).toEqual([0.5]);
		expect(fetchSpy).not.toHaveBeenCalled();
	});

	it('(negative) D-W52-38: a refusal keeps its status, the server’s code, its words and its plain `details` — a `401` and a `409` alike', async () => {
		const { request } = sending();
		const full = httpSessionUpload('POST', '/doctor/profile/images', { body: {} });
		request().answer(409, {
			errorCode: 'EC415',
			errorMessage: 'Already exist: DOCTOR_IMAGE_LIMIT_REACHED',
			details: { limit: 20 }
		});
		await expect(full).rejects.toMatchObject({
			name: 'ApiError',
			status: 409,
			errorCode: 'EC415',
			message: 'Already exist: DOCTOR_IMAGE_LIMIT_REACHED',
			details: { limit: 20 }
		});

		const signedOut = httpSessionUpload('POST', '/doctor/profile/images', { body: {} });
		request().answer(401, { errorCode: 'EC401', errorMessage: 'Unauthorized' });
		await expect(signedOut).rejects.toMatchObject({ status: 401, errorCode: 'EC401' });

		const nested = httpSessionUpload('POST', '/doctor/profile/images', { body: {} });
		request().answer(422, { errorCode: 'EC422', details: { deep: { no: 1 } } });
		const error = await nested.catch((reason: unknown) => reason);
		expect(error).toBeInstanceOf(ApiError);
		expect((error as ApiError).details).toBeUndefined();
		expect((error as ApiError).message).toBe('Request failed with status 422');

		const html = httpSessionUpload('POST', '/doctor/profile/images', { body: {} });
		request().answer(413, '<html>too large</html>');
		await expect(html).rejects.toMatchObject({ status: 413, errorCode: undefined });
	});

	it('(negative) D-W52-38: no network, an answer that is no JSON and an abandoned write are errors — status 0 for what never answered', async () => {
		const { request } = sending();
		const lost = httpSessionUpload('POST', '/doctor/profile/images', { body: {} });
		request().onerror?.();
		await expect(lost).rejects.toMatchObject({ status: 0, message: 'Network request failed' });

		const garbled = httpSessionUpload('POST', '/doctor/profile/images', { body: {} });
		request().answer(200, 'not json');
		await expect(garbled).rejects.toMatchObject({ status: 200 });

		const controller = new AbortController();
		const left = httpSessionUpload('POST', '/doctor/profile/images', {
			body: {},
			signal: controller.signal
		});
		controller.abort();
		await expect(left).rejects.toMatchObject({ status: 0, message: 'Request aborted' });

		FakeUpload.last = null;
		const never = httpSessionUpload('POST', '/doctor/profile/images', {
			body: {},
			signal: controller.signal
		});
		await expect(never).rejects.toMatchObject({ status: 0 });
		expect(FakeUpload.last).toBeNull();
	});
});
