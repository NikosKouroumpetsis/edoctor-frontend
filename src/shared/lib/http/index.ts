import { browser } from '$app/env';
import { getLocale } from '$paraglide/runtime';
import { getApiBaseUrl } from '$shared/config';
import { getPathnameLocale } from '$shared/preferences/i18n/page-locale';
import { onBehalfHeaders, sendForWhom, type OnBehalfSend } from './on-behalf';

export {
	ON_BEHALF_DRAIN_MS,
	openOnBehalf,
	type OnBehalfCall,
	type OnBehalfVerdict,
	type OnBehalfVisit
} from './on-behalf';

// Local, dependency-free placeholder served from `static/`. Used when the backend card
// has no image (every seeded doctor currently lacks one) so cards never render broken.
const PLACEHOLDER_IMAGE = '/doctor-placeholder.svg';

export type HttpQueryValue = string | number | boolean | undefined | null | (string | number)[];

export type HttpQueryParams = Record<string, HttpQueryValue>;

export type HttpGetOptions = {
	params?: HttpQueryParams;
	signal?: AbortSignal;
	/**
	 * Fetch implementation. The SSR streaming `load` passes SvelteKit's own `fetch` so the
	 * response is inlined into the streamed document (no client refetch) and promise
	 * rejection is handled by SvelteKit. Defaults to the global `fetch` in the browser.
	 */
	fetch?: typeof fetch;
	/** Extra headers of this read (a device's own key, never in the address). */
	headers?: Record<string, string>;
	/**
	 * `omit` unless named: a public read never carries the cookies, not even when SvelteKit's `fetch` would forward the
	 * browser's to an API on the page's hostname (U-34.4: what the server draws is the guest's, U-80.1 Ε6).
	 */
	credentials?: RequestCredentials;
};

/**
 * Backend response envelope shared by every `/api/v1/doctor/public/*` endpoint.
 */
export type ApiEnvelope<T> = {
	status: string;
	message?: string;
	data: T;
};

/** The facts a refusal names beside its words (a flat record of plain values, never anything nested). */
export type ApiErrorDetails = Readonly<Record<string, string | number | boolean | null>>;

export class ApiError extends Error {
	readonly status: number;
	readonly url: string;
	/** The backend's own code of a refusal (`EC011`, `USER_LOCKED`), read only by the session's calls. */
	readonly errorCode?: string;
	/** What the refusal names for the page to say it in its own words (a session call's `details`), when it names any. */
	readonly details?: ApiErrorDetails;

	constructor(
		message: string,
		status: number,
		url: string,
		errorCode?: string,
		details?: ApiErrorDetails
	) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
		this.url = url;
		this.errorCode = errorCode;
		this.details = details;
	}
}

/**
 * 🔴 D-W3-39 (w3-b5 finding 7, review w3-w6 R1 MAJOR-N1): every request says the PAGE's language, never the browser's
 * own list — a Greek browser on `/en/…` reads English, and so is its code's email. In the browser the address's
 * (`/en/…` English, else Greek), on the server the request's (Paraglide's middleware). A call that also names `?lang=`
 * (the public reads, the code-sending writes) says the same.
 */
export function requestLanguageHeaders(): Record<string, string> {
	try {
		const locale = browser ? getPathnameLocale(window.location) : getLocale();
		return locale ? { 'Accept-Language': locale } : {};
	} catch {
		return {};
	}
}

/**
 * Authentication header seam. The public marketplace endpoints are anonymous today,
 * so this returns no headers. When a session token is introduced, return it here and
 * every API call picks it up without further changes.
 */
export function getAuthHeader(): Record<string, string> {
	return {};
}

/**
 * Resolves a media URL coming from the backend into something the image layer can render.
 *
 * - `null`/empty -> a neutral placeholder so cards never render a broken image.
 * - relative path -> joined onto the API origin (the host serving the relative asset).
 * - absolute URL -> returned untouched.
 */
export function resolveMediaUrl(url: string | null | undefined): string {
	const trimmed = url?.trim();

	if (!trimmed) {
		return PLACEHOLDER_IMAGE;
	}

	if (/^https?:\/\//u.test(trimmed)) {
		return trimmed;
	}

	const origin = getApiOrigin();
	const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;

	return `${origin}${normalizedPath}`;
}

