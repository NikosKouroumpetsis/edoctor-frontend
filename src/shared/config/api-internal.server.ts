import { API_INTERNAL_BASE_URL } from '$app/env/private';
import { getApiBaseUrl } from './api';

/**
 * Τ18: a read of the API by this server, sent to the address the API has inside the cluster (`API_INTERNAL_BASE_URL`) when
 * one is set: it never leaves for the public address and back. Without one, or for any other address, it goes as it is.
 */
export function internalApiRequest(request: Request): Request {
	const internal = API_INTERNAL_BASE_URL?.trim().replace(/\/+$/u, '');
	const base = getApiBaseUrl();
	if (!internal || !request.url.startsWith(`${base}/`)) return request;
	return new Request(`${internal}${request.url.slice(base.length)}`, request);
}