function getApiOrigin(): string {
	const baseUrl = getApiBaseUrl();

	try {
		return new URL(baseUrl).origin;
	} catch {
		// Base URL without a parseable origin (should not happen with configured defaults).
		return baseUrl;
	}
}

function appendQueryParams(searchParams: URLSearchParams, params: HttpQueryParams) {
	for (const [key, value] of Object.entries(params)) {
		if (value === undefined || value === null) {
			continue;
		}

		if (Array.isArray(value)) {
			for (const entry of value) {
				searchParams.append(key, String(entry));
			}
			continue;
		}

		searchParams.append(key, String(value));
	}
}

function buildUrl(path: string, params?: HttpQueryParams): string {
	const baseUrl = getApiBaseUrl();
	const normalizedPath = path.startsWith('/') ? path : `/${path}`;
	const searchParams = new URLSearchParams();

	if (params) {
		appendQueryParams(searchParams, params);
	}

	const query = searchParams.toString();

	return `${baseUrl}${normalizedPath}${query ? `?${query}` : ''}`;
}

/** The whole JSON envelope of a GET (`status`, `data` and, when the endpoint sends one, `meta`). */
async function readEnvelope<T>(
	path: string,
	options: HttpGetOptions
): Promise<ApiEnvelope<T> & { meta?: unknown }> {
	const url = buildUrl(path, options.params);
	const fetchImpl = options.fetch ?? fetch;

	let response: Response;

	try {
		response = await fetchImpl(url, {
			method: 'GET',
			headers: {
				Accept: 'application/json',
				...requestLanguageHeaders(),
				...getAuthHeader(),
				...options.headers
			},
			credentials: options.credentials ?? 'omit',
			signal: options.signal
		});
	} catch (error) {
		const reason = error instanceof Error ? error.message : 'Network request failed';
		throw new ApiError(reason, 0, url);
	}

	if (!response.ok) {
		throw new ApiError(`Request failed with status ${response.status}`, response.status, url);
	}

	try {
		return (await response.json()) as ApiEnvelope<T> & { meta?: unknown };
	} catch {
		throw new ApiError('Response was not valid JSON', response.status, url);
	}
}

export async function httpGet<T>(path: string, options: HttpGetOptions = {}): Promise<T> {
	return (await readEnvelope<T>(path, options)).data;
}

/**
 * A GET whose envelope also carries `meta` (a list's total, the filter it applied: the public articles, U-57.3);
 * `meta` is `null` when the endpoint sends none (an older backend).
 */
export async function httpGetWithMeta<T>(
	path: string,
	options: HttpGetOptions = {}
): Promise<{ data: T; meta: unknown }> {
	const envelope = await readEnvelope<T>(path, options);
	return { data: envelope.data, meta: envelope.meta ?? null };
}

export type HttpSessionOptions = {
	/** Query parameters of a read. */
	params?: HttpQueryParams;
	/** The JSON body of a write. */
	body?: unknown;
	idempotencyKey?: string;
	signal?: AbortSignal;
	/** Wave 7.2 · screen 150: this ONE call is for a doctor's account (`tenantUserId`), whatever pages are open. */
	onBehalfOf?: string;
};

const IDEMPOTENCY_KEY = /^[A-Za-z0-9:._-]{8,128}$/u;

/**
 * 🔴 D-W62-BD (screen 112): the ONE extra header a session call may carry — `Idempotency-Key`, the reservation of a write
 * that must never run twice. Letters, digits and `:._-`, 8 to 128 (the key this site mints, never a word of a person's);
 * a key of another shape is refused before a request leaves.
 */
function idempotencyHeader(key: string | undefined, url: string): Record<string, string> {
	if (key === undefined) return {};
	if (!IDEMPOTENCY_KEY.test(key)) throw new ApiError('Invalid idempotency key', 0, url);
	return { 'Idempotency-Key': key };
}

// A refusal's facts are a handful of plain values: more keys, or a longer word, is no answer of the contract's.
const MAX_DETAIL_KEYS = 16;
const MAX_DETAIL_TEXT = 200;

/**
 * 🔴 U-65.6 (D-W51-44): the `details` of a refusal only as the server builds them — a flat record of strings, finite
 * numbers, booleans and nulls, each word short; anything else (nested, an array, a long text) is none at all.
 */
function readDetails(value: unknown): ApiErrorDetails | undefined {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
	const entries = Object.entries(value as Record<string, unknown>);
	if (entries.length === 0 || entries.length > MAX_DETAIL_KEYS) return undefined;
	const plain = entries.every(
		([, entry]) =>
			entry === null ||
			typeof entry === 'boolean' ||
			(typeof entry === 'number' && Number.isFinite(entry)) ||
			(typeof entry === 'string' && entry.length <= MAX_DETAIL_TEXT)
	);
	return plain ? (Object.fromEntries(entries) as ApiErrorDetails) : undefined;
}

type Refusal = { code?: string; message?: string; details?: ApiErrorDetails };

/** The `{ errorCode, errorMessage, details }` of a refusal's parsed body, each only in the shape the contract writes. */
function refusalOf(body: unknown): Refusal {
	if (typeof body !== 'object' || body === null) return {};
	const { errorCode, errorMessage, details } = body as Record<string, unknown>;
	return {
		code: typeof errorCode === 'string' ? errorCode : undefined,
		message: typeof errorMessage === 'string' ? errorMessage.trim() : undefined,
		details: readDetails(details)
	};
}

/** The `{ errorCode, errorMessage, details }` a refusal carries, when it carries it. */
async function readRefusal(response: Response): Promise<Refusal> {
	try {
		return refusalOf(await response.json());
	} catch {
		return {};
	}
}

// 🔴 D-W4-60 (security review of the web, wave 4.0, MINOR-1): what is asked with the cookies is personal — a relative's
// ΑΜΚΑ, a note, which doctors a person sees — and is never written to the browser's HTTP cache, where it would outlive
// the sign-out on a shared computer. Every session call says so itself, whatever the answer's own headers.
const PERSONAL_CACHE: RequestCache = 'no-store';

/** The code of a call that may not be made for another account: the server's, and this file's own refusal before it. */
export const ON_BEHALF_REFUSED = 'ON_BEHALF_NOT_ALLOWED';

/**
 * 🔴 Wave 7.2 · screens 150, 151 (`api-contract.md` §Η.1): whom a session call is for, decided once, here, the moment it is
 * made: the account it names, else the account the open pages work for (`openOnBehalf`), else, as always, nobody but the
 * session's own. A call those pages may not make never leaves.
 */
function forWhom<T>(
	method: HttpSessionMethod,
	path: string,
	onBehalfOf: string | undefined,
	send: (extra: OnBehalfSend) => Promise<T>
): Promise<T> {
	if (onBehalfOf !== undefined) return send({ headers: onBehalfHeaders(onBehalfOf) });
	return sendForWhom(
		{ method, path },
		send,
		() => new ApiError(ON_BEHALF_REFUSED, 403, buildUrl(path), ON_BEHALF_REFUSED)
	);
}

/** A session call's method. */
export type HttpSessionMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/**
 * 🔴 U-80.1 Ε6: the ONE way a request of the browser carries the API's cookies (`credentials: 'include'`), only for
 * the session and for what is personal (`httpSessionGet`, `Post`, `Put`, `Delete`, `File`, `Upload`); every public read stays
 * anonymous, on the page's server too (`readEnvelope`, `credentials: 'omit'`). So these calls are made from the browser.
 * `read` takes what the caller needs from the parsed body (`undefined` for a `204`); a body it cannot read is no JSON.
 */
function sessionBody<R>(
	method: HttpSessionMethod,
	path: string,
	options: HttpSessionOptions,
	read: (body: unknown) => R
): Promise<R> {
	return forWhom(method, path, options.onBehalfOf, (extra) =>
		sendSessionBody(method, path, options, read, extra)
	);
}

async function sendSessionBody<R>(
	method: HttpSessionMethod,
	path: string,
	options: HttpSessionOptions,
	read: (body: unknown) => R,
	extra: OnBehalfSend
): Promise<R> {
	const url = buildUrl(path, options.params);
	// A `PUT` or a `DELETE` that names everything in its address sends no body at all (the API refuses one, U-65.6).
	const sendsBody = method === 'POST' || options.body !== undefined;
	const reservation = idempotencyHeader(options.idempotencyKey, url);
	let response: Response;

	try {
		response = await fetch(url, {
			method,
			credentials: 'include',
			cache: PERSONAL_CACHE,
			headers: {
				Accept: 'application/json',
				...requestLanguageHeaders(),
				...(sendsBody ? { 'Content-Type': 'application/json' } : {}),
				...reservation,
				...extra.headers
			},
			...(sendsBody ? { body: JSON.stringify(options.body ?? {}) } : {}),
			signal: options.signal ?? extra.signal
		});
	} catch (error) {
		const reason = error instanceof Error ? error.message : 'Network request failed';
		throw new ApiError(reason, 0, url);
	}

	if (!response.ok) {
		const refusal = await readRefusal(response);
		throw new ApiError(
			refusal.message || `Request failed with status ${response.status}`,
			response.status,
			url,
			refusal.code,
			refusal.details
		);
	}

	// `204`: done, and nothing to read.
	if (response.status === 204) return undefined as R;

	try {
		return read(await response.json());
	} catch {
		throw new ApiError('Response was not valid JSON', response.status, url);
	}
}

/** A session call's envelope `data` (`undefined` for a `204`). */
function sessionRequest<T>(
	method: HttpSessionMethod,
	path: string,
	options: HttpSessionOptions
): Promise<T> {
	return sessionBody(method, path, options, (body) => (body as ApiEnvelope<T>).data);
}

/**
 * The whole envelope of a session call that answers `200`: its `status` and `message` as words (`null` when they are
 * none) beside its `data`. For a module that answers a refusal of its own with `200` and names it in `message`
 * (`calendar-sync`: `status: 'error'`, `message: 'REAUTH_REQUIRED'`, `data: []`), which `data` alone cannot tell from an
 * empty answer. Its caller reads the words against its own closed list (U-65.6); a refusal of HTTP is an `ApiError`, as
 * every session call's.
 */
export type ApiSessionEnvelope<T> = { status: string | null; message: string | null; data: T };

const word = (value: unknown) => (typeof value === 'string' ? value : null);

export async function httpSessionEnvelope<T>(
	method: HttpSessionMethod,
	path: string,
	options: HttpSessionOptions = {}
): Promise<ApiSessionEnvelope<T | undefined>> {
	const envelope = await sessionBody(method, path, options, (body) =>
		typeof body === 'object' && body !== null && !Array.isArray(body)
			? (body as Record<string, unknown>)
			: undefined
	);
	return {
		status: word(envelope?.status),
		message: word(envelope?.message),
		data: envelope?.data as T | undefined
	};
}

export function httpSessionGet<T>(path: string, options: HttpSessionOptions = {}): Promise<T> {
	return sessionRequest<T>('GET', path, options);
}

export function httpSessionPost<T>(path: string, options: HttpSessionOptions = {}): Promise<T> {
	return sessionRequest<T>('POST', path, options);
}

export function httpSessionPut<T>(path: string, options: HttpSessionOptions = {}): Promise<T> {
	return sessionRequest<T>('PUT', path, options);
}

/** Wave 3 (the booking's name and date of birth): a partial write of the person's own facts, with the cookies. */
export function httpSessionPatch<T>(path: string, options: HttpSessionOptions = {}): Promise<T> {
	return sessionRequest<T>('PATCH', path, options);
}

export function httpSessionDelete<T = void>(
	path: string,
	options: HttpSessionOptions = {}
): Promise<T> {
	return sessionRequest<T>('DELETE', path, options);
}

export type HttpSessionUploadOptions = {
	/** The JSON body of the write (a file travels inside it, as the API reads it). */
	body: unknown;
	signal?: AbortSignal;
	/** How much of the body has left the browser, `0…1`; never called while the browser cannot tell. */
	onProgress?: (fraction: number) => void;
};

/**
 * 🔴 D-W52-38 (wave 5.2, a photo inside the JSON): a session write that TELLS how much of its body has been sent. `fetch`
 * cannot, so this one call goes through `XMLHttpRequest` — under the same rules as every session call (U-80.1 Ε6): the
 * API's cookies, the page's language, JSON in and out, the envelope's `data`, a refusal with its status, its code and
 * its `details` (a `401` reaches the caller as every other call's does), a lost or abandoned request as status `0`. A
 * write is never kept by the browser's HTTP cache, so D-W4-60 holds without a word of it. 🔴 D-W63-43 (wave 6.3, screen
 * 127): a `PUT` too — a write that puts the one picture of its address in place (the receipt's logo, an upsert).
 */
export function httpSessionUpload<T>(
	method: 'POST' | 'PUT' | 'PATCH',
	path: string,
	options: HttpSessionUploadOptions
): Promise<T> {
	return forWhom(method, path, undefined, (extra) =>
		sendSessionUpload<T>(method, path, options, extra)
	);
}

function sendSessionUpload<T>(
	method: 'POST' | 'PUT' | 'PATCH',
	path: string,
	options: HttpSessionUploadOptions,
	extra: OnBehalfSend
): Promise<T> {
	const url = buildUrl(path);
	const { onProgress } = options;
	const signal = options.signal ?? extra.signal;

	return new Promise<T>((resolve, reject) => {
		if (signal?.aborted) {
			reject(new ApiError('Request aborted', 0, url));
			return;
		}

		const request = new XMLHttpRequest();
		const abort = () => request.abort();
		const lost = (reason: string) => () => {
			signal?.removeEventListener('abort', abort);
			reject(new ApiError(reason, 0, url));
		};

		request.open(method, url);
		request.withCredentials = true;
		request.responseType = 'text';
		const headers: Record<string, string> = {
			Accept: 'application/json',
			'Content-Type': 'application/json',
			...requestLanguageHeaders(),
			...extra.headers
		};
		for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value);

		if (onProgress) {
			request.upload.onprogress = (event) => {
				if (event.lengthComputable && event.total > 0) {
					onProgress(Math.min(1, Math.max(0, event.loaded / event.total)));
				}
			};
		}
		request.onerror = lost('Network request failed');
		request.ontimeout = lost('Network request failed');
		request.onabort = lost('Request aborted');
		request.onload = () => {
			signal?.removeEventListener('abort', abort);
			const { status } = request;
			let body: unknown;
			let readable = true;
			try {
				body = JSON.parse(request.responseText);
			} catch {
				readable = false;
			}

			if (status < 200 || status >= 300) {
				const refusal = refusalOf(body);
				reject(
					new ApiError(
						refusal.message || `Request failed with status ${status}`,
						status,
						url,
						refusal.code,
						refusal.details
					)
				);
				return;
			}
			if (status === 204) {
				resolve(undefined as T);
				return;
			}
			if (!readable || typeof body !== 'object' || body === null) {
				reject(new ApiError('Response was not valid JSON', status, url));
				return;
			}
			resolve((body as ApiEnvelope<T>).data);
		};

		signal?.addEventListener('abort', abort, { once: true });
		request.send(JSON.stringify(options.body));
	});
}

/**
 * A file the session may read (U-84.5, the copy of a conversation): what comes back is kept as a `Blob` for the caller to
 * hand over, never read as JSON. A refusal carries its status and its code, as every session call's does. 🔴 D-W63-41
 * (wave 6.3, screen 127): a file a read's query names (`params`, escaped as every read's) — a preview of the paper.
 */
export async function httpSessionFile(
	path: string,
	signal?: AbortSignal,
	params?: HttpQueryParams
): Promise<Blob> {
	return (await sessionFileResponse(path, signal, params)).blob();
}

/**
 * 🔴 D-W64-2I (wave 6.4, screen 131 «Λήψη PDF»): a file the session downloads, with the name the server gave it in its
 * `Content-Disposition` (RFC 6266: `filename*` UTF-8 first, else `filename`) — `null` when the browser may not read that
 * header (an API of another origin that does not expose it) or it names nothing a file may be called.
 */
export async function httpSessionAttachment(
	path: string,
	signal?: AbortSignal,
	params?: HttpQueryParams
): Promise<{ blob: Blob; fileName: string | null }> {
	const response = await sessionFileResponse(path, signal, params);
	const fileName = readAttachmentName(response.headers.get('content-disposition'));
	return { blob: await response.blob(), fileName };
}

// A file's name past this, or with a path or a character of control in it, is no name of a download.
const ATTACHMENT_NAME_MAX = 255;

/**
 * 🔴 D-W64-2I · U-65.6: the name of a download from its `Content-Disposition` (RFC 6266 / 5987) — `filename*=UTF-8''…` first
 * (percent-decoded), else `filename="…"`; none for a missing header, a broken escape, a path, a character of control or a
 * name past 255.
 */
export function readAttachmentName(header: string | null): string | null {
	if (!header) return null;
	const extended = /filename\*\s*=\s*UTF-8''([^;\s]+)/iu.exec(header)?.[1];
	let name: string | null = null;
	if (extended) {
		try {
			name = decodeURIComponent(extended);
		} catch {
			name = null;
		}
	}
	name ??= /filename\s*=\s*"([^"]*)"/iu.exec(header)?.[1] ?? null;
	if (!name) return null;
	const clean = name.trim();
	if (!clean || clean.length > ATTACHMENT_NAME_MAX) return null;
	return /[/\\\p{Cc}]/u.test(clean) || clean === '.' || clean === '..' ? null : clean;
}

/** The answer of a session's file read (its status checked: a refusal carries its status and code), never read as JSON. */
function sessionFileResponse(
	path: string,
	signal?: AbortSignal,
	params?: HttpQueryParams
): Promise<Response> {
	return forWhom('GET', path, undefined, (extra) => sendSessionFile(path, extra, signal, params));
}

async function sendSessionFile(
	path: string,
	extra: OnBehalfSend,
	signal?: AbortSignal,
	params?: HttpQueryParams
): Promise<Response> {
	const url = buildUrl(path, params);
	let response: Response;

	try {
		response = await fetch(url, {
			method: 'GET',
			credentials: 'include',
			cache: PERSONAL_CACHE,
			headers: { ...requestLanguageHeaders(), ...extra.headers },
			signal: signal ?? extra.signal
		});
	} catch (error) {
		const reason = error instanceof Error ? error.message : 'Network request failed';
		throw new ApiError(reason, 0, url);
	}

	if (!response.ok) {
		const refusal = await readRefusal(response);
		throw new ApiError(
			refusal.message || `Request failed with status ${response.status}`,
			response.status,
			url,
			refusal.code,
			refusal.details
		);
	}

	return response;
}

/**
 * A public write that names nobody (U-78, a device's vote): JSON in and out, never the site's cookies, the device's
 * own key in a header and so never in an address. A refusal carries its status, as a session's does.
 */
export function httpPublicPut<T>(
	path: string,
	options: { body: unknown; headers?: Record<string, string>; signal?: AbortSignal }
): Promise<T> {
	return publicWrite<T>('PUT', path, options);
}

/**
 * 🔴 D-W51-72 (wave 5.1, the cancel link): a public `POST` with no session — the same rules as `httpPublicPut` (never the
 * cookies), a refusal with its status, its code and its `details`.
 */
export function httpPublicPost<T>(
	path: string,
	options: { body: unknown; headers?: Record<string, string>; signal?: AbortSignal }
): Promise<T> {
	return publicWrite<T>('POST', path, options);
}

async function publicWrite<T>(
	method: 'PUT' | 'POST',
	path: string,
	options: { body: unknown; headers?: Record<string, string>; signal?: AbortSignal }
): Promise<T> {
	const url = buildUrl(path);
	let response: Response;

	try {
		response = await fetch(url, {
			method,
			credentials: 'omit',
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
				...requestLanguageHeaders(),
				...options.headers
			},
			body: JSON.stringify(options.body),
			signal: options.signal
		});
	} catch (error) {
		const reason = error instanceof Error ? error.message : 'Network request failed';
		throw new ApiError(reason, 0, url);
	}

	if (!response.ok) {
		const refusal = await readRefusal(response);
		throw new ApiError(
			refusal.message || `Request failed with status ${response.status}`,
			response.status,
			url,
			refusal.code,
			refusal.details
		);
	}

	try {
		return ((await response.json()) as ApiEnvelope<T>).data;
	} catch {
		throw new ApiError('Response was not valid JSON', response.status, url);
	}
}
